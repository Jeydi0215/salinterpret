import React, { useCallback, useEffect, useMemo, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import {
  FaSyncAlt, FaDownload, FaSearch, FaTimes, FaChevronDown, FaCheck,
  FaExclamationCircle, FaUsers, FaClipboardList, FaPercent, FaTrophy, FaSortUp, FaSortDown,
} from 'react-icons/fa';
import { supabase } from '../utils/supabaseVideos';
import AdminNavbar from '../components/AdminNavbar';

/* ---------- Tokens (same family as Courses / Quiz) ---------- */
const C = {
  bg: '#0b0b0b',
  surface: '#141414',
  surface2: '#1a1a1a',
  surface3: '#222222',
  border: 'rgba(255, 255, 255, 0.09)',
  red: '#E50914',
  redHover: '#f6121d',
  green: '#46d369',
  blue: '#4061e7',
  amber: '#f5a623',
  white: '#FFFFFF',
  gray: '#B3B3B3',
  dim: '#737373',
};
const FONT = "'Figtree', 'Segoe UI', Helvetica, Arial, sans-serif";

/* Same bands the quiz result messages use */
const TIERS = [
  { key: 'outstanding', label: 'Outstanding', hint: '90% and up', min: 90, color: C.green },
  { key: 'great', label: 'Great', hint: '70 to 89%', min: 70, color: C.blue },
  { key: 'good', label: 'Good', hint: '50 to 69%', min: 50, color: C.amber },
  { key: 'practice', label: 'Needs practice', hint: 'Below 50%', min: 0, color: C.red },
];
const tierOf = (pct) => TIERS.find((t) => pct >= t.min) || TIERS[TIERS.length - 1];

const BANDS = [
  { key: 'b0', label: '0-19%', min: 0, max: 19 },
  { key: 'b1', label: '20-39%', min: 20, max: 39 },
  { key: 'b2', label: '40-59%', min: 40, max: 59 },
  { key: 'b3', label: '60-79%', min: 60, max: 79 },
  { key: 'b4', label: '80-100%', min: 80, max: 100 },
];

const RANGES = [
  { key: '7', label: '7 days' },
  { key: '30', label: '30 days' },
  { key: 'all', label: 'All time' },
];

/* ---------- Helpers ---------- */
const DAY = 864e5;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const fmtDate = (d) =>
  d
    ? d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    : 'Unknown date';
const fmtShort = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const round1 = (n) => Math.round(n * 10) / 10;

// A `quiz_results` row (snake_case) -> the shape this page uses (camelCase)
const normalize = (row) => {
  const data = {
    userId: row.user_id,
    userName: row.user_name,
    email: row.email,
    quizId: row.quiz_id,
    totalQuestions: row.total_questions,
    score: row.score,
    percentage: row.percentage,
    passingScore: row.passing_score,
    passed: row.passed,
    answers: row.answers,
    timestamp: row.created_at,
  };
  const total = data.totalQuestions || 0;
  const score = data.score || 0;
  const pct =
    typeof data.percentage === 'number' ? data.percentage : total ? Math.round((score / total) * 100) : 0;
  const date = data.timestamp ? new Date(data.timestamp) : null;
  const isAnon = !data.email || data.email === 'anonymous@example.com' || String(data.userId || '').startsWith('anonymous');
  return {
    id: row.id,
    ...data,
    score,
    total,
    pct,
    date,
    isAnon,
    email: isAnon ? 'Anonymous' : data.email,
    key: data.email || data.userId || 'Unknown',
    answers: Array.isArray(data.answers) ? data.answers : [],
  };
};

const buildSeries = (results, range) => {
  const dated = results.filter((r) => r.date);
  if (!dated.length) return [];
  const today = startOfDay(new Date());
  const start = range === 'all' ? Math.min(...dated.map((r) => startOfDay(r.date))) : today - (Number(range) - 1) * DAY;
  const span = Math.max(1, Math.round((today - start) / DAY) + 1);
  const step = span > 60 ? 7 : 1;
  const startDate = new Date(start);
  const buckets = [];
  for (let i = 0; i < span; i += step) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    buckets.push({ date: d, attempts: 0, sum: 0, total: 0 });
  }
  dated.forEach((r) => {
    const diff = Math.round((startOfDay(r.date) - start) / DAY);
    const idx = Math.floor(diff / step);
    if (idx >= 0 && buckets[idx]) {
      buckets[idx].attempts += 1;
      buckets[idx].sum += r.score;
      buckets[idx].total += r.total;
    }
  });
  return buckets.map((b) => ({
    label: step > 1 ? `Week of ${fmtShort(b.date)}` : fmtShort(b.date),
    short: fmtShort(b.date),
    attempts: b.attempts,
    avg: b.total ? round1((b.sum / b.total) * 100) : null,
  }));
};

const toCsv = (rows) => {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Date', 'Email', 'Name', 'Score', 'Total', 'Percentage'];
  const lines = rows.map((r) =>
    [r.date ? r.date.toISOString() : '', r.email, r.userName || '', r.score, r.total, r.pct].map(esc).join(',')
  );
  return [head.join(','), ...lines].join('\n');
};

