import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styled, { keyframes } from 'styled-components';
import {
  FaPlay, FaSearch, FaTimes, FaExclamationCircle, FaImage,
} from 'react-icons/fa';
import UserNavbar from '../components/UserNavbar';
import { listMedia, fetchDescription, CATEGORIES } from '../utils/supabaseVideos';

/* ---------- Tokens (same family as the admin pages) ---------- */
const C = {
  bg: '#0b0b0b',
  surface: '#141414',
  surface2: '#1a1a1a',
  surface3: '#222222',
  border: 'rgba(255, 255, 255, 0.09)',
  red: '#E50914',
  redHover: '#f6121d',
  white: '#FFFFFF',
  gray: '#B3B3B3',
  dim: '#737373',
};
const FONT = "'Figtree', 'Segoe UI', Helvetica, Arial, sans-serif";

/* ---------- Helpers ---------- */
// "common_words" / "Common Words" / "Common_Words" all become one category
const catKey = (c) => String(c || 'Uncategorized').trim().toLowerCase().replace(/[\s_]+/g, ' ');
const prettyCat = (c) =>
  String(c || 'Uncategorized')
    .replace(/_/g, ' ')
    .trim()
    .replace(/\b\w/g, (m) => m.toUpperCase());
const toTagList = (tags) =>
  Array.isArray(tags) ? tags : String(tags || '').split(',').map((t) => t.trim()).filter(Boolean);
const isImage = (type) => !!type && type.startsWith('image/');
// "1. Do this\n2) Then this" -> ['Do this', 'Then this'] (one step per line, numbering optional)
const toSteps = (text) =>
  String(text || '')
    .split('\n')
    .map((l) => l.trim().replace(/^(\d+[.)]|[-*\u2022])\s*/, ''))
    .filter(Boolean);

/* ---------- Animations ---------- */
const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;
const popIn = keyframes`
  from { opacity: 0; transform: translateY(14px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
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
`;

const Hero = styled.header`
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1.5rem;
  flex-wrap: wrap;
  margin-bottom: 1.5rem;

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

const SearchWrap = styled.div`
  position: relative;
  width: 100%;
  max-width: 340px;

  @media (max-width: 640px) { max-width: none; }
`;

const SearchIcon = styled.span`
  position: absolute;
  left: 1rem;
  top: 50%;
  transform: translateY(-50%);
  color: ${C.dim};
  display: flex;
  pointer-events: none;
`;

const SearchInput = styled.input`
  width: 100%;
  height: 48px;
  padding: 0 2.6rem;
  border: 1px solid ${C.border};
  border-radius: 10px;
  background: ${C.surface2};
  color: ${C.white};
  font-size: 1rem;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;

  &::placeholder { color: ${C.dim}; }
  &:focus {
    outline: none;
    border-color: ${C.white};
    background: ${C.surface3};
    box-shadow: 0 0 0 4px rgba(229, 9, 20, 0.3);
  }
`;

const ClearBtn = styled.button`
  position: absolute;
  right: 0.5rem;
  top: 50%;
  transform: translateY(-50%);
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: ${C.gray};
  cursor: pointer;

  &:hover { color: ${C.white}; background: rgba(255, 255, 255, 0.1); }
`;

/* ---------- Category chips ---------- */
const Chips = styled.div`
  display: flex;
  gap: 0.6rem;
  margin-bottom: 0.5rem;
  flex-wrap: wrap;
`;

const Chip = styled.button`
  flex-shrink: 0;
  padding: 0.55rem 1.1rem;
  border-radius: 999px;
  border: 1px solid ${(p) => (p.$active ? C.white : 'rgba(255, 255, 255, 0.2)')};
  background: ${(p) => (p.$active ? C.white : 'transparent')};
  color: ${(p) => (p.$active ? '#000' : C.white)};
  font-size: 0.92rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;

  &:hover { border-color: ${C.white}; background: ${(p) => (p.$active ? C.white : 'rgba(255, 255, 255, 0.1)')}; }
`;

const Count = styled.p`
  margin: 0.9rem 0 0.4rem;
  color: ${C.dim};
  font-size: 0.9rem;
`;

/* ---------- Category sections ---------- */
const RowSection = styled.section`
  margin-top: 1.8rem;

  h2 {
    margin: 0;
    font-size: 1.3rem;
    font-weight: 800;
    letter-spacing: -0.01em;
  }
`;

/* ---------- Grid (when one category is chosen) ---------- */
const Grid = styled.div`
  margin-top: 1rem;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 1.1rem;

  @media (max-width: 480px) { grid-template-columns: 1fr; }
