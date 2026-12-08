<script lang="ts">
	// the two pieces of the drawing tool. the names must start with a capital letter so svelte treats them as components.
	import Controls from '#lib/components/controls.svelte';
	import Canvas from '#lib/components/canvas.svelte';
	import RecentDrawings from '#lib/components/recent-drawings.svelte';

	// the current line width and color. the page owns them because both the controls and the canvas need them.
	let selWidth = $state(10);
	let selColor = $state('#000000');
</script>

<!-- wrapper -->
<div class="@container-size flex min-h-0 flex-1 justify-center p-4">
	<!-- 3 column grid when wider than tall. when taller than wide (portrait) it becomes one column, and flex-col-reverse stacks it bottom to top: controls, canvas, recent drawings. the DOM order below is the order in the row, left to right. -->
	<div
		class="grid h-full w-[calc(200cqh-6rem)] max-w-full grid-cols-[1fr_calc(100cqh-4rem)_2fr] grid-rows-[minmax(0,1fr)] gap-4 portrait:flex portrait:w-full portrait:flex-col-reverse"
	>
		<!-- controls: bottom in portrait -->
		<div class="min-w-0 self-start portrait:w-full portrait:self-stretch">
			<Controls bind:width={selWidth} bind:color={selColor} />
		</div>

		<!-- canvas: middle in portrait -->
		<div class="h-full min-h-0 min-w-0 portrait:h-auto portrait:flex-1">
			<Canvas width={selWidth} color={selColor} />
		</div>

		<!-- recent drawings: top in portrait, a fixed-height row -->
		<div class="h-full min-h-0 min-w-0 portrait:h-44 portrait:shrink-0">
			<RecentDrawings />
		</div>
	</div>
</div>
