import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	// the address of the supabase project. public (the browser needs it to call the edge functions) and static (filled in when the site is built, since this is a static site).
	SUPABASE_URL: { public: true, static: true },
	// the publishable key. the edge functions check for it on every request (send-message does), so the site sends it along. it is meant to be public: it can only do what the database rules allow.
	SUPABASE_PUBLISHABLE_KEY: { public: true, static: true },
	// the Spotify app's client id. public by design: the PKCE login needs no secret, so the browser can use it directly.
	SPOTIFY_CLIENT_ID: { public: true, static: true }
});
