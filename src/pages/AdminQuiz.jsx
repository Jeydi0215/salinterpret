import React, { useCallback, useEffect, useMemo, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import {
  FaCheck, FaSearch, FaTimes, FaSave, FaUndo, FaExclamationCircle, FaMinus, FaPlus,
} from 'react-icons/fa';
import AdminNavbar from '../components/AdminNavbar';
import { supabase, listMedia } from '../utils/supabaseVideos';

/* ---------- Tokens ---------- */
const C = {
  bg: '#0b0b0b',
  surface: '#141414',
  surface2: '#1a1a1a',
  surface3: '#222222',
  border: 'rgba(255, 255, 255, 0.09)',
  red: '#E50914',
  redHover: '#f6121d',
  green: '#46d369',
  amber: '#f5a623',
  white: '#FFFFFF',
  gray: '#B3B3B3',
  dim: '#737373',
};
const FONT = "'Figtree', 'Segoe UI', Helvetica, Arial, sans-serif";

// Saved in Supabase: `settings` table, row key = 'quiz'. The learner Quiz page reads the same row.
const DEFAULTS = { questionCount: 7, passingScore: 70, feedbackDelay: 2, excludedCourseIds: [] };
const MIN_POOL = 4; // a question needs 1 right answer + 3 wrong ones

const sameSettings = (a, b) =>
  a.questionCount === b.questionCount &&
  a.passingScore === b.passingScore &&
  a.feedbackDelay === b.feedbackDelay &&
  [...a.excludedCourseIds].sort().join('|') === [...b.excludedCourseIds].sort().join('|');

/* ---------- Animations ---------- */
const rise = keyframes`
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
`;
const slideUp = keyframes`
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
`;
const shimmer = keyframes`
  0% { background-position: -400px 0; }
  100% { background-position: 400px 0; }
`;

/* ---------- Layout ---------- */
const PageContainer = styled.div`
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  color: ${C.white};
  font-family: ${FONT};
  -webkit-font-smoothing: antialiased;
  line-height: 1.5;
  background:
    radial-gradient(900px 420px at 85% -80px, rgba(229, 9, 20, 0.16), transparent 70%),
    radial-gradient(700px 400px at 0% 0%, rgba(64, 97, 231, 0.1), transparent 70%),
    ${C.bg};

  *, *::before, *::after { box-sizing: border-box; }
  button, input { font-family: ${FONT}; }
  button:focus-visible, input:focus-visible {
    outline: 3px solid ${C.white};
    outline-offset: 2px;
  }
`;

const Content = styled.main`
  flex: 1;
  width: 100%;
  padding: 110px 4% 3rem;

  @media (max-width: 768px) { padding: 5.5rem 4% 6.5rem; }
`;

const Hero = styled.header`
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1.2rem;
  flex-wrap: wrap;
  margin-bottom: 1.4rem;

  h1 {
    margin: 0;
    font-size: clamp(2rem, 5vw, 3.2rem);
    font-weight: 900;
    letter-spacing: -0.02em;
    line-height: 1.05;
  }
  p { margin: 0.5rem 0 0; color: ${C.gray}; font-size: 1.05rem; }
`;

const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: 0.7rem;
  flex-wrap: wrap;

  .unsaved {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    color: ${C.amber};
    font-size: 0.85rem;
    font-weight: 700;
  }
  .unsaved i { width: 8px; height: 8px; border-radius: 50%; background: ${C.amber}; }
`;

const PrimaryButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  height: 44px;
  padding: 0 1.5rem;
  border: 0;
  border-radius: 10px;
  background: ${C.red};
  color: ${C.white};
  font-size: 1rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 12px 30px rgba(229, 9, 20, 0.35);
  transition: background 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;

  &:hover:not(:disabled) {
    background: ${C.redHover};
    transform: translateY(-2px);
    box-shadow: 0 16px 36px rgba(229, 9, 20, 0.5);
  }
  &:disabled { opacity: 0.45; cursor: not-allowed; box-shadow: none; }
`;

const GhostButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: ${(p) => (p.$small ? '34px' : '44px')};
  padding: 0 ${(p) => (p.$small ? '0.9rem' : '1.2rem')};
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 10px;
  background: transparent;
  color: ${C.white};
  font-size: ${(p) => (p.$small ? '0.85rem' : '0.95rem')};
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease;

  &:hover:not(:disabled) { background: rgba(255, 255, 255, 0.08); }
  &:disabled { opacity: 0.45; cursor: not-allowed; }
`;

const TopGrid = styled.div`
  display: grid;
  grid-template-columns: 1.3fr 1fr;
  gap: 1.2rem;
  margin-bottom: 1.2rem;

  @media (max-width: 960px) { grid-template-columns: 1fr; }
`;

const Panel = styled.section`
  min-width: 0;
  padding: 1.2rem 1.3rem 1.4rem;
  border-radius: 14px;
  border: 1px solid ${C.border};
  background: ${C.surface};
  animation: ${rise} 0.45s ease both;
  animation-delay: ${(p) => p.$delay || 0}ms;
`;

const PanelHead = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.8rem;
  flex-wrap: wrap;
  margin-bottom: 1.1rem;

  h2 { margin: 0; font-size: 1.2rem; font-weight: 800; letter-spacing: -0.01em; }
  p { margin: 0.2rem 0 0; color: ${C.dim}; font-size: 0.85rem; }
`;

/* ---------- Setting controls ---------- */
const Field = styled.div`
  padding: 1rem 0;
  border-top: 1px solid ${C.border};

  &:first-of-type { border-top: 0; padding-top: 0; }

  .row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
  }
  .label { font-weight: 800; font-size: 1rem; }
  .hint { margin: 0.2rem 0 0; color: ${C.dim}; font-size: 0.85rem; max-width: 420px; }
  .value { font-size: 1.5rem; font-weight: 900; letter-spacing: -0.02em; min-width: 3.2rem; text-align: right; }
`;

const Stepper = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;

  button {
    width: 36px; height: 36px;
    display: flex; align-items: center; justify-content: center;
    border: 1px solid rgba(255, 255, 255, 0.25);
    border-radius: 50%;
    background: transparent;
    color: ${C.white};
    cursor: pointer;
    transition: background 0.2s ease;
  }
  button:hover:not(:disabled) { background: rgba(255, 255, 255, 0.1); }
  button:disabled { opacity: 0.35; cursor: not-allowed; }
  .num { min-width: 2.6rem; text-align: center; font-size: 1.6rem; font-weight: 900; }
`;

const Slider = styled.input`
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 6px;
  margin: 1rem 0 0.2rem;
  border-radius: 3px;
  cursor: pointer;
  background: linear-gradient(
    90deg,
    ${C.red} 0%,
    ${C.red} ${(p) => p.$pct}%,
    ${C.surface3} ${(p) => p.$pct}%,
    ${C.surface3} 100%
  );

  &::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 20px; height: 20px;
    border-radius: 50%;
    background: ${C.white};
    border: 0;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);
  }
  &::-moz-range-thumb {
    width: 20px; height: 20px;
    border-radius: 50%;
    background: ${C.white};
    border: 0;
  }
