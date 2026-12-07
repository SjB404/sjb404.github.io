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

<!-- wrapper -->
<div class="flex min-h-0 flex-1 justify-center p-4 @container-size">
  <!-- 3 column grid -->
  <div class="grid h-full w-[calc(200cqh-6rem)] max-w-full grid-cols-[1fr_calc(100cqh-4rem)_2fr] grid-rows-[minmax(0,1fr)] gap-4">
    <!-- controls -->
    <div class="min-w-0 self-start">
      <Controls bind:width={selWidth} bind:color={selColor} onclear={() => drawing?.clear()} />
    </div>

    <!-- canvas -->
    <Canvas bind:this={drawing} width={selWidth} color={selColor} />

    <!-- recent drawings -->
    <RecentDrawings />
  </div>
</div>
