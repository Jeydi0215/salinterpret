
// Supabase Edge Function: lets only Firebase admins upload, edit or delete media.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5';

const PROJECT_ID = Deno.env.get('FIREBASE_PROJECT_ID')!;
const BUCKET = Deno.env.get('VIDEO_BUCKET') ?? 'videos';
const ALLOWED_FOLDERS = ['easy', 'courses']; // top-level folders inside the bucket

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

async function verifyAdmin(idToken: string): Promise<string | null> {
  const { payload } = await jwtVerify(idToken, JWKS, {
    issuer: `https://securetoken.google.com/${PROJECT_ID}`,
    audience: PROJECT_ID,
  });
  const uid = payload.sub as string;

  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/salinterpret/${uid}`,
    { headers: { Authorization: `Bearer ${idToken}` } },
  );
  if (!res.ok) return null;
  const doc = await res.json();
  const f = doc.fields ?? {};
  const roles: string[] = f.roles?.arrayValue?.values?.map((v: { stringValue: string }) => v.stringValue) ?? [];
  const isAdmin =
    f.isAdmin?.booleanValue === true ||
    f.isAdmin?.stringValue === 'true' ||
    f.role?.stringValue === 'admin' ||
    roles.includes('admin');
  return isAdmin ? uid : null;
}

const validPath = (path: unknown): path is string =>
  typeof path === 'string' &&
  !path.includes('..') &&
  ALLOWED_FOLDERS.some((f) => path.startsWith(`${f}/`));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const idToken = req.headers.get('Authorization')?.replace('Bearer ', '');
  if (!idToken) return json({ error: 'Missing token' }, 401);

  try {
    const uid = await verifyAdmin(idToken);
    if (!uid) return json({ error: 'Admins only' }, 403);

    const { action, path, meta } = await req.json();
    if (!validPath(path)) return json({ error: 'Invalid path' }, 400);

    if (action === 'upload-url') {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error) return json({ error: error.message }, 400);
      return json({ token: data.token, path: data.path });
    }

    if (action === 'save-meta') {
      const m = meta ?? {};
      const row = {
        path,
        title: String(m.title ?? '').trim().slice(0, 200) || path.split('/').pop(),
        tags: Array.isArray(m.tags) ? m.tags.map((t: unknown) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 20) : [],
        category: m.category ? String(m.category).slice(0, 60) : null,
        location: m.location ? String(m.location).slice(0, 20) : null,
      };
      const { error } = await supabase.from('media').upsert(row);
      if (error) return json({ error: `Saving details failed: ${error.message}` }, 400);
      return json({ ok: true });
    }

    if (action === 'delete') {
      const { error } = await supabase.storage.from(BUCKET).remove([path]);
      if (error) return json({ error: error.message }, 400);
      const { error: rowError } = await supabase.from('media').delete().eq('path', path);
      if (rowError) console.warn('Could not delete media row:', rowError.message);
      return json({ ok: true });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (err) {
    console.error(err);
    return json({ error: 'Invalid or expired token' }, 401);
  }
});
