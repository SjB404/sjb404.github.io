<script lang="ts">
	import { Label } from '#lib/components/ui/label/index.js';
	import { Slider } from '#lib/components/ui/slider/index.js';

	// the line width and color come from the parent. $bindable lets the slider and swatches change them.
	let { width = $bindable(10), color = $bindable('#000000') }: { width?: number; color?: string } =
		$props();

	// the color squares shown in the controls, in this order. name is for screen readers, value is the actual color.
	// black and white come first, then gray, then the rest in rainbow order.
	const colors = [
		{ name: 'black', value: '#000000' },
		{ name: 'white', value: '#ffffff' },
		{ name: 'gray', value: '#6b7280' },
		{ name: 'red', value: '#ef4444' },
		{ name: 'orange', value: '#f97316' },
		{ name: 'yellow', value: '#facc15' },
		{ name: 'green', value: '#22c55e' },
		{ name: 'teal', value: '#14b8a6' },
		{ name: 'blue', value: '#3b82f6' },
		{ name: 'purple', value: '#8b5cf6' },
		{ name: 'pink', value: '#ec4899' },
		{ name: 'brown', value: '#92400e' }
	];
</script>

<!-- wrapper -->
<div
	class="height-full-vh flex shrink-0 flex-col gap-4 rounded-2xl border bg-card p-4 text-card-foreground portrait:h-auto! portrait:w-full"
>
	<!-- line width slider -->
	<div class="flex h-6 flex-col gap-3">
		<Label>Line width: {width}px</Label>
		<Slider type="single" bind:value={width} min={1} max={30} step={1} />
	</div>

	<!-- color squares -->
	<div class="flex flex-col gap-2">
		<Label>Color</Label>
		<!-- 3 grid columns. in portrait one row you swipe through sideways, with the scrollbar hidden so the squares get all the space -->
		<div
			class="grid grid-cols-3 gap-2 portrait:flex portrait:scrollbar-none portrait:overflow-x-auto portrait:[&::-webkit-scrollbar]:hidden"
		>
			{#each colors as swatch (swatch.value)}
				<button
					type="button"
					aria-label={swatch.name}
					aria-pressed={color === swatch.value}
					onclick={() => (color = swatch.value)}
					class="aspect-square w-full shrink-0 border border-border transition-shadow portrait:w-12 {color ===
					swatch.value
						? 'ring-2 ring-ring ring-offset-2 ring-offset-card'
						: 'hover:ring-2 hover:ring-ring/50'} rounded-xs"
					style="background-color: {swatch.value};"
				></button>
			{/each}
		</div>
	</div>
</div>
