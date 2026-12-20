import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, listMedia } from '../utils/supabaseVideos';
import { getLearnerId, markDone, loadRoadmapConfig, findPeg } from '../utils/roadmapProgress';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import styled, { keyframes } from 'styled-components';
import { FaCheck, FaTimes, FaPlay, FaRedo, FaArrowLeft, FaCommentDots } from 'react-icons/fa';
import UserNavbar from '../components/UserNavbar';
import FeedbackModal from '../components/FeedbackModal';

/* ---------- Tokens (same as the Courses page) ---------- */
const C = {
  bg: '#0b0b0b',
  surface: '#141414',
  surface2: '#1a1a1a',
  surface3: '#222222',
  border: 'rgba(255, 255, 255, 0.09)',
  red: '#E50914',
  redHover: '#f6121d',
  green: '#46d369',
  white: '#FFFFFF',
  gray: '#B3B3B3',
  dim: '#737373',
};
const FONT = "'Figtree', 'Segoe UI', Helvetica, Arial, sans-serif";
const LETTERS = ['A', 'B', 'C', 'D'];

/* ---------- Animations ---------- */
const popIn = keyframes`
  from { opacity: 0; transform: translateY(14px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
`;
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
  button { font-family: ${FONT}; }
  button:focus-visible {
    outline: 3px solid ${C.white};
    outline-offset: 2px;
  }
`;

const Content = styled.main`
  flex: 1;
  width: 100%;
  padding: 110px 4% 3rem;
  display: flex;
  flex-direction: column;
  align-items: center;
`;

const Hero = styled.header`
  width: 100%;
  max-width: 880px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.2rem;

  h1 {
    margin: 0;
    font-size: clamp(2rem, 5vw, 3.2rem);
    font-weight: 900;
    letter-spacing: -0.02em;
    line-height: 1.05;
  }
  p {
    margin: 0.5rem 0 0;
    color: ${C.gray};
    font-size: 1.05rem;
  }
`;

const ProgressPill = styled.span`
  padding: 0.45rem 1rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: ${C.white};
  font-size: 0.92rem;
  font-weight: 700;
  white-space: nowrap;
`;

/* ---------- Progress bar (segmented, Netflix-red) ---------- */
const Segments = styled.div`
  width: 100%;
  max-width: 880px;
  display: flex;
  gap: 6px;
  margin-bottom: 1.5rem;
`;

const Segment = styled.div`
  flex: 1;
  height: 5px;
  border-radius: 3px;
  background: ${(p) => (p.$done ? C.red : p.$current ? 'rgba(229, 9, 20, 0.45)' : 'rgba(255, 255, 255, 0.12)')};
  transition: background 0.3s ease;