`;

const Ticks = styled.div`
  display: flex;
  justify-content: space-between;
  color: ${C.dim};
  font-size: 0.75rem;
  font-weight: 700;
`;

/* ---------- Preview ---------- */
const PreviewTiles = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.7rem;
  margin-bottom: 1.2rem;

  @media (max-width: 480px) { grid-template-columns: 1fr; }
`;

const Tile = styled.div`
  padding: 0.85rem 0.9rem;
  border-radius: 12px;
  background: ${C.surface2};
  border: 1px solid ${C.border};

  .n { font-size: 1.8rem; font-weight: 900; letter-spacing: -0.03em; line-height: 1; color: ${(p) => p.$color || C.white}; }
  .l { margin-top: 0.35rem; color: ${C.gray}; font-size: 0.78rem; font-weight: 700; }
`;

const PassBar = styled.div`
  .segs { display: flex; gap: 5px; }
  .seg { flex: 1; height: 8px; border-radius: 4px; background: ${C.surface3}; }
  .seg.pass { background: ${C.green}; }
  .seg.fail { background: rgba(229, 9, 20, 0.55); }
  .caption { margin-top: 0.7rem; font-size: 0.92rem; color: ${C.gray}; }
  .caption b { color: ${C.white}; }
  .legend { margin-top: 0.5rem; display: flex; gap: 1rem; font-size: 0.78rem; color: ${C.dim}; font-weight: 700; }
  .legend span::before {
    content: '';
    display: inline-block;
    width: 8px; height: 8px;
    margin-right: 0.4rem;
    border-radius: 2px;
  }
  .legend .g::before { background: ${C.green}; }
  .legend .r::before { background: rgba(229, 9, 20, 0.55); }
`;

