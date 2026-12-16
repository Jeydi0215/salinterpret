// Supabase Edge Function: lets only Firebase admins upload or delete videos.
// Flow: browser sends its Firebase ID token -> we verify it -> we check the
// user's roles in Firestore (salinterpret/{uid}) -> we sign an upload URL.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5';

const PROJECT_ID = Deno.env.get('FIREBASE_PROJECT_ID')!;
const BUCKET = Deno.env.get('VIDEO_BUCKET') ?? 'videos';
const ALLOWED_FOLDERS = ['easy', 'courses'];

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

const cors = {
  'Access-Control-Allow-Origin': '*', // tighten to your site's URL when you deploy
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

async function verifyAdmin(idToken: string): Promise<string | null> {
  const { payload } = await jwtVerify(idToken, JWKS, {
    issuer: `https://securetoken.google.com/${PROJECT_ID}`,
    audience: PROJECT_ID,
  });
  const uid = payload.sub as string;

  // Read the user's own doc with their token, so your Firestore rules still apply.
  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/salinterpret/${uid}`,
    { headers: { Authorization: `Bearer ${idToken}` } },
  );
  if (!res.ok) return null;
  const doc = await res.json();
  const roles: string[] = doc.fields?.roles?.arrayValue?.values?.map((v: { stringValue: string }) => v.stringValue) ?? [];
  return roles.includes('admin') ? uid : null;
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

    const { action, path } = await req.json();
    if (!validPath(path)) return json({ error: 'Invalid path' }, 400);

    if (action === 'upload-url') {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error) return json({ error: error.message }, 400);
      return json({ token: data.token, path: data.path });
    }

    if (action === 'delete') {
      const { error } = await supabase.storage.from(BUCKET).remove([path]);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (err) {
    console.error(err);
    return json({ error: 'Invalid or expired token' }, 401);
  }
});