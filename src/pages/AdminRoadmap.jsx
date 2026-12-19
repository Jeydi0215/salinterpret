import React, { useEffect, useMemo, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import {
  FaArrowDown, FaArrowUp, FaCheck, FaChevronDown, FaChevronUp, FaPlus, FaSave, FaSearch, FaTrashAlt,
} from 'react-icons/fa';
import AdminNavbar from '../components/AdminNavbar';
import { supabase, listMedia } from '../utils/supabaseVideos';
import { ROADMAP_KEY, loadRoadmapConfig } from '../utils/roadmapProgress';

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

const newUnit = (n) => ({
  id: `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
  title: `Week ${n}`,
  description: '',
  courseIds: [],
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

/* ---------- Unit cards ---------- */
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
  const [units, setUnits] = useState([]);
  const [savedJson, setSavedJson] = useState('[]');
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadWarn, setLoadWarn] = useState('');
  const [saving, setSaving] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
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
        setUnits(cfg.units);
        setSavedJson(JSON.stringify(cfg.units));
        if (cfg.units.length) setOpenId(cfg.units[0].id);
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
  const categories = useMemo(
    () => [...new Set(courses.map((c) => c.category).filter(Boolean))],
    [courses]
  );
  const dirty = JSON.stringify(units) !== savedJson;

  const visibleCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter(
      (c) =>
        (category === 'all' || c.category === category) &&
        (!q || (c.title || '').toLowerCase().includes(q))
    );
  }, [courses, search, category]);

  const patchUnit = (id, patch) =>
    setUnits((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));

  const addUnit = () => {
    const u = newUnit(units.length + 1);
    setUnits((prev) => [...prev, u]);
    setOpenId(u.id);
  };

  const removeUnit = (id) => {
    if (!window.confirm('Delete this week? Learners keep their progress, but it will no longer show.')) return;
    setUnits((prev) => prev.filter((u) => u.id !== id));
  };

  const moveUnit = (index, dir) =>
    setUnits((prev) => {
      const next = [...prev];
      const to = index + dir;
      if (to < 0 || to >= next.length) return prev;
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });

  const toggleCourse = (unit, courseId) => {
    const has = unit.courseIds.includes(courseId);
    patchUnit(unit.id, {
      courseIds: has ? unit.courseIds.filter((x) => x !== courseId) : [...unit.courseIds, courseId],
    });
  };

  const moveCourse = (unit, index, dir) => {
    const ids = [...unit.courseIds];
    const to = index + dir;
    if (to < 0 || to >= ids.length) return;
    [ids[index], ids[to]] = [ids[to], ids[index]];
    patchUnit(unit.id, { courseIds: ids });
  };

  const addAllVisible = (unit) => {
    const have = new Set(unit.courseIds);
    patchUnit(unit.id, { courseIds: [...unit.courseIds, ...visibleCourses.map((c) => c.id).filter((id) => !have.has(id))] });
  };

  const save = async () => {
    setSaving(true);
    try {
      const clean = units.map((u) => ({
        ...u,
        title: (u.title || '').trim() || 'Untitled week',
        description: (u.description || '').trim(),
        courseIds: u.courseIds.filter((id) => byId[id]), // drop courses that were deleted
      }));
      const { error } = await supabase
        .from('settings')
        .upsert({ key: ROADMAP_KEY, value: { units: clean } }, { onConflict: 'key' });
      if (error) throw error;
      setUnits(clean);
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
            <p>Set up the weekly path. Each week has lessons (your courses) and ends with a quiz made from those lessons.</p>
          </div>
          <Actions>
            <GhostButton type="button" onClick={addUnit}><FaPlus size={13} /> Add week</GhostButton>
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
        ) : units.length === 0 ? (
          <Empty>
            No weeks yet. Click <strong>Add week</strong> to start with Week 1.
          </Empty>
        ) : (
          units.map((unit, index) => {
            const open = openId === unit.id;
            const selected = unit.courseIds.map((id) => byId[id]).filter(Boolean);
            return (
              <UnitCard key={unit.id}>
                <UnitTop>
                  <div>
                    <div className="week">Week {index + 1}</div>
                    <Field>
                      <span>Title</span>
                      <input
                        value={unit.title}
                        onChange={(e) => patchUnit(unit.id, { title: e.target.value })}
                        placeholder="Alphabets"
                      />
                    </Field>
                    <Field>
                      <span>Short description (optional)</span>
                      <textarea
                        rows={2}
                        value={unit.description}
                        onChange={(e) => patchUnit(unit.id, { description: e.target.value })}
                        placeholder="Learn the A to Z hand signs"
                      />
                    </Field>
                  </div>
                  <UnitTools>
                    <IconButton type="button" aria-label="Move week up" onClick={() => moveUnit(index, -1)} disabled={index === 0}><FaArrowUp size={13} /></IconButton>
                    <IconButton type="button" aria-label="Move week down" onClick={() => moveUnit(index, 1)} disabled={index === units.length - 1}><FaArrowDown size={13} /></IconButton>
                    <IconButton type="button" $danger aria-label="Delete week" onClick={() => removeUnit(unit.id)}><FaTrashAlt size={13} /></IconButton>
                  </UnitTools>
                </UnitTop>

                <ExpandBar type="button" onClick={() => setOpenId(open ? null : unit.id)} aria-expanded={open}>
                  <span>{selected.length} lesson{selected.length === 1 ? '' : 's'} in this week</span>
                  {open ? <FaChevronUp size={13} /> : <FaChevronDown size={13} />}
                </ExpandBar>

                {open && (
                  <Picker>
                    <h3>Lessons, in order</h3>
                    {selected.length === 0 ? (
                      <Empty style={{ marginBottom: '1.2rem' }}>Pick courses from the list below.</Empty>
                    ) : (
                      <SelectedList>
                        {selected.map((c, i) => (
                          <Row key={c.id}>
                            <span className="n">{i + 1}</span>
                            <Thumb>{mediaThumb(c)}</Thumb>
                            <span className="title">{c.title}</span>
                            <span className="cat">{c.category}</span>
                            <IconButton type="button" aria-label="Move up" onClick={() => moveCourse(unit, i, -1)} disabled={i === 0}><FaArrowUp size={12} /></IconButton>
                            <IconButton type="button" aria-label="Move down" onClick={() => moveCourse(unit, i, 1)} disabled={i === selected.length - 1}><FaArrowDown size={12} /></IconButton>
                          </Row>
                        ))}
                      </SelectedList>
                    )}

                    <h3>Add courses</h3>
                    <ToolsBar>
                      <div className="search">
                        <FaSearch size={13} />
                        <input
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search courses"
                          aria-label="Search courses"
                        />
                      </div>
                      <Chip type="button" $on={category === 'all'} onClick={() => setCategory('all')}>All</Chip>
                      {categories.map((cat) => (
                        <Chip key={cat} type="button" $on={category === cat} onClick={() => setCategory(cat)}>
                          {cat.replace(/_/g, ' ')}
                        </Chip>
                      ))}
                      <GhostButton type="button" style={{ height: 40 }} onClick={() => addAllVisible(unit)} disabled={visibleCourses.length === 0}>
                        Add all shown
                      </GhostButton>
                    </ToolsBar>

                    <PickList>
                      {visibleCourses.length === 0 ? (
                        <Empty>No courses match.</Empty>
                      ) : (
                        visibleCourses.map((c) => {
                          const on = unit.courseIds.includes(c.id);
                          const usedElsewhere = units.some((u) => u.id !== unit.id && u.courseIds.includes(c.id));
                          return (
                            <CourseRow key={c.id} type="button" $on={on} onClick={() => toggleCourse(unit, c.id)} aria-pressed={on}>
                              <Thumb>{mediaThumb(c)}</Thumb>
                              <span className="title">{c.title}</span>
                              <span className="cat">{usedElsewhere ? 'also in another week · ' : ''}{c.category}</span>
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