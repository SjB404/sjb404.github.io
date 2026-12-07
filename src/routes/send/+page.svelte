<script lang="ts">
  // the two pieces of the drawing tool. the names must start with a capital letter so svelte treats them as components.
  import Controls from '#lib/components/controls.svelte';
  import Canvas from '#lib/components/canvas.svelte';

  // the current line width and color. the page owns them because both the controls and the canvas need them.
  let selWidth = $state(10);
  let selColor = $state('#000000');

  // the drawing component, so the clear button can call its clear() function.
  let drawing: Canvas | undefined = $state();
</script>

<!-- outer div: takes all the space the layout gives this page and keeps the tool in the middle, with fixed padding around it.
     @container-size lets the tool inside measure this div's height with the cqh unit (1cqh = 1% of its height). -->
<div class="flex min-h-0 flex-1 justify-center p-6 @container-size">
  <!-- the tool itself. it is as tall as the space allows (h-full).
       its width is 2 x the height (200cqh) plus the two gaps (3rem = 2 x gap-6), so the columns are 1 : 3 : 2 and the middle one (the canvas)
       comes out exactly as wide as the tool is tall. that makes the square canvas the same height as the panels beside it.
       max-w-full stops it from getting wider than the screen. -->
  <div class="grid h-full w-[calc(200cqh_+_3rem)] max-w-full grid-cols-[1fr_3fr_2fr] grid-rows-[minmax(0,1fr)] gap-6">
    <!-- column 1 (size 1): the controls. self-start keeps them as tall as their content instead of stretching -->
    <div class="min-w-0 self-start">
      <Controls bind:width={selWidth} bind:color={selColor} onclear={() => drawing?.clear()} />
    </div>

    <!-- column 2 (size 3): the drawing canvas -->
    <Canvas bind:this={drawing} width={selWidth} color={selColor} />

    <!-- column 3 (size 2): recent drawings, placeholder for now -->
    <div class="min-w-0 rounded-lg border bg-card p-4 text-card-foreground">Recent drawings</div>
  </div>
</div>
