<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js';
  import { Label } from '#lib/components/ui/label/index.js';
  import { Slider } from '#lib/components/ui/slider/index.js';

  // the line width and color come from the parent. $bindable lets the slider and swatches change them.
  // onclear is a function the parent gives us, and we call it when the clear button is pressed.
  let {
    width = $bindable(10),
    color = $bindable('#000000'),
    onclear
  }: { width?: number; color?: string; onclear?: () => void } = $props();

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
<div class="flex height-full-vh shrink-0 flex-col gap-5 rounded-lg border bg-card p-4 text-card-foreground">
  <!-- line width slider -->
  <div class="flex flex-col gap-3">
    <Label>Line width: {width}px</Label>
    <Slider type="single" bind:value={width} min={1} max={30} step={1} />
  </div>

  <!-- color squares -->
  <div class="flex flex-col gap-3">
    <Label>Color</Label>
    <!-- 3 equal columns that fill the whole width, so the squares grow and shrink with the panel and line up with the slider and button -->
    <div class="grid grid-cols-3 gap-2">
      {#each colors as swatch (swatch.value)}
        <button
          type="button"
          aria-label={swatch.name}
          aria-pressed={color === swatch.value}
          onclick={() => (color = swatch.value)}
          class="aspect-square w-full rounded-md border border-border transition-shadow {color === swatch.value
            ? 'ring-2 ring-ring ring-offset-2 ring-offset-card'
            : 'hover:ring-2 hover:ring-ring/50'}"
          style="background-color: {swatch.value};"
        ></button>
      {/each}
    </div>
  </div>

  <!-- clear the drawing -->
  <Button variant="outline" onclick={() => onclear?.()}>Clear Area</Button>
</div>
