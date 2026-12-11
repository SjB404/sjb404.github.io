import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '$app/env/public';
import { request, readJson } from '#lib/api.js';

// what is playing on the owner's Spotify. the spotify edge function holds the owner's login and asks Spotify, so visitors never log in and never see a token.

// the track that is playing. progress and duration are in milliseconds, url opens the track on Spotify.
export type Track = {
	playing: boolean;
	title: string;
	artists: string;
	album: string;
	image: string | null;
	url: string | null;
	progress: number;
	duration: number;
};

// the answer from the edge function. nowPlaying is null when nothing is playing.
export type NowPlaying = { updatedAt: string; nowPlaying: Track | null };

// ask the spotify edge function what is playing. throws an ApiError when something goes wrong.
export async function fetchNowPlaying(): Promise<NowPlaying> {
	const res = await request(
		`${SUPABASE_URL}/functions/v1/spotify`,
		{ headers: { apikey: SUPABASE_PUBLISHABLE_KEY } },
		'the Spotify service'
	);
	return readJson<NowPlaying>(res, 'the Spotify service');
}
