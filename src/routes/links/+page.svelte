<script lang="ts">
	// each widget is its own component and looks after its own loading and refreshing.
	import Weather from '#lib/components/weather.svelte';
	import Trains from '#lib/components/trains.svelte';
	import PeakWidget from '#lib/components/peak-widget.svelte';
	import NowPlaying from '#lib/components/now-playing.svelte';
	import { CLAUDE, DEEPSEEK } from '#lib/peak.js';
	import LinkTile from '#lib/components/link-tile.svelte';
	// importing the png gives back its url, and vite makes sure that url still works after the build
	import deltionIcon from '#lib/assets/deltion.png';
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

		<!-- link tiles: one block each, in row 3 right under trains (columns 3, 4, 5, 6). the logos are the official brand shapes as inline svg, deltion uses its own favicon -->
		<div class="col-[3/4] row-[3/4] min-h-0 min-w-0 *:h-full">
			<LinkTile href="https://x.com" name="X">
				{#snippet icon()}
					<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
						<path
							d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"
						/>
					</svg>
				{/snippet}
			</LinkTile>
		</div>

		<div class="col-[4/5] row-[3/4] min-h-0 min-w-0 *:h-full">
			<LinkTile href="https://mail.google.com" name="Gmail">
				{#snippet icon()}
					<svg viewBox="0 0 24 24" fill="#EA4335" aria-hidden="true">
						<path
							d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z"
						/>
					</svg>
				{/snippet}
			</LinkTile>
		</div>

		<div class="col-[5/6] row-[3/4] min-h-0 min-w-0 *:h-full">
			<LinkTile href="https://github.com" name="GitHub">
				{#snippet icon()}
					<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
						<path
							d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
						/>
					</svg>
				{/snippet}
			</LinkTile>
		</div>

		<div class="col-[6/7] row-[3/4] min-h-0 min-w-0 *:h-full">
			<LinkTile href="https://mijn.deltion.nl" name="Mijn Deltion">
				{#snippet icon()}
					<img src={deltionIcon} alt="" class="rounded-md" />
				{/snippet}
			</LinkTile>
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