const Warn = styled.div`
  margin-top: 1rem;
  display: flex;
  gap: 0.6rem;
  align-items: flex-start;
  padding: 0.7rem 0.9rem;
  border-radius: 10px;
  background: rgba(229, 9, 20, 0.12);
  border: 1px solid rgba(229, 9, 20, 0.4);
  color: #ff8b92;
  font-size: 0.88rem;
  font-weight: 600;
  animation: ${slideUp} 0.2s ease;

  svg { flex-shrink: 0; margin-top: 0.15rem; }
`;

const Note = styled.div`
  margin-top: 1rem;
  padding: 0.7rem 0.9rem;
  border-radius: 10px;
  background: rgba(245, 166, 35, 0.1);
  border: 1px solid rgba(245, 166, 35, 0.35);
  color: ${C.amber};
  font-size: 0.88rem;
  font-weight: 600;
`;

/* ---------- Pool ---------- */
const Chip = styled.button`
  padding: 0.45rem 1rem;
  border-radius: 999px;
  border: 1px solid ${(p) => (p.$active ? C.white : 'rgba(255, 255, 255, 0.2)')};
  background: ${(p) => (p.$active ? C.white : 'transparent')};
  color: ${(p) => (p.$active ? '#000' : C.white)};
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease;

  &:hover { border-color: ${C.white}; background: ${(p) => (p.$active ? C.white : 'rgba(255, 255, 255, 0.1)')}; }
`;

const PoolTools = styled.div`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;

  .spacer { flex: 1; }
`;

const SearchWrap = styled.div`
  position: relative;
  width: 260px;
  max-width: 100%;

  .ico { position: absolute; left: 0.85rem; top: 50%; transform: translateY(-50%); color: ${C.dim}; display: flex; pointer-events: none; }
  input {
    width: 100%;
    height: 38px;
    padding: 0 2.2rem;
    border: 1px solid ${C.border};
    border-radius: 10px;
    background: ${C.surface2};
    color: ${C.white};
    font-size: 0.92rem;
    transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
  }
  input::placeholder { color: ${C.dim}; }
  input:focus {
    outline: none;
    border-color: ${C.white};
    background: ${C.surface3};
    box-shadow: 0 0 0 4px rgba(229, 9, 20, 0.3);
  }
  .clear {
    position: absolute; right: 0.3rem; top: 50%; transform: translateY(-50%);
    width: 28px; height: 28px; display: flex; align-items: center; justify-content: center;
    border: 0; border-radius: 50%; background: transparent; color: ${C.gray}; cursor: pointer;
  }
  .clear:hover { color: ${C.white}; background: rgba(255, 255, 255, 0.1); }
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 1rem;

  @media (max-width: 480px) { grid-template-columns: repeat(2, 1fr); gap: 0.7rem; }
`;

