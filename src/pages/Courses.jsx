import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import styled, { keyframes } from 'styled-components';
import { FaCheck, FaLock, FaPlay, FaStar, FaTimes, FaTrophy } from 'react-icons/fa';
import UserNavbar from '../components/UserNavbar';
import { listMedia, fetchDescription } from '../utils/supabaseVideos';
import {
  getLearnerId, loadRoadmapConfig, fetchProgress, markDone, pegCourseIds,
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

/* ---------- Animations ---------- */
const popIn = keyframes`
  from { opacity: 0; transform: translateY(14px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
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
  max-width: 1180px;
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
  ol { margin: 0.5rem 0 0; padding-left: 1.3rem; color: ${C.gray}; }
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

const GhostButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 48px;
  padding: 0 1.2rem;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 10px;
  background: transparent;
  color: ${C.white};
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease;

  &:hover:not(:disabled) { background: rgba(255, 255, 255, 0.08); }
  &:disabled { opacity: 0.35; cursor: not-allowed; }
`;

const ButtonRow = styled.div`
  display: flex;
  gap: 0.7rem;
  margin-top: 1rem;

  > button { flex: 1; width: auto; }
`;

const Segments = styled.div`
  display: flex;
  gap: 4px;
  margin: 0 2.8rem 0.9rem 0;
  min-height: 6px;

  .seg { flex: 1; height: 6px; border-radius: 3px; background: rgba(255, 255, 255, 0.14); }
  .seg.done { background: ${C.green}; }
  .seg.now { background: ${C.white}; }
`;

const PartMeta = styled.p`
  margin: 0.9rem 0 0;
  color: ${C.dim};
  font-size: 0.92rem;
  font-weight: 700;
`;

const DoneBox = styled.div`
  padding: 1.6rem 0.5rem 0.3rem;
  text-align: center;

  .icon {
    width: 84px;
    height: 84px;
    margin: 0 auto 1rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: ${C.green};
    color: #000;
    font-size: 2rem;
  }
  h2 { margin: 0 0 0.4rem; font-size: 1.7rem; }
  p { margin: 0; color: ${C.gray}; }
`;

const MediaBox = styled.div`
  border-radius: 12px;
  overflow: hidden;
  background: #000;
  aspect-ratio: 16 / 9;

  video, img { width: 100%; height: 100%; object-fit: contain; display: block; }
`;

/* ---------- Duolingo-style path ---------- */
const bounce = keyframes`
  0%, 100% { transform: translateX(-50%) translateY(0); }
  50% { transform: translateX(-50%) translateY(-7px); }
`;

// Sideways wiggle of the nodes along the path
const WIGGLE = [0, 46, 74, 46, 0, -46, -74, -46];

const Layout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 330px;
  gap: 2rem;
  align-items: start;

  @media (max-width: 980px) { grid-template-columns: minmax(0, 1fr); }
`;

const Main = styled.div`
  min-width: 0;
  width: 100%;
  max-width: 600px;
  margin: 0 auto;
`;

const MobileBar = styled.div`
  display: none;
  @media (max-width: 980px) { display: block; margin-bottom: 1.2rem; }
`;

const Aside = styled.aside`
  position: sticky;
  top: 92px;
  display: flex;
  flex-direction: column;
  gap: 1rem;

  @media (max-width: 980px) { display: none; }
`;

const SideCard = styled.div`
  padding: 1.1rem 1.2rem 1.2rem;
  border-radius: 16px;
  border: 1px solid ${(p) => (p.$accent ? 'rgba(229, 9, 20, 0.6)' : C.border)};
  background: ${(p) => (p.$done ? 'linear-gradient(135deg, #1f7a3a, #0f3d1d)' : 'linear-gradient(180deg, #151515, #0d0d0d)')};
  box-shadow: ${(p) => (p.$accent ? '0 0 60px rgba(229, 9, 20, 0.14)' : 'none')};

  h3 { margin: 0 0 0.7rem; font-size: 1.05rem; font-weight: 800; }
  .kicker { color: ${C.red}; font-weight: 800; font-size: 0.88rem; }
  .name { margin: 0.15rem 0 0.2rem; font-size: 1.4rem; font-weight: 900; letter-spacing: -0.01em; line-height: 1.15; word-break: break-word; }
  .sub { margin: 0 0 0.9rem; color: ${C.gray}; font-size: 0.95rem; }
  .bar { height: 6px; margin-bottom: 0.9rem; border-radius: 3px; background: rgba(255, 255, 255, 0.12); overflow: hidden; }
  .bar > div { height: 100%; border-radius: 3px; background: ${C.green}; transition: width 0.4s ease; }
  p { margin: 0; color: rgba(255, 255, 255, 0.9); }
`;

const Stats = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.6rem;
  margin-top: 0.9rem;

  .tile { padding: 0.7rem 0.4rem; border-radius: 12px; background: ${C.surface2}; text-align: center; }
  .n { font-size: 1.4rem; font-weight: 900; line-height: 1; }
  .l { margin-top: 0.3rem; font-size: 0.76rem; font-weight: 700; color: ${C.gray}; }
`;

const SectionBlock = styled.section`
  margin-bottom: 1.6rem;
`;

// Sticks to the top while you scroll through its pegs, like Duolingo's unit header
const SectionBanner = styled.div`
  position: sticky;
  top: 80px;
  z-index: 5;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 0.95rem 1.2rem;
  border-radius: 16px;
  background: ${(p) => (p.$done
    ? 'linear-gradient(135deg, #2a9a4a, #176b31)'
    : 'linear-gradient(135deg, #e50914, #9b0710)')};
  box-shadow: 0 6px 0 ${(p) => (p.$done ? '#0f4a22' : '#6b0409')};
  opacity: ${(p) => (p.$locked ? 0.6 : 1)};

  .kicker { font-size: 0.82rem; font-weight: 800; color: rgba(255, 255, 255, 0.82); letter-spacing: 0.04em; }
  h2 { margin: 0.05rem 0 0; font-size: clamp(1.25rem, 3vw, 1.6rem); font-weight: 900; letter-spacing: -0.01em; line-height: 1.15; }
  p { margin: 0.25rem 0 0; font-size: 0.92rem; color: rgba(255, 255, 255, 0.88); }
  .count {
    flex-shrink: 0;
    padding: 0.4rem 0.8rem;
    border-radius: 12px;
    background: rgba(0, 0, 0, 0.28);
    border: 2px solid rgba(255, 255, 255, 0.28);
    font-size: 0.95rem;
    font-weight: 800;
    white-space: nowrap;
  }

  @media (max-width: 768px) { top: 12px; }
`;

const Path = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.7rem;
  padding: 3.4rem 0 1rem;
`;

const NodeWrap = styled.div`
  --wig: 1;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 190px;
  transform: translateX(calc(${(p) => p.$x}px * var(--wig)));

  @media (max-width: 520px) { --wig: 0.7; }
`;

const NODE = {
  done: ['#46d369', '#25883f'],
  current: ['#E50914', '#8d060d'],
  quiz: ['#f5a623', '#99620f'],
  locked: ['#3b3b3b', '#232323'],
};

// The ring shows how much of the peg you have finished (full amber when the quiz is ready)
const RingWrap = styled.div`
  padding: 6px;
  border-radius: 50%;
  background: ${(p) =>
    p.$state === 'quiz'
      ? `conic-gradient(${C.amber} 360deg, ${C.amber} 0)`
      : p.$state === 'current'
        ? `conic-gradient(${C.green} ${p.$deg}deg, rgba(255, 255, 255, 0.16) 0)`
        : 'transparent'};
`;

const Gap = styled.div`
  padding: ${(p) => (p.$state === 'current' || p.$state === 'quiz' ? '5px' : '0')};
  border-radius: 50%;
  background: ${(p) => (p.$state === 'current' || p.$state === 'quiz' ? '#0e0e0e' : 'transparent')};
`;

const Node = styled.button`
  width: 84px;
  height: 84px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 8px;
  border: 0;
  border-radius: 50%;
  background: ${(p) => NODE[p.$state][0]};
  box-shadow: 0 8px 0 ${(p) => NODE[p.$state][1]};
  color: ${(p) => (p.$state === 'locked' ? C.dim : p.$state === 'quiz' ? '#1a1100' : C.white)};
  font-size: 1.9rem;
  cursor: ${(p) => (p.disabled ? 'default' : 'pointer')};
  transition: transform 0.1s ease, box-shadow 0.1s ease;

  &:active:not(:disabled) {
    transform: translateY(6px);
    box-shadow: 0 2px 0 ${(p) => NODE[p.$state][1]};
  }

  @media (max-width: 520px) { width: 72px; height: 72px; font-size: 1.6rem; }
`;

const Bubble = styled.div`
  position: absolute;
  top: -46px;
  left: 50%;
  z-index: 2;
  padding: 0.4rem 1rem;
  border-radius: 12px;
  background: ${C.white};
  color: ${C.red};
  font-size: 0.92rem;
  font-weight: 900;
  letter-spacing: 0.05em;
  white-space: nowrap;
  box-shadow: 0 4px 0 rgba(0, 0, 0, 0.3);
  transform: translateX(-50%);
  animation: ${bounce} 1.2s ease-in-out infinite;
  pointer-events: none;

  &::after {
    content: '';
    position: absolute;
    bottom: -6px;
    left: 50%;
    width: 14px;
    height: 14px;
    border-radius: 3px;
    background: ${C.white};
    transform: translateX(-50%) rotate(45deg);
  }

  @media (prefers-reduced-motion: reduce) { animation: none; }
`;

const NodeLabel = styled.span`
  text-align: center;
  font-size: 1rem;
  font-weight: 800;
  line-height: 1.2;
  color: ${(p) => (p.$locked ? C.dim : C.white)};
  word-break: break-word;

  small { display: block; margin-top: 0.1rem; font-size: 0.84rem; font-weight: 600; color: ${C.dim}; }
`;

export function RoadmapView() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [sections, setSections] = useState([]);
  const [courses, setCourses] = useState({});
  const [progress, setProgress] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [warn, setWarn] = useState('');
  const [player, setPlayer] = useState(null); // { pegId, title, lessons, index, finished }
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

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [cfg, media] = await Promise.all([loadRoadmapConfig(), listMedia('courses')]);
        if (cancelled) return;
        setSections(cfg.sections);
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
    if (!authReady) return undefined;
    let cancelled = false;
    fetchProgress(getLearnerId(currentUser))
      .then((rows) => { if (!cancelled) setProgress(rows); })
      .catch((err) => {
        console.error('Progress load failed:', err);
        if (!cancelled) setWarn(`Your progress could not be loaded: ${err.message}`);
      });
    return () => { cancelled = true; };
  }, [authReady, currentUser]);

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

  // State of every section and peg. A peg unlocks when the peg before it (anywhere) has its quiz passed.
  const view = useMemo(() => {
    let prevCleared = true;
    let currentFound = false;
    return sections.map((section, si) => {
      const pegs = [];
      (section.pegs || []).forEach((peg, pi) => {
        const lessons = pegCourseIds(section, pi).map((id) => courses[id]).filter(Boolean);
        if (lessons.length === 0) return; // an empty peg would block everything after it
        const done = doneLessons[peg.id] || new Set();
        const doneCount = lessons.filter((l) => done.has(l.id)).length;
        const quizDone = passedQuiz.has(peg.id);
        const unlocked = prevCleared;
        const allLessons = doneCount === lessons.length;
        const isCurrent = unlocked && !quizDone && !currentFound;
        if (isCurrent) currentFound = true;
        prevCleared = quizDone;
        const state = !unlocked ? 'locked' : quizDone ? 'done' : allLessons ? 'quiz' : 'current';
        pegs.push({ peg, number: pegs.length + 1, lessons, done, doneCount, state, isCurrent });
      });
      const pegsDone = pegs.filter((p) => p.state === 'done').length;
      return {
        section, index: si, pegs, pegsDone,
        done: pegs.length > 0 && pegsDone === pegs.length,
        locked: pegs.length > 0 && pegs[0].state === 'locked',
      };
    }).filter((s) => s.pegs.length > 0);
  }, [sections, courses, doneLessons, passedQuiz]);

  const allPegs = view.flatMap((s) => s.pegs.map((p) => ({ ...p, sectionTitle: s.section.title })));
  const totalPegs = allPegs.length;
  const donePegs = allPegs.filter((p) => p.state === 'done').length;
  const totalParts = allPegs.reduce((n, p) => n + p.lessons.length, 0);
  const learnedParts = allPegs.reduce((n, p) => n + p.doneCount, 0);
  const sectionsDone = view.filter((s) => s.done).length;
  const overallPct = totalPegs ? Math.round((donePegs / totalPegs) * 100) : 0;
  const focus = allPegs.find((p) => p.isCurrent) || null;

  /* ----- the popup ----- */
  const openPeg = (u) => {
    const firstUndone = u.lessons.findIndex((l) => !u.done.has(l.id));
    setPlayer({
      pegId: u.peg.id,
      title: u.peg.title || `Peg ${u.number}`,
      lessons: u.lessons,
      index: firstUndone < 0 ? 0 : firstUndone,
      finished: firstUndone < 0, // already learned: go straight to the quiz screen
    });
  };

  const part = player && !player.finished ? player.lessons[player.index] : null;

  // Step-by-step text of the part on screen
  useEffect(() => {
    if (!part) { setSteps([]); return undefined; }
    let cancelled = false;
    fetchDescription(part)
      .then((t) => { if (!cancelled) setSteps(t.split('\n').map((l) => l.trim()).filter(Boolean)); })
      .catch(() => { if (!cancelled) setSteps([]); });
    return () => { cancelled = true; };
  }, [part]);

  const next = async () => {
    if (!player || !part || saving) return;
    setSaving(true);
    try {
      await markDone(getLearnerId(currentUser), player.pegId, 'lesson', part.id);
      setProgress((prev) =>
        prev.some((r) => r.kind === 'lesson' && r.unit_id === player.pegId && r.item_id === part.id)
          ? prev
          : [...prev, { unit_id: player.pegId, kind: 'lesson', item_id: part.id }]
      );
    } catch (err) {
      console.error('Could not save progress:', err);
      setWarn(`Could not save your progress: ${err.message}`);
    } finally {
      setSaving(false);
    }
    setPlayer((p) => (p.index >= p.lessons.length - 1 ? { ...p, finished: true } : { ...p, index: p.index + 1 }));
  };

  const back = () => setPlayer((p) => (p.index > 0 ? { ...p, index: p.index - 1 } : p));
  const isImage = (c) => c.type && c.type.startsWith('image/');
  const playerQuizDone = player ? passedQuiz.has(player.pegId) : false;

  const stateText = (u) => {
    if (u.state === 'done') return 'Completed';
    if (u.state === 'quiz') return 'Quiz ready';
    if (u.state === 'locked') return 'Locked';
    return `${u.doneCount}/${u.lessons.length} parts`;
  };
  const bubbleText = (u) => (u.state === 'quiz' ? 'QUIZ' : u.doneCount > 0 ? 'CONTINUE' : 'START');

  return (
    <>
      {warn && <Warn role="alert">{warn}</Warn>}

      {loading ? (
        <StateBox><p>Loading your roadmap...</p></StateBox>
      ) : error ? (
        <StateBox><h2>Could not load the roadmap</h2><p>{error}</p></StateBox>
      ) : view.length === 0 ? (
        <StateBox>
          <h2>No roadmap yet</h2>
          <p>Your teacher has not set up the lessons. Check back soon.</p>
        </StateBox>
      ) : (
        <Layout>
          <Main>
            <MobileBar>
              <OverallBar $pct={overallPct} style={{ marginTop: 0 }}>
                <div className="track"><div className="fill" /></div>
                <span className="label">{donePegs} of {totalPegs} pegs done</span>
              </OverallBar>
            </MobileBar>

            {view.map((s) => (
              <SectionBlock key={s.section.id}>
                <SectionBanner $done={s.done} $locked={s.locked}>
                  <div>
                    <div className="kicker">SECTION {s.index + 1}</div>
                    <h2>{s.section.title || `Section ${s.index + 1}`}</h2>
                    {s.section.description && <p>{s.section.description}</p>}
                  </div>
                  <span className="count">{s.pegsDone}/{s.pegs.length}</span>
                </SectionBanner>

                <Path>
                  {s.pegs.map((u, i) => (
                    <NodeWrap key={u.peg.id} $x={WIGGLE[i % WIGGLE.length]}>
                      {u.isCurrent && <Bubble>{bubbleText(u)}</Bubble>}
                      <RingWrap $state={u.state} $deg={Math.round((u.doneCount / u.lessons.length) * 360)}>
                        <Gap $state={u.state}>
                          <Node
                            type="button"
                            $state={u.state}
                            disabled={u.state === 'locked'}
                            onClick={() => openPeg(u)}
                            aria-label={`Peg ${u.number}${u.peg.title ? `, ${u.peg.title}` : ''}, ${stateText(u)}`}
                          >
                            {u.state === 'done' ? <FaCheck /> : u.state === 'locked' ? <FaLock size={26} /> : u.state === 'quiz' ? <FaStar /> : <FaPlay size={26} />}
                          </Node>
                        </Gap>
                      </RingWrap>
                      <NodeLabel $locked={u.state === 'locked'}>
                        Peg {u.number}{u.peg.title ? ` · ${u.peg.title}` : ''}
                        <small>{stateText(u)}</small>
                      </NodeLabel>
                    </NodeWrap>
                  ))}

                  <NodeWrap $x={WIGGLE[s.pegs.length % WIGGLE.length]}>
                    <RingWrap $state="locked">
                      <Gap $state="locked">
                        <Node type="button" $state={s.done ? 'done' : 'locked'} disabled aria-label={s.done ? 'Section complete' : 'Section locked until all pegs are done'}>
                          <FaTrophy />
                        </Node>
                      </Gap>
                    </RingWrap>
                    <NodeLabel $locked={!s.done}>
                      {s.done ? 'Section complete' : 'Finish all pegs'}
                    </NodeLabel>
                  </NodeWrap>
                </Path>
              </SectionBlock>
            ))}
          </Main>

          <Aside>
            {focus ? (
              <SideCard $accent>
                <div className="kicker">{focus.doneCount > 0 ? 'Continue where you left off' : 'Up next'}</div>
                <div className="name">Peg {focus.number}{focus.peg.title ? ` · ${focus.peg.title}` : ''}</div>
                <p className="sub">{focus.sectionTitle} · {focus.doneCount}/{focus.lessons.length} parts</p>
                <div className="bar"><div style={{ width: `${Math.round((focus.doneCount / focus.lessons.length) * 100)}%` }} /></div>
                <PrimaryButton type="button" onClick={() => openPeg(focus)}>
                  {focus.state === 'quiz' ? <><FaStar size={14} /> Take the quiz</> : <><FaPlay size={13} /> {focus.doneCount > 0 ? 'Continue' : 'Start'}</>}
                </PrimaryButton>
              </SideCard>
            ) : (
              <SideCard $done>
                <div className="kicker" style={{ color: '#fff' }}>All done</div>
                <div className="name">You finished the roadmap</div>
                <p>Every peg is complete. Tap any peg to review it.</p>
              </SideCard>
            )}

            <SideCard>
              <h3>Your progress</h3>
              <OverallBar $pct={overallPct} style={{ marginTop: 0 }}>
                <div className="track"><div className="fill" /></div>
                <span className="label">{overallPct}%</span>
              </OverallBar>
              <Stats>
                <div className="tile"><div className="n">{donePegs}/{totalPegs}</div><div className="l">Pegs done</div></div>
                <div className="tile"><div className="n">{learnedParts}/{totalParts}</div><div className="l">Parts learned</div></div>
                <div className="tile"><div className="n">{sectionsDone}/{view.length}</div><div className="l">Sections</div></div>
              </Stats>
            </SideCard>
          </Aside>
        </Layout>
      )}

      {player && (
        <Modal onClick={(e) => e.target === e.currentTarget && setPlayer(null)}>
          <ModalContent role="dialog" aria-modal="true" aria-label={player.title}>
            <CloseButton type="button" onClick={() => setPlayer(null)} aria-label="Close">
              <FaTimes size={14} />
            </CloseButton>

            <Segments aria-hidden="true">
              {player.lessons.map((l, i) => (
                <div
                  key={l.id}
                  className={`seg${player.finished || i < player.index ? ' done' : i === player.index ? ' now' : ''}`}
                />
              ))}
            </Segments>

            {player.finished ? (
              <DoneBox>
                <div className="icon"><FaCheck /></div>
                <h2>{playerQuizDone ? 'Peg completed' : 'All parts learned'}</h2>
                <p>
                  {playerQuizDone
                    ? 'You already passed this quiz. You can review the parts any time.'
                    : 'Take the quiz on these parts to unlock the next peg.'}
                </p>
                <ButtonRow>
                  <GhostButton type="button" onClick={() => setPlayer((p) => ({ ...p, index: 0, finished: false }))}>
                    Review parts
                  </GhostButton>
                  {playerQuizDone ? (
                    <PrimaryButton type="button" onClick={() => setPlayer(null)}>Continue</PrimaryButton>
                  ) : (
                    <PrimaryButton type="button" onClick={() => navigate(`/quiz?unit=${encodeURIComponent(player.pegId)}`)}>
                      <FaStar size={14} /> Take the quiz
                    </PrimaryButton>
                  )}
                </ButtonRow>
              </DoneBox>
            ) : (
              <>
                <MediaBox>
                  {isImage(part) ? (
                    <img src={part.url} alt={part.title} />
                  ) : (
                    <video key={part.id} src={part.url} controls autoPlay playsInline loop />
                  )}
                </MediaBox>
                <PartMeta>{player.title} · Part {player.index + 1} of {player.lessons.length}</PartMeta>
                <h2>{part.title}</h2>
                {steps.length > 0 && <ol>{steps.map((st, i) => <li key={i}>{st}</li>)}</ol>}
                <ButtonRow>
                  <GhostButton type="button" onClick={back} disabled={player.index === 0}>Back</GhostButton>
                  <PrimaryButton type="button" onClick={next} disabled={saving}>
                    {saving ? 'Saving...' : player.index === player.lessons.length - 1 ? 'Finish' : 'Next'}
                  </PrimaryButton>
                </ButtonRow>
              </>
            )}
          </ModalContent>
        </Modal>
      )}
    </>
  );
}

/* ---------- Standalone page (/roadmap). Courses can render <RoadmapView /> instead. ---------- */
export default function Roadmap() {
  return (
    <PageContainer>
      <UserNavbar />
      <Content>
        <Hero>
          <h1>Your roadmap</h1>
          <p>Tap a peg to learn its signs, then pass the quiz to unlock the next one.</p>
        </Hero>
        <RoadmapView />
      </Content>
    </PageContainer>
  );
}