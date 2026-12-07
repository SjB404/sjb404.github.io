<script lang="ts">
  // the two pieces of the drawing tool. the names must start with a capital letter so svelte treats them as components.
  import Controls from '#lib/components/controls.svelte';
  import Canvas from '#lib/components/canvas.svelte';
  import RecentDrawings from '#lib/components/recent-drawings.svelte';

  // the current line width and color. the page owns them because both the controls and the canvas need them.
  let selWidth = $state(10);
  let selColor = $state('#000000');

  // the drawing component, so the clear button can call its clear() function.
  let drawing: Canvas | undefined = $state();
</script>

<!-- outer div: takes all the space the layout gives this page and keeps the tool in the middle, with fixed padding around it.
     @container-size lets the tool inside measure this div's height with the cqh unit (1cqh = 1% of its height). -->
<div class="flex min-h-0 flex-1 justify-center p-4 @container-size">
  <!-- the tool itself. it is as tall as the space allows (h-full).
       the middle column is exactly as wide as the square canvas: the full height (100cqh) minus the button row under it (3rem button + 1rem gap = 4rem).
       so there is no leftover space around the canvas and every gap really is gap-4 (1rem), same as the p-4 padding.
       the other two columns share what is left as 1fr : 2fr. the total width is worked out so they keep that 1 : 3 : 2 shape:
       2 x canvas (200cqh - 8rem) + the two gaps (2rem). max-w-full stops it from getting wider than the screen. -->
  <div class="grid h-full w-[calc(200cqh-6rem)] max-w-full grid-cols-[1fr_calc(100cqh-4rem)_2fr] grid-rows-[minmax(0,1fr)] gap-4">
    <!-- column 1 (size 1): the controls. self-start keeps them as tall as their content instead of stretching -->
    <div class="min-w-0 self-start">
      <Controls bind:width={selWidth} bind:color={selColor} onclear={() => drawing?.clear()} />
    </div>

    <!-- column 2 (size 3): the drawing canvas -->
    <Canvas bind:this={drawing} width={selWidth} color={selColor} />

    <!-- column 3 (size 2): recent drawings, placeholder for now -->
    <RecentDrawings />
  </div>
</div>
