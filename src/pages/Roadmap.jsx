import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import styled, { keyframes } from 'styled-components';
import { FaCheck, FaLock, FaPlay, FaStar, FaTimes } from 'react-icons/fa';
import UserNavbar from '../components/UserNavbar';
import { listMedia, fetchDescription } from '../utils/supabaseVideos';
import {
  getLearnerId, loadRoadmapConfig, fetchProgress, markDone,
} from '../utils/roadmapProgress';

/* ---------- Tokens (same as the other pages) ---------- */
const C = {
  bg: '#0b0b0b',
  surface: '#141414',
  surface2: '#1a1a1a',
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

// Sideways wiggle of the nodes along the path
const WIGGLE = [0, 46, 70, 46, 0, -46, -70, -46];

/* ---------- Animations ---------- */
const popIn = keyframes`
  from { opacity: 0; transform: translateY(14px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
`;
const ring = keyframes`
  0% { box-shadow: 0 0 0 0 rgba(229, 9, 20, 0.55); }
  100% { box-shadow: 0 0 0 18px rgba(229, 9, 20, 0); }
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
  button { font-family: ${FONT}; }
  button:focus-visible { outline: 3px solid ${C.white}; outline-offset: 2px; }
`;

const Content = styled.main`
  flex: 1;
  width: 100%;
  max-width: 760px;
  margin: 0 auto;
  padding: 100px 4% 3rem;

  @media (max-width: 768px) { padding: 5.2rem 4% 6.5rem; }
`;

const Hero = styled.header`
  margin-bottom: 1.6rem;

  h1 {
    margin: 0;
    font-size: clamp(1.9rem, 4.5vw, 2.8rem);
    font-weight: 900;
    letter-spacing: -0.02em;
    line-height: 1.05;
  }
  p { margin: 0.4rem 0 0; color: ${C.gray}; font-size: 1.05rem; }
`;

const OverallBar = styled.div`
  margin-top: 1.1rem;
  display: flex;
  align-items: center;
  gap: 0.9rem;

  .track {
    flex: 1;
    height: 8px;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.12);
    overflow: hidden;
  }
  .fill {
    height: 100%;
    width: ${(p) => p.$pct}%;
    border-radius: 4px;
    background: ${C.red};
    transition: width 0.4s ease;
  }
  .label { font-size: 0.92rem; font-weight: 700; color: ${C.gray}; white-space: nowrap; }
`;

/* ---------- Unit ---------- */
const UnitBlock = styled.section`
  margin-bottom: 2.6rem;
  opacity: ${(p) => (p.$locked ? 0.55 : 1)};
`;

const UnitHeader = styled.div`
  padding: 1.1rem 1.3rem;
  border-radius: 16px;
  border: 1px solid ${(p) => (p.$current ? 'rgba(229, 9, 20, 0.6)' : C.border)};
  background: linear-gradient(180deg, #151515, #0d0d0d);
  box-shadow: ${(p) => (p.$current ? '0 0 60px rgba(229, 9, 20, 0.12)' : 'none')};

  .week { color: ${C.red}; font-weight: 800; font-size: 0.95rem; }
  h2 { margin: 0.1rem 0 0; font-size: 1.5rem; font-weight: 900; letter-spacing: -0.01em; }
  p { margin: 0.35rem 0 0; color: ${C.gray}; font-size: 0.98rem; }
  .meta {
    margin-top: 0.8rem;
    display: flex;
    align-items: center;
    gap: 0.8rem;
    font-size: 0.9rem;
    font-weight: 700;
    color: ${C.gray};
  }
  .mini { flex: 1; height: 6px; border-radius: 3px; background: rgba(255,255,255,0.12); overflow: hidden; }
  .mini > div { height: 100%; width: ${(p) => p.$pct}%; background: ${C.green}; border-radius: 3px; transition: width 0.4s ease; }
  .lock { display: inline-flex; align-items: center; gap: 0.4rem; color: ${C.dim}; }
`;

const Path = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.9rem;
  padding-top: 1.6rem;
`;

const NodeWrap = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 150px;
  transform: translateX(${(p) => p.$x}px);
`;

const nodeBg = (p) => {
  if (p.$state === 'done') return C.green;
  if (p.$state === 'current') return C.red;
  return '#2a2a2a';
};

const Node = styled.button`
  position: relative;
  width: 76px;
  height: 76px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 0;
  background: ${nodeBg};
  color: ${(p) => (p.$state === 'locked' ? C.dim : C.white)};
  font-size: 1.5rem;
  cursor: ${(p) => (p.$state === 'locked' ? 'not-allowed' : 'pointer')};
  box-shadow: ${(p) =>
    p.$state === 'locked' ? 'inset 0 -5px 0 rgba(0,0,0,0.35)' : 'inset 0 -6px 0 rgba(0,0,0,0.3), 0 14px 30px rgba(0,0,0,0.45)'};
  transition: transform 0.15s ease;
  animation: ${(p) => (p.$state === 'current' ? ring : 'none')} 1.6s ease-out infinite;

  &:hover:not(:disabled) { transform: translateY(-3px); }
  &:active:not(:disabled) { transform: translateY(2px); }

  ${(p) => p.$quiz && `border-radius: 22px; width: 88px; height: 88px;`}

  @media (prefers-reduced-motion: reduce) { animation: none; }
`;

const NodeLabel = styled.span`
  margin-top: 0.55rem;
  max-width: 150px;
  text-align: center;
  font-size: 0.92rem;
  font-weight: 700;
  line-height: 1.25;
  color: ${(p) => (p.$state === 'locked' ? C.dim : C.white)};
  word-break: break-word;
`;

const StateBox = styled.div`
  padding: 3rem 1.5rem;
  text-align: center;
  border-radius: 16px;
  border: 1px dashed rgba(255, 255, 255, 0.18);
  color: ${C.gray};

  h2 { margin: 0 0 0.4rem; color: ${C.white}; font-size: 1.4rem; }
  p { margin: 0; }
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

/* ---------- Lesson popup ---------- */
const PrimaryButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  width: 100%;
  height: 48px;
  border: 0;
  border-radius: 10px;
  background: ${C.red};
  color: ${C.white};
  font-size: 1rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 12px 30px rgba(229, 9, 20, 0.35);
  transition: background 0.2s ease, transform 0.2s ease;

  &:hover:not(:disabled) { background: ${C.redHover}; transform: translateY(-2px); }
  &:disabled { opacity: 0.5; cursor: not-allowed; box-shadow: none; }
`;

const Modal = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 1rem;
  background: rgba(0, 0, 0, 0.78);
  backdrop-filter: blur(4px);
`;

const ModalContent = styled.div`
  position: relative;
  width: 100%;
  max-width: 640px;
  max-height: 92vh;
  overflow-y: auto;
  padding: 1.2rem 1.2rem 1.3rem;
  border-radius: 16px;
  border: 1px solid ${C.border};
  background: linear-gradient(180deg, #161616, #0d0d0d);
  box-shadow: 0 40px 100px rgba(0, 0, 0, 0.7), 0 0 80px rgba(229, 9, 20, 0.12);
  animation: ${popIn} 0.25s ease-out;

  h2 { margin: 0.9rem 0 0.2rem; font-size: 1.5rem; font-weight: 900; letter-spacing: -0.01em; }
  .sub { margin: 0 0 0.8rem; color: ${C.dim}; font-size: 0.92rem; font-weight: 600; }
  ol { margin: 0 0 1.1rem; padding-left: 1.3rem; color: ${C.gray}; }
  li { margin: 0.35rem 0; }
  li::marker { color: ${C.red}; font-weight: 800; }

  @media (prefers-reduced-motion: reduce) { animation: none; }
`;

const CloseButton = styled.button`
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 3;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: rgba(0, 0, 0, 0.6);
  color: ${C.white};
  cursor: pointer;
  &:hover { background: rgba(255, 255, 255, 0.16); }
`;

const MediaBox = styled.div`
  border-radius: 12px;
  overflow: hidden;
  background: #000;
  aspect-ratio: 16 / 9;

  video, img { width: 100%; height: 100%; object-fit: contain; display: block; }
`;

/* ---------- Page ---------- */
export default function Roadmap() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [units, setUnits] = useState([]);
  const [courses, setCourses] = useState({});
  const [progress, setProgress] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [warn, setWarn] = useState('');
  const [openLesson, setOpenLesson] = useState(null); // { unit, course }
  const [steps, setSteps] = useState([]);
  const [saving, setSaving] = useState(false);

  // Load the font once (same as the other pages)
  useEffect(() => {
    if (document.getElementById('figtree-font')) return;
    const link = document.createElement('link');
    link.id = 'figtree-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(getAuth(), (user) => {
      setCurrentUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Weeks + courses (public). Progress is loaded once we know who the learner is.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [cfg, media] = await Promise.all([loadRoadmapConfig(), listMedia('courses')]);
        if (cancelled) return;
        setUnits(cfg.units);
        setCourses(Object.fromEntries(media.map((m) => [m.id, m])));
      } catch (err) {
        console.error('Roadmap load failed:', err);
        if (!cancelled) setError(err.message || 'Could not load the roadmap');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    fetchProgress(getLearnerId(currentUser))
      .then((rows) => { if (!cancelled) setProgress(rows); })
      .catch((err) => {
        console.error('Progress load failed:', err);
        if (!cancelled) setWarn(`Your progress could not be loaded: ${err.message}`);
      });
    return () => { cancelled = true; };
  }, [authReady, currentUser]);

  // Steps text for the open lesson
  useEffect(() => {
    if (!openLesson) { setSteps([]); return undefined; }
    let cancelled = false;
    fetchDescription(openLesson.course)
      .then((t) => {
        if (!cancelled) setSteps(t.split('\n').map((l) => l.trim()).filter(Boolean));
      })
      .catch(() => { if (!cancelled) setSteps([]); });
    return () => { cancelled = true; };
  }, [openLesson]);

  const doneLessons = useMemo(() => {
    const m = {};
    progress.filter((r) => r.kind === 'lesson').forEach((r) => {
      (m[r.unit_id] = m[r.unit_id] || new Set()).add(r.item_id);
    });
    return m;
  }, [progress]);

  const passedQuiz = useMemo(
    () => new Set(progress.filter((r) => r.kind === 'quiz').map((r) => r.unit_id)),
    [progress]
  );

  // Work out the state of every unit
  const view = useMemo(() => {
    let firstOpenFound = false;
    return units.map((unit, index) => {
      const lessons = (unit.courseIds || []).map((id) => courses[id]).filter(Boolean);
      const done = doneLessons[unit.id] || new Set();
      const doneCount = lessons.filter((l) => done.has(l.id)).length;
      const quizDone = passedQuiz.has(unit.id);
      const unlocked = index === 0 || passedQuiz.has(units[index - 1].id);
      const allLessons = lessons.length > 0 && doneCount === lessons.length;
      const isCurrent = unlocked && !quizDone && !firstOpenFound;
      if (isCurrent) firstOpenFound = true;
      return { unit, index, lessons, done, doneCount, quizDone, unlocked, allLessons, isCurrent };
    });
  }, [units, courses, doneLessons, passedQuiz]);

  const overallPct = units.length ? Math.round((passedQuiz.size / units.length) * 100) : 0;

  const lessonState = (u, lesson) => {
    if (!u.unlocked) return 'locked';
    if (u.done.has(lesson.id)) return 'done';
    return 'current';
  };

  const completeLesson = async () => {
    if (!openLesson || saving) return;
    const { unit, course } = openLesson;
    setSaving(true);
    try {
      await markDone(getLearnerId(currentUser), unit.id, 'lesson', course.id);
      setProgress((prev) =>
        prev.some((r) => r.kind === 'lesson' && r.unit_id === unit.id && r.item_id === course.id)
          ? prev
          : [...prev, { unit_id: unit.id, kind: 'lesson', item_id: course.id }]
      );
      setOpenLesson(null);
    } catch (err) {
      console.error('Could not save progress:', err);
      setWarn(`Could not save your progress: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const isImage = (c) => c.type && c.type.startsWith('image/');
  const alreadyDone = openLesson && (doneLessons[openLesson.unit.id] || new Set()).has(openLesson.course.id);

  return (
    <PageContainer>
      <UserNavbar />
      <Content>
        <Hero>
          <h1>Your roadmap</h1>
          <p>Learn the signs week by week. Pass each quiz to unlock the next week.</p>
          {units.length > 0 && (
            <OverallBar $pct={overallPct}>
              <div className="track"><div className="fill" /></div>
              <span className="label">{passedQuiz.size} of {units.length} weeks done</span>
            </OverallBar>
          )}
        </Hero>

        {warn && <Warn role="alert">{warn}</Warn>}

        {loading ? (
          <StateBox><p>Loading your roadmap...</p></StateBox>
        ) : error ? (
          <StateBox><h2>Could not load the roadmap</h2><p>{error}</p></StateBox>
        ) : units.length === 0 ? (
          <StateBox>
            <h2>No roadmap yet</h2>
            <p>Your teacher has not set up the weekly lessons. Check back soon.</p>
          </StateBox>
        ) : (
          view.map((u) => {
            const lessonCount = u.lessons.length;
            const pct = lessonCount ? Math.round((u.doneCount / lessonCount) * 100) : 0;
            const quizState = u.quizDone ? 'done' : u.unlocked && u.allLessons ? 'current' : 'locked';
            return (
              <UnitBlock key={u.unit.id} $locked={!u.unlocked}>
                <UnitHeader $current={u.isCurrent} $pct={pct}>
                  <div className="week">Week {u.index + 1}</div>
                  <h2>{u.unit.title || `Week ${u.index + 1}`}</h2>
                  {u.unit.description && <p>{u.unit.description}</p>}
                  <div className="meta">
                    {u.unlocked ? (
                      <>
                        <div className="mini" aria-hidden="true"><div /></div>
                        <span>{u.doneCount}/{lessonCount} lessons</span>
                      </>
                    ) : (
                      <span className="lock">
                        <FaLock size={12} /> Pass the Week {u.index} quiz to unlock
                      </span>
                    )}
                  </div>
                </UnitHeader>

                <Path>
                  {u.lessons.map((lesson, i) => {
                    const state = lessonState(u, lesson);
                    return (
                      <NodeWrap key={lesson.id} $x={WIGGLE[i % WIGGLE.length]}>
                        <Node
                          type="button"
                          $state={state}
                          disabled={state === 'locked'}
                          aria-label={`${lesson.title}, ${state === 'done' ? 'completed' : state === 'locked' ? 'locked' : 'start lesson'}`}
                          onClick={() => setOpenLesson({ unit: u.unit, course: lesson })}
                        >
                          {state === 'done' ? <FaCheck /> : state === 'locked' ? <FaLock size={22} /> : <FaPlay size={22} />}
                        </Node>
                        <NodeLabel $state={state}>{lesson.title}</NodeLabel>
                      </NodeWrap>
                    );
                  })}

                  {lessonCount === 0 && (
                    <NodeLabel $state="locked">No lessons in this week yet</NodeLabel>
                  )}

                  {lessonCount > 0 && (
                    <NodeWrap $x={WIGGLE[lessonCount % WIGGLE.length]}>
                      <Node
                        type="button"
                        $quiz
                        $state={quizState}
                        disabled={quizState === 'locked'}
                        aria-label={`Week ${u.index + 1} quiz, ${quizState === 'done' ? 'passed' : quizState === 'locked' ? 'locked' : 'start'}`}
                        onClick={() => navigate(`/quiz?unit=${encodeURIComponent(u.unit.id)}`)}
                      >
                        {quizState === 'done' ? <FaCheck /> : quizState === 'locked' ? <FaLock size={22} /> : <FaStar />}
                      </Node>
                      <NodeLabel $state={quizState}>
                        {quizState === 'done' ? 'Quiz passed' : quizState === 'locked' ? 'Finish the lessons first' : 'Take the quiz'}
                      </NodeLabel>
                    </NodeWrap>
                  )}
                </Path>
              </UnitBlock>
            );
          })
        )}
      </Content>

      {openLesson && (
        <Modal onClick={(e) => e.target === e.currentTarget && setOpenLesson(null)}>
          <ModalContent role="dialog" aria-modal="true" aria-labelledby="lesson-title">
            <CloseButton type="button" onClick={() => setOpenLesson(null)} aria-label="Close">
              <FaTimes size={14} />
            </CloseButton>
            <MediaBox>
              {isImage(openLesson.course) ? (
                <img src={openLesson.course.url} alt={openLesson.course.title} />
              ) : (
                <video
                  key={openLesson.course.id}
                  src={openLesson.course.url}
                  controls
                  autoPlay
                  playsInline
                  onEnded={alreadyDone ? undefined : completeLesson}
                />
              )}
            </MediaBox>
            <h2 id="lesson-title">{openLesson.course.title}</h2>
            <p className="sub">{openLesson.unit.title}</p>
            {steps.length > 0 && (
              <ol>{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            )}
            <PrimaryButton type="button" onClick={alreadyDone ? () => setOpenLesson(null) : completeLesson} disabled={saving}>
              <FaCheck size={14} /> {alreadyDone ? 'Close' : saving ? 'Saving...' : 'Mark as done'}
            </PrimaryButton>
          </ModalContent>
        </Modal>
      )}
    </PageContainer>
  );
}