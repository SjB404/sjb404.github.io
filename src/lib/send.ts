import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '$app/env/public';
import { request, ApiError } from '#lib/api.js';

// one line of the drawing: the color and width it was drawn with, and the spots (x, y on the 1024 x 1024 drawing) the mouse or finger went through.
export type Stroke = { color: string; width: number; points: [number, number][] };

// the database refuses drawings over 1.1 MB, but it measures them in its own format (jsonb), which adds a space after every comma and colon, about 20% bigger than what we send. so we stop at 1 MB here, instead of sending something that will be turned down.
const MAX_BYTES = 1_000_000;

// the edge function wants an id for this browser (a uuid) so it can limit how often one person sends. we make one the first time and keep it in localStorage so it stays the same on later visits.
function getBrowserId(): string {
	let id = localStorage.getItem('browserId');
	if (!id) {
		id = crypto.randomUUID();
		localStorage.setItem('browserId', id);
	}
	return id;
}

// send the drawing to the send-drawing edge function. the function checks it, applies the 30 second cooldown and saves it in the drawings table (it answers 201 when saved, 429 when you are sending too fast). throws an ApiError when it was not saved, so the caller can read the status.
export async function sendDrawing(strokes: Stroke[]): Promise<void> {
	if (strokes.length === 0) throw new ApiError('Draw something first', 0);

	const body = JSON.stringify({ drawing: strokes, browserId: getBrowserId() });
	if (body.length > MAX_BYTES) throw new ApiError('Drawing too big', 413);

	await request(
		`${SUPABASE_URL}/functions/v1/send-drawing`,
		{
			method: 'POST',
			headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY },
			body
		},
		'the drawing service'
	);
}
