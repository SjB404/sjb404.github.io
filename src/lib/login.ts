import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '$app/env/public';

import { ApiError, readJson } from '#lib/api.js';

// the key in localStorage where the session token is kept
const TOKEN_KEY = 'loginToken';

const LOGIN_URL = `${SUPABASE_URL}/functions/v1/login`;

// send a json body to the login edge function. returns null when we could not reach it at all.
async function post(body: Record<string, unknown>): Promise<Response | null> {
	try {
		return await fetch(LOGIN_URL, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY },
			body: JSON.stringify(body)
		});
	} catch {
		return null;
	}
}

// try a password. on success the session token is saved in localStorage. the password itself is never stored. throws an ApiError when it fails. 401 covers both "wrong password" and "banned", because the server answers both the same way on purpose.
export async function login(password: string): Promise<void> {
	const res = await post({ password });
	if (!res) throw new ApiError('Could not reach the login service', 0);
	if (res.status === 401) throw new ApiError('Incorrect password', 401);
	if (!res.ok)
		throw new ApiError(`The login service answered with an error (${res.status})`, res.status);

	const { token } = await readJson<{ token: string }>(res, 'The login service');
	localStorage.setItem(TOKEN_KEY, token);
}

// forget the session on this browser
export function logout() {
	localStorage.removeItem(TOKEN_KEY);
}

// ask the server if the saved token is still good. the server, not the browser, decides this.
export async function isLoggedIn(): Promise<boolean> {
	const token = localStorage.getItem(TOKEN_KEY);
	if (!token) return false;

	const res = await post({ action: 'check', token });
	if (res?.ok) return true;
	// the server said the token is no good (expired or fake), so throw it away
	if (res?.status === 401) logout();
	return false;
}