`;

/* ---------- Card ---------- */
const CardButton = styled.button`
  width: 100%;
  padding: 0;
  text-align: left;
  color: ${C.white};
  cursor: pointer;
  border: 1px solid ${C.border};
  border-radius: 12px;
  overflow: hidden;
  background: ${C.surface};
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;

  &:hover, &:focus-visible {
    transform: scale(1.06);
    z-index: 3;
    border-color: rgba(255, 255, 255, 0.25);
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.7);
  }
  &:hover .play-circle, &:focus-visible .play-circle { opacity: 1; transform: scale(1); }
  &:hover .shade { opacity: 0.55; }
`;

const Thumb = styled.div`
  position: relative;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: #050505;
  display: flex;
  align-items: center;
  justify-content: center;
  color: ${C.dim};
  font-size: 1.8rem;

  img, video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
  }
  .shade {
    position: absolute;
    inset: 0;
    background: linear-gradient(0deg, rgba(0, 0, 0, 0.75) 0%, transparent 55%);
    opacity: 0.8;
    transition: opacity 0.25s ease;
  }
  .play-circle {
    position: absolute;
    left: 50%;
    top: 50%;
    margin: -24px 0 0 -24px;
    width: 48px;
    height: 48px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    border: 2px solid ${C.white};
    background: rgba(0, 0, 0, 0.6);
    color: ${C.white};
    font-size: 1rem;
    padding-left: 3px;
    opacity: 0;
    transform: scale(0.85);
    transition: opacity 0.25s ease, transform 0.25s ease;
  }