const useCountUp = (target, duration = 800) => {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf;
    let start;
    const tick = (t) => {
      if (!start) start = t;
      const p = Math.min((t - start) / duration, 1);
      setV(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return v;
};

/* ---------- Animations ---------- */
const fadeIn = keyframes`from { opacity: 0; } to { opacity: 1; }`;
const rise = keyframes`
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
`;
const grow = keyframes`from { transform: scaleY(0); } to { transform: scaleY(1); }`;
const growX = keyframes`from { transform: scaleX(0); } to { transform: scaleX(1); }`;
const shimmer = keyframes`
  0% { background-position: -400px 0; }
  100% { background-position: 400px 0; }
`;
const spin = keyframes`to { transform: rotate(360deg); }`;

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
  p {
    margin: 0.5rem 0 0;
    color: ${C.gray};
    font-size: 1.05rem;
  }
`;

const Controls = styled.div`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
`;

const Chip = styled.button`
  flex-shrink: 0;
  padding: 0.5rem 1.05rem;
  border-radius: 999px;
  border: 1px solid ${(p) => (p.$active ? C.white : 'rgba(255, 255, 255, 0.2)')};
  background: ${(p) => (p.$active ? C.white : 'transparent')};
  color: ${(p) => (p.$active ? '#000' : C.white)};
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;

  &:hover { border-color: ${C.white}; background: ${(p) => (p.$active ? C.white : 'rgba(255, 255, 255, 0.1)')}; }
`;

const IconBtn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 38px;
  padding: 0 1rem;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 10px;
  background: transparent;
  color: ${C.white};
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease;

  &:hover { background: rgba(255, 255, 255, 0.08); }
  &:disabled { opacity: 0.5; cursor: default; }
  .spin { animation: ${spin} 0.9s linear infinite; }
`;

const Toggle = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  color: ${C.gray};
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  user-select: none;

  input { accent-color: ${C.red}; width: 16px; height: 16px; cursor: pointer; }
`;

/* ---------- KPI cards ---------- */
const KpiGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1rem;
  margin-bottom: 1.2rem;

  @media (max-width: 960px) { grid-template-columns: repeat(2, 1fr); }
  @media (max-width: 480px) { grid-template-columns: 1fr; }
`;

const KpiCard = styled.div`
  position: relative;
  overflow: hidden;
  padding: 1.1rem 1.2rem;
  border-radius: 14px;
  border: 1px solid ${C.border};
  background: ${C.surface};
  animation: ${rise} 0.4s ease both;
  animation-delay: ${(p) => p.$delay || 0}ms;
  transition: transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;

  &:hover {
    transform: translateY(-3px);
    border-color: rgba(255, 255, 255, 0.25);
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.6);
  }
  &::after {
    content: '';
    position: absolute;
    left: 0; top: 0; bottom: 0;
    width: 4px;
    background: ${(p) => p.$accent || C.red};
  }

  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: ${C.gray};
    font-size: 0.85rem;
    font-weight: 700;
  }
  .icon {
    width: 32px; height: 32px;
    display: flex; align-items: center; justify-content: center;
    border-radius: 50%;
    background: ${C.surface3};
    color: ${(p) => p.$accent || C.red};
    font-size: 0.85rem;
  }
  .value {
    margin-top: 0.5rem;
    font-size: clamp(1.9rem, 3.4vw, 2.5rem);
    font-weight: 900;
    letter-spacing: -0.03em;
    line-height: 1;
  }
  .sub {
    margin-top: 0.45rem;
    color: ${C.dim};
    font-size: 0.82rem;
  }
`;

/* ---------- Panels ---------- */
const Row = styled.div`
  display: grid;
  grid-template-columns: ${(p) => p.$cols || '1fr'};
  gap: 1.2rem;
  margin-bottom: 1.2rem;

  @media (max-width: 960px) { grid-template-columns: 1fr; }
`;

const Panel = styled.section`
  min-width: 0;
  padding: 1.2rem 1.3rem 1.3rem;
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
  margin-bottom: 1rem;

  h2 { margin: 0; font-size: 1.2rem; font-weight: 800; letter-spacing: -0.01em; }
  p { margin: 0.2rem 0 0; color: ${C.dim}; font-size: 0.85rem; }
`;

const Seg = styled.div`
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  background: ${C.surface3};

  button {
    border: 0;
    padding: 0.3rem 0.85rem;
    border-radius: 999px;
    background: transparent;
    color: ${C.gray};
    font-size: 0.8rem;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s ease, color 0.2s ease;
  }
  button.on { background: ${C.red}; color: ${C.white}; }
  button:not(.on):hover { color: ${C.white}; }
`;

const EmptyNote = styled.div`
  padding: 2.2rem 1rem;
  text-align: center;
  color: ${C.dim};
  font-size: 0.95rem;
  border: 1px dashed rgba(255, 255, 255, 0.12);
  border-radius: 12px;
`;

/* ---------- Line chart ---------- */
const ChartBox = styled.div`
  position: relative;
  width: 100%;

  svg { display: block; width: 100%; height: auto; overflow: visible; touch-action: pan-y; }
  .grid { stroke: rgba(255, 255, 255, 0.07); stroke-width: 1; }
  .tick { fill: ${C.dim}; font-size: 11px; font-family: ${FONT}; }
`;

const Tip = styled.div`
  position: absolute;
  pointer-events: none;
  transform: translate(-50%, -125%);
  padding: 0.4rem 0.7rem;
  border-radius: 8px;
  background: ${C.surface3};
  border: 1px solid ${C.border};
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.7);
  font-size: 0.8rem;
  white-space: nowrap;
  z-index: 5;
  animation: ${fadeIn} 0.12s ease;

  b { display: block; font-size: 0.95rem; }
  span { color: ${C.gray}; }
`;

const LineChart = ({ data, valueKey, unit, color = C.red, yMaxFixed }) => {
  const W = 640;
  const H = 240;
  const pad = { l: 38, r: 14, t: 14, b: 28 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const [hover, setHover] = useState(null);

  const vals = data.map((d) => d[valueKey]);
  const maxVal = Math.max(0, ...vals.filter((v) => v != null));
  const yMax = yMaxFixed || Math.max(4, Math.ceil(maxVal / 4) * 4);
  const n = data.length;
  const x = (i) => (n === 1 ? pad.l + iw / 2 : pad.l + (i / (n - 1)) * iw);
  const y = (v) => pad.t + ih - (v / yMax) * ih;

  const pts = data.map((d, i) => (d[valueKey] == null ? null : { x: x(i), y: y(d[valueKey]), i })).filter(Boolean);
  const line = pts.map((p, k) => `${k ? 'L' : 'M'}${p.x},${p.y}`).join(' ');
  const area = pts.length
    ? `${line} L${pts[pts.length - 1].x},${pad.t + ih} L${pts[0].x},${pad.t + ih} Z`
    : '';
  const gid = `grad-${valueKey}`;

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const idx = n === 1 ? 0 : Math.round(((relX - pad.l) / iw) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, idx)));
  };

  const labelEvery = Math.max(1, Math.ceil(n / 6));
  const hv = hover != null ? data[hover] : null;

  return (
    <ChartBox>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label="Trend chart"
      >
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.35" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((t) => {
          const v = (yMax / 4) * t;
          return (
            <g key={t}>
              <line className="grid" x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} />
              <text className="tick" x={pad.l - 8} y={y(v) + 4} textAnchor="end">
                {Math.round(v)}{unit}
              </text>
            </g>
          );
        })}
        {data.map((d, i) =>
          i % labelEvery === 0 ? (
            <text key={i} className="tick" x={x(i)} y={H - 8} textAnchor="middle">{d.short}</text>
          ) : null
        )}
        {area && <path d={area} fill={`url(#${gid})`} />}
        {line && <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
        {pts.map((p) => (
          <circle key={p.i} cx={p.x} cy={p.y} r={hover === p.i ? 5.5 : 3} fill={hover === p.i ? C.white : color} stroke={color} strokeWidth="2" />
        ))}
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke="rgba(255,255,255,0.25)" strokeDasharray="3 4" />}
      </svg>
      {hv && (
        <Tip
          style={{
            left: `${(x(hover) / W) * 100}%`,
            top: `${((hv[valueKey] == null ? pad.t + ih : y(hv[valueKey])) / H) * 100}%`,
          }}
        >
          <span>{hv.label}</span>
          <b>{hv[valueKey] == null ? 'No attempts' : `${hv[valueKey]}${unit}`}</b>
        </Tip>
      )}
    </ChartBox>
  );
};