`;

/* ---------- Cards ---------- */
const Panel = styled.section`
  width: 100%;
  max-width: 880px;
  border-radius: 16px;
  border: 1px solid ${C.border};
  background: linear-gradient(180deg, #121212, #0b0b0b);
  box-shadow: 0 40px 100px rgba(0, 0, 0, 0.6), 0 0 80px rgba(229, 9, 20, 0.1);
  overflow: hidden;
  animation: ${popIn} 0.25s ease-out;
`;

const PanelBody = styled.div`
  padding: 1.4rem 1.6rem 1.7rem;

  h2 {
    margin: 0;
    font-size: clamp(1.3rem, 3vw, 1.8rem);
    font-weight: 900;
    letter-spacing: -0.01em;
    line-height: 1.2;
  }
  .sub {
    margin: 0.4rem 0 0;
    color: ${C.gray};
    font-size: 0.98rem;
  }
`;

const MediaFrame = styled.div`
  position: relative;
  background: #000;
  display: flex;
  justify-content: center;
  align-items: center;
  height: 380px;

  img, video {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    background: #000;
  }

  &::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 80px;
    pointer-events: none;
    background: linear-gradient(0deg, #0e0e0e, transparent);
  }

  @media (max-width: 768px) { height: 260px; }
  @media (max-width: 480px) { height: 200px; }
`;

const AnswerGrid = styled.div`
  margin-top: 1.2rem;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.8rem;

  @media (max-width: 640px) { grid-template-columns: 1fr; }
`;

const accent = (p) => {
  if (p.$correct || p.$reveal) return C.green;
  if (p.$wrong) return C.red;
  return null;
};

const AnswerButton = styled.button`
  display: flex;
  align-items: center;
  gap: 0.85rem;
  width: 100%;
  padding: 0.85rem 1rem;
  text-align: left;
  color: ${(p) => accent(p) || '#e6e6e6'};
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.4;
  cursor: ${(p) => (p.disabled ? 'default' : 'pointer')};
  border-radius: 10px;
  border: 1px solid ${(p) => (accent(p) ? accent(p) : C.border)};
  background: ${(p) =>
    p.$correct || p.$reveal
      ? 'rgba(70, 211, 105, 0.12)'
      : p.$wrong
        ? 'rgba(229, 9, 20, 0.16)'
        : C.surface2};
  opacity: ${(p) => (p.disabled && !p.$correct && !p.$wrong && !p.$reveal ? 0.55 : 1)};
  transition: transform 0.2s ease, border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
  word-break: break-word;

  .badge {
    flex-shrink: 0;
    width: 30px;
    height: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: ${(p) => accent(p) || C.red};
    color: ${C.white};
    font-size: 0.85rem;
    font-weight: 800;
  }
  .label { flex: 1; }
  .mark { flex-shrink: 0; display: flex; font-size: 1rem; }

  &:hover:not(:disabled) {
    transform: translateY(-2px);
    border-color: rgba(255, 255, 255, 0.35);
    background: ${C.surface3};
    box-shadow: 0 12px 28px rgba(0, 0, 0, 0.6);
  }
`;

const Legend = styled.div`
  display: flex;
  gap: 0.6rem;
  margin-top: 1rem;
  flex-wrap: wrap;
  animation: ${slideUp} 0.2s ease;
`;

const LegendPill = styled.span`
  padding: 0.15rem 0.7rem;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 700;
  background: ${(p) => (p.$good ? 'rgba(70, 211, 105, 0.16)' : 'rgba(229, 9, 20, 0.16)')};
  color: ${(p) => (p.$good ? C.green : '#ff8b92')};
`;

/* ---------- Welcome / result ---------- */
const CenterBox = styled(Panel)`
  max-width: 620px;
  text-align: center;
  padding: 2.4rem 1.6rem;

  h2 {
    margin: 0 0 0.8rem;
    font-size: clamp(1.8rem, 4vw, 2.4rem);
    font-weight: 900;
    letter-spacing: -0.02em;
  }
  .message {
    margin: 0 auto;
    max-width: 480px;
    color: ${C.gray};
    font-size: 1.05rem;
  }
  .status {
    margin: 1rem 0 0;
    font-size: 0.92rem;
    font-weight: 600;
  }
  .status.ok { color: ${C.green}; }
  .status.warn { color: #ff8b92; }
  .status.info { color: ${C.gray}; }
`;

const ScoreWrap = styled.div`
  margin: 1.4rem 0;

  .score {
    display: block;
    font-size: clamp(3.2rem, 10vw, 4.8rem);
    font-weight: 900;
    letter-spacing: -0.03em;
    line-height: 1;
    color: ${C.red};
  }
  .score-text {
    display: block;
    margin-top: 0.4rem;
    color: ${C.dim};
    font-size: 0.9rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.12em;
  }
`;

const ButtonRow = styled.div`
  margin-top: 1.8rem;
  display: flex;
  justify-content: center;
  gap: 0.8rem;
  flex-wrap: wrap;
`;

const PrimaryButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  padding: 0.9rem 2rem;
  border: 0;
  border-radius: 10px;
  background: ${C.red};
  color: ${C.white};
  font-size: 1.05rem;
  font-weight: 800;
  letter-spacing: 0.01em;
  cursor: pointer;
  box-shadow: 0 12px 30px rgba(229, 9, 20, 0.4);
  transition: background 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;

  &:hover {
    background: ${C.redHover};
    transform: translateY(-2px);
    box-shadow: 0 16px 36px rgba(229, 9, 20, 0.55);
  }
  &:active { transform: translateY(0); }
  &:disabled { opacity: 0.45; cursor: not-allowed; transform: none; box-shadow: none; }
`;

const GhostButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  padding: 0.9rem 1.6rem;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 10px;
  background: transparent;
  color: ${C.white};
  font-size: 1.05rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease;

  &:hover { background: rgba(255, 255, 255, 0.08); }
`;


const PassBadge = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.4rem;
  padding: 0.35rem 1rem;
  border-radius: 999px;
  font-size: 0.95rem;
  font-weight: 800;
  background: ${(p) => (p.$passed ? 'rgba(70, 211, 105, 0.14)' : 'rgba(229, 9, 20, 0.16)')};
  color: ${(p) => (p.$passed ? C.green : '#ff8b92')};
  border: 1px solid ${(p) => (p.$passed ? C.green : C.red)};
`;

const PassNote = styled.p`
  margin: 0.6rem 0 0;
  color: ${C.dim};
  font-size: 0.85rem;
`;

/* ---------- Quiz settings (editable from the admin Quiz page) ---------- */
const DEFAULT_QUIZ = { questionCount: 7, passingScore: 70, feedbackDelay: 2, excludedCourseIds: [] };
const DEFAULT_SITE = { allowAnonymous: true, feedbackEnabled: true };

const shuffle = (arr) => [...arr].sort(() => 0.5 - Math.random());

// Pick the questions, and take the wrong answers from the whole pool
const buildQuiz = (pool, count, distractorPool = pool) => {
  const picked = shuffle(pool).slice(0, count);
  const titles = [...new Set(distractorPool.map((p) => p.title))];
  const choices = picked.map((image) => {
    const wrong = shuffle(titles.filter((t) => t !== image.title)).slice(0, 3);
    return { image, choices: shuffle([image.title, ...wrong]) };
  });
  return { picked, choices };
};

/* ---------- Toast ---------- */
const Toast = styled.div`
  position: fixed;
  bottom: 20px;
  right: 20px;
  z-index: 1000;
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
  border-left: 4px solid ${(p) => (p.$success ? C.green : C.red)};
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.7);
  animation: ${slideUp} 0.2s ease;

  .icon { display: flex; color: ${(p) => (p.$success ? C.green : C.red)}; }
`;

/* ---------- Page ---------- */
const QuizPage = () => {
  const [state, setState] = useState({
    pool: [],
    images: [],
    currentIndex: 0,
    score: 0,
    quizCompleted: false,
    answerChoices: [],
    quizStarted: false,
    selectedAnswer: null,
    showFeedback: false,
    answers: [],
    notification: { show: false, message: '', success: true },
    quizId: `quiz-${Date.now()}`,
    savingToFirestore: false,
  });
  const [config, setConfig] = useState(DEFAULT_QUIZ);
  const [site, setSite] = useState(DEFAULT_SITE);
  const [quizLoading, setQuizLoading] = useState(true);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [loadInfo, setLoadInfo] = useState(null); // why the quiz is empty, shown on the welcome screen

  const [currentUser, setCurrentUser] = useState(null);
  const [isUserLoading, setIsUserLoading] = useState(true);
  const savedFor = useRef(null);
  const navigate = useNavigate();
  // /quiz?unit=<peg id> -> a roadmap peg quiz (questions only from that peg's parts)
  const [unitId] = useState(() => new URLSearchParams(window.location.search).get('unit'));
  const distractors = useRef([]);

  // Load the font once (same as Courses)
  useEffect(() => {
    if (document.getElementById('figtree-font')) return;
    const link = document.createElement('link');
    link.id = 'figtree-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  // Check for authenticated user
  useEffect(() => {
    const auth = getAuth();
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setIsUserLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Load admin settings + course images, then build the quiz
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        // `settings` table: key text primary key ('quiz' | 'site'), value jsonb
        const { data: settingRows } = await supabase
          .from('settings')
          .select('key, value')
          .in('key', ['quiz', 'site']);
        const byKey = Object.fromEntries((settingRows || []).map((r) => [r.key, r.value]));
        const quizCfg = { ...DEFAULT_QUIZ, ...(byKey.quiz || {}) };
        const siteCfg = { ...DEFAULT_SITE, ...(byKey.site || {}) };
        const excluded = Array.isArray(quizCfg.excludedCourseIds) ? quizCfg.excludedCourseIds : [];

        // Same source as the Courses page and the admin Quiz page (Supabase)
        const media = await listMedia('courses');
        const all = media.map((m) => {
          const image = m.type && m.type.startsWith('image/') ? m.url : m.thumbnailUrl || null;
          return {
            id: m.id,
            title: m.title || String(m.id),
            thumbnailUrl: image,
            videoSrc: image ? null : m.url,
          };
        });

        let pool = all.filter((c) => !excluded.includes(c.id));
        distractors.current = pool;
        if (unitId) {
          // Peg quiz: ask only about this peg's parts, but take wrong answers from every course
          const found = findPeg(await loadRoadmapConfig(), unitId);
          if (!found) throw new Error('This roadmap peg no longer exists.');
          const ids = new Set(found.courseIds);
          pool = all.filter((c) => ids.has(c.id));
          distractors.current = all;
          if (pool.length === 0) throw new Error('This peg has no lessons yet.');
        }
        if (!cancelled) setLoadInfo({ found: all.length, excluded: all.length - pool.length, needed: 4 });
        const { picked, choices } = buildQuiz(pool, Math.min(quizCfg.questionCount, pool.length), distractors.current);

        if (cancelled) return;
        setConfig(quizCfg);
        setSite(siteCfg);
        setState((prev) => ({ ...prev, pool, images: picked, answerChoices: choices }));
      } catch (error) {
        console.error('Error fetching quiz content:', error);
        if (!cancelled) setLoadInfo({ error: (error && (error.message || error.code)) || String(error) });
        if (!cancelled) showNotification('Failed to load quiz content', false);
      } finally {
        if (!cancelled) setQuizLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showNotification = (message, success = true) => {
    setState((prev) => ({ ...prev, notification: { show: true, message, success } }));
    setTimeout(() => {
      setState((prev) => ({ ...prev, notification: { ...prev.notification, show: false } }));
    }, 3000);
  };

  const total = state.images.length;
  const passed = total > 0 && (state.score / total) * 100 >= config.passingScore;

  const saveQuizResults = async () => {
    try {
      setState((prev) => ({ ...prev, savingToFirestore: true }));

      const anonymousUserId = `anonymous-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // `quiz_results` table (created_at should default to now())
      const quizData = {
        user_id: currentUser ? currentUser.uid : anonymousUserId,
        user_name: currentUser ? currentUser.displayName || 'User' : 'Anonymous User',
        email: currentUser ? currentUser.email : 'anonymous@example.com',
        quiz_id: state.quizId,
        total_questions: total,
        score: state.score,
        percentage: Math.round((state.score / total) * 100),
        passing_score: config.passingScore,
        passed,
        answers: state.answers.map((answer) => ({
          questionId: answer.questionId,
          questionTitle: answer.questionTitle,
          selectedAnswer: answer.selectedAnswer,
          correctAnswer: answer.correctAnswer,
          isCorrect: answer.isCorrect,
        })),
      };

      const { error: saveError } = await supabase.from('quiz_results').insert(quizData);
      if (saveError) {
        console.error('Supabase save error:', saveError);
        showNotification('Failed to save quiz results: ' + saveError.message, false);
      } else {
        showNotification('Quiz results saved successfully!', true);
      }
      if (unitId && passed) {
        try {
          await markDone(getLearnerId(currentUser), unitId, 'quiz', 'unit');
        } catch (progressError) {
          console.error('Could not save roadmap progress:', progressError);
        }
      }
    } catch (error) {
      console.error('Error preparing quiz results:', error);
      showNotification('Failed to save quiz results', false);
    } finally {
      setState((prev) => ({ ...prev, savingToFirestore: false }));
    }
  };

  // Save once per attempt, after the final answer has been counted
  useEffect(() => {
    if (state.quizCompleted && savedFor.current !== state.quizId) {
      savedFor.current = state.quizId;
      saveQuizResults();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.quizCompleted, state.quizId]);

  const handleAnswer = (selectedChoice) => {
    const currentImage = state.images[state.currentIndex];
    const correctAnswer = currentImage.title;
    const isCorrect = selectedChoice === correctAnswer;

    const answerRecord = {
      questionId: currentImage.id,
      questionTitle: correctAnswer,
      selectedAnswer: selectedChoice,
      correctAnswer,
      isCorrect,
      timestamp: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      selectedAnswer: selectedChoice,
      showFeedback: true,
      answers: [...prev.answers, answerRecord],
    }));

    setTimeout(() => {
      setState((prev) => {
        const newScore = isCorrect ? prev.score + 1 : prev.score;
        const nextIndex = prev.currentIndex + 1;
        const completed = nextIndex >= prev.images.length;

        return {
          ...prev,
          score: newScore,
          currentIndex: completed ? prev.currentIndex : nextIndex,
          quizCompleted: completed,
          showFeedback: false,
          selectedAnswer: null,
        };
      });
    }, config.feedbackDelay * 1000);
  };

  const handleStartQuiz = () => setState((prev) => ({ ...prev, quizStarted: true }));
  const handleReturnToCourses = () => navigate(unitId ? '/courses?view=roadmap' : '/courses');

  // New random questions every retake
  const handleRetakeQuiz = () => {
    setState((prev) => {
      const { picked, choices } = buildQuiz(prev.pool, Math.min(config.questionCount, prev.pool.length), distractors.current);
      return {
        ...prev,
        images: picked,
        answerChoices: choices,
        currentIndex: 0,
        score: 0,
        quizCompleted: false,
        answers: [],
        selectedAnswer: null,
        showFeedback: false,
        quizId: `quiz-${Date.now()}`,
      };
    });
  };

  const getResultMessage = () => {
    const percentage = (state.score / total) * 100;
    if (percentage >= 90) return 'Outstanding! You have excellent knowledge of these courses.';
    if (percentage >= 70) return 'Great job! You have a solid understanding of the material.';
    if (percentage >= 50) return "Good effort! You're on the right track with your learning.";
    return 'Keep practicing! Review the courses to improve your knowledge.';
  };

  const currentQuestion = state.images[state.currentIndex];
  const needsLogin = !site.allowAnonymous && !isUserLoading && !currentUser;
  const canStart = !quizLoading && total > 0 && !needsLogin && !isUserLoading;

  return (
    <PageContainer>
      <UserNavbar />

      <Content>
        {!state.quizStarted ? (
          /* ---------- Welcome ---------- */
          <CenterBox>
            <h2>Course Quiz</h2>
            <p className="message">
              {quizLoading
                ? 'Getting your quiz ready...'
                : total > 0
                  ? `Test your knowledge of the courses you've studied. This quiz contains ${total} questions about the course materials.`
                  : 'The quiz is not available right now. Please check back soon.'}
            </p>
            {!quizLoading && total === 0 && loadInfo && (
              <p className="status warn">
                {loadInfo.error
                  ? `Could not load: ${loadInfo.error}`
                  : `Found ${loadInfo.found} course(s), ${loadInfo.excluded} excluded in Quiz Settings.`}
              </p>
            )}
            {isUserLoading ? (
              <p className="status info">Checking login status...</p>
            ) : currentUser ? (
              <p className="status ok">Logged in as: {currentUser.email}</p>
            ) : needsLogin ? (
              <p className="status warn">Please log in to take this quiz.</p>
            ) : (
              <p className="status warn">You're not logged in. Results will be saved anonymously.</p>
            )}
            {canStart && <PassNote>Score {config.passingScore}% or more to pass.</PassNote>}
            <ButtonRow>
              <PrimaryButton type="button" onClick={handleStartQuiz} disabled={!canStart}>
                <FaPlay size={14} /> Start Quiz
              </PrimaryButton>
              <GhostButton type="button" onClick={handleReturnToCourses}>
                <FaArrowLeft size={14} /> {unitId ? 'Back to Roadmap' : 'Back to Courses'}
              </GhostButton>
            </ButtonRow>
          </CenterBox>
        ) : state.quizCompleted ? (
          /* ---------- Results ---------- */
          <CenterBox>
            <h2>Quiz Completed!</h2>
            <ScoreWrap>
              <span className="score">{state.score}/{total}</span>
              <span className="score-text">Your Score</span>
              <PassBadge $passed={passed}>
                {passed ? <><FaCheck size={12} /> Passed</> : 'Not passed yet'}
              </PassBadge>
              <PassNote>Pass mark: {config.passingScore}%</PassNote>
            </ScoreWrap>
            <p className="message">{getResultMessage()}</p>
            {state.savingToFirestore && <p className="status info">Saving your results...</p>}
            <ButtonRow>
              <PrimaryButton type="button" onClick={handleRetakeQuiz}>
                <FaRedo size={14} /> Retake Quiz
              </PrimaryButton>
              <GhostButton type="button" onClick={handleReturnToCourses}>
                <FaArrowLeft size={14} /> {unitId ? 'Back to Roadmap' : 'Back to Courses'}
              </GhostButton>
              {site.feedbackEnabled && (
                <GhostButton type="button" onClick={() => setFeedbackOpen(true)}>
                  <FaCommentDots size={14} /> Send feedback
                </GhostButton>
              )}
            </ButtonRow>
          </CenterBox>
        ) : (
          /* ---------- Questions ---------- */
          <>
            <Hero>
              <div>
                <h1>Course Quiz</h1>
                <p>Pick the right title for each course.</p>
              </div>
              <ProgressPill>
                Question {state.currentIndex + 1} of {total}
              </ProgressPill>
            </Hero>

            <Segments aria-hidden="true">
              {state.images.map((img, i) => (
                <Segment key={img.id} $done={i < state.currentIndex} $current={i === state.currentIndex} />
              ))}
            </Segments>

            {currentQuestion && (
              <Panel key={state.currentIndex}>
                <MediaFrame>
                  {currentQuestion.thumbnailUrl ? (
                    <img src={currentQuestion.thumbnailUrl} alt={`Question ${state.currentIndex + 1}`} />
                  ) : (
                    <video src={`${currentQuestion.videoSrc}#t=0.5`} muted preload="metadata" playsInline />
                  )}
                </MediaFrame>

                <PanelBody>
                  <h2>Which course is shown in this image?</h2>
                  <p className="sub">Select the correct title for this course</p>

                  {state.showFeedback && (
                    <Legend>
                      <LegendPill $good>Correct answer</LegendPill>
                      <LegendPill>Wrong answer</LegendPill>
                    </Legend>
                  )}

                  <AnswerGrid>
                    {state.answerChoices[state.currentIndex]?.choices.map((choice, index) => {
                      const isCorrectAnswer = choice === currentQuestion.title;
                      const isSelected = choice === state.selectedAnswer;
                      const correct = state.showFeedback && isSelected && isCorrectAnswer;
                      const wrong = state.showFeedback && isSelected && !isCorrectAnswer;
                      const reveal = state.showFeedback && isCorrectAnswer && !isSelected;

                      return (
                        <AnswerButton
                          key={index}
                          type="button"
                          onClick={() => !state.showFeedback && handleAnswer(choice)}
                          disabled={state.showFeedback}
                          $correct={correct}
                          $wrong={wrong}
                          $reveal={reveal}
                        >
                          <span className="badge">{LETTERS[index] || index + 1}</span>
                          <span className="label">{choice}</span>
                          {(correct || reveal) && <span className="mark"><FaCheck /></span>}
                          {wrong && <span className="mark"><FaTimes /></span>}
                        </AnswerButton>
                      );
                    })}
                  </AnswerGrid>
                </PanelBody>
              </Panel>
            )}
          </>
        )}
      </Content>

      {state.notification.show && (
        <Toast $success={state.notification.success} role="status">
          <span className="icon">{state.notification.success ? <FaCheck /> : <FaTimes />}</span>
          {state.notification.message}
        </Toast>
      )}

      <FeedbackModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} user={currentUser} page="quiz" />
    </PageContainer>
  );
};

export default QuizPage;