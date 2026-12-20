// Shared by Roadmap.jsx, AdminRoadmap.jsx and Quiz.jsx  ->  put in src/utils/roadmapProgress.js
//
// Roadmap setup is stored in the `settings` table, row key = 'roadmap':
//   { sections: [{
//       id, title, description,
//       courseIds: [<course id = bucket path>, ...],   // every part of the section, in order
//       pegs: [{ id, title, size }]                    // pegs take the parts in order, `size` parts each
//   }] }
// Example: Alphabets = 30 courses, pegs sized 10 / 10 / 10. The last peg also takes any leftovers.
//
// Learner progress is stored in the `roadmap_progress` table (unit_id = the PEG id):
//   kind 'lesson' -> item_id = the course (part) the learner finished
//   kind 'quiz'   -> item_id = 'unit' (the peg quiz was passed)
import { supabase } from './supabaseVideos';

export const ROADMAP_KEY = 'roadmap';
const ANON_KEY = 'roadmap_anon_id';

export const newId = (prefix) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** Logged-in learners use their Firebase uid. Everyone else gets an id kept in this browser. */
export const getLearnerId = (user) => {
  if (user && user.uid) return user.uid;
  try {
    let id = localStorage.getItem(ANON_KEY);
    if (!id) {
      id = `anon-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(ANON_KEY, id);
    }
    return id;
  } catch (err) {
    return 'anon-session';
  }
};

/** Where each peg starts and ends inside the section's course list. */
export const pegRanges = (section) => {
  const total = (section.courseIds || []).length;
  const pegs = section.pegs || [];
  let start = 0;
  return pegs.map((p, i) => {
    const isLast = i === pegs.length - 1;
    const end = isLast ? total : Math.min(total, start + Math.max(0, Number(p.size) || 0));
    const range = { start: Math.min(start, total), end };
    start = end;
    return range;
  });
};

export const pegCourseIds = (section, pegIndex) => {
  const r = pegRanges(section)[pegIndex];
  return r ? (section.courseIds || []).slice(r.start, r.end) : [];
};

/** Splits n courses into pegs of `perPeg` parts (the last peg may be smaller). */
export const autoPegs = (n, perPeg, existing = []) => {
  const size = Math.max(1, Number(perPeg) || 10);
  const count = Math.max(1, Math.ceil(n / size));
  return Array.from({ length: count }, (_, i) => ({
    id: (existing[i] && existing[i].id) || newId('p'),
    title: (existing[i] && existing[i].title) || '',
    size,
  }));
};

/** The weeks/sections the admin set up. Always returns { sections: [] } at minimum. */
export const loadRoadmapConfig = async () => {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', ROADMAP_KEY)
    .maybeSingle();
  if (error) throw error;
  const sections = data && data.value && Array.isArray(data.value.sections) ? data.value.sections : [];
  return { sections };
};

/** Finds a peg anywhere in the roadmap (used by the Quiz page). */
export const findPeg = (config, pegId) => {
  for (const section of config.sections) {
    const i = (section.pegs || []).findIndex((p) => p.id === pegId);
    if (i >= 0) {
      return { section, peg: section.pegs[i], pegIndex: i, courseIds: pegCourseIds(section, i) };
    }
  }
  return null;
};

export const fetchProgress = async (learnerId) => {
  const { data, error } = await supabase
    .from('roadmap_progress')
    .select('unit_id, kind, item_id')
    .eq('user_id', learnerId);
  if (error) throw error;
  return data || [];
};

export const markDone = async (learnerId, unitId, kind, itemId) => {
  const { error } = await supabase
    .from('roadmap_progress')
    .upsert(
      { user_id: learnerId, unit_id: unitId, kind, item_id: itemId },
      { onConflict: 'user_id,unit_id,kind,item_id', ignoreDuplicates: true }
    );
  if (error) throw error;
};