/* ---------- Histogram ---------- */
const Histo = styled.div`
  display: flex;
  align-items: flex-end;
  gap: 0.7rem;
  height: 220px;
  padding-top: 1.4rem;
`;

const HistoCol = styled.button`
  flex: 1;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  gap: 0.4rem;
  padding: 0;
  border: 0;
  background: transparent;
  color: ${C.white};
  cursor: pointer;

  .count { font-size: 0.9rem; font-weight: 800; opacity: ${(p) => (p.$dimmed ? 0.5 : 1)}; }
  .bar {
    width: 100%;
    min-height: 4px;
    border-radius: 6px 6px 0 0;
    background: ${(p) => (p.$active ? C.red : 'rgba(229, 9, 20, 0.55)')};
    opacity: ${(p) => (p.$dimmed ? 0.45 : 1)};
    transform-origin: bottom;
    animation: ${grow} 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both;
    transition: background 0.2s ease, opacity 0.2s ease;
  }
  .lbl { color: ${C.gray}; font-size: 0.75rem; font-weight: 700; }
  &:hover .bar { background: ${C.redHover}; opacity: 1; }
`;

/* ---------- Donut ---------- */
const DonutWrap = styled.div`
  display: flex;
  align-items: center;
  gap: 1.4rem;
  flex-wrap: wrap;
  justify-content: center;

  .ring { position: relative; width: 170px; height: 170px; flex-shrink: 0; }
  .ring svg { width: 100%; height: 100%; transform: rotate(-90deg); }
  .center {
    position: absolute; inset: 0;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    text-align: center; pointer-events: none;
  }
  .center b { font-size: 1.9rem; font-weight: 900; line-height: 1; }
  .center span { color: ${C.gray}; font-size: 0.75rem; font-weight: 700; margin-top: 0.2rem; }
`;

const Legend = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 170px;
  flex: 1;
`;

const LegendRow = styled.button`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  padding: 0.45rem 0.6rem;
  border: 1px solid transparent;
  border-radius: 8px;
  background: ${(p) => (p.$active ? C.surface3 : 'transparent')};
  color: ${C.white};
  text-align: left;
  cursor: pointer;
  transition: background 0.2s ease;

  &:hover { background: ${C.surface3}; }
  .dot { width: 10px; height: 10px; border-radius: 50%; background: ${(p) => p.$color}; flex-shrink: 0; }
  .name { flex: 1; font-size: 0.9rem; font-weight: 700; }
  .name small { display: block; color: ${C.dim}; font-weight: 500; font-size: 0.75rem; }
  .num { font-weight: 800; font-size: 0.95rem; }
`;

/* ---------- Question bars ---------- */
const QList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
`;

