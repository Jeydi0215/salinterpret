// Files live in a public Supabase bucket. Title, tags and category live in a small
// Supabase table called "media". Firebase is only used to log in.
// Custom thumbnails are stored in the bucket next to the video as "<video-name>.thumb.<ext>"
// (no new table column needed). They are matched to their video by name and hidden from the list.
// Step-by-step descriptions work the same way: "<video-name>.desc.txt" holds the text.
import { createClient } from '@supabase/supabase-js';
import { firebaseAuth } from './firebase-config';

const SUPABASE_URL = 'https://veennxmrqqltnrbhzjck.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZlZW5ueG1ycXFsdG5yYmh6amNrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczOTc0NTEsImV4cCI6MjExMjk3MzQ1MX0.FmOwR3sbImqOcwqvTKg42o1QLWZtWnfjY1WSVu4MbRY';
const BUCKET = 'salinterpret';

// The app asks for 'easy' (main videos) or 'courses'. These are the real folder
// names inside the bucket. Change the right-hand side if your folders are named differently.
const FOLDER_MAP = { easy: 'easy', courses: 'courses' };
const realFolder = (f) => FOLDER_MAP[f] || f;

/** Supabase Free plan limit per file. */
export const MAX_UPLOAD_MB = 50;

/** Course categories (shared by the upload and edit popups). */
export const CATEGORIES = [
  { value: 'alphabets', label: 'Alphabets' },
  { value: 'common_words', label: 'Common Words' },
  { value: 'Common Phrases', label: 'Common Phrases' },
];

/** "hello, greeting , " -> ['hello', 'greeting'] */
export const parseTags = (text) =>
  (text || '').split(',').map((t) => t.trim()).filter(Boolean);

// Exported so other pages (Quiz, AdminQuiz) can reuse the same client.
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const FN_URL = `${SUPABASE_URL}/functions/v1/video-admin`;

// "1712345678-my_video.mp4" -> "my video"
const toTitle = (fileName) =>
  fileName
    .replace(/\.[^.]+$/, '')
    .replace(/^\d{10,}-/, '')
    .replace(/_/g, ' ');

const safe = (text) => text.replace(/[^\w-]+/g, '_');

// Thumbnail naming: "<stem>.thumb.<ext>" sits next to "<stem>.<video ext>"
const THUMB_RE = /\.thumb\.[^.]+$/;
const DESC_RE = /\.desc\.txt$/;
const isThumbFile = (name) => THUMB_RE.test(name);
const isDescFile = (name) => DESC_RE.test(name);
const thumbStem = (name) => name.replace(THUMB_RE, '');
const descStem = (name) => name.replace(DESC_RE, '');
const makeDescFile = (text) => new File([text], 'description.txt', { type: 'text/plain' });
const fileStem = (name) => name.replace(/\.[^.]+$/, '');
const dirOf = (path) => path.slice(0, path.lastIndexOf('/'));
const nameOf = (path) => path.slice(path.lastIndexOf('/') + 1);
const extOf = (name) => (name.match(/\.[^.]+$/) || [''])[0];

