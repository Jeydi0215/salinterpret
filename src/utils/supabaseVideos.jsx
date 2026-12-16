// Videos live in a public Supabase bucket. No Firestore needed for the list:
// we read it straight from the bucket. Firebase is only used to log in.
import { createClient } from '@supabase/supabase-js';
import { firebaseAuth } from './firebase-config';

// Fill these in (the public/anon key is safe to expose).
const SUPABASE_URL = 'https://veennxmrqqltnrbhzjck.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZlZW5ueG1ycXFsdG5yYmh6amNrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczOTc0NTEsImV4cCI6MjExMjk3MzQ1MX0.FmOwR3sbImqOcwqvTKg42o1QLWZtWnfjY1WSVu4MbRY';
const BUCKET = 'salinterpret';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const FN_URL = `${SUPABASE_URL}/functions/v1/video-admin`;

// "1712345678-my_video.mp4" -> "my video"
const toTitle = (fileName) =>
  fileName
    .replace(/\.[^.]+$/, '')
    .replace(/^\d{10,}-/, '')
    .replace(/_/g, ' ');

async function callAdmin(action, path) {
  const idToken = await firebaseAuth.currentUser.getIdToken();
  const res = await fetch(FN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ action, path }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

/** Lists a folder of the bucket. folder is 'easy' (videos) or 'courses' (course images). */
export async function listMedia(folder) {
  const { data, error } = await supabase.storage.from(BUCKET).list(folder, {
    limit: 100,
    sortBy: { column: 'created_at', order: 'desc' },
  });
  if (error) throw error;

  return (data || [])
    .filter((f) => f.id && f.name !== '.emptyFolderPlaceholder') // skip folder placeholders
    .map((f) => {
      const path = `${folder}/${f.name}`;
      return {
        id: path,
        url: supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl,
        title: toTitle(f.name),
        timestamp: f.created_at,
        size: f.metadata?.size ?? 0,
        type: f.metadata?.mimetype ?? '',
        path,
      };
    });
}

/** Admin only. The title you pass becomes part of the file name. */
export async function uploadMedia({ file, folder, title }) {
  const base = (title || file.name.replace(/\.[^.]+$/, '')).replace(/[^\w-]+/g, '_');
  const ext = (file.name.match(/\.[^.]+$/) || [''])[0];
  const path = `${folder}/${Date.now()}-${base}${ext}`;

  const { token } = await callAdmin('upload-url', path);
  const { error } = await supabase.storage
    .from(BUCKET)
    .uploadToSignedUrl(path, token, file, { contentType: file.type });
  if (error) throw error;
}

/** Admin only. Pass an item from listMedia. */
export async function deleteMedia(item) {
  await callAdmin('delete', item.path);
}