<script lang="ts">
  import { onMount } from 'svelte';
  import { Button } from '#lib/components/ui/button/index.js';
  import { sendDrawing, type Stroke } from '#lib/send.js';
  import { ApiError } from '#lib/api.js';

  // the line width and color come from the parent page, so this component only reads them.
  let { width, color }: { width: number; color: string } = $props();

  // the <canvas> element. bind:this fills this in once the page is on screen.
  let canvas: HTMLCanvasElement | undefined = $state();

  // where the mouse was last, while drawing.
  let isDrawing = false;
  let x = 0;
  let y = 0;

// real canvas size
  const SIZE = 1024;

  // a saved copy of each finger that is still touching the screen.
  type TouchRecord = { identifier: number; clientX: number; clientY: number };
  const ongoingTouches: TouchRecord[] = [];

  // every line drawn so far, saved as a list of strokes so it can be sent to supabase (the canvas itself only holds pixels). a stroke is one press-drag-release, or the part of it that is on the canvas: the color and width it started with, plus the spots it went through.

  let strokes: Stroke[] = [];
  // what is being drawn right now by one pointer (the mouse, or one finger): the color and width it started with, where the pointer really was last (it can be outside the canvas), and the saved stroke it is adding points to (null while the pointer is outside the canvas).
  type Recorder = { color: string; width: number; last: { x: number; y: number }; current: Stroke | null };
  let mouseRecorder: Recorder | null = null;
  const touchRecorders: Record<number, Recorder> = {}; // one per finger, by finger id

  // is this spot on the drawing (0 to 1024 in both directions)?
  function isInside(px: number, py: number): boolean {
    return px >= 0 && px <= SIZE && py >= 0 && py <= SIZE;
  }

  // the pointer goes down. if it is on the drawing, a new saved stroke starts there.
  function startRecording(px: number, py: number): Recorder {
    const rec: Recorder = { color, width, last: { x: px, y: py }, current: null };
    if (isInside(px, py)) openStroke(rec, px, py);
    return rec;
  }

  // start a new saved stroke for this pointer at a spot on the edge or inside the drawing.
  function openStroke(rec: Recorder, px: number, py: number) {
    rec.current = { color: rec.color, width: rec.width, points: [] };
    addPoint(rec.current, px, py);
    strokes.push(rec.current);
  }

  // save a point. points are rounded to whole numbers, and kept inside 0 to 1024 because the edge function refuses anything else (by this time they are inside anyway, this only catches tiny rounding errors).
  function addPoint(stroke: Stroke, px: number, py: number) {
    const clamp = (n: number) => Math.min(SIZE, Math.max(0, Math.round(n)));
    stroke.points.push([clamp(px), clamp(py)]);
  }

  // find the part of the straight line (x1, y1) to (x2, y2) that is on the drawing, using the Liang-Barsky method. it checks the line against each of the four edges and works out how far along the line (t, from 0 at the start to 1 at the end) it is inside. returns [t0, t1] where the line enters and leaves, or null when no part of the line is on the drawing.
  function clipSegment(x1: number, y1: number, x2: number, y2: number): [number, number] | null {
    const dx = x2 - x1;
    const dy = y2 - y1;
    let t0 = 0;
    let t1 = 1;
    // for each edge: p is how fast the line moves toward (positive) or away from (negative) it, q is how far the start is from it. the order is left, right, top, bottom.
    const edges: [number, number][] = [[-dx, x1], [dx, SIZE - x1], [-dy, y1], [dy, SIZE - y1]];
    for (const [p, q] of edges) {
      if (p === 0) {
        if (q < 0) return null; // moving along an edge's direction but outside it: never inside
      } else {
        const t = q / p;
        if (p < 0) {
          if (t > t1) return null;
          if (t > t0) t0 = t;
        } else {
          if (t < t0) return null;
          if (t < t1) t1 = t;
        }
      }
    }
    return [t0, t1];
  }

  // the pointer moves to a new spot (which can be outside the drawing). only the part of the move that is on the drawing is saved, the same part the canvas actually shows. when the pointer leaves, the saved stroke ends right at the edge. when it comes back, a new saved stroke starts right at the edge where it re-enters, so nothing is saved for the time spent outside, and no line runs along the edge.
  function record(rec: Recorder, qx: number, qy: number) {
    const { x: x1, y: y1 } = rec.last;
    rec.last = { x: qx, y: qy };
    const clip = clipSegment(x1, y1, qx, qy);
    if (!clip) {
      rec.current = null; // this whole move was outside
      return;
    }
    const [t0, t1] = clip;
    const dx = qx - x1;
    const dy = qy - y1;
    // coming in from outside: start a new stroke where the line enters
    if (!rec.current) openStroke(rec, x1 + t0 * dx, y1 + t0 * dy);
    // add the point where the line leaves, or the end point when it stays inside
    addPoint(rec.current!, x1 + t1 * dx, y1 + t1 * dy);
    // leaving the drawing: close the stroke
    if (t1 < 1) rec.current = null;
  }

  // the text on the send button changes to show what is happening, then goes back to "Send" a moment later.
  let sendLabel = $state('Send');
  let sending = $state(false);

  function flashLabel(text: string) {
    sendLabel = text;
    setTimeout(() => (sendLabel = 'Send'), 2500);
  }

  // the send button: sends all strokes to supabase. on success the canvas is wiped, otherwise the drawing stays so you can try again.
  async function send() {
    if (sending) return;
    if (strokes.length === 0) return flashLabel('Draw something first');
    sending = true;
    sendLabel = 'Sending...';
    try {
      await sendDrawing(strokes);
      clear();
      flashLabel('Sent!');
    } catch (err) {
      // the status tells us why it failed: 429 is the cooldown, 413 is too big, anything else is a plain failure
      const status = err instanceof ApiError ? err.status : 0;
      if (status === 429) flashLabel('Too fast, wait a bit');
      else if (status === 413) flashLabel('Drawing too big');
      else flashLabel('Failed, try again');
    } finally {
      sending = false;
    }
  }

  // the 2d drawing tool for the canvas, filled in once in onMount. kept as one shared variable like the original.
  let context: CanvasRenderingContext2D | null = null;

  // where the canvas sits on the screen (offsetX / offsetY, inside its border) and how many drawing pixels fit in one screen pixel (scale). worked out again at the start of every touch or mouse press, because scrolling or resizing can move the canvas. the original does the same, it only has no scale since its canvas is never resized.
  let offsetX = 0;
  let offsetY = 0;
  let scale = 1;

  function updateOffsets() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    offsetX = rect.left + canvas.clientLeft;
    offsetY = rect.top + canvas.clientTop;
    scale = SIZE / canvas.clientWidth;
  }

  // turn a spot on the screen (clientX / clientY) into a spot on the 1024 x 1024 drawing, using the offsets and scale saved above.
  function toCanvas(clientX: number, clientY: number): { x: number; y: number } {
    return { x: (clientX - offsetX) * scale, y: (clientY - offsetY) * scale };
  }

  // set up the mouse and touch listeners once the canvas exists in the page.
  onMount(() => {
    const el = canvas;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    context = ctx;

    el.addEventListener('touchstart', handleStart);
    el.addEventListener('touchend', handleEnd);
    el.addEventListener('touchcancel', handleCancel);
    el.addEventListener('touchmove', handleMove);

    // mouse button goes down: remember the spot (on the drawing) and start drawing.
    el.addEventListener('mousedown', (e: MouseEvent) => {
      updateOffsets();
      ({ x, y } = toCanvas(e.clientX, e.clientY));
      mouseRecorder = startRecording(x, y);
      isDrawing = true;
    });

    // mouse moves: if we are drawing, draw a line from the last spot to here. this is listened for on the whole window, not just the canvas, so it keeps tracking the mouse after it leaves the canvas. the canvas only shows the part of a line that is inside it, so a stroke dragged out and back in continues from the right place.
    const handleMouseMove = (e: MouseEvent) => {
      if (isDrawing) {
        const p = toCanvas(e.clientX, e.clientY);
        drawLine(ctx, x, y, p.x, p.y);
        if (mouseRecorder) record(mouseRecorder, p.x, p.y);
        x = p.x;
        y = p.y;
      }
    };

    // mouse button comes up (anywhere on the page): draw the last piece and stop drawing.
    const handleMouseUp = (e: MouseEvent) => {
      if (isDrawing) {
        const p = toCanvas(e.clientX, e.clientY);
        drawLine(ctx, x, y, p.x, p.y);
        if (mouseRecorder) record(mouseRecorder, p.x, p.y);
        mouseRecorder = null;
        x = 0;
        y = 0;
        isDrawing = false;
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    // when the component goes away, stop listening on the window so the listeners don't pile up.
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  });

  // a finger touches the screen: save where it is.
  function handleStart(evt: TouchEvent) {
    evt.preventDefault();
    updateOffsets();
    const touches = evt.changedTouches;
    for (let i = 0; i < touches.length; i++) {
      ongoingTouches.push(copyTouch(touches[i]));
      const p = toCanvas(touches[i].clientX, touches[i].clientY);
      touchRecorders[touches[i].identifier] = startRecording(p.x, p.y);
    }
  }

  // a finger moves: draw a line from where it was to where it is now.
  function handleMove(evt: TouchEvent) {
    evt.preventDefault();
    const ctx = context;
    if (!ctx) return;
    const touches = evt.changedTouches;
    for (let i = 0; i < touches.length; i++) {
      const idx = ongoingTouchIndexById(touches[i].identifier);
      if (idx >= 0) {
        const from = toCanvas(ongoingTouches[idx].clientX, ongoingTouches[idx].clientY);
        const to = toCanvas(touches[i].clientX, touches[i].clientY);
        drawLine(ctx, from.x, from.y, to.x, to.y);
        const rec = touchRecorders[touches[i].identifier];
        if (rec) record(rec, to.x, to.y);
        ongoingTouches.splice(idx, 1, copyTouch(touches[i])); // swap in the new touch record
      }
    }
  }

  // a finger lifts off the screen: forget about it.
  function handleEnd(evt: TouchEvent) {
    evt.preventDefault();
    const ctx = context;
    if (!ctx) return;
    const touches = evt.changedTouches;
    for (let i = 0; i < touches.length; i++) {
      const idx = ongoingTouchIndexById(touches[i].identifier);
      if (idx >= 0) {
        ctx.lineWidth = width;
        ctx.fillStyle = color;
        delete touchRecorders[touches[i].identifier];
        ongoingTouches.splice(idx, 1); // remove it; we're done
      }
    }
  }

  // the touch was cancelled by the browser: forget about it.
  function handleCancel(evt: TouchEvent) {
    evt.preventDefault();
    const touches = evt.changedTouches;
    for (let i = 0; i < touches.length; i++) {
      const idx = ongoingTouchIndexById(touches[i].identifier);
      if (idx >= 0) {
        delete touchRecorders[touches[i].identifier];
        ongoingTouches.splice(idx, 1); // remove it; we're done
      }
    }
  }

  // make a plain copy of the three numbers we care about from a touch.
  function copyTouch({ identifier, clientX, clientY }: Touch): TouchRecord {
    return { identifier, clientX, clientY };
  }

  // find where a touch is in our saved list. returns -1 if it is not there.
  function ongoingTouchIndexById(idToFind: number): number {
    for (let i = 0; i < ongoingTouches.length; i++) {
      if (ongoingTouches[i].identifier === idToFind) {
        return i;
      }
    }
    return -1; // not found
  }

  // draw one straight line from (x1, y1) to (x2, y2) in the chosen color and width.
  function drawLine(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.stroke();
  }

  // wipe the whole canvas back to blank. the parent calls this through bind:this.
  export function clear() {
    if (!context) return;
    context.clearRect(0, 0, SIZE, SIZE);
    strokes = []; // forget the saved strokes too, so the next send only has what is drawn after this
  }
</script>

<!-- wrapper -->
<div class="flex h-full min-w-0 flex-col gap-4">
<!-- canvas container -->
  <div class="flex min-h-0 min-w-0 flex-1 items-start justify-center @container-size">
    <!-- canvas -->
    <canvas bind:this={canvas} width={SIZE} height={SIZE} class="block box-border shrink-0 bg-white aspect-square w-[min(100cqw,100cqh)] border rounded-t-2xl rounded-b-xs"></canvas>
  </div>

  <!-- buttons -->
  <div class="flex h-12 w-full shrink-0 gap-4">
  <!-- clear button -->
    <Button class="h-full flex-1 bg-clip-border text-xl rounded-xs rounded-bl-2xl" variant="destructive" onclick={clear}>Clear Area</Button>
    <!-- send button -->
    <Button class="h-full flex-1 text-xl rounded-xs rounded-br-2xl" variant="default" disabled={sending} onclick={send}>{sendLabel}</Button>
  </div>
</div>
<!-- credit to  Lei Mao for the original canvas code: https://leimao.github.io/blog/HTML-Canvas-Mouse-Touch-Drawing/-->