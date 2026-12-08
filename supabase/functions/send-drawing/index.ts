import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";
import { isIP } from "node:net";

const COOLDOWN_SECONDS = 30;
// the drawings table refuses anything over 1100000 characters, measured in postgres' jsonb text format (see jsonbSize below)
const MAX_DRAWING_SIZE = 1_100_000;
// stop reading absurdly big requests before even parsing them
const MAX_BODY_LENGTH = 1_200_000;
const CANVAS_SIZE = 1024;
const MIN_WIDTH = 1;
const MAX_WIDTH = 30;
const COLOR_RE = /^#[0-9a-f]{6}$/i;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const reply = (body: unknown, status: number) =>
  Response.json(body, { status, headers: corsHeaders });

// how many characters postgres counts for this value. jsonb prints ", " and ": " with a space, so it is longer than JSON.stringify. the table check is on that text, so we measure the same way to refuse too-big drawings here instead of failing on the insert.
function jsonbSize(value: unknown): number {
  const text = (v: unknown): string => {
    if (Array.isArray(v)) return "[" + v.map(text).join(", ") + "]";
    if (v !== null && typeof v === "object") {
      return "{" + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ": " + text(x)).join(", ") + "}";
    }
    return JSON.stringify(v);
  };
  return new TextEncoder().encode(text(value)).length;
}

// returns an error text when the drawing is not valid, or null when it is fine.
// the drawing is a list of strokes: [{ color: "#rrggbb", width: 1-30, points: [[x, y], ...] }, ...]
function checkDrawing(drawing: unknown): string | null {
  if (!Array.isArray(drawing) || drawing.length === 0) return "Drawing must have at least one stroke";
  for (const stroke of drawing) {
    if (stroke === null || typeof stroke !== "object") return "Invalid stroke";
    const { color, width, points } = stroke as Record<string, unknown>;
    if (typeof color !== "string" || !COLOR_RE.test(color)) return "Invalid color";
    if (typeof width !== "number" || !Number.isFinite(width) || width < MIN_WIDTH || width > MAX_WIDTH) {
      return "Invalid width";
    }
    if (!Array.isArray(points) || points.length === 0) return "Stroke has no points";
    for (const point of points) {
      if (!Array.isArray(point) || point.length !== 2) return "Invalid point";
      for (const n of point) {
        if (typeof n !== "number" || !Number.isFinite(n) || n < 0 || n > CANVAS_SIZE) return "Point out of range";
      }
    }
  }
  return null;
}

const handler = withSupabase({ auth: ["publishable"] }, async (req, ctx) => {
  // 1. read the body
  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_LENGTH) return reply({ error: "Drawing too big" }, 413);
    body = JSON.parse(text);
  } catch {
    return reply({ error: "Invalid JSON" }, 400);
  }
  const { drawing, browserId } = (body ?? {}) as Record<string, unknown>;

  // 2. check the drawing, the browser id and the ip
  const problem = checkDrawing(drawing);
  if (problem) return reply({ error: problem }, 400);
  if (jsonbSize(drawing) > MAX_DRAWING_SIZE) return reply({ error: "Drawing too big" }, 413);
  if (typeof browserId !== "string" || !UUID_RE.test(browserId)) {
    return reply({ error: "Invalid browser ID" }, 400);
  }

  const ip = req.headers.get("cf-connecting-ip")?.trim();
  if (!ip || isIP(ip) === 0) {
    return reply({ error: "Could not determine IP" }, 500);
  }

  const db = ctx.supabaseAdmin;

  // 3. cooldown: anything from this IP or browser ID in the last 30 s? (messages and drawings share send_log, so sending one blocks the other for 30 s)
  const cooldownStart = new Date(Date.now() - COOLDOWN_SECONDS * 1000).toISOString();
  const { data: recent, error: cooldownError } = await db
    .from("send_log")
    .select("id")
    .or(`ip.eq."${ip}",browser_id.eq.${browserId}`)
    .gte("created_at", cooldownStart)
    .limit(1);
  if (cooldownError) return reply({ error: cooldownError.message }, 500);
  if (recent.length > 0) return reply({ error: "Slow down" }, 429);

  // 4. log the send first, then save the drawing (no duplicate check, two drawings are never really the same)
  const { error: logError } = await db
    .from("send_log")
    .insert({ ip, browser_id: browserId });
  if (logError) return reply({ error: logError.message }, 500);

  const { error: insertError } = await db
    .from("drawings")
    .insert({ drawing });
  if (insertError) return reply({ error: insertError.message }, 500);

  // 5. return ok
  return reply({ ok: true }, 201);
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
