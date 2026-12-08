<script lang="ts">
  // each widget is its own component and looks after its own loading and refreshing.
  import Weather from '#lib/components/weather.svelte';
  import Trains from '#lib/components/trains.svelte';
  import PeakWidget from '#lib/components/peak-widget.svelte';
  import NowPlaying from '#lib/components/now-playing.svelte';
  import { CLAUDE, DEEPSEEK } from '#lib/peak.js';
</script>

<!-- wrapper -->
<div class="flex min-h-0 flex-1 items-center justify-center p-6">
  <!-- grid: 8 wide, 5 tall. each widget is placed with col-[start/end] and row-[start/end] (lines, so 1/3 means columns 1 and 2) -->
  <div class="grid h-full w-full grid-cols-8 grid-rows-5 gap-4">
    <!-- deepseek: columns 1-2, row 1 -->
    <div class="col-[1/3] row-[1/2] min-h-0 min-w-0 *:h-full">
      <PeakWidget rule={DEEPSEEK} />
    </div>

    <!-- claude: columns 1-2, row 2 -->
    <div class="col-[1/3] row-[2/3] min-h-0 min-w-0 *:h-full">
      <PeakWidget rule={CLAUDE} />
    </div>

    <!-- trains: columns 3-6, rows 1-2 -->
    <div class="col-[3/7] row-[1/3] min-h-0 min-w-0 *:h-full">
      <Trains />
    </div>

    <!-- spotify: columns 7-8, rows 1-2 -->
    <div class="col-[7/9] row-[1/3] min-h-0 min-w-0 *:h-full">
      <NowPlaying />
    </div>

    <!-- weather: columns 1-2, rows 3-4 -->
    <div class="col-[1/3] row-[3/5] min-h-0 min-w-0 *:h-full">
      <Weather />
    </div>
  </div>
</div>
