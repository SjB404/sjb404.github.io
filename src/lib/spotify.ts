import { SPOTIFY_CLIENT_ID } from '$app/env/public';
import { request, readJson, ApiError } from '#lib/api.js';

// the Spotify Web API, using the Authorization Code flow with PKCE (https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow). PKCE needs no client secret, so everything runs in the browser and the site can stay static.

const AUTH_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const PLAYER_URL = 'https://api.spotify.com/v1/me/player/currently-playing';
// the only permission we ask for: read what is playing right now.
const SCOPE = 'user-read-currently-playing';

// keys in localStorage and sessionStorage
const TOKEN_KEY = 'spotifyTokens';
const VERIFIER_KEY = 'spotifyVerifier';
const STATE_KEY = 'spotifyState';

// the tokens we keep. expiresAt is a time in milliseconds (Date.now() style).
type Tokens = { access: string; refresh: string; expiresAt: number };

// the parts of Spotify's currently-playing answer we read. item is null for things with no track (podcasts, ads).
type PlayerResponse = {
	is_playing: boolean;
	progress_ms: number | null;
	item: {
		name: string;
		duration_ms: number;
		artists: { name: string }[];
		album: { name: string; images: { url: string; width: number }[] };
	} | null;
};

// what the widget shows about the track that is playing.
export type Track = {
	playing: boolean;
	title: string;
	artists: string;
	album: string;
	image: string | null;
	progress: number;
	duration: number;
};

// true when the site was built with a Spotify client id. without it the widget says so instead of trying to log in.
export function isConfigured(): boolean {
	return SPOTIFY_CLIENT_ID.length > 0;
}

// true when this browser has tokens saved.
export function isLoggedIn(): boolean {
	return localStorage.getItem(TOKEN_KEY) !== null;
}

// turn bytes into text in the url-safe base64 style that PKCE needs (no +, /, or = signs).
function base64Url(bytes: Uint8Array): string {
	let text = '';
	for (const b of bytes) text += String.fromCharCode(b);
	return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// the callback url: Spotify sends the user back here after they say yes. it must match the redirect uri set in the Spotify developer dashboard.
function redirectUri(): string {
	return `${window.location.origin}${window.location.pathname}`;
}

// start the login: make a secret verifier, send its hash (the challenge) to Spotify, then send the browser to Spotify's login page.
export async function startLogin(): Promise<void> {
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

// save the tokens Spotify gave us. when Spotify does not send a new refresh token, the old one is kept.
function saveTokens(
	json: { access_token: string; expires_in: number; refresh_token?: string },
	oldRefresh = ''
): void {
	const tokens: Tokens = {
		access: json.access_token,
		refresh: json.refresh_token ?? oldRefresh,
		// one minute early, so we refresh before the token actually runs out
		expiresAt: Date.now() + json.expires_in * 1000 - 60_000
	};
	localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
}

// the callback: Spotify sent the user back with ?code=... and ?state=... . check the state matches what we sent, then swap the code for tokens. throws an ApiError when the login could not be finished.
export async function finishLogin(code: string, state: string): Promise<void> {
	const verifier = sessionStorage.getItem(VERIFIER_KEY);
	const expectedState = sessionStorage.getItem(STATE_KEY);
	sessionStorage.removeItem(VERIFIER_KEY);
	sessionStorage.removeItem(STATE_KEY);
	// no verifier or a different state means this answer was not for our request, so we refuse it
	if (!verifier || state !== expectedState)
		throw new ApiError('Spotify login did not match, try connecting again', 0);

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
	saveTokens(await readJson(res, 'Spotify'));
}

// forget the tokens on this browser
export function logout(): void {
	localStorage.removeItem(TOKEN_KEY);
}

// get a token that works right now. when the saved one is old, trade the refresh token for a new one. throws an ApiError when there is no login or it cannot be renewed.
async function getAccessToken(): Promise<string> {
	const raw = localStorage.getItem(TOKEN_KEY);
	if (!raw) throw new ApiError('Not connected to Spotify', 401);

	let tokens: Tokens;
	try {
		tokens = JSON.parse(raw) as Tokens;
	} catch {
		// the saved login is damaged, so throw it away and ask the user to connect again
		logout();
		throw new ApiError('Spotify login was damaged, connect again', 401);
	}
	if (Date.now() < tokens.expiresAt) return tokens.access;

	let res: Response;
	try {
		res = await request(
			TOKEN_URL,
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					client_id: SPOTIFY_CLIENT_ID,
					grant_type: 'refresh_token',
					refresh_token: tokens.refresh
				})
			},
			'Spotify'
		);
	} catch (err) {
		// a 400 or 401 here means Spotify refused the refresh (for example the user removed the app), so the saved login is no good anymore
		if (err instanceof ApiError && (err.status === 400 || err.status === 401)) logout();
		throw err;
	}
	const json = await readJson<{ access_token: string; expires_in: number; refresh_token?: string }>(
		res,
		'Spotify'
	);
	saveTokens(json, tokens.refresh);
	return json.access_token;
}

// ask Spotify what is playing right now. returns null when nothing is playing (204, or a non-track item such as a podcast). throws an ApiError when it fails. a 401 means the login is gone, so we forget it.
export async function fetchNowPlaying(): Promise<Track | null> {
	const token = await getAccessToken();

	let res: Response;
	try {
		res = await request(PLAYER_URL, { headers: { Authorization: `Bearer ${token}` } }, 'Spotify');
	} catch (err) {
		if (err instanceof ApiError && err.status === 401) logout();
		throw err;
	}
	// 204 means Spotify has nothing playing, so this is not an error
	if (res.status === 204) return null;

	const json = await readJson<PlayerResponse>(res, 'Spotify');
	// podcasts and other non-track items come with no item we can show, so they count as nothing playing
	const item = json.item;
	if (!item) return null;

	// album images come biggest first. take the one nearest 300px, or the first one if none is that small
	const images: { url: string; width: number }[] = item.album?.images ?? [];
	const image = (images.find((i) => i.width <= 300) ?? images[0])?.url ?? null;

	return {
		playing: json.is_playing,
		title: item.name,
		artists: (item.artists as { name: string }[]).map((a) => a.name).join(', '),
		album: item.album?.name ?? '',
		image,
		progress: json.progress_ms ?? 0,
		duration: item.duration_ms
	};
}
