import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

// the Spotify app's client id. public by design (the site's setup page uses it too), so it is fine to have it here.
const CLIENT_ID = "24d567114222491c9d205487b0295df1";
const TOKEN_URL = "https://accounts.spotify.com/api/token";
const NOW_PLAYING_URL = "https://api.spotify.com/v1/me/player/currently-playing";
// answers are kept this long and reused, so many visitors still only cost Spotify a few requests a minute
const CACHE_SECONDS = 15;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

const reply = (body: unknown, status: number) =>
  Response.json(body, { status, headers: corsHeaders });

// the last answer we sent, and when
let cache: { at: number; body: unknown } | null = null;
// the current access token. it lasts an hour, so it is kept in memory and only renewed when it runs out.
let access: { token: string; expiresAt: number } | null = null;

// get a working access token for the owner's account.
// the first refresh token comes from the SPOTIFY_REFRESH_TOKEN secret (made once on the site's /spotify-setup page). Spotify may hand out a new refresh token on every renewal and stop accepting the old one, so the newest one is saved in the spotify_tokens table. seed remembers which secret that saved token came from: when you put a new secret in, it is used instead of the saved one.
// deno-lint-ignore no-explicit-any
async function getAccessToken(db: any): Promise<string> {
  if (access && Date.now() < access.expiresAt) return access.token;

  const seed = Deno.env.get("SPOTIFY_REFRESH_TOKEN");
  if (!seed) throw new Error("SPOTIFY_REFRESH_TOKEN is not set");

  const { data: row, error: readError } = await db
    .from("spotify_tokens")
    .select("refresh_token, seed")
    .eq("id", 1)
    .maybeSingle();
  if (readError) throw new Error("Could not read the saved token");
  const refreshToken = row && row.seed === seed ? row.refresh_token : seed;

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: CLIENT_ID,
    }),
  });
  if (!res.ok) throw new Error(`Spotify refused the token renewal (${res.status})`);
  const json = await res.json();

  // one minute early, so we renew before it actually runs out
  access = { token: json.access_token, expiresAt: Date.now() + (json.expires_in - 60) * 1000 };

  const { error: saveError } = await db.from("spotify_tokens").upsert({
    id: 1,
    refresh_token: json.refresh_token ?? refreshToken,
    seed,
    updated_at: new Date().toISOString(),
  });
  if (saveError) throw new Error("Could not save the new token");

  return access.token;
}

// album images come biggest first. take the one nearest 300px, or the first one if none is that small
const pickImage = (images: { url: string; width: number }[] = []) =>
  (images.find((i) => i.width <= 300) ?? images[0])?.url ?? null;

const handler = withSupabase({ auth: ["publishable"] }, async (_req, ctx) => {
  // 1. reuse the last answer when it is still fresh
  if (cache && Date.now() - cache.at < CACHE_SECONDS * 1000) {
    return reply(cache.body, 200);
  }

  try {
    // 2. ask Spotify what the owner is playing right now
    const token = await getAccessToken(ctx.supabaseAdmin);
    const res = await fetch(NOW_PLAYING_URL, { headers: { Authorization: `Bearer ${token}` } });
    // the access token stopped working early, so forget it. the next request gets a new one
    if (res.status === 401) {
      access = null;
      throw new Error("Spotify token stopped working");
    }
    if (!res.ok) throw new Error(`Spotify answered ${res.status}`);

    // 3. 204 (or an empty body) means nothing is playing. podcasts and ads have no track to show, so they count as nothing playing too
    const text = res.status === 204 ? "" : await res.text();
    const now = text ? JSON.parse(text) : null;
    const item = now?.item && now.currently_playing_type === "track" ? now.item : null;
    const nowPlaying = item
      ? {
        playing: !!now.is_playing,
        title: item.name as string,
        artists: ((item.artists ?? []) as { name: string }[]).map((a) => a.name).join(", "),
        album: (item.album?.name ?? "") as string,
        image: pickImage(item.album?.images),
        url: (item.external_urls?.spotify ?? null) as string | null,
        progress: (now.progress_ms ?? 0) as number,
        duration: item.duration_ms as number,
      }
      : null;

    const body = { updatedAt: new Date().toISOString(), nowPlaying };
    cache = { at: Date.now(), body };
    return reply(body, 200);
  } catch (error) {
    // keep serving the old answer if we have one, even if it is a bit stale
    if (cache) return reply(cache.body, 200);
    return reply({ error: (error as Error).message }, 502);
  }
});

export default {
  fetch: async (req: Request) => {
    // answer the browser's pre-check before the key check
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders });
    }
    // add CORS headers to every response, including withSupabase's own refusals
    const res = await handler(req);
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(corsHeaders)) out.headers.set(k, v);
    return out;
  },
};