`;

const CardBody = styled.div`
  padding: 0.8rem 0.95rem 0.95rem;

  h3 {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    line-height: 1.3;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
`;

const PillRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.5rem;
`;

const CatPill = styled.span`
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  background: rgba(229, 9, 20, 0.16);
  color: #ff8b92;
  font-size: 0.75rem;
  font-weight: 700;
`;

const TagPill = styled.span`
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  background: ${C.surface3};
  color: ${C.gray};
  font-size: 0.75rem;
`;

/* ---------- States ---------- */
const Skeleton = styled.div`
  width: 100%;
  aspect-ratio: 16 / 11;
  border-radius: 12px;
  background: linear-gradient(90deg, ${C.surface} 25%, ${C.surface3} 37%, ${C.surface} 63%);
  background-size: 800px 100%;
  animation: ${shimmer} 1.4s infinite linear;
`;

const StateBox = styled.div`
  margin-top: 3rem;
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

const GhostButton = styled.button`
  padding: 0.6rem 1.2rem;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 10px;
  background: transparent;
  color: ${C.white};
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease;

  &:hover { background: rgba(255, 255, 255, 0.08); }
`;

/* ---------- Quiz button ---------- */
const QuizWrap = styled.div`
  margin-top: 3rem;
  display: flex;
  justify-content: center;
`;

const QuizButton = styled.button`
  padding: 1rem 2.6rem;
  border: 0;
  border-radius: 10px;
  background: ${C.red};
  color: ${C.white};
  font-size: 1.1rem;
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
`;

/* ---------- Detail modal ---------- */
const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
  background: rgba(0, 0, 0, 0.82);
  backdrop-filter: blur(4px);
  animation: ${fadeIn} 0.2s ease;
`;

const ModalBox = styled.div`
  position: relative;
  width: 100%;
  max-width: 900px;
  max-height: 92vh;
  overflow-y: auto;
  border-radius: 16px;
  background: linear-gradient(180deg, #121212, #0b0b0b);
  border: 1px solid ${C.border};
  box-shadow: 0 40px 100px rgba(0, 0, 0, 0.7), 0 0 80px rgba(229, 9, 20, 0.14);
  animation: ${popIn} 0.25s ease-out;
`;

const CloseBtn = styled.button`
  position: absolute;
  top: 0.8rem;
  right: 0.8rem;
  z-index: 2;
  width: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.7);
  color: ${C.white};
  font-size: 1.05rem;
  cursor: pointer;
  transition: background 0.2s ease;

  &:hover { background: rgba(255, 255, 255, 0.2); }
`;

const MediaFrame = styled.div`
  position: relative;
  background: #000;
  display: flex;
  justify-content: center;

  video, img {
    display: block;
    width: 100%;
    max-height: 64vh;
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
`;

const ModalInfo = styled.div`
  padding: 1.25rem 1.6rem 1.6rem;

  h2 {
    margin: 0 0 0.8rem;
    font-size: clamp(1.4rem, 3vw, 2rem);
    font-weight: 900;
    letter-spacing: -0.01em;
    line-height: 1.15;
  }
  .label {
    margin: 1rem 0 0.4rem;
    font-size: 0.85rem;
    font-weight: 700;
    color: ${C.gray};
  }
`;

const StepList = styled.ol`
  list-style: none;
  margin: 0.2rem 0 0;
  padding: 0;
  counter-reset: step;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;

  li {
    counter-increment: step;
    display: flex;
    align-items: flex-start;
    gap: 0.85rem;
    padding: 0.8rem 1rem;
    border-radius: 10px;
    background: ${C.surface2};
    border: 1px solid ${C.border};
    font-size: 1rem;
    line-height: 1.55;
    color: #e6e6e6;
    word-break: break-word;
  }
  li::before {
    content: counter(step);
    flex-shrink: 0;
    width: 28px;
    height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: ${C.red};
    color: ${C.white};
    font-size: 0.85rem;
    font-weight: 800;
  }
`;

const StepsNote = styled.p`
  margin: 1rem 0 0;
  color: ${C.dim};
  font-size: 0.9rem;
`;

const ModalActions = styled.div`
  display: flex;
  justify-content: flex-end;
  margin-top: 1.4rem;
`;

/* ---------- Components ---------- */
const MediaCard = ({ item, onOpen }) => {
  const image = isImage(item.type);
  return (
    <CardButton type="button" onClick={() => onOpen(item)} aria-label={`Open ${item.title}`}>
      <Thumb>
        {image ? (
          <img src={item.url} alt="" loading="lazy" />
        ) : item.thumbnailUrl ? (
          <img src={item.thumbnailUrl} alt="" loading="lazy" />
        ) : (
          <video src={`${item.url}#t=0.5`} muted preload="metadata" playsInline />
        )}
        {!image && (
          <>
            <div className="shade" />
            <span className="play-circle"><FaPlay /></span>
          </>
        )}
      </Thumb>
      <CardBody>
        <h3>{item.title}</h3>
        <PillRow>
          <CatPill>{item.catLabel}</CatPill>
          {item.tagList.slice(0, 2).map((t) => <TagPill key={t}>#{t}</TagPill>)}
        </PillRow>
      </CardBody>
    </CardButton>
  );
};

const Row = ({ title, items, onOpen }) => (
  <RowSection aria-label={title}>
    <h2>{title}</h2>
    <Grid>
      {items.map((item) => <MediaCard key={item.id} item={item} onOpen={onOpen} />)}
    </Grid>
  </RowSection>
);

/* ---------- Page ---------- */
const CoursesPage = () => {
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [category, setCategory] = useState(''); // '' = all
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [steps, setSteps] = useState([]);
  const [stepsStatus, setStepsStatus] = useState('idle'); // idle | loading | ready | error
  const navigate = useNavigate();

  // Load the font once
  useEffect(() => {
    if (document.getElementById('figtree-font')) return;
    const link = document.createElement('link');
    link.id = 'figtree-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  // Fetch everything in the "courses" folder of the Supabase bucket
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const media = await listMedia('courses');
        if (cancelled) return;
        const prepared = media
          .map((m) => ({
            ...m,
            catKey: catKey(m.category),
            catLabel: prettyCat(m.category),
            tagList: toTagList(m.tags),
          }))
          // oldest to newest, same order as before
          .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        setItems(prepared);
      } catch (err) {
        console.error('Error fetching courses:', err);
        if (!cancelled) setError('Failed to load courses. Please try again later.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  // Unique categories, built-in ones first
  const categories = useMemo(() => {
    const found = new Map();
    items.forEach((i) => { if (!found.has(i.catKey)) found.set(i.catKey, i.catLabel); });
    const ordered = [];
    CATEGORIES.forEach((c) => {
      const k = catKey(c.value);
      if (found.has(k)) { ordered.push({ key: k, label: c.label }); found.delete(k); }
    });
    found.forEach((label, key) => ordered.push({ key, label }));
    return ordered;
  }, [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (category && i.catKey !== category) return false;
      if (!q) return true;
      return i.title.toLowerCase().includes(q) || i.tagList.some((t) => t.toLowerCase().includes(q));
    });
  }, [items, category, query]);

  const groups = useMemo(
    () =>
      categories
        .map((c) => ({ ...c, items: visible.filter((i) => i.catKey === c.key) }))
        .filter((g) => g.items.length > 0),
    [categories, visible]
  );

  // Modal: Escape to close + lock page scroll
  useEffect(() => {
    if (!selected) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setSelected(null); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [selected]);

  // Load the step-by-step description of the opened card
  useEffect(() => {
    setSteps([]);
    if (!selected || !selected.descriptionUrl) {
      setStepsStatus('idle');
      return undefined;
    }
    let cancelled = false;
    setStepsStatus('loading');
    fetchDescription(selected)
      .then((text) => {
        if (cancelled) return;
        setSteps(toSteps(text));
        setStepsStatus('ready');
      })
      .catch((err) => {
        console.error('Error loading description:', err);
        if (!cancelled) setStepsStatus('error');
      });
    return () => { cancelled = true; };
  }, [selected]);

  const goToQuiz = () => navigate('/quiz');
  const clearFilters = () => { setQuery(''); setCategory(''); };

  return (
    <PageContainer>
      <UserNavbar />
      <Content>
        <Hero>
          <div>
            <h1>Courses</h1>
            <p>Pick a lesson and start learning.</p>
          </div>
          <SearchWrap>
            <SearchIcon><FaSearch /></SearchIcon>
            <SearchInput
              type="text"
              placeholder="Search by title or tag..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search courses"
            />
            {query && (
              <ClearBtn type="button" onClick={() => setQuery('')} aria-label="Clear search">
                <FaTimes />
              </ClearBtn>
            )}
          </SearchWrap>
        </Hero>

        {categories.length > 0 && (
          <Chips role="tablist" aria-label="Categories">
            <Chip type="button" role="tab" aria-selected={category === ''} $active={category === ''} onClick={() => setCategory('')}>
              All
            </Chip>
            {categories.map((c) => (
              <Chip
                key={c.key}
                type="button"
                role="tab"
                aria-selected={category === c.key}
                $active={category === c.key}
                onClick={() => setCategory(c.key)}
              >
                {c.label}
              </Chip>
            ))}
          </Chips>
        )}

        {!isLoading && !error && (
          <Count>
            {visible.length} course{visible.length !== 1 ? 's' : ''} available
          </Count>
        )}

        {isLoading ? (
          <Grid aria-busy="true" aria-label="Loading courses">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} />)}
          </Grid>
        ) : error ? (
          <StateBox role="alert">
            <FaExclamationCircle size={28} color={C.red} />
            <p>{error}</p>
          </StateBox>
        ) : visible.length === 0 ? (
          <StateBox>
            <FaImage size={28} color={C.dim} />
            <p>{items.length === 0 ? 'No courses yet. Check back soon.' : 'No courses match your search.'}</p>
            {items.length > 0 && <GhostButton type="button" onClick={clearFilters}>Clear filters</GhostButton>}
          </StateBox>
        ) : category ? (
          <Grid>
            {visible.map((item) => <MediaCard key={item.id} item={item} onOpen={setSelected} />)}
          </Grid>
        ) : (
          groups.map((g) => <Row key={g.key} title={g.label} items={g.items} onOpen={setSelected} />)
        )}

        <QuizWrap>
          <QuizButton type="button" onClick={goToQuiz}>Take the Quiz</QuizButton>
        </QuizWrap>
      </Content>

      {selected && (
        <Backdrop onClick={() => setSelected(null)}>
          <ModalBox
            role="dialog"
            aria-modal="true"
            aria-label={selected.title}
            onClick={(e) => e.stopPropagation()}
          >
            <CloseBtn type="button" onClick={() => setSelected(null)} aria-label="Close">
              <FaTimes />
            </CloseBtn>

            <MediaFrame>
              {isImage(selected.type) ? (
                <img src={selected.url} alt={selected.title} />
              ) : (
                <video
                  src={selected.url}
                  poster={selected.thumbnailUrl || undefined}
                  controls
                  autoPlay
                  playsInline
                />
              )}
            </MediaFrame>

            <ModalInfo>
              <h2>{selected.title}</h2>
              <PillRow style={{ marginTop: 0 }}>
                <CatPill>{selected.catLabel}</CatPill>
              </PillRow>
              {stepsStatus === 'loading' && <StepsNote>Loading steps...</StepsNote>}
              {stepsStatus === 'error' && <StepsNote>Couldn't load the steps. Please try again.</StepsNote>}
              {stepsStatus === 'ready' && steps.length > 0 && (
                <>
                  <div className="label">How to sign it, step by step</div>
                  <StepList>
                    {steps.map((step, i) => <li key={`${i}-${step}`}>{step}</li>)}
                  </StepList>
                </>
              )}

              {selected.tagList.length > 0 && (
                <>
                  <div className="label">Tags</div>
                  <PillRow style={{ marginTop: 0 }}>
                    {selected.tagList.map((t) => <TagPill key={t}>#{t}</TagPill>)}
                  </PillRow>
                </>
              )}
              <ModalActions>
                <GhostButton type="button" onClick={() => setSelected(null)}>Close</GhostButton>
              </ModalActions>
            </ModalInfo>
          </ModalBox>
        </Backdrop>
      )}
    </PageContainer>
  );
};

export default CoursesPage;