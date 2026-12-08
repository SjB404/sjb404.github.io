import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';

//redirect to /send
export function load() {
	redirect(307, resolve('/send'));
}
