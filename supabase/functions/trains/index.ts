import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

// Zwolle's station code in the NS api
const STATION = "ZL";
const NS_BASE = "https://gateway.apiportal.ns.nl/reisinformatie-api/api/v2";
// how many trains to ask for in each direction
const MAX_JOURNEYS = 10;
// answers are kept this long and reused, so many visitors still only cost the NS api one request per minute
const CACHE_SECONDS = 60;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

const reply = (body: unknown, status: number) =>
  Response.json(body, { status, headers: corsHeaders });

// the last answer we got from NS, and when
let cache: { at: number; body: unknown } | null = null;

// NS writes times like "2026-12-08T16:37:00+0100" (no colon in the offset), which not every browser can read. this turns it into a standard UTC time string.
const toIso = (nsTime: string) =>
  new Date(nsTime.replace(/([+-]\d{2})(\d{2})$/, "$1:$2")).toISOString();

// minutes the train is late (0 when on time)
const delayMinutes = (planned: string, actual: string) =>
  Math.max(0, Math.round((Date.parse(toIso(actual)) - Date.parse(toIso(planned))) / 60000));

// ask the NS api for the departures or arrivals of Zwolle. the key stays here on the server and is sent in a header.
async function fetchNs(kind: "departures" | "arrivals", key: string) {
  const url = `${NS_BASE}/${kind}?station=${STATION}&maxJourneys=${MAX_JOURNEYS}`;
  const res = await fetch(url, { headers: { "Ocp-Apim-Subscription-Key": key } });
  if (!res.ok) throw new Error(`NS answered ${res.status}`);
  const json = await res.json();
  return (json?.payload?.[kind] ?? []) as Record<string, any>[];
}

// keep only what the site shows, instead of passing on everything NS sends
function simplify(train: Record<string, any>) {
  const planned = train.plannedDateTime as string;
  const actual = (train.actualDateTime ?? planned) as string;
  const plannedTrack = train.plannedTrack as string | undefined;
  const actualTrack = (train.actualTrack ?? plannedTrack) as string | undefined;
  return {
    planned: toIso(planned),
    actual: toIso(actual),
    delay: delayMinutes(planned, actual),
    track: actualTrack ?? null,
    trackChanged: !!plannedTrack && !!actualTrack && plannedTrack !== actualTrack,
    type: (train.product?.shortCategoryName ?? train.product?.longCategoryName ?? "") as string,
    cancelled: !!train.cancelled,
    messages: ((train.messages ?? []) as { message: string }[]).map((m) => m.message),
  };
}

const handler = withSupabase({ auth: ["publishable"] }, async () => {
  // 1. reuse the last answer when it is still fresh
  if (cache && Date.now() - cache.at < CACHE_SECONDS * 1000) {
    return reply(cache.body, 200);
  }

  // 2. the NS key is a secret of this function (set in the supabase dashboard, never in the site)
  const key = Deno.env.get("NS_API_KEY");
  if (!key) return reply({ error: "NS_API_KEY is not set" }, 503);

  // 3. ask NS for both lists at the same time
  try {
    const [departures, arrivals] = await Promise.all([
      fetchNs("departures", key),
      fetchNs("arrivals", key),
    ]);
    const body = {
      updatedAt: new Date().toISOString(),
      departures: departures.map((d) => ({ ...simplify(d), to: d.direction as string })),
      arrivals: arrivals.map((a) => ({ ...simplify(a), from: a.origin as string })),
    };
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
