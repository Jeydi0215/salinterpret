import React, { useEffect, useMemo, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import {
  FaArrowDown, FaArrowUp, FaCheck, FaChevronDown, FaChevronUp, FaPlus, FaSave, FaSearch, FaTrashAlt,
} from 'react-icons/fa';
import AdminNavbar from '../components/AdminNavbar';
import { supabase, listMedia } from '../utils/supabaseVideos';
import { ROADMAP_KEY, loadRoadmapConfig, pegRanges, autoPegs, newId } from '../utils/roadmapProgress';

/* ---------- Tokens (same as AdminQuiz) ---------- */
const C = {
  bg: '#0b0b0b',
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

const newSection = (n) => ({
  id: newId('s'),
  title: `Section ${n}`,
  description: '',
  courseIds: [],
  pegs: [],
});

const slideUp = keyframes`
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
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
  button, input, textarea { font-family: ${FONT}; }
  button:focus-visible, input:focus-visible, textarea:focus-visible {
    outline: 3px solid ${C.white};
    outline-offset: 2px;
  }
`;

const Content = styled.main`
  flex: 1;
  width: 100%;
  max-width: 980px;
  margin: 0 auto;
  padding: 100px 4% 4rem;

  @media (max-width: 768px) { padding: 5.2rem 4% 5rem; }
`;

const Hero = styled.header`
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.4rem;

  h1 { margin: 0; font-size: clamp(1.8rem, 4vw, 2.6rem); font-weight: 900; letter-spacing: -0.02em; line-height: 1.05; }
  p { margin: 0.4rem 0 0; color: ${C.gray}; max-width: 56ch; }
`;

const Actions = styled.div`
  display: flex;
  gap: 0.7rem;
  flex-wrap: wrap;
`;

const PrimaryButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  height: 44px;
  padding: 0 1.3rem;
  border: 0;
  border-radius: 10px;
  background: ${C.red};
  color: ${C.white};
  font-size: 0.98rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 12px 30px rgba(229, 9, 20, 0.35);
  transition: background 0.2s ease, transform 0.2s ease;

  &:hover:not(:disabled) { background: ${C.redHover}; transform: translateY(-2px); }
  &:disabled { opacity: 0.45; cursor: not-allowed; box-shadow: none; }
`;

const GhostButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 44px;
  padding: 0 1.1rem;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 10px;
  background: transparent;
  color: ${C.white};
  font-size: 0.95rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease;

  &:hover:not(:disabled) { background: rgba(255, 255, 255, 0.08); }
  &:disabled { opacity: 0.4; cursor: not-allowed; }
`;

const IconButton = styled.button`
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: transparent;
  color: ${(p) => (p.$danger ? '#ff8b92' : C.white)};
  cursor: pointer;
  &:hover:not(:disabled) { background: ${(p) => (p.$danger ? 'rgba(229,9,20,0.15)' : 'rgba(255,255,255,0.08)')}; }
  &:disabled { opacity: 0.3; cursor: not-allowed; }
`;

const Warn = styled.div`
  margin-bottom: 1rem;
  padding: 0.75rem 1rem;
  border-radius: 10px;
  border: 1px solid rgba(245, 166, 35, 0.5);
  background: rgba(245, 166, 35, 0.1);
  color: #ffd998;
  font-size: 0.93rem;
  font-weight: 600;
`;

/* ---------- Pegs ---------- */
const PegTools = styled.div`
  margin-bottom: 1.2rem;
  padding: 0.9rem 1rem;
  border-radius: 12px;
  border: 1px solid ${C.border};
  background: rgba(255, 255, 255, 0.03);

  .split { display: flex; align-items: flex-end; gap: 0.7rem; flex-wrap: wrap; margin-bottom: 0.8rem; }
  .hint { margin: 0 0 0.7rem; color: ${C.gray}; font-size: 0.92rem; }
  .small {
    width: 90px;
    height: 40px;
    padding: 0 0.7rem;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.18);
    background: ${C.surface2};
    color: ${C.white};
    font-size: 1rem;
  }
  label span { display: block; margin-bottom: 0.25rem; font-size: 0.85rem; font-weight: 700; color: ${C.gray}; }
  .peg { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.45rem; flex-wrap: wrap; }
  .peg .name { flex: 1; min-width: 160px; }
  .peg .name input {
    width: 100%; height: 40px; padding: 0 0.8rem; border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.18); background: ${C.surface2}; color: ${C.white}; font-size: 0.97rem;
  }
  .peg .lbl { color: ${C.red}; font-weight: 800; width: 52px; }
  .peg .count { color: ${C.dim}; font-size: 0.88rem; white-space: nowrap; }
`;

const PegDivider = styled.li`
  list-style: none;
  margin: 0.7rem 0 0.2rem;
  padding: 0.35rem 0.7rem;
  border-radius: 8px;
  background: rgba(229, 9, 20, 0.14);
  border: 1px solid rgba(229, 9, 20, 0.4);
  color: #ffd5d8;
  font-size: 0.88rem;
  font-weight: 800;
`;

/* ---------- Section cards ---------- */
const UnitCard = styled.section`
  margin-bottom: 1rem;
  border-radius: 16px;
  border: 1px solid ${C.border};
  background: linear-gradient(180deg, #121212, #0b0b0b);
  overflow: hidden;
`;

const UnitTop = styled.div`
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.9rem;
  align-items: start;
  padding: 1.1rem 1.2rem;

  .week { color: ${C.red}; font-weight: 800; font-size: 0.9rem; margin-bottom: 0.4rem; }
  @media (max-width: 560px) { grid-template-columns: 1fr; }
`;

const Field = styled.label`
  display: block;
  margin-bottom: 0.6rem;

  span { display: block; margin-bottom: 0.25rem; font-size: 0.85rem; font-weight: 700; color: ${C.gray}; }
  input, textarea {
    width: 100%;
    padding: 0.65rem 0.8rem;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.18);
    background: ${C.surface2};
    color: ${C.white};
    font-size: 1rem;
    resize: vertical;
  }
  input::placeholder, textarea::placeholder { color: ${C.dim}; }
`;

const UnitTools = styled.div`
  display: flex;
  gap: 0.4rem;
`;

const ExpandBar = styled.button`
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.85rem 1.2rem;
  border: 0;
  border-top: 1px solid ${C.border};
  background: rgba(255, 255, 255, 0.03);
  color: ${C.white};
  font-size: 0.97rem;
  font-weight: 700;
  cursor: pointer;
  &:hover { background: rgba(255, 255, 255, 0.06); }
`;

const Picker = styled.div`
  padding: 1rem 1.2rem 1.2rem;
  border-top: 1px solid ${C.border};
  animation: ${slideUp} 0.2s ease-out;

  h3 { margin: 0 0 0.6rem; font-size: 1.02rem; font-weight: 800; }
`;

const SelectedList = styled.ol`
  list-style: none;
  margin: 0 0 1.2rem;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
`;

const Row = styled.li`
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.45rem 0.6rem;
  border-radius: 10px;
  border: 1px solid ${C.border};
  background: ${C.surface2};

  .n { width: 22px; text-align: center; font-weight: 800; color: ${C.red}; }
  .title { flex: 1; min-width: 0; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cat { color: ${C.dim}; font-size: 0.85rem; white-space: nowrap; }
`;

const Thumb = styled.div`
  width: 56px;
  height: 36px;
  flex-shrink: 0;
  border-radius: 6px;
  overflow: hidden;
  background: #000;

  img, video { width: 100%; height: 100%; object-fit: cover; display: block; }
`;

const ToolsBar = styled.div`
  display: flex;
  gap: 0.6rem;
  flex-wrap: wrap;
  margin-bottom: 0.7rem;

  .search {
    position: relative;
    flex: 1;
    min-width: 200px;
  }
  .search svg { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: ${C.dim}; }
  .search input {
    width: 100%;
    height: 40px;
    padding: 0 0.8rem 0 2.2rem;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.18);
    background: ${C.surface2};
    color: ${C.white};
    font-size: 0.97rem;
  }
`;

const Chip = styled.button`
  height: 40px;
  padding: 0 0.9rem;
  border-radius: 999px;
  border: 1px solid ${(p) => (p.$on ? C.white : 'rgba(255,255,255,0.22)')};
  background: ${(p) => (p.$on ? C.white : 'transparent')};
  color: ${(p) => (p.$on ? '#000' : C.white)};
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
`;

const CourseRow = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.45rem 0.6rem;
  margin-bottom: 0.35rem;
  text-align: left;
  border-radius: 10px;
  border: 1px solid ${(p) => (p.$on ? 'rgba(70, 211, 105, 0.6)' : C.border)};
  background: ${(p) => (p.$on ? 'rgba(70, 211, 105, 0.08)' : C.surface2)};
  color: ${C.white};
  cursor: pointer;

  &:hover { background: ${(p) => (p.$on ? 'rgba(70, 211, 105, 0.12)' : C.surface3)}; }
  .title { flex: 1; min-width: 0; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cat { color: ${C.dim}; font-size: 0.85rem; white-space: nowrap; }
  .tick {
    width: 24px; height: 24px; flex-shrink: 0;
    display: flex; align-items: center; justify-content: center;
    border-radius: 6px;
    border: 2px solid ${(p) => (p.$on ? C.green : 'rgba(255,255,255,0.3)')};
    background: ${(p) => (p.$on ? C.green : 'transparent')};
    color: #000;
  }
`;

const PickList = styled.div`
  max-height: 360px;
  overflow-y: auto;
  padding-right: 4px;
`;

const Empty = styled.div`
  padding: 2rem 1rem;
  text-align: center;
  border-radius: 12px;
  border: 1px dashed rgba(255, 255, 255, 0.18);
  color: ${C.gray};
`;

const Toast = styled.div`
  position: fixed;
  left: 50%;
  bottom: 28px;
  transform: translateX(-50%);
  z-index: 2000;
  padding: 0.8rem 1.3rem;
  border-radius: 10px;
  font-weight: 700;
  color: ${C.white};
  background: ${(p) => (p.$ok ? '#1f7a3a' : '#a50e17')};
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.5);
  animation: ${slideUp} 0.2s ease-out;
`;

/* ---------- Page ---------- */
export default function AdminRoadmap() {
  const [sections, setSections] = useState([]);
  const [savedJson, setSavedJson] = useState('[]');
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadWarn, setLoadWarn] = useState('');
  const [saving, setSaving] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [perPeg, setPerPeg] = useState({}); // parts per peg typed for each section
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (document.getElementById('figtree-font')) return;
    const link = document.createElement('link');
    link.id = 'figtree-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [cfg, media] = await Promise.all([loadRoadmapConfig(), listMedia('courses')]);
        if (cancelled) return;
        setCourses(media);
        setSections(cfg.sections);
        setSavedJson(JSON.stringify(cfg.sections));
        if (cfg.sections.length) setOpenId(cfg.sections[0].id);
      } catch (err) {
        console.error('Roadmap admin load failed:', err);
        if (!cancelled) setLoadWarn(`Could not load: ${err.message}`);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const showToast = (message, ok = true) => {
    setToast({ message, ok });
    setTimeout(() => setToast(null), 3000);
  };

  const byId = useMemo(() => Object.fromEntries(courses.map((c) => [c.id, c])), [courses]);
  const categories = useMemo(() => [...new Set(courses.map((c) => c.category).filter(Boolean))], [courses]);
  const dirty = JSON.stringify(sections) !== savedJson;

  const visibleCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter(
      (c) => (category === 'all' || c.category === category) && (!q || (c.title || '').toLowerCase().includes(q))
    );
  }, [courses, search, category]);

  const patch = (id, change) => setSections((prev) => prev.map((x) => (x.id === id ? { ...x, ...change } : x)));

  // Changing the course list keeps the pegs usable: the first course creates the pegs, and the last peg absorbs any extras
  const setCourseIds = (section, ids) => {
    const pegs = section.pegs.length === 0 && ids.length > 0
      ? autoPegs(ids.length, perPeg[section.id] || 10)
      : section.pegs;
    patch(section.id, { courseIds: ids, pegs });
  };

  const addSection = () => {
    const x = newSection(sections.length + 1);
    setSections((prev) => [...prev, x]);
    setOpenId(x.id);
  };

  const removeSection = (id) => {
    if (!window.confirm('Delete this section? Learners keep their progress, but it will no longer show.')) return;
    setSections((prev) => prev.filter((x) => x.id !== id));
  };

  const moveSection = (index, dir) =>
    setSections((prev) => {
      const next = [...prev];
      const to = index + dir;
      if (to < 0 || to >= next.length) return prev;
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });

  const toggleCourse = (section, courseId) => {
    const has = section.courseIds.includes(courseId);
    setCourseIds(section, has ? section.courseIds.filter((x) => x !== courseId) : [...section.courseIds, courseId]);
  };

  const moveCourse = (section, index, dir) => {
    const ids = [...section.courseIds];
    const to = index + dir;
    if (to < 0 || to >= ids.length) return;
    [ids[index], ids[to]] = [ids[to], ids[index]];
    setCourseIds(section, ids);
  };

  const addAllVisible = (section) => {
    const have = new Set(section.courseIds);
    setCourseIds(section, [...section.courseIds, ...visibleCourses.map((c) => c.id).filter((id) => !have.has(id))]);
  };

  const splitIntoPegs = (section) => {
    const n = section.courseIds.length;
    if (n === 0) { showToast('Add some parts first', false); return; }
    patch(section.id, { pegs: autoPegs(n, perPeg[section.id] || 10, section.pegs) });
  };

  const patchPeg = (section, pegId, change) =>
    patch(section.id, { pegs: section.pegs.map((p) => (p.id === pegId ? { ...p, ...change } : p)) });

  const addPeg = (section) =>
    patch(section.id, { pegs: [...section.pegs, { id: newId('p'), title: '', size: 5 }] });

  const removePeg = (section, pegId) => {
    if (section.pegs.length <= 1) return;
    patch(section.id, { pegs: section.pegs.filter((p) => p.id !== pegId) });
  };

  const save = async () => {
    setSaving(true);
    try {
      const clean = sections.map((x) => {
        const courseIds = x.courseIds.filter((id) => byId[id]); // drop courses that were deleted
        return {
          ...x,
          title: (x.title || '').trim() || 'Untitled section',
          description: (x.description || '').trim(),
          courseIds,
          pegs: (x.pegs.length === 0 && courseIds.length > 0 ? autoPegs(courseIds.length, 10) : x.pegs)
            .map((p) => ({ ...p, title: (p.title || '').trim(), size: Math.max(1, Number(p.size) || 1) })),
        };
      });
      const { error } = await supabase
        .from('settings')
        .upsert({ key: ROADMAP_KEY, value: { sections: clean } }, { onConflict: 'key' });
      if (error) throw error;
      setSections(clean);
      setSavedJson(JSON.stringify(clean));
      showToast('Roadmap saved');
    } catch (err) {
      console.error('Roadmap save failed:', err);
      showToast(err.code === '42501' ? 'Not allowed to save. Check your Supabase policies on the settings table.' : 'Failed to save roadmap', false);
    } finally {
      setSaving(false);
    }
  };

  const mediaThumb = (c) => {
    const img = c.type && c.type.startsWith('image/') ? c.url : c.thumbnailUrl;
    return img ? <img src={img} alt="" loading="lazy" /> : <video src={`${c.url}#t=0.5`} muted preload="metadata" />;
  };

  return (
    <PageContainer>
      <AdminNavbar />
      <Content>
        <Hero>
          <div>
            <h1>Roadmap</h1>
            <p>
              A section is a whole course, like Alphabets. Split it into pegs (levels). Each peg is a set of
              parts, and ends with a quiz on just those parts.
            </p>
          </div>
          <Actions>
            <GhostButton type="button" onClick={addSection}><FaPlus size={13} /> Add section</GhostButton>
            <PrimaryButton type="button" onClick={save} disabled={!dirty || saving}>
              <FaSave size={14} /> {saving ? 'Saving...' : 'Save changes'}
            </PrimaryButton>
          </Actions>
        </Hero>

        {loadWarn && <Warn role="alert">{loadWarn}</Warn>}
        {courses.length > 0 && courses.length < 4 && (
          <Warn>You have {courses.length} course(s). Quizzes need at least 4 courses in total to make wrong answer choices.</Warn>
        )}

        {loading ? (
          <Empty>Loading...</Empty>
        ) : sections.length === 0 ? (
          <Empty>No sections yet. Click <strong>Add section</strong> to start with Alphabets.</Empty>
        ) : (
          sections.map((section, index) => {
            const open = openId === section.id;
            const selected = section.courseIds.map((id) => byId[id]).filter(Boolean);
            const ranges = pegRanges(section);
            const pegStarts = new Map(ranges.map((r, i) => [r.start, i]));
            const sizeSum = section.pegs.reduce((n, p) => n + (Number(p.size) || 0), 0);
            return (
              <UnitCard key={section.id}>
                <UnitTop>
                  <div>
                    <div className="week">Section {index + 1}</div>
                    <Field>
                      <span>Title</span>
                      <input value={section.title} onChange={(e) => patch(section.id, { title: e.target.value })} placeholder="Alphabets" />
                    </Field>
                    <Field>
                      <span>Short description (optional)</span>
                      <textarea rows={2} value={section.description} onChange={(e) => patch(section.id, { description: e.target.value })} placeholder="Learn the A to Z hand signs" />
                    </Field>
                  </div>
                  <UnitTools>
                    <IconButton type="button" aria-label="Move section up" onClick={() => moveSection(index, -1)} disabled={index === 0}><FaArrowUp size={13} /></IconButton>
                    <IconButton type="button" aria-label="Move section down" onClick={() => moveSection(index, 1)} disabled={index === sections.length - 1}><FaArrowDown size={13} /></IconButton>
                    <IconButton type="button" $danger aria-label="Delete section" onClick={() => removeSection(section.id)}><FaTrashAlt size={13} /></IconButton>
                  </UnitTools>
                </UnitTop>

                <ExpandBar type="button" onClick={() => setOpenId(open ? null : section.id)} aria-expanded={open}>
                  <span>{selected.length} part{selected.length === 1 ? '' : 's'} in {section.pegs.length} peg{section.pegs.length === 1 ? '' : 's'}</span>
                  {open ? <FaChevronUp size={13} /> : <FaChevronDown size={13} />}
                </ExpandBar>

                {open && (
                  <Picker>
                    <h3>Pegs</h3>
                    <PegTools>
                      <p className="hint">
                        Easy sections can use big pegs (10 parts each). Harder sections work better with smaller pegs.
                        Parts fill the pegs in order, and the last peg takes any extras.
                      </p>
                      <div className="split">
                        <label>
                          <span>Parts per peg</span>
                          <input
                            className="small"
                            type="number"
                            min="1"
                            value={perPeg[section.id] || 10}
                            onChange={(e) => setPerPeg((prev) => ({ ...prev, [section.id]: e.target.value }))}
                          />
                        </label>
                        <GhostButton type="button" style={{ height: 40 }} onClick={() => splitIntoPegs(section)}>
                          Auto-split into pegs
                        </GhostButton>
                        <GhostButton type="button" style={{ height: 40 }} onClick={() => addPeg(section)}>
                          <FaPlus size={11} /> Add peg
                        </GhostButton>
                      </div>
                      {section.pegs.map((p, i) => (
                        <div className="peg" key={p.id}>
                          <span className="lbl">Peg {i + 1}</span>
                          <label className="name">
                            <input
                              value={p.title}
                              onChange={(e) => patchPeg(section, p.id, { title: e.target.value })}
                              placeholder="Name (optional), e.g. A to J"
                              aria-label={`Peg ${i + 1} name`}
                            />
                          </label>
                          <input
                            className="small"
                            type="number"
                            min="1"
                            value={p.size}
                            onChange={(e) => patchPeg(section, p.id, { size: e.target.value })}
                            aria-label={`Peg ${i + 1} parts`}
                          />
                          <span className="count">parts ({ranges[i] ? ranges[i].end - ranges[i].start : 0} now)</span>
                          <IconButton type="button" $danger aria-label={`Remove peg ${i + 1}`} onClick={() => removePeg(section, p.id)} disabled={section.pegs.length <= 1}>
                            <FaTrashAlt size={12} />
                          </IconButton>
                        </div>
                      ))}
                      {section.pegs.length > 0 && sizeSum !== selected.length && (
                        <Warn style={{ margin: '0.6rem 0 0' }}>
                          The pegs add up to {sizeSum} parts but you have {selected.length}.
                          {sizeSum < selected.length ? ' The last peg takes the extras.' : ' The later pegs will be smaller or empty.'}
                        </Warn>
                      )}
                    </PegTools>

                    <h3>Parts, in order</h3>
                    {selected.length === 0 ? (
                      <Empty style={{ marginBottom: '1.2rem' }}>Pick courses from the list below.</Empty>
                    ) : (
                      <SelectedList>
                        {selected.map((c, i) => (
                          <React.Fragment key={c.id}>
                            {pegStarts.has(i) && (
                              <PegDivider>
                                Peg {pegStarts.get(i) + 1}
                                {section.pegs[pegStarts.get(i)].title ? ` · ${section.pegs[pegStarts.get(i)].title}` : ''}
                              </PegDivider>
                            )}
                            <Row>
                              <span className="n">{i + 1}</span>
                              <Thumb>{mediaThumb(c)}</Thumb>
                              <span className="title">{c.title}</span>
                              <span className="cat">{c.category}</span>
                              <IconButton type="button" aria-label="Move up" onClick={() => moveCourse(section, i, -1)} disabled={i === 0}><FaArrowUp size={12} /></IconButton>
                              <IconButton type="button" aria-label="Move down" onClick={() => moveCourse(section, i, 1)} disabled={i === selected.length - 1}><FaArrowDown size={12} /></IconButton>
                              <IconButton type="button" $danger aria-label="Remove" onClick={() => toggleCourse(section, c.id)}><FaTrashAlt size={12} /></IconButton>
                            </Row>
                          </React.Fragment>
                        ))}
                      </SelectedList>
                    )}

                    <h3>Add courses</h3>
                    <ToolsBar>
                      <div className="search">
                        <FaSearch size={13} />
                        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search courses" aria-label="Search courses" />
                      </div>
                      <Chip type="button" $on={category === 'all'} onClick={() => setCategory('all')}>All</Chip>
                      {categories.map((cat) => (
                        <Chip key={cat} type="button" $on={category === cat} onClick={() => setCategory(cat)}>
                          {cat.replace(/_/g, ' ')}
                        </Chip>
                      ))}
                      <GhostButton type="button" style={{ height: 40 }} onClick={() => addAllVisible(section)} disabled={visibleCourses.length === 0}>
                        Add all shown
                      </GhostButton>
                    </ToolsBar>

                    <PickList>
                      {visibleCourses.length === 0 ? (
                        <Empty>No courses match.</Empty>
                      ) : (
                        visibleCourses.map((c) => {
                          const on = section.courseIds.includes(c.id);
                          const elsewhere = sections.some((x) => x.id !== section.id && x.courseIds.includes(c.id));
                          return (
                            <CourseRow key={c.id} type="button" $on={on} onClick={() => toggleCourse(section, c.id)} aria-pressed={on}>
                              <Thumb>{mediaThumb(c)}</Thumb>
                              <span className="title">{c.title}</span>
                              <span className="cat">{elsewhere ? 'also in another section · ' : ''}{c.category}</span>
                              <span className="tick">{on && <FaCheck size={12} />}</span>
                            </CourseRow>
                          );
                        })
                      )}
                    </PickList>
                  </Picker>
                )}
              </UnitCard>
            );
          })
        )}
      </Content>
      {toast && <Toast $ok={toast.ok} role="status">{toast.message}</Toast>}
    </PageContainer>
  );
}