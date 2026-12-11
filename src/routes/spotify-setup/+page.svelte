<script lang="ts">
	import { onMount } from 'svelte';
	import { startSetup, finishSetup } from '#lib/spotify-setup.js';
	import { errorMessage } from '#lib/api.js';

	// the one-time setup page for the Spotify widget. not linked anywhere. open it on 127.0.0.1:5173/spotify-setup, log in with your own Spotify, and copy the token into the SPOTIFY_REFRESH_TOKEN secret of the spotify edge function in Supabase.

	// the refresh token, once Spotify sends it back. '' until then.
	let token = $state('');
	// the message for a failed try, or '' when nothing went wrong.
	let error = $state('');
	// true for a moment after the token is copied.
	let copied = $state(false);

	// when the page opens with ?code=... (Spotify sent us back), swap the code for the token.
	onMount(() => {
		const params = new URL(window.location.href).searchParams;
		const code = params.get('code');
		const state = params.get('state');
		if (!code || !state) return;
		// remove the code from the address bar so a reload does not try to use it again
		history.replaceState({}, '', window.location.pathname);
		finishSetup(code, state)
			.then((t) => (token = t))
			.catch((err) => (error = errorMessage(err)));
	});

	// put the token on the clipboard
	async function copy() {
		await navigator.clipboard.writeText(token);
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}
</script>

<div class="flex flex-1 items-start justify-center p-6">
	<div
		class="flex w-full max-w-xl flex-col gap-4 rounded-2xl border bg-card p-6 text-card-foreground"
	>
		<h1 class="font-sans text-xl font-extrabold">Spotify widget setup</h1>

		{#if error}
			<p class="text-muted-foreground"><span class="text-destructive">!</span> {error}</p>
		{/if}

		{#if !token}
			<p class="text-muted-foreground">
				Log in with the Spotify account the widget should show. You only need to do this once.
			</p>
			<button class="self-start rounded-md border px-3 py-1 hover:bg-accent" onclick={startSetup}>
				Connect Spotify
			</button>
		{:else}
			<p>
				Copy this token into the <code>SPOTIFY_REFRESH_TOKEN</code> secret in Supabase (Edge Functions,
				Secrets). Do not share it: it lets anyone read what you are playing.
			</p>
			<code class="rounded-md bg-muted p-3 text-sm break-all">{token}</code>
			<button class="self-start rounded-md border px-3 py-1 hover:bg-accent" onclick={copy}>
				{copied ? 'Copied!' : 'Copy token'}
			</button>
		{/if}
	</div>
</div>
