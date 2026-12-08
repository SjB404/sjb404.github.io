<script lang="ts">
	import { onMount } from 'svelte';
	import {
		isConfigured,
		isLoggedIn,
		startLogin,
		finishLogin,
		logout,
		fetchNowPlaying,
		type Track
	} from '#lib/spotify.js';
	import { errorMessage } from '#lib/api.js';

	// the track on screen. null until the first answer arrives, or when nothing is playing.
	let track: Track | null = $state(null);
	// true when Spotify said nothing is playing.
	let idle = $state(false);
	// the short message for the last failure, or '' when the last try worked.
	let error = $state('');
	// true when this browser has a saved login.
	let loggedIn = $state(false);
	// the Spotify client id is missing from the build.
	let configured = $state(true);

	// ask Spotify what is playing and show it. on a failure we keep the old track and show the message.
	async function load() {
		if (!isLoggedIn()) return;
		try {
			const next = await fetchNowPlaying();
			track = next;
			idle = next === null;
			error = '';
		} catch (err) {
			idle = false;
			error = errorMessage(err);
		}
		loggedIn = isLoggedIn();
	}

	// format milliseconds as m:ss, e.g. 201000 becomes "3:21"
	const clock = (ms: number) => {
		const s = Math.floor(ms / 1000);
		return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
	};

	// when the card is on screen: if Spotify sent us back here with a code, finish the login first. then load the track, and check again every 5 seconds. the timer stops when the card goes away.
	onMount(() => {
		configured = isConfigured();
		const params = new URL(window.location.href).searchParams;
		const code = params.get('code');
		const state = params.get('state');

		(async () => {
			if (code && state) {
				// remove the code from the address bar so a reload does not try to use it again
				history.replaceState({}, '', window.location.pathname);
				try {
					await finishLogin(code, state);
				} catch (err) {
					error = errorMessage(err);
				}
			}
			loggedIn = isLoggedIn();
			if (loggedIn) load();
		})();

		const timer = setInterval(load, 5_000);
		return () => clearInterval(timer);
	});
</script>

<!-- card -->
<div class="flex min-w-0 flex-col rounded-2xl border bg-card p-4 text-card-foreground">
	<!-- title -->
	<h2 class="mb-3 font-sans text-lg font-extrabold">Spotify</h2>

	{#if !configured}
		<!-- the build has no client id -->
		<p class="text-muted-foreground">Set SPOTIFY_CLIENT_ID in .env to connect</p>
	{:else if !loggedIn}
		<!-- no login yet: send the user to Spotify -->
		{#if error}
			<p class="mb-2 text-muted-foreground"><span class="text-destructive">!</span> {error}</p>
		{/if}
		<button class="self-start rounded-md border px-3 py-1 hover:bg-accent" onclick={startLogin}
			>Connect Spotify</button
		>
	{:else if !track && !idle}
		<!-- first load, or the first try failed -->
		<p class="text-muted-foreground">
			{#if error}<span class="text-destructive">!</span> {error}{:else}Loading...{/if}
		</p>
	{:else if !track}
		<!-- nothing playing -->
		<p class="text-muted-foreground">Nothing playing</p>
	{:else}
		{#if error}
			<!-- showing the old track -->
			<p class="mb-2 text-muted-foreground">
				<span class="text-destructive">!</span>
				{error}, showing the last track
			</p>
		{/if}

		<!-- track -->
		<div class="flex items-center gap-4">
			{#if track.image}
				<img src={track.image} alt={track.album} class="size-24 shrink-0 rounded-md" />
			{/if}
			<div class="min-w-0">
				<p class="truncate text-xl font-extrabold">{track.title}</p>
				<p class="truncate">{track.artists}</p>
				<p class="truncate text-muted-foreground">{track.album}</p>
				<p class="mt-1 text-sm text-muted-foreground">{track.playing ? 'Playing' : 'Paused'}</p>
			</div>
		</div>

		<!-- progress -->
		<div class="mt-4 flex items-center gap-2 tabular-nums">
			<span class="text-sm">{clock(track.progress)}</span>
			<div class="h-1 flex-1 overflow-hidden rounded-full bg-muted">
				<div
					class="h-full bg-primary"
					style="width: {(track.progress / track.duration) * 100}%"
				></div>
			</div>
			<span class="text-sm">{clock(track.duration)}</span>
		</div>

		<!-- log out -->
		<button
			class="mt-auto self-start pt-4 text-sm text-muted-foreground hover:underline"
			onclick={() => {
				logout();
				loggedIn = false;
				track = null;
			}}>Disconnect</button
		>
	{/if}
</div>