const QItem = styled.div`
  .head {
    display: flex;
    justify-content: space-between;
    gap: 0.8rem;
    font-size: 0.92rem;
    font-weight: 700;
    margin-bottom: 0.35rem;
  }
  .head .t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .head .p { flex-shrink: 0; color: ${(p) => p.$color}; }
  .track { height: 8px; border-radius: 4px; background: ${C.surface3}; overflow: hidden; }
  .fill {
    height: 100%;
    border-radius: 4px;
    background: ${(p) => p.$color};
    transform-origin: left;
    animation: ${growX} 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  .meta { margin-top: 0.3rem; color: ${C.dim}; font-size: 0.78rem; }
`;

/* ---------- Tables ---------- */
const TableTools = styled.div`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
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

const TableScroll = styled.div`
  overflow-x: auto;
  border-radius: 10px;
  border: 1px solid ${C.border};
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  min-width: 620px;

  th {
    padding: 0.75rem 1rem;
    text-align: left;
    background: ${C.surface2};
    color: ${C.gray};
    font-size: 0.78rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    white-space: nowrap;
    border-bottom: 1px solid ${C.border};
  }
  th button {
    display: inline-flex; align-items: center; gap: 0.3rem;
    padding: 0; border: 0; background: transparent;
    color: inherit; font: inherit; letter-spacing: inherit; text-transform: inherit;
    cursor: pointer;
  }
  th button:hover, th button.on { color: ${C.white}; }
  td {
    padding: 0.8rem 1rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    font-size: 0.95rem;
    vertical-align: middle;
  }
  tbody tr.main { cursor: pointer; transition: background 0.15s ease; }
  tbody tr.main:hover { background: rgba(255, 255, 255, 0.05); }
  tbody tr.open { background: rgba(255, 255, 255, 0.04); }
  tbody tr:last-child td { border-bottom: 0; }
  .center { text-align: center; color: ${C.dim}; padding: 2rem 1rem; }
  .caret { color: ${C.dim}; transition: transform 0.2s ease; display: inline-flex; }
  .open .caret { transform: rotate(180deg); color: ${C.white}; }
`;

const Rank = styled.span`
  display: inline-flex;
  width: 28px; height: 28px;
  align-items: center; justify-content: center;
  border-radius: 50%;
  background: ${(p) => (p.$top ? C.red : C.surface3)};
  color: ${C.white};
  font-size: 0.82rem;
  font-weight: 800;
`;

const UserCell = styled.div`
  display: flex;
  align-items: center;
  gap: 0.7rem;
  min-width: 0;

  .av {
    width: 32px; height: 32px; flex-shrink: 0;
    display: flex; align-items: center; justify-content: center;
    border-radius: 6px;
    background: ${(p) => p.$bg || C.blue};
    font-weight: 800; font-size: 0.9rem; text-transform: uppercase;
  }
  .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
`;

const AvgCell = styled.div`
  display: flex;
  align-items: center;
  gap: 0.7rem;
  min-width: 140px;

  .track { flex: 1; height: 6px; border-radius: 3px; background: ${C.surface3}; overflow: hidden; }
  .fill { height: 100%; border-radius: 3px; background: ${(p) => p.$color}; transform-origin: left; animation: ${growX} 0.6s ease both; }
  b { min-width: 52px; text-align: right; color: ${(p) => p.$color}; }
`;

const Pill = styled.span`
  display: inline-block;
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  background: ${(p) => p.$bg};
  color: ${(p) => p.$color};
  font-size: 0.78rem;
  font-weight: 800;
  white-space: nowrap;
`;

const Detail = styled.div`
  padding: 0.4rem 1rem 1.1rem;
  animation: ${fadeIn} 0.2s ease;

  h4 { margin: 0.6rem 0 0.5rem; color: ${C.gray}; font-size: 0.8rem; font-weight: 800; }
  .spark { display: flex; align-items: flex-end; gap: 4px; height: 48px; margin-bottom: 0.6rem; }
  .spark i {
    flex: 1; max-width: 22px; min-height: 3px;
    border-radius: 3px 3px 0 0;
    transform-origin: bottom;
    animation: ${grow} 0.5s ease both;
  }
  .attempts { display: flex; flex-wrap: wrap; gap: 0.4rem; }
`;

const AnswerList = styled.ol`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 0.5rem;

  li {
    display: flex;
    gap: 0.65rem;
    padding: 0.6rem 0.8rem;
    border-radius: 10px;
    background: ${C.surface2};
    border: 1px solid ${C.border};
    font-size: 0.88rem;
  }
  .mk {
    flex-shrink: 0; width: 24px; height: 24px;
    display: flex; align-items: center; justify-content: center;
    border-radius: 50%; font-size: 0.7rem; color: ${C.white};
  }
  .q { font-weight: 700; word-break: break-word; }
  .w { color: ${C.dim}; font-size: 0.8rem; margin-top: 0.1rem; word-break: break-word; }
`;

const FilterTag = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.3rem 0.8rem;
  border: 1px solid ${C.red};
  border-radius: 999px;
  background: rgba(229, 9, 20, 0.16);
  color: #ff8b92;
  font-size: 0.8rem;
  font-weight: 800;
  cursor: pointer;
`;

const MoreWrap = styled.div`
  margin-top: 1rem;
  display: flex;
  justify-content: center;
`;