const CourseCard = styled.button`
  position: relative;
  width: 100%;
  padding: 0;
  text-align: left;
  color: ${C.white};
  cursor: pointer;
  border: 2px solid ${(p) => (p.$on ? 'rgba(255, 255, 255, 0.18)' : C.border)};
  border-radius: 12px;
  overflow: hidden;
  background: ${C.surface2};
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;

  &:hover {
    transform: scale(1.04);
    z-index: 2;
    border-color: rgba(255, 255, 255, 0.4);
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.7);
  }

  .thumb {
    position: relative;
    aspect-ratio: 16 / 9;
    background: #050505;
    overflow: hidden;
  }
  .thumb img, .thumb video {
    width: 100%; height: 100%;
    object-fit: cover;
    display: block;
    filter: ${(p) => (p.$on ? 'none' : 'grayscale(1) brightness(0.45)')};
    transition: filter 0.25s ease;
  }
  .mark {
    position: absolute;
    top: 0.5rem; right: 0.5rem;
    width: 26px; height: 26px;
    display: flex; align-items: center; justify-content: center;
    border-radius: 50%;
    background: ${(p) => (p.$on ? C.green : 'rgba(0, 0, 0, 0.7)')};
    border: 2px solid ${(p) => (p.$on ? C.green : 'rgba(255, 255, 255, 0.4)')};
    color: ${(p) => (p.$on ? '#04210d' : C.white)};
    font-size: 0.72rem;
  }
  .title {
    padding: 0.6rem 0.8rem 0.7rem;
    font-size: 0.92rem;
    font-weight: 700;
    line-height: 1.3;
    color: ${(p) => (p.$on ? C.white : C.dim)};
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    word-break: break-word;
  }
`;

const Skeleton = styled.div`
  width: 100%;
  height: ${(p) => p.$h || '200px'};
  border-radius: 12px;
  background: linear-gradient(90deg, ${C.surface} 25%, ${C.surface3} 37%, ${C.surface} 63%);
  background-size: 800px 100%;
  animation: ${shimmer} 1.4s infinite linear;
`;

const StateBox = styled.div`
  margin-top: 2rem;
  padding: 3rem 1rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.9rem;
  text-align: center;
  color: ${C.gray};
  border: 1px dashed rgba(255, 255, 255, 0.15);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.02);

  p { margin: 0; }
`;

const Toast = styled.div`
  position: fixed;
  bottom: 20px;
  right: 20px;
  z-index: 1100;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  max-width: calc(100vw - 40px);
  padding: 0.85rem 1.1rem;
  border-radius: 10px;
  background: ${C.surface3};
  color: ${C.white};
  font-size: 0.95rem;
  font-weight: 600;
  border: 1px solid ${C.border};
  border-left: 4px solid ${(p) => (p.$ok ? C.green : C.red)};
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.7);
  animation: ${slideUp} 0.2s ease;

  .icon { display: flex; color: ${(p) => (p.$ok ? C.green : C.red)}; }

  @media (max-width: 768px) { bottom: 90px; }
`;

