<script lang="ts">
  import { onMount } from 'svelte';

  // the line width and color come from the parent page, so this component only reads them.
  let { width, color }: { width: number; color: string } = $props();

  // the <canvas> element. bind:this fills this in once the page is on screen.
  let canvas: HTMLCanvasElement | undefined = $state();

  // where the mouse was last, while drawing.
  let isDrawing = false;
  let x = 0;
  let y = 0;

  // where the canvas sits on the page, used to fix touch positions.
  let offsetX = 0;
  let offsetY = 0;

  // a saved copy of each finger that is still touching the screen.
  type TouchRecord = { identifier: number; clientX: number; clientY: number };
  const ongoingTouches: TouchRecord[] = [];

  // get the 2d drawing tool for the canvas, or null if the canvas is not ready yet.
  function getCtx(): CanvasRenderingContext2D | null {
    return canvas ? canvas.getContext('2d') : null;
  }

  // match the canvas's pixel count to its size on screen, so it stays sharp and square.
  // the old drawing is copied over and stretched to the new size, so nothing is lost when the window changes.
  function resizeCanvas() {
    const el = canvas;
    const ctx = getCtx();
    if (!el || !ctx) return;

    const cssSize = el.clientWidth; // the side length of the square, in css pixels
    const dpr = window.devicePixelRatio || 1; // screens with high density need more pixels
    const newSize = Math.round(cssSize * dpr);
    if (el.width === newSize && el.height === newSize) return;

    // save a copy of what is drawn right now
    const old = document.createElement('canvas');
    old.width = el.width;
    old.height = el.height;
    old.getContext('2d')?.drawImage(el, 0, 0);

    // changing the width wipes the canvas, so we set it, then draw the copy back at the new size
    el.width = newSize;
    el.height = newSize;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // from now on, 1 unit = 1 css pixel
    ctx.drawImage(old, 0, 0, cssSize, cssSize);
  }

  // set up the mouse and touch listeners once the canvas exists in the page.
  onMount(() => {
    const el = canvas;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;

    // watch the canvas and fix its pixel size whenever the layout changes
    const observer = new ResizeObserver(() => resizeCanvas());
    observer.observe(el);
    resizeCanvas();

    el.addEventListener('touchstart', handleStart);
    el.addEventListener('touchend', handleEnd);
    el.addEventListener('touchcancel', handleCancel);
    el.addEventListener('touchmove', handleMove);

    // mouse button goes down: remember the spot and start drawing.
    el.addEventListener('mousedown', (e: MouseEvent) => {
      x = e.offsetX;
      y = e.offsetY;
      isDrawing = true;
    });

    // mouse moves: if we are drawing, draw a line from the last spot to here.
    el.addEventListener('mousemove', (e: MouseEvent) => {
      if (isDrawing) {
        drawLine(ctx, x, y, e.offsetX, e.offsetY);
        x = e.offsetX;
        y = e.offsetY;
      }
    });

    // mouse button comes up: draw the last piece and stop drawing.
    el.addEventListener('mouseup', (e: MouseEvent) => {
      if (isDrawing) {
        drawLine(ctx, x, y, e.offsetX, e.offsetY);
        x = 0;
        y = 0;
        isDrawing = false;
      }
    });

    // when the component is removed from the page, stop watching its size.
    return () => observer.disconnect();
  });

  // a finger touches the screen: save where it is and note the canvas position.
  function handleStart(evt: TouchEvent) {
    evt.preventDefault();
    const touches = evt.changedTouches;
    const rect = canvas?.getBoundingClientRect();
    offsetX = rect?.left ?? 0;
    offsetY = rect?.top ?? 0;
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
        ctx.beginPath();
        ctx.moveTo(ongoingTouches[idx].clientX - offsetX, ongoingTouches[idx].clientY - offsetY);
        ctx.lineTo(touches[i].clientX - offsetX, touches[i].clientY - offsetY);
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.lineJoin = 'round';
        ctx.closePath();
        ctx.stroke();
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
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0); // use real pixels so the whole buffer is cleared
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }
</script>

<!-- drawing area: its width and height are measured, and the square canvas fits inside it -->
<div class="flex h-full min-h-0 min-w-0 flex-1 items-start justify-center @container-size">
  <!-- the canvas is the biggest square that fits the area, using the smaller of its width and height -->
  <canvas bind:this={canvas} class="block box-border bg-white aspect-square w-[min(100cqw,100cqh)] border rounded-lg"></canvas>
</div>