/* ---------- States ---------- */
const Skeleton = styled.div`
  width: 100%;
  height: ${(p) => p.$h || '110px'};
  border-radius: 14px;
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

/* ---------- Small components ---------- */
const Kpi = ({ icon, label, value, decimals = 0, suffix = '', sub, accent, delay }) => {
  const shown = useCountUp(value);
  return (
    <KpiCard $accent={accent} $delay={delay}>
      <div className="top">
        <span>{label}</span>
        <span className="icon">{icon}</span>
      </div>
      <div className="value">{shown.toFixed(decimals)}{suffix}</div>
      <div className="sub">{sub}</div>
    </KpiCard>
  );
};

const Donut = ({ counts, total }) => {
  const [hover, setHover] = useState(null);
  const R = 70;
  const CIRC = 2 * Math.PI * R;
  let offset = 0;
  const active = hover ? TIERS.find((t) => t.key === hover) : null;

  return (
    <DonutWrap>
      <div className="ring">
        <svg viewBox="0 0 180 180" role="img" aria-label="Performance breakdown">
          <circle cx="90" cy="90" r={R} fill="none" stroke={C.surface3} strokeWidth="20" />
          {total > 0 &&
            TIERS.map((t) => {
              const len = (counts[t.key] / total) * CIRC;
              const seg = (
                <circle
                  key={t.key}
                  cx="90" cy="90" r={R}
                  fill="none"
                  stroke={t.color}
                  strokeWidth={hover === t.key ? 24 : 20}
                  strokeDasharray={`${len} ${CIRC - len}`}
                  strokeDashoffset={-offset}
                  style={{ opacity: hover && hover !== t.key ? 0.35 : 1, transition: 'all 0.2s ease' }}
                  onMouseEnter={() => setHover(t.key)}
                  onMouseLeave={() => setHover(null)}
                />
              );
              offset += len;
              return seg;
            })}
        </svg>
        <div className="center">
          <b>{active ? counts[active.key] : total}</b>
          <span>{active ? active.label : 'attempts'}</span>
        </div>
      </div>
      <Legend>
        {TIERS.map((t) => (
          <LegendRow
            key={t.key}
            type="button"
            $color={t.color}
            $active={hover === t.key}
            onMouseEnter={() => setHover(t.key)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(t.key)}
            onBlur={() => setHover(null)}
          >
            <span className="dot" />
            <span className="name">{t.label}<small>{t.hint}</small></span>
            <span className="num">{total ? Math.round((counts[t.key] / total) * 100) : 0}%</span>
          </LegendRow>
        ))}
      </Legend>
    </DonutWrap>
  );
};

const avatarColors = [C.blue, '#9b5de5', '#00a896', '#e07a1f', '#c1121f', '#3a86ff'];
const colorFor = (s) => avatarColors[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % avatarColors.length];

/* ---------- Page ---------- */
const AdminStats = () => {
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [range, setRange] = useState('all');
  const [hideAnon, setHideAnon] = useState(false);
  const [metric, setMetric] = useState('attempts'); // attempts | avg
  const [qMode, setQMode] = useState('hard'); // hard | easy
  const [band, setBand] = useState(null);

  const [search, setSearch] = useState('');
  const [sort, setSort] = useState({ key: 'attempts', dir: 'desc' });
  const [openUser, setOpenUser] = useState(null);
  const [openResult, setOpenResult] = useState(null);
  const [visibleCount, setVisibleCount] = useState(10);

  // Font (same as the other pages)
  useEffect(() => {
    if (document.getElementById('figtree-font')) return;
    const link = document.createElement('link');
    link.id = 'figtree-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  const load = useCallback(async (initial = false) => {
    try {
      if (initial) setIsLoading(true);
      else setIsRefreshing(true);
      setError(null);
      // Supabase returns at most 1000 rows per request, so read in pages
      const rows = [];
      for (let from = 0; ; from += 1000) {
        const { data, error: sbError } = await supabase
          .from('quiz_results')
          .select('*')
          .order('created_at', { ascending: false })
          .range(from, from + 999);
        if (sbError) throw sbError;
        rows.push(...(data || []));
        if (!data || data.length < 1000) break;
      }
      const all = rows.map(normalize);
      all.sort((a, b) => (b.date ? b.date.getTime() : 0) - (a.date ? a.date.getTime() : 0));
      setResults(all);
    } catch (err) {
      console.error('Error fetching quiz results:', err);
      setError(`Failed to load quiz data: ${err.message}`);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => { load(true); }, [load]);

  /* ----- derived data ----- */
  const base = useMemo(() => {
    const cutoff = range === 'all' ? null : Date.now() - Number(range) * DAY;
    return results.filter((r) => {
      if (hideAnon && r.isAnon) return false;
      if (cutoff && !(r.date && r.date.getTime() >= cutoff)) return false;
      return true;
    });
  }, [results, range, hideAnon]);

  const kpis = useMemo(() => {
    const sumScore = base.reduce((a, r) => a + r.score, 0);
    const sumTotal = base.reduce((a, r) => a + r.total, 0);
    const passed = base.filter((r) => r.pct >= 70).length;
    const perfect = base.filter((r) => r.pct === 100).length;
    return {
      attempts: base.length,
      players: new Set(base.map((r) => r.key)).size,
      avg: sumTotal ? (sumScore / sumTotal) * 100 : 0,
      passRate: base.length ? (passed / base.length) * 100 : 0,
      perfect,
      passed,
    };
  }, [base]);

  const series = useMemo(() => buildSeries(base, range), [base, range]);

  const histogram = useMemo(
    () => BANDS.map((b) => ({ ...b, count: base.filter((r) => r.pct >= b.min && r.pct <= b.max).length })),
    [base]
  );
  const histoMax = Math.max(1, ...histogram.map((h) => h.count));

  const tierCounts = useMemo(() => {
    const c = { outstanding: 0, great: 0, good: 0, practice: 0 };
    base.forEach((r) => { c[tierOf(r.pct).key] += 1; });
    return c;
  }, [base]);

  const questions = useMemo(() => {
    const map = new Map();
    base.forEach((r) => {
      r.answers.forEach((a) => {
        const title = a.correctAnswer || a.questionTitle;
        if (!title) return;
        if (!map.has(title)) map.set(title, { title, total: 0, correct: 0, wrong: {} });
        const q = map.get(title);
        q.total += 1;
        if (a.isCorrect) q.correct += 1;
        else if (a.selectedAnswer) q.wrong[a.selectedAnswer] = (q.wrong[a.selectedAnswer] || 0) + 1;
      });
    });
    const list = [...map.values()].map((q) => {
      const top = Object.entries(q.wrong).sort((a, b) => b[1] - a[1])[0];
      return { ...q, rate: q.total ? (q.correct / q.total) * 100 : 0, confusedWith: top ? top[0] : null };
    });
    list.sort((a, b) => (qMode === 'hard' ? a.rate - b.rate : b.rate - a.rate) || b.total - a.total);
    return list.slice(0, 6);
  }, [base, qMode]);

  const users = useMemo(() => {
    const map = new Map();
    base.forEach((r) => {
      if (!map.has(r.key)) map.set(r.key, { key: r.key, email: r.email, name: r.userName, attemptsList: [], correct: 0, total: 0, best: 0 });
      const u = map.get(r.key);
      u.attemptsList.push(r);
      u.correct += r.score;
      u.total += r.total;
      u.best = Math.max(u.best, r.pct);
    });
    return [...map.values()].map((u) => ({
      ...u,
      attempts: u.attemptsList.length,
      avg: u.total ? (u.correct / u.total) * 100 : 0,
    }));
  }, [base]);

  const sortedUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = users.filter((u) => !q || u.email.toLowerCase().includes(q) || String(u.name || '').toLowerCase().includes(q));
    const dir = sort.dir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      if (sort.key === 'email') return a.email.localeCompare(b.email) * dir;
      return (a[sort.key] - b[sort.key]) * dir;
    });
    return list;
  }, [users, search, sort]);

  const recent = useMemo(() => {
    if (!band) return base;
    const b = BANDS.find((x) => x.key === band);
    return base.filter((r) => r.pct >= b.min && r.pct <= b.max);
  }, [base, band]);

  useEffect(() => { setVisibleCount(10); setOpenResult(null); }, [range, hideAnon, band]);

  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'email' ? 'asc' : 'desc' }));

  const SortTh = ({ k, children }) => (
    <th>
      <button type="button" className={sort.key === k ? 'on' : ''} onClick={() => toggleSort(k)}>
        {children}
        {sort.key === k && (sort.dir === 'asc' ? <FaSortUp /> : <FaSortDown />)}
      </button>
    </th>
  );

  const exportCsv = () => {
    const blob = new Blob([toCsv(base)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quiz-results-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const rangeLabel = range === 'all' ? 'all time' : `the last ${range} days`;

  /* ----- render ----- */
  return (
    <PageContainer>
      <AdminNavbar />
      <Content>
        <Hero>
          <div>
            <h1>Gamification Stats</h1>
            <p>See how learners are doing on the course quiz.</p>
          </div>
          <Controls>
            {RANGES.map((r) => (
              <Chip key={r.key} type="button" $active={range === r.key} onClick={() => setRange(r.key)}>
                {r.label}
              </Chip>
            ))}
            <Toggle>
              <input type="checkbox" checked={hideAnon} onChange={(e) => setHideAnon(e.target.checked)} />
              Hide anonymous
            </Toggle>
            <IconBtn type="button" onClick={() => load(false)} disabled={isRefreshing || isLoading} aria-label="Refresh data">
              <FaSyncAlt className={isRefreshing ? 'spin' : ''} /> Refresh
            </IconBtn>
            <IconBtn type="button" onClick={exportCsv} disabled={!base.length}>
              <FaDownload /> Export CSV
            </IconBtn>
          </Controls>
        </Hero>

        {isLoading ? (
          <div aria-busy="true" aria-label="Loading quiz data">
            <KpiGrid>{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} />)}</KpiGrid>
            <Row $cols="1.6fr 1fr"><Skeleton $h="320px" /><Skeleton $h="320px" /></Row>
          </div>
        ) : error ? (
          <StateBox role="alert">
            <FaExclamationCircle size={28} color={C.red} />
            <p>{error}</p>
            <IconBtn type="button" onClick={() => load(true)}>Try again</IconBtn>
          </StateBox>
        ) : results.length === 0 ? (
          <StateBox>
            <FaClipboardList size={28} color={C.dim} />
            <p>No quiz data yet. Results show up here once someone finishes the quiz.</p>
          </StateBox>
        ) : (
          <>
            {/* KPIs */}
            <KpiGrid>
              <Kpi
                icon={<FaClipboardList />} label="Quiz attempts" value={kpis.attempts} accent={C.red} delay={0}
                sub={`${kpis.perfect} perfect score${kpis.perfect !== 1 ? 's' : ''}`}
              />
              <Kpi
                icon={<FaUsers />} label="Unique players" value={kpis.players} accent={C.blue} delay={60}
                sub={kpis.players ? `${round1(kpis.attempts / kpis.players)} attempts per player` : 'No players yet'}
              />
              <Kpi
                icon={<FaPercent />} label="Average score" value={kpis.avg} decimals={1} suffix="%" accent={C.amber} delay={120}
                sub="Across all questions answered"
              />
              <Kpi
                icon={<FaTrophy />} label="Pass rate" value={kpis.passRate} decimals={0} suffix="%" accent={C.green} delay={180}
                sub={`${kpis.passed} of ${kpis.attempts} scored 70% or more`}
              />
            </KpiGrid>

            {base.length === 0 ? (
              <EmptyNote>No quiz attempts for {rangeLabel}. Try a wider date range.</EmptyNote>
            ) : (
              <>
                {/* Trend + tiers */}
                <Row $cols="1.6fr 1fr">
                  <Panel $delay={100}>
                    <PanelHead>
                      <div>
                        <h2>Activity over time</h2>
                        <p>Hover the chart to see each day.</p>
                      </div>
                      <Seg role="tablist">
                        <button type="button" className={metric === 'attempts' ? 'on' : ''} onClick={() => setMetric('attempts')}>Attempts</button>
                        <button type="button" className={metric === 'avg' ? 'on' : ''} onClick={() => setMetric('avg')}>Avg score</button>
                      </Seg>
                    </PanelHead>
                    {series.length ? (
                      <LineChart
                        key={metric}
                        data={series}
                        valueKey={metric === 'attempts' ? 'attempts' : 'avg'}
                        unit={metric === 'attempts' ? '' : '%'}
                        yMaxFixed={metric === 'avg' ? 100 : undefined}
                        color={metric === 'attempts' ? C.red : C.green}
                      />
                    ) : (
                      <EmptyNote>No dated attempts in this range.</EmptyNote>
                    )}
                  </Panel>

                  <Panel $delay={160}>
                    <PanelHead>
                      <div>
                        <h2>How learners score</h2>
                        <p>Share of attempts by result tier.</p>
                      </div>
                    </PanelHead>
                    <Donut counts={tierCounts} total={base.length} />
                  </Panel>
                </Row>

                {/* Distribution + questions */}
                <Row $cols="1fr 1fr">
                  <Panel $delay={200}>
                    <PanelHead>
                      <div>
                        <h2>Score distribution</h2>
                        <p>Click a bar to filter the results table below.</p>
                      </div>
                      {band && (
                        <FilterTag type="button" onClick={() => setBand(null)}>
                          {BANDS.find((b) => b.key === band).label} <FaTimes size={11} />
                        </FilterTag>
                      )}
                    </PanelHead>
                    <Histo>
                      {histogram.map((h) => (
                        <HistoCol
                          key={h.key}
                          type="button"
                          $active={band === h.key}
                          $dimmed={band && band !== h.key}
                          onClick={() => setBand(band === h.key ? null : h.key)}
                          aria-pressed={band === h.key}
                          aria-label={`${h.label}: ${h.count} attempts`}
                        >
                          <span className="count">{h.count}</span>
                          <span className="bar" style={{ height: `${Math.max(2, (h.count / histoMax) * 100)}%` }} />
                          <span className="lbl">{h.label}</span>
                        </HistoCol>
                      ))}
                    </Histo>
                  </Panel>

                  <Panel $delay={240}>
                    <PanelHead>
                      <div>
                        <h2>{qMode === 'hard' ? 'Hardest courses' : 'Easiest courses'}</h2>
                        <p>By how often learners picked the right title.</p>
                      </div>
                      <Seg>
                        <button type="button" className={qMode === 'hard' ? 'on' : ''} onClick={() => setQMode('hard')}>Hardest</button>
                        <button type="button" className={qMode === 'easy' ? 'on' : ''} onClick={() => setQMode('easy')}>Easiest</button>
                      </Seg>
                    </PanelHead>
                    {questions.length ? (
                      <QList>
                        {questions.map((q) => {
                          const color = tierOf(q.rate).color;
                          return (
                            <QItem key={`${qMode}-${q.title}`} $color={color}>
                              <div className="head">
                                <span className="t" title={q.title}>{q.title}</span>
                                <span className="p">{Math.round(q.rate)}%</span>
                              </div>
                              <div className="track"><div className="fill" style={{ width: `${q.rate}%` }} /></div>
                              <div className="meta">
                                {q.correct}/{q.total} correct
                                {q.confusedWith && q.rate < 100 ? ` · often mixed up with "${q.confusedWith}"` : ''}
                              </div>
                            </QItem>
                          );
                        })}
                      </QList>
                    ) : (
                      <EmptyNote>No per-question data in these results.</EmptyNote>
                    )}
                  </Panel>
                </Row>

                {/* Leaderboard */}
                <Panel $delay={280} style={{ marginBottom: '1.2rem' }}>
                  <PanelHead>
                    <div>
                      <h2>User performance</h2>
                      <p>Click a row to see that learner's attempts.</p>
                    </div>
                    <TableTools>
                      <SearchWrap>
                        <span className="ico"><FaSearch size={13} /></span>
                        <input
                          type="text"
                          placeholder="Search by email..."
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          aria-label="Search users"
                        />
                        {search && (
                          <button type="button" className="clear" onClick={() => setSearch('')} aria-label="Clear search">
                            <FaTimes size={12} />
                          </button>
                        )}
                      </SearchWrap>
                    </TableTools>
                  </PanelHead>
                  <TableScroll>
                    <Table>
                      <thead>
                        <tr>
                          <th style={{ width: 56 }}>#</th>
                          <SortTh k="email">Email</SortTh>
                          <SortTh k="attempts">Attempts</SortTh>
                          <SortTh k="best">Best</SortTh>
                          <SortTh k="correct">Correct answers</SortTh>
                          <SortTh k="avg">Average score</SortTh>
                          <th style={{ width: 40 }} />
                        </tr>
                      </thead>
                      <tbody>
                        {sortedUsers.length === 0 ? (
                          <tr><td colSpan={7} className="center">No users match your search.</td></tr>
                        ) : (
                          sortedUsers.map((u, i) => {
                            const open = openUser === u.key;
                            const color = tierOf(u.avg).color;
                            const chrono = [...u.attemptsList].sort((a, b) => (a.date?.getTime() || 0) - (b.date?.getTime() || 0));
                            return (
                              <React.Fragment key={u.key}>
                                <tr className={`main ${open ? 'open' : ''}`} onClick={() => setOpenUser(open ? null : u.key)}>
                                  <td><Rank $top={i < 3 && sort.key === 'avg' && sort.dir === 'desc'}>{i + 1}</Rank></td>
                                  <td>
                                    <UserCell $bg={colorFor(u.email)}>
                                      <span className="av">{u.email.charAt(0)}</span>
                                      <span className="nm" title={u.email}>{u.email}</span>
                                    </UserCell>
                                  </td>
                                  <td>{u.attempts}</td>
                                  <td><Pill $bg={`${tierOf(u.best).color}26`} $color={tierOf(u.best).color}>{u.best}%</Pill></td>
                                  <td>{u.correct}/{u.total}</td>
                                  <td>
                                    <AvgCell $color={color}>
                                      <div className="track"><div className="fill" style={{ width: `${u.avg}%` }} /></div>
                                      <b>{u.avg.toFixed(1)}%</b>
                                    </AvgCell>
                                  </td>
                                  <td><span className="caret"><FaChevronDown size={12} /></span></td>
                                </tr>
                                {open && (
                                  <tr className="open">
                                    <td colSpan={7} style={{ padding: 0 }}>
                                      <Detail>
                                        <h4>Score per attempt, oldest to newest</h4>
                                        <div className="spark">
                                          {chrono.map((a, k) => (
                                            <i
                                              key={a.id}
                                              title={`${fmtDate(a.date)}: ${a.score}/${a.total}`}
                                              style={{ height: `${Math.max(6, a.pct)}%`, background: tierOf(a.pct).color, animationDelay: `${k * 30}ms` }}
                                            />
                                          ))}
                                        </div>
                                        <div className="attempts">
                                          {[...chrono].reverse().slice(0, 8).map((a) => (
                                            <Pill key={a.id} $bg={`${tierOf(a.pct).color}26`} $color={tierOf(a.pct).color}>
                                              {a.date ? fmtShort(a.date) : '?'} · {a.score}/{a.total}
                                            </Pill>
                                          ))}
                                        </div>
                                      </Detail>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })
                        )}
                      </tbody>
                    </Table>
                  </TableScroll>
                </Panel>

                {/* Recent results */}
                <Panel $delay={320}>
                  <PanelHead>
                    <div>
                      <h2>Recent quiz results</h2>
                      <p>
                        Showing {Math.min(visibleCount, recent.length)} of {recent.length}. Click a row for the answers.
                      </p>
                    </div>
                    {band && (
                      <FilterTag type="button" onClick={() => setBand(null)}>
                        {BANDS.find((b) => b.key === band).label} <FaTimes size={11} />
                      </FilterTag>
                    )}
                  </PanelHead>
                  <TableScroll>
                    <Table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Email</th>
                          <th>Score</th>
                          <th>Percentage</th>
                          <th style={{ width: 40 }} />
                        </tr>
                      </thead>
                      <tbody>
                        {recent.length === 0 ? (
                          <tr><td colSpan={5} className="center">No results in this score range.</td></tr>
                        ) : (
                          recent.slice(0, visibleCount).map((r) => {
                            const open = openResult === r.id;
                            const t = tierOf(r.pct);
                            return (
                              <React.Fragment key={r.id}>
                                <tr className={`main ${open ? 'open' : ''}`} onClick={() => setOpenResult(open ? null : r.id)}>
                                  <td>{fmtDate(r.date)}</td>
                                  <td>
                                    <UserCell $bg={colorFor(r.email)}>
                                      <span className="av">{r.email.charAt(0)}</span>
                                      <span className="nm" title={r.email}>{r.email}</span>
                                    </UserCell>
                                  </td>
                                  <td>{r.score}/{r.total}</td>
                                  <td><Pill $bg={`${t.color}26`} $color={t.color}>{r.pct}%</Pill></td>
                                  <td><span className="caret"><FaChevronDown size={12} /></span></td>
                                </tr>
                                {open && (
                                  <tr className="open">
                                    <td colSpan={5} style={{ padding: 0 }}>
                                      <Detail>
                                        <h4>Answers</h4>
                                        {r.answers.length ? (
                                          <AnswerList>
                                            {r.answers.map((a, k) => (
                                              <li key={`${a.questionId}-${k}`}>
                                                <span className="mk" style={{ background: a.isCorrect ? C.green : C.red }}>
                                                  {a.isCorrect ? <FaCheck /> : <FaTimes />}
                                                </span>
                                                <div>
                                                  <div className="q">{a.correctAnswer || a.questionTitle}</div>
                                                  {!a.isCorrect && <div className="w">Picked: {a.selectedAnswer}</div>}
                                                </div>
                                              </li>
                                            ))}
                                          </AnswerList>
                                        ) : (
                                          <EmptyNote>No answer details saved for this attempt.</EmptyNote>
                                        )}
                                      </Detail>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })
                        )}
                      </tbody>
                    </Table>
                  </TableScroll>
                  {recent.length > visibleCount && (
                    <MoreWrap>
                      <IconBtn type="button" onClick={() => setVisibleCount((c) => c + 10)}>Show 10 more</IconBtn>
                    </MoreWrap>
                  )}
                </Panel>
              </>
            )}
          </>
        )}
      </Content>
    </PageContainer>
  );
};

export default AdminStats;