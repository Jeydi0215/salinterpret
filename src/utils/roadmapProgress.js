// Shared by Roadmap.jsx, AdminRoadmap.jsx and Quiz.jsx  ->  put in src/utils/roadmapProgress.js
//
// Roadmap setup (weeks and their courses) is stored in the `settings` table, row key = 'roadmap':
//   { units: [{ id, title, description, courseIds: [<course id = bucket path>] }] }
// Learner progress is stored in the `roadmap_progress` table:
//   kind 'lesson' -> item_id = the course id the learner finished
//   kind 'quiz'   -> item_id = 'unit' (the unit quiz was passed)
import { supabase } from './supabaseVideos';

export const ROADMAP_KEY = 'roadmap';
const ANON_KEY = 'roadmap_anon_id';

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

/** The weeks the admin set up. Always returns { units: [] } at minimum. */
export const loadRoadmapConfig = async () => {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', ROADMAP_KEY)
    .maybeSingle();
  if (error) throw error;
  const units = data && data.value && Array.isArray(data.value.units) ? data.value.units : [];
  return { units };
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