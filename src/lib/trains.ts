import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '$app/env/public';
import { request, readJson } from '#lib/api.js';

// the parts of a train that departures and arrivals have in common. planned is the timetable time, actual is the real expected time (both as UTC time strings), delay is the minutes late.
type Train = {
	planned: string;
	actual: string;
	delay: number;
	track: string | null;
	trackChanged: boolean;
	type: string;
	cancelled: boolean;
	messages: string[];
};

export type Departure = Train & { to: string };
export type Arrival = Train & { from: string };
export type Trains = { updatedAt: string; departures: Departure[]; arrivals: Arrival[] };

// ask the trains edge function for the departures and arrivals of Zwolle. the NS key never reaches the site, only the function has it. throws an ApiError when something goes wrong.
export async function fetchTrains(): Promise<Trains> {
	const res = await request(
		`${SUPABASE_URL}/functions/v1/trains`,
		{ headers: { apikey: SUPABASE_PUBLISHABLE_KEY } },
		'the trains service'
	);
	return readJson<Trains>(res, 'the trains service');
}

// a time string as hours:minutes in Dutch time, for example "16:37".
export function formatTime(iso: string): string {
	return new Date(iso).toLocaleTimeString('nl-NL', {
		hour: '2-digit',
		minute: '2-digit',
		timeZone: 'Europe/Amsterdam'
	});
}
