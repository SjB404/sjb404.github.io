import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '$app/env/public';
import type { Stroke } from '#lib/send.js';

// one row of the drawings table: a number, when it was saved, and the strokes (the same list the send button posts).
export type DrawingRow = { id: number; created_at: string; drawing: Stroke[] };

// the one supabase connection for the whole site. it uses the publishable key, so it can only read what the database rules (RLS) allow: reading drawings and messages. writing goes through the edge functions.
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