async function callAdmin(action, path, meta) {
  const idToken = await firebaseAuth.currentUser.getIdToken();
  const res = await fetch(FN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ action, path, meta }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// Upload one file to the bucket through a signed upload URL (admin only)
async function putFile(path, file) {
  const { token } = await callAdmin('upload-url', path);
  const { error } = await supabase.storage
    .from(BUCKET)
    .uploadToSignedUrl(path, token, file, { contentType: file.type });
  if (error) throw error;
}

async function listFolder(prefix) {
  const { data, error } = await supabase.storage.from(BUCKET).list(prefix, {
    limit: 100,
    sortBy: { column: 'created_at', order: 'desc' },
  });
  if (error) throw error;
  return data || [];
}

const isFile = (f) => f.id && f.name !== '.emptyFolderPlaceholder';

/**
 * Lists a folder of the bucket: 'easy' (videos) or 'courses' (course media),
 * and merges in the title, tags and category saved in the "media" table,
 * plus the custom thumbnail (thumbnailUrl / thumbPath) when one was uploaded.
 */
export async function listMedia(folder) {
  const root = realFolder(folder);
  const top = await listFolder(root);

  const files = top.filter(isFile).map((f) => ({ ...f, prefix: root, category: '' }));

  const subfolders = top.filter((f) => !f.id);
  const nested = await Promise.all(
    subfolders.map(async (sf) => {
      const prefix = `${root}/${sf.name}`;
      const inner = await listFolder(prefix);
      return inner.filter(isFile).map((f) => ({ ...f, prefix, category: sf.name }));
    })
  );

  const everything = [...files, ...nested.flat()];

  // Custom thumbnails, keyed by "<folder>/<video stem>"
  const thumbs = {};
  everything.filter((f) => isThumbFile(f.name)).forEach((f) => {
    thumbs[`${f.prefix}/${thumbStem(f.name)}`] = f;
  });

  // Step-by-step descriptions, keyed the same way
  const descs = {};
  everything.filter((f) => isDescFile(f.name)).forEach((f) => {
    descs[`${f.prefix}/${descStem(f.name)}`] = f;
  });

  // Saved details (best effort: if the table doesn't exist yet we just skip them)
  const details = {};
  const { data: rows, error: rowsError } = await supabase
    .from('media')
    .select('path,title,tags,category,location')
    .like('path', `${root}/%`)
    .limit(1000);
  if (rowsError) console.warn('Could not load media details:', rowsError.message);
  (rows || []).forEach((r) => { details[r.path] = r; });

  return everything
    .filter((f) => !isThumbFile(f.name) && !isDescFile(f.name))
    .map((f) => {
      const path = `${f.prefix}/${f.name}`;
      const d = details[path];
      const thumb = thumbs[`${f.prefix}/${fileStem(f.name)}`];
      const thumbPath = thumb ? `${thumb.prefix}/${thumb.name}` : null;
      const desc = descs[`${f.prefix}/${fileStem(f.name)}`];
      const descPath = desc ? `${desc.prefix}/${desc.name}` : null;
      return {
        id: path,
        url: supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl,
        title: d?.title || toTitle(f.name),
        tags: d?.tags || [],
        category: d?.category || f.category,
        timestamp: f.created_at,
        size: f.metadata?.size ?? 0,
        type: f.metadata?.mimetype ?? '',
        path,
        thumbPath,
        // ?v= makes the browser reload the image after the thumbnail is replaced
        thumbnailUrl: thumbPath
          ? `${supabase.storage.from(BUCKET).getPublicUrl(thumbPath).data.publicUrl}?v=${encodeURIComponent(thumb.updated_at || thumb.created_at || '')}`
          : null,
        descPath,
        // load the text with fetchDescription(item)
        descriptionUrl: descPath
          ? `${supabase.storage.from(BUCKET).getPublicUrl(descPath).data.publicUrl}?v=${encodeURIComponent(desc.updated_at || desc.created_at || '')}`
          : null,
      };
    })
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

/** Reads an item's step-by-step description ('' when it has none). */
export async function fetchDescription(item) {
  if (!item || !item.descriptionUrl) return '';
  const res = await fetch(item.descriptionUrl);
  if (!res.ok) throw new Error('Could not load the description');
  return res.text();
}

/**
 * Admin only. folder: 'easy' | 'courses'.
 * Course category also becomes a sub-folder. tags is an array of strings.
 * thumbnail (optional) is an image File for a video.
 * description (optional) is the step-by-step text, one step per line.
 * Returns { thumbnailFailed, descriptionFailed } so the upload still counts if only an extra fails.
 */
export async function uploadMedia({ file, folder, title, tags = [], category, thumbnail, description }) {
  const base = safe(title || file.name.replace(/\.[^.]+$/, ''));
  const ext = extOf(file.name);
  const dir = folder === 'courses' && category ? `courses/${safe(category)}` : realFolder(folder);
  const stem = `${Date.now()}-${base}`;
  const path = `${dir}/${stem}${ext}`;

  await putFile(path, file);

  await callAdmin('save-meta', path, {
    title,
    tags,
    category: category || null,
    location: folder === 'courses' ? 'courses' : 'main',
  });

  let thumbnailFailed = false;
  if (thumbnail) {
    try {
      await putFile(`${dir}/${stem}.thumb${extOf(thumbnail.name) || '.jpg'}`, thumbnail);
    } catch (err) {
      console.error('Thumbnail upload failed:', err);
      thumbnailFailed = true;
    }
  }
  let descriptionFailed = false;
  if (description && description.trim()) {
    try {
      await putFile(`${dir}/${stem}.desc.txt`, makeDescFile(description.trim()));
    } catch (err) {
      console.error('Description upload failed:', err);
      descriptionFailed = true;
    }
  }
  return { thumbnailFailed, descriptionFailed };
}

/**
 * Admin only. Saves a new title, tags and category for an item from listMedia.
 * Pass thumbnail (image File) to set or replace the custom thumbnail,
 * or removeThumbnail: true to go back to the automatic video frame.
 * Pass description (string) to replace the step-by-step text; leave it undefined to keep it as is.
 */
export async function updateMedia(item, { title, tags, category, thumbnail, removeThumbnail, description }) {
  await callAdmin('save-meta', item.path, {
    title,
    tags,
    category: category || null,
    location: item.path.startsWith('courses/') ? 'courses' : 'main',
  });

  if (thumbnail || removeThumbnail) {
    if (item.thumbPath) await callAdmin('delete', item.thumbPath);
    if (thumbnail) {
      const stem = fileStem(nameOf(item.path));
      await putFile(`${dirOf(item.path)}/${stem}.thumb${extOf(thumbnail.name) || '.jpg'}`, thumbnail);
    }
  }

  if (description !== undefined) {
    if (item.descPath) await callAdmin('delete', item.descPath);
    if (description.trim()) {
      const stem = fileStem(nameOf(item.path));
      await putFile(`${dirOf(item.path)}/${stem}.desc.txt`, makeDescFile(description.trim()));
    }
  }
}

/** Admin only. Pass an item from listMedia. Its thumbnail and description go with it. */
export async function deleteMedia(item) {
  await callAdmin('delete', item.path);
  if (item.thumbPath) {
    try {
      await callAdmin('delete', item.thumbPath);
    } catch (err) {
      console.warn('Could not remove thumbnail:', err.message);
    }
  }
  if (item.descPath) {
    try {
      await callAdmin('delete', item.descPath);
    } catch (err) {
      console.warn('Could not remove description:', err.message);
    }
  }
}