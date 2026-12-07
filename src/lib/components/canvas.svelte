<script lang="ts">
  import { onMount } from 'svelte';
  import { Button } from '#lib/components/ui/button/index.js';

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

  // get the 2d drawing tool for the canvas, or null if the canvas is not ready yet.
  function getCtx(): CanvasRenderingContext2D | null {
    return canvas ? canvas.getContext('2d') : null;
  }

  // turn a spot on the screen (clientX / clientY) into a spot on the 1024 x 1024 drawing.
  // the canvas is shown at some size on screen, so we remove the canvas's own position and border, then scale up to 1024.
  function toCanvas(clientX: number, clientY: number): { x: number; y: number } {
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scale = SIZE / canvas.clientWidth; // how many drawing pixels fit in one screen pixel
    return {
      x: (clientX - rect.left - canvas.clientLeft) * scale,
      y: (clientY - rect.top - canvas.clientTop) * scale
    };
  }

  // set up the mouse and touch listeners once the canvas exists in the page.
  onMount(() => {
    const el = canvas;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;

    el.addEventListener('touchstart', handleStart);
    el.addEventListener('touchend', handleEnd);
    el.addEventListener('touchcancel', handleCancel);
    el.addEventListener('touchmove', handleMove);

    // mouse button goes down: remember the spot (on the drawing) and start drawing.
    el.addEventListener('mousedown', (e: MouseEvent) => {
      ({ x, y } = toCanvas(e.clientX, e.clientY));
      isDrawing = true;
    });

    // mouse moves: if we are drawing, draw a line from the last spot to here.
    el.addEventListener('mousemove', (e: MouseEvent) => {
      if (isDrawing) {
        const p = toCanvas(e.clientX, e.clientY);
        drawLine(ctx, x, y, p.x, p.y);
        x = p.x;
        y = p.y;
      }
    });

    // mouse button comes up: draw the last piece and stop drawing.
    el.addEventListener('mouseup', (e: MouseEvent) => {
      if (isDrawing) {
        const p = toCanvas(e.clientX, e.clientY);
        drawLine(ctx, x, y, p.x, p.y);
        x = 0;
        y = 0;
        isDrawing = false;
      }
    });
  });

  // a finger touches the screen: save where it is.
  function handleStart(evt: TouchEvent) {
    evt.preventDefault();
    const touches = evt.changedTouches;
    for (let i = 0; i < touches.length; i++) {
      ongoingTouches.push(copyTouch(touches[i]));
    }
  }

  // a finger moves: draw a line from where it was to where it is now.
  function handleMove(evt: TouchEvent) {
    evt.preventDefault();
    const ctx = getCtx();
    if (!ctx) return;
    const touches = evt.changedTouches;
    for (let i = 0; i < touches.length; i++) {
      const idx = ongoingTouchIndexById(touches[i].identifier);
      if (idx >= 0) {
        const from = toCanvas(ongoingTouches[idx].clientX, ongoingTouches[idx].clientY);
        const to = toCanvas(touches[i].clientX, touches[i].clientY);
        drawLine(ctx, from.x, from.y, to.x, to.y);
        ongoingTouches.splice(idx, 1, copyTouch(touches[i])); // swap in the new touch record
      }
    }
  }

  // a finger lifts off the screen: forget about it.
  function handleEnd(evt: TouchEvent) {
    evt.preventDefault();
    const ctx = getCtx();
    if (!ctx) return;
    const touches = evt.changedTouches;
    for (let i = 0; i < touches.length; i++) {
      const idx = ongoingTouchIndexById(touches[i].identifier);
      if (idx >= 0) {
        ctx.lineWidth = width;
        ctx.fillStyle = color;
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
    const ctx = getCtx();
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, SIZE, SIZE);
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
    <Button class="h-full flex-1 text-xl rounded-xs rounded-br-2xl" variant="default">Send</Button>
  </div>
</div>