/* ---------- Page ---------- */
const AdminQuiz = () => {
  const [courses, setCourses] = useState([]);
  const [saved, setSaved] = useState(DEFAULTS);
  const [draft, setDraft] = useState(DEFAULTS);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [readWarn, setReadWarn] = useState(false);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // all | on | off

  useEffect(() => {
    if (document.getElementById('figtree-font')) return;
    const link = document.createElement('link');
    link.id = 'figtree-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  const showToast = (message, ok = true) => {
    setToast({ message, ok });
    setTimeout(() => setToast(null), 3000);
  };

  const load = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      setReadWarn(false);

      const [settingsRes, media] = await Promise.all([
        supabase.from('settings').select('value').eq('key', 'quiz').maybeSingle(),
        listMedia('courses'),
      ]);
      if (settingsRes.error) {
        console.error('Could not read settings (quiz):', settingsRes.error);
        setReadWarn(true);
      }

      // Same source as the Courses page (Supabase)
      const list = media.map((m) => {
        const image = m.type && m.type.startsWith('image/') ? m.url : m.thumbnailUrl || null;
        return { id: m.id, title: m.title || String(m.id), image, videoSrc: image ? null : m.url };
      });
      list.sort((a, b) => a.title.localeCompare(b.title));

      const stored = (settingsRes.data && settingsRes.data.value) || {};
      const merged = {
        ...DEFAULTS,
        ...stored,
        excludedCourseIds: Array.isArray(stored.excludedCourseIds) ? stored.excludedCourseIds : [],
      };
      setCourses(list);
      setSaved(merged);
      setDraft(merged);
    } catch (err) {
      console.error('Error loading quiz settings:', err);
      setError(`Failed to load quiz settings (${err.code || err.message}).`);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const dirty = !sameSettings(saved, draft);

  // Warn before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const excluded = useMemo(() => new Set(draft.excludedCourseIds), [draft.excludedCourseIds]);
  const poolSize = courses.filter((c) => !excluded.has(c.id)).length;
  const maxQuestions = Math.max(MIN_POOL, Math.min(20, poolSize));
  const effectiveCount = Math.min(draft.questionCount, poolSize);
  const poolTooSmall = poolSize < MIN_POOL;
  const needed = Math.ceil((effectiveCount * draft.passingScore) / 100);

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const toggleCourse = (id) =>
    setDraft((d) => {
      const s = new Set(d.excludedCourseIds);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return { ...d, excludedCourseIds: [...s] };
    });

  const visibleCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      const on = !excluded.has(c.id);
      if (filter === 'on' && !on) return false;
      if (filter === 'off' && on) return false;
      return !q || c.title.toLowerCase().includes(q);
    });
  }, [courses, excluded, filter, search]);

  const includeAll = () => set({ excludedCourseIds: [] });
  const excludeAll = () => set({ excludedCourseIds: courses.map((c) => c.id) });

  const handleSave = async () => {
    if (poolTooSmall) return;
    try {
      setIsSaving(true);
      const payload = {
        questionCount: Math.min(draft.questionCount, maxQuestions),
        passingScore: draft.passingScore,
        feedbackDelay: draft.feedbackDelay,
        excludedCourseIds: draft.excludedCourseIds,
      };
      const { error: saveErr } = await supabase
        .from('settings')
        .upsert({ key: 'quiz', value: payload }, { onConflict: 'key' });
      if (saveErr) throw saveErr;
      setSaved(payload);
      setDraft(payload);
      showToast('Quiz settings saved. New attempts will use them.');
    } catch (err) {
      console.error('Error saving quiz settings:', err);
      showToast(err.code === '42501' ? 'Not allowed to save. Check your Supabase policies on the settings table.' : 'Failed to save settings', false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => setDraft({ ...DEFAULTS, excludedCourseIds: [] });

  const pct = (v, min, max) => ((v - min) / (max - min)) * 100;

  return (
    <PageContainer>
      <AdminNavbar />
      <Content>
        <Hero>
          <div>
            <h1>Quiz Settings</h1>
            <p>Control what learners get when they take the course quiz.</p>
          </div>
          {!isLoading && !error && (
            <Actions>
              {dirty && <span className="unsaved"><i /> Unsaved changes</span>}
              <GhostButton type="button" onClick={handleReset} title="Back to the default settings">
                <FaUndo size={12} /> Reset
              </GhostButton>
              <PrimaryButton type="button" onClick={handleSave} disabled={!dirty || isSaving || poolTooSmall}>
                <FaSave /> {isSaving ? 'Saving...' : 'Save changes'}
              </PrimaryButton>
            </Actions>
          )}
        </Hero>

        {isLoading ? (
          <div aria-busy="true" aria-label="Loading quiz settings">
            <TopGrid><Skeleton $h="380px" /><Skeleton $h="380px" /></TopGrid>
            <Skeleton $h="300px" />
          </div>
        ) : error ? (
          <StateBox role="alert">
            <FaExclamationCircle size={28} color={C.red} />
            <p>{error}</p>
            <GhostButton type="button" onClick={load}>Try again</GhostButton>
          </StateBox>
        ) : (
          <>
            {readWarn && (
              <Warn role="alert" style={{ marginTop: 0, marginBottom: '1.2rem' }}>
                <FaExclamationCircle />
                <span>
                  Could not read your saved quiz settings, so the defaults are shown. Check your Supabase policies for
                  the "settings" table, otherwise saving will fail too.
                </span>
              </Warn>
            )}
            <TopGrid>
              {/* Rules */}
              <Panel>
                <PanelHead>
                  <div>
                    <h2>Quiz rules</h2>
                    <p>Applies to every new quiz attempt.</p>
                  </div>
                </PanelHead>

                <Field>
                  <div className="row">
                    <div>
                      <div className="label">Questions per quiz</div>
                      <p className="hint">Each question shows a course image with 4 title choices.</p>
                    </div>
                    <Stepper>
                      <button
                        type="button"
                        onClick={() => set({ questionCount: Math.max(MIN_POOL, draft.questionCount - 1) })}
                        disabled={draft.questionCount <= MIN_POOL}
                        aria-label="Fewer questions"
                      >
                        <FaMinus size={11} />
                      </button>
                      <span className="num">{draft.questionCount}</span>
                      <button
                        type="button"
                        onClick={() => set({ questionCount: Math.min(maxQuestions, draft.questionCount + 1) })}
                        disabled={draft.questionCount >= maxQuestions}
                        aria-label="More questions"
                      >
                        <FaPlus size={11} />
                      </button>
                    </Stepper>
                  </div>
                </Field>

                <Field>
                  <div className="row">
                    <div>
                      <div className="label">Pass mark</div>
                      <p className="hint">The score a learner needs to see "Passed" on their results.</p>
                    </div>
                    <span className="value">{draft.passingScore}%</span>
                  </div>
                  <Slider
                    type="range" min="50" max="100" step="5"
                    value={draft.passingScore}
                    $pct={pct(draft.passingScore, 50, 100)}
                    onChange={(e) => set({ passingScore: Number(e.target.value) })}
                    aria-label="Pass mark"
                  />
                  <Ticks><span>50%</span><span>75%</span><span>100%</span></Ticks>
                </Field>

                <Field>
                  <div className="row">
                    <div>
                      <div className="label">Answer reveal time</div>
                      <p className="hint">How long the green and red colors show before the next question.</p>
                    </div>
                    <span className="value">{draft.feedbackDelay}s</span>
                  </div>
                  <Slider
                    type="range" min="1" max="5" step="0.5"
                    value={draft.feedbackDelay}
                    $pct={pct(draft.feedbackDelay, 1, 5)}
                    onChange={(e) => set({ feedbackDelay: Number(e.target.value) })}
                    aria-label="Answer reveal time"
                  />
                  <Ticks><span>1s</span><span>3s</span><span>5s</span></Ticks>
                </Field>
              </Panel>

              {/* Preview */}
              <Panel $delay={80}>
                <PanelHead>
                  <div>
                    <h2>What learners will get</h2>
                    <p>Updates as you change the settings.</p>
                  </div>
                </PanelHead>

                <PreviewTiles>
                  <Tile><div className="n">{effectiveCount}</div><div className="l">Questions</div></Tile>
                  <Tile $color={poolTooSmall ? C.red : C.white}>
                    <div className="n">{poolSize}</div><div className="l">Courses in pool</div>
                  </Tile>
                  <Tile $color={C.green}><div className="n">{draft.passingScore}%</div><div className="l">To pass</div></Tile>
                </PreviewTiles>

                <PassBar>
                  <div className="segs" aria-hidden="true">
                    {Array.from({ length: Math.max(effectiveCount, 1) }).map((_, i) => (
                      <div key={i} className={`seg ${i < needed ? 'pass' : 'fail'}`} />
                    ))}
                  </div>
                  <div className="caption">
                    Learners need <b>{needed} of {effectiveCount}</b> correct to pass.
                  </div>
                  <div className="legend"><span className="g">Needed to pass</span><span className="r">Can miss</span></div>
                </PassBar>

                {poolTooSmall && (
                  <Warn role="alert">
                    <FaExclamationCircle />
                    <span>
                      You need at least {MIN_POOL} courses in the pool, so every question can have 3 wrong choices.
                      Include more courses below.
                    </span>
                  </Warn>
                )}
                {!poolTooSmall && draft.questionCount > poolSize && (
                  <Note>
                    Only {poolSize} courses are included, so each quiz will have {poolSize} questions.
                  </Note>
                )}
              </Panel>
            </TopGrid>

            {/* Course pool */}
            <Panel $delay={160}>
              <PanelHead>
                <div>
                  <h2>Course pool</h2>
                  <p>
                    {poolSize} of {courses.length} courses included. Click a card to add or remove it. New uploads are
                    included automatically.
                  </p>
                </div>
              </PanelHead>

              <PoolTools>
                {[
                  { k: 'all', l: `All (${courses.length})` },
                  { k: 'on', l: `Included (${poolSize})` },
                  { k: 'off', l: `Excluded (${courses.length - poolSize})` },
                ].map((f) => (
                  <Chip key={f.k} type="button" $active={filter === f.k} onClick={() => setFilter(f.k)}>
                    {f.l}
                  </Chip>
                ))}
                <span className="spacer" />
                <SearchWrap>
                  <span className="ico"><FaSearch size={13} /></span>
                  <input
                    type="text"
                    placeholder="Search courses..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    aria-label="Search courses"
                  />
                  {search && (
                    <button type="button" className="clear" onClick={() => setSearch('')} aria-label="Clear search">
                      <FaTimes size={12} />
                    </button>
                  )}
                </SearchWrap>
                <GhostButton type="button" $small onClick={includeAll}>Include all</GhostButton>
                <GhostButton type="button" $small onClick={excludeAll}>Exclude all</GhostButton>
              </PoolTools>

              {courses.length === 0 ? (
                <StateBox><p>No courses found yet. Upload some from the Library first.</p></StateBox>
              ) : visibleCourses.length === 0 ? (
                <StateBox><p>No courses match.</p></StateBox>
              ) : (
                <Grid>
                  {visibleCourses.map((c) => {
                    const on = !excluded.has(c.id);
                    return (
                      <CourseCard
                        key={c.id}
                        type="button"
                        $on={on}
                        onClick={() => toggleCourse(c.id)}
                        aria-pressed={on}
                        aria-label={`${c.title}: ${on ? 'included' : 'excluded'}`}
                      >
                        <div className="thumb">
                          {c.image ? (
                            <img src={c.image} alt="" loading="lazy" />
                          ) : (
                            <video src={`${c.videoSrc}#t=0.5`} muted preload="metadata" playsInline />
                          )}
                          <span className="mark">{on ? <FaCheck /> : <FaTimes />}</span>
                        </div>
                        <div className="title">{c.title}</div>
                      </CourseCard>
                    );
                  })}
                </Grid>
              )}
            </Panel>
          </>
        )}
      </Content>

      {toast && (
        <Toast $ok={toast.ok} role="status">
          <span className="icon">{toast.ok ? <FaCheck /> : <FaTimes />}</span>
          {toast.message}
        </Toast>
      )}
    </PageContainer>
  );
};

export default AdminQuiz;