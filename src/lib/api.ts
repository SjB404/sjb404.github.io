// one error type for every request to the outside world (the edge functions, Open-Meteo, Spotify). the helpers below throw it, and the components catch it and show the message in their card, so one failed request never takes the whole page down.
export class ApiError extends Error {
	// the http status the server answered with. 0 means we never got an answer at all.
	status: number;

	constructor(message: string, status: number) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
	}
}

// send a request. throws an ApiError when we cannot reach the server or it answers with an error status. label names the service in the message, for example "the trains service".
export async function request(
	url: string,
	init: RequestInit | undefined,
	label: string
): Promise<Response> {
	let res: Response;
	try {
		res = await fetch(url, init);
	} catch {
		throw new ApiError(`Could not reach ${label}`, 0);
	}
	if (!res.ok) throw new ApiError(`${label} answered with an error (${res.status})`, res.status);
	return res;
}

// read the body as json. throws an ApiError when the body is not valid json, so a broken answer shows a note instead of an error on the page.
export async function readJson<T>(res: Response, label: string): Promise<T> {
	try {
		return (await res.json()) as T;
	} catch {
		throw new ApiError(`${label} sent an answer we could not read`, res.status);
	}
}

// the text to show for any error. our own errors show their message, anything unexpected gets a plain fallback.
export function errorMessage(err: unknown): string {
	return err instanceof ApiError ? err.message : 'Something went wrong';
}
