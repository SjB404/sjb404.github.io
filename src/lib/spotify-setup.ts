import { SPOTIFY_CLIENT_ID } from '$app/env/public';
import { request, readJson, ApiError } from '#lib/api.js';

// the one-time setup for the Spotify widget. the owner logs in to Spotify here (Authorization Code flow with PKCE, https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow, which needs no client secret) and gets a refresh token to put in the SPOTIFY_REFRESH_TOKEN secret of the spotify edge function. nothing is saved in the browser or sent anywhere else.

const AUTH_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
// the only permission we ask for: read what is playing right now.
const SCOPE = 'user-read-currently-playing';

// keys in sessionStorage, only kept while the login round trip happens
const VERIFIER_KEY = 'spotifySetupVerifier';
const STATE_KEY = 'spotifySetupState';

// turn bytes into text in the url-safe base64 style that PKCE needs (no +, /, or = signs).
function base64Url(bytes: Uint8Array): string {
	let text = '';
	for (const b of bytes) text += String.fromCharCode(b);
	return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// the callback url: Spotify sends you back here after you say yes. it must match a redirect uri in the Spotify developer dashboard.
function redirectUri(): string {
	return `${window.location.origin}${window.location.pathname}`;
}

// start the login: make a secret verifier, send its hash (the challenge) to Spotify, then go to Spotify's login page.
export async function startSetup(): Promise<void> {
	const verifier = base64Url(crypto.getRandomValues(new Uint8Array(64)));
	const challenge = base64Url(
		new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
	);
	const state = base64Url(crypto.getRandomValues(new Uint8Array(16)));

	// keep the verifier and state so the callback can check them
	sessionStorage.setItem(VERIFIER_KEY, verifier);
	sessionStorage.setItem(STATE_KEY, state);

	const params = new URLSearchParams({
		client_id: SPOTIFY_CLIENT_ID,
		response_type: 'code',
		redirect_uri: redirectUri(),
		scope: SCOPE,
		code_challenge_method: 'S256',
		code_challenge: challenge,
		state
	});
	window.location.href = `${AUTH_URL}?${params}`;
}

// the callback: Spotify sent you back with ?code=... and ?state=... . check the state matches what we sent, then swap the code for tokens and return the refresh token. throws an ApiError when it fails.
export async function finishSetup(code: string, state: string): Promise<string> {
	const verifier = sessionStorage.getItem(VERIFIER_KEY);
	const expectedState = sessionStorage.getItem(STATE_KEY);
	sessionStorage.removeItem(VERIFIER_KEY);
	sessionStorage.removeItem(STATE_KEY);
	// no verifier or a different state means this answer was not for our request, so we refuse it
	if (!verifier || state !== expectedState) {
		throw new ApiError('Spotify login did not match, try again', 0);
	}

	const res = await request(
		TOKEN_URL,
		{
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({
				client_id: SPOTIFY_CLIENT_ID,
				grant_type: 'authorization_code',
				code,
				redirect_uri: redirectUri(),
				code_verifier: verifier
			})
		},
		'Spotify'
	);
	const json = await readJson<{ refresh_token?: string }>(res, 'Spotify');
	if (!json.refresh_token) throw new ApiError('Spotify sent no refresh token', res.status);
	return json.refresh_token;
}
