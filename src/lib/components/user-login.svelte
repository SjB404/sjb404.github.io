<script lang="ts">
	import { onMount } from 'svelte';
	import { isLoggedIn, login, logout } from '#lib/login.js';
	import { ApiError, errorMessage } from '#lib/api.js';

	// whether this browser has a valid session. the server checks it on load.
	let loggedIn = $state(false);
	// whether the password box is open.
	let open = $state(false);
	// what is typed in the password box.
	let password = $state('');
	// the message shown under the box after a failed try.
	let message = $state('');
	// true while we wait for the server to answer.
	let busy = $state(false);

	// when the icon is on screen, ask the server if we are already logged in.
	onMount(async () => {
		loggedIn = await isLoggedIn();
	});

	// logged out: open or close the password box. logged in: log out.
	function handleClick() {
		if (loggedIn) {
			logout();
			loggedIn = false;
			return;
		}
		open = !open;
		message = '';
	}

	// send the typed password to the server and show the result.
	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!password || busy) return;

		busy = true;
		message = '';
		try {
			await login(password);
			loggedIn = true;
			open = false;
		} catch (err) {
			// a wrong password and a temporary ban look the same on purpose, so both say "incorrect password".
			message = err instanceof ApiError && err.status === 401 ? 'Incorrect password' : `${errorMessage(err)}, try again`;
		} finally {
			busy = false;
			password = '';
		}
	}
</script>

<div class="absolute top-1/2 right-4 -translate-y-1/2">
	<button
		type="button"
		onclick={handleClick}
		aria-label={loggedIn ? 'Log out' : 'Log in'}
		title={loggedIn ? 'Logged in' : 'Log in'}
		aria-expanded={loggedIn ? undefined : open}
		class={loggedIn ? 'text-green-500' : 'text-foreground'}
	>
		<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" class="size-6 fill-current" aria-hidden="true">
			{#if loggedIn}
				<!-- user-check icon: shown when logged in -->
				<path d="M286 368C384.5 368 464.3 447.8 464.3 546.3C464.3 562.7 451 576 434.6 576L78 576C61.6 576 48.3 562.7 48.3 546.3C48.3 447.8 128.1 368 226.6 368L286 368zM585.7 169.9C593.5 159.2 608.5 156.8 619.2 164.6C629.9 172.4 632.3 187.4 624.5 198.1L522.1 338.9C517.9 344.6 511.4 348.3 504.4 348.7C497.4 349.1 490.4 346.5 485.5 341.4L439.1 293.4C429.9 283.9 430.1 268.7 439.7 259.5C449.2 250.3 464.4 250.6 473.6 260.1L500.1 287.5L585.7 169.8zM256.3 312C190 312 136.3 258.3 136.3 192C136.3 125.7 190 72 256.3 72C322.6 72 376.3 125.7 376.3 192C376.3 258.3 322.6 312 256.3 312z" />
			{:else}
				<!-- plain user icon: shown when logged out -->
				<path d="M320 312C386.3 312 440 258.3 440 192C440 125.7 386.3 72 320 72C253.7 72 200 125.7 200 192C200 258.3 253.7 312 320 312zM290.3 368C191.8 368 112 447.8 112 546.3C112 562.7 125.3 576 141.7 576L498.3 576C514.7 576 528 562.7 528 546.3C528 447.8 448.2 368 349.7 368L290.3 368z" />
			{/if}
		</svg>
	</button>

	{#if open && !loggedIn}
		<!-- password box, opens under the icon -->
		<form
			onsubmit={submit}
			class="absolute top-full right-0 z-50 mt-2 flex w-64 flex-col gap-2 rounded-md border bg-background p-3 shadow"
		>
			<label for="site-password" class="text-sm text-muted-foreground">Password</label>
			<input
				id="site-password"
				type="password"
				bind:value={password}
				autocomplete="current-password"
				class="rounded border bg-background px-2 py-1 text-foreground"
			/>
			{#if message}
				<p class="text-sm text-red-500">{message}</p>
			{/if}
			<button
				type="submit"
				disabled={busy || !password}
				class="rounded bg-primary px-2 py-1 text-primary-foreground disabled:opacity-50"
			>
				{busy ? 'Checking...' : 'Log in'}
			</button>
		</form>
	{/if}
</div>
