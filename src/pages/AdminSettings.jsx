import React, { useCallback, useEffect, useMemo, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import {
  collection, getDocs, doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch,
} from 'firebase/firestore';
import { onAuthStateChanged, sendPasswordResetEmail, signOut } from 'firebase/auth';
import {
  FaCheck, FaTimes, FaSearch, FaStar, FaInbox, FaExclamationCircle, FaTrashAlt,
  FaUndo, FaDownload, FaKey, FaPowerOff, FaCommentDots, FaCog, FaUserCircle,
} from 'react-icons/fa';
import AdminNavbar from '../components/AdminNavbar';
import { firebaseFirestore, firebaseAuth } from '../utils/firebase-config';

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
  blue: '#4061e7',
  amber: '#f5a623',
  white: '#FFFFFF',
  gray: '#B3B3B3',
  dim: '#737373',
};
const FONT = "'Figtree', 'Segoe UI', Helvetica, Arial, sans-serif";

const TYPES = {
  bug: { label: 'Broken', color: C.red },
  content: { label: 'Content', color: C.amber },
  suggestion: { label: 'Idea', color: C.blue },
  other: { label: 'Other', color: C.gray },
};
const typeOf = (k) => TYPES[k] || TYPES.other;

// Saved in Firestore at settings/site. The learner Quiz page reads the same doc.
const SITE_DEFAULTS = { allowAnonymous: true, feedbackEnabled: true };

/* ---------- Helpers ---------- */
const fmtDate = (d) =>
  d ? d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Unknown date';

const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const downloadCsv = (filename, header, rows) => {
  const text = [header.join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};
const today = () => new Date().toISOString().slice(0, 10);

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
  margin-bottom: 1.2rem;

  h1 {
    margin: 0;
    font-size: clamp(2rem, 5vw, 3.2rem);
    font-weight: 900;
    letter-spacing: -0.02em;
    line-height: 1.05;
  }
  p { margin: 0.5rem 0 0; color: ${C.gray}; font-size: 1.05rem; }
`;

const Tabs = styled.div`
  display: flex;
  gap: 0.4rem;
  margin-bottom: 1.4rem;
  border-bottom: 1px solid ${C.border};
`;

const Tab = styled.button`
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.8rem 1.2rem;
  border: 0;
  background: transparent;
  color: ${(p) => (p.$active ? C.white : C.gray)};
  font-size: 1rem;
  font-weight: ${(p) => (p.$active ? 800 : 600)};
  cursor: pointer;
  transition: color 0.2s ease;

  &:hover { color: ${C.white}; }
  &::after {
    content: '';
    position: absolute;
    left: 0.6rem; right: 0.6rem; bottom: -1px;
    height: 3px;
    border-radius: 2px;
    background: ${C.red};
    transform: scaleX(${(p) => (p.$active ? 1 : 0)});
    transition: transform 0.25s ease;
  }
  .count {
    min-width: 22px;
    height: 22px;
    padding: 0 6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 999px;
    background: ${C.red};
    font-size: 0.75rem;
    font-weight: 800;
    color: ${C.white};
  }
`;

const Panel = styled.section`
  min-width: 0;
  padding: 1.2rem 1.3rem 1.3rem;
  margin-bottom: 1.2rem;
  border-radius: 14px;
  border: 1px solid ${(p) => (p.$danger ? 'rgba(229, 9, 20, 0.45)' : C.border)};
  background: ${C.surface};
  animation: ${rise} 0.4s ease both;
  animation-delay: ${(p) => p.$delay || 0}ms;
`;

const PanelHead = styled.div`
  margin-bottom: 0.8rem;

  h2 { margin: 0; font-size: 1.2rem; font-weight: 800; letter-spacing: -0.01em; color: ${(p) => (p.$danger ? '#ff8b92' : C.white)}; }
  p { margin: 0.2rem 0 0; color: ${C.dim}; font-size: 0.85rem; }
`;

const Chip = styled.button`
  flex-shrink: 0;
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

const GhostButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: ${(p) => (p.$small ? '34px' : '42px')};
  padding: 0 ${(p) => (p.$small ? '0.9rem' : '1.2rem')};
  border: 1px solid ${(p) => (p.$danger ? C.red : 'rgba(255, 255, 255, 0.25)')};
  border-radius: 10px;
  background: ${(p) => (p.$solid ? C.red : 'transparent')};
  color: ${(p) => (p.$danger && !p.$solid ? '#ff8b92' : C.white)};
  font-size: ${(p) => (p.$small ? '0.85rem' : '0.95rem')};
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.2s ease;

  &:hover:not(:disabled) { background: ${(p) => (p.$solid ? C.redHover : p.$danger ? 'rgba(229, 9, 20, 0.16)' : 'rgba(255, 255, 255, 0.08)')}; }
  &:disabled { opacity: 0.4; cursor: not-allowed; }
`;

/* ---------- Feedback tab ---------- */
const KpiGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
  margin-bottom: 1.2rem;

  @media (max-width: 640px) { grid-template-columns: 1fr; }
`;

const Kpi = styled.div`
  position: relative;
  overflow: hidden;
  padding: 1rem 1.2rem;
  border-radius: 14px;
  border: 1px solid ${C.border};
  background: ${C.surface};
  animation: ${rise} 0.4s ease both;
  animation-delay: ${(p) => p.$delay || 0}ms;

  &::after { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: ${(p) => p.$accent}; }
  .l { color: ${C.gray}; font-size: 0.85rem; font-weight: 700; }
  .v { margin-top: 0.3rem; font-size: 2.1rem; font-weight: 900; letter-spacing: -0.03em; line-height: 1; display: flex; align-items: center; gap: 0.5rem; }
  .v svg { color: ${C.amber}; font-size: 1.4rem; }
  .s { margin-top: 0.4rem; color: ${C.dim}; font-size: 0.82rem; }
`;

const Toolbar = styled.div`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;

  .sep { width: 1px; height: 24px; background: ${C.border}; margin: 0 0.2rem; }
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
  input:focus { outline: none; border-color: ${C.white}; background: ${C.surface3}; box-shadow: 0 0 0 4px rgba(229, 9, 20, 0.3); }
  .clear {
    position: absolute; right: 0.3rem; top: 50%; transform: translateY(-50%);
    width: 28px; height: 28px; display: flex; align-items: center; justify-content: center;
    border: 0; border-radius: 50%; background: transparent; color: ${C.gray}; cursor: pointer;
  }
  .clear:hover { color: ${C.white}; background: rgba(255, 255, 255, 0.1); }
`;

const List = styled.div`display: flex; flex-direction: column; gap: 0.8rem;`;

const Item = styled.article`
  position: relative;
  padding: 1rem 1.2rem 1rem 1.4rem;
  border-radius: 12px;
  border: 1px solid ${C.border};
  background: ${C.surface};
  opacity: ${(p) => (p.$resolved ? 0.7 : 1)};
  animation: ${slideUp} 0.25s ease both;
  transition: border-color 0.2s ease, opacity 0.2s ease;

  &:hover { border-color: rgba(255, 255, 255, 0.25); opacity: 1; }
  &::before {
    content: '';
    position: absolute;
    left: 0; top: 0; bottom: 0;
    width: 4px;
    border-radius: 12px 0 0 12px;
    background: ${(p) => p.$color};
  }

  .top { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
  .date { margin-left: auto; color: ${C.dim}; font-size: 0.82rem; }
  .msg {
    margin: 0.7rem 0 0;
    color: #e6e6e6;
    font-size: 1rem;
    line-height: 1.55;
    word-break: break-word;
    white-space: pre-wrap;
    ${(p) => (p.$open ? '' : 'display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;')}
  }
  .more { margin-top: 0.3rem; padding: 0; border: 0; background: transparent; color: ${C.gray}; font-size: 0.85rem; font-weight: 700; cursor: pointer; }
  .more:hover { color: ${C.white}; }
  .foot { margin-top: 0.8rem; display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
  .who { display: inline-flex; align-items: center; gap: 0.4rem; color: ${C.gray}; font-size: 0.85rem; min-width: 0; }
  .who span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 260px; }
  .btns { margin-left: auto; display: flex; gap: 0.5rem; }
`;

const Pill = styled.span`
  display: inline-block;
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  background: ${(p) => p.$bg};
  color: ${(p) => p.$color};
  font-size: 0.75rem;
  font-weight: 800;
  white-space: nowrap;
`;

const MiniStars = styled.span`
  display: inline-flex;
  gap: 1px;
  font-size: 0.8rem;
  color: ${C.surface3};
  .on { color: ${C.amber}; }
`;

/* ---------- Settings tab ---------- */
const SettingRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
  padding: 1rem 0;
  border-top: 1px solid ${C.border};

  &:first-of-type { border-top: 0; }
  .t { font-weight: 800; font-size: 1rem; }
  .d { margin: 0.15rem 0 0; color: ${C.dim}; font-size: 0.85rem; max-width: 520px; }
  .btns { display: flex; gap: 0.6rem; flex-wrap: wrap; }

  @media (max-width: 640px) { flex-direction: column; align-items: flex-start; }
`;

const Switch = styled.button`
  position: relative;
  flex-shrink: 0;
  width: 50px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: ${(p) => (p.$on ? C.red : '#3a3a3a')};
  cursor: pointer;
  transition: background 0.2s ease;

  &::after {
    content: '';
    position: absolute;
    top: 3px;
    left: ${(p) => (p.$on ? '25px' : '3px')};
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: ${C.white};
    transition: left 0.2s ease;
  }
  &:disabled { opacity: 0.5; cursor: wait; }
`;

const AccountBox = styled.div`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  min-width: 0;

  .av { font-size: 2.4rem; color: ${C.gray}; display: flex; }
  .em { font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rl { color: ${C.dim}; font-size: 0.82rem; }
`;

const ConfirmInput = styled.input`
  height: 42px;
  width: 150px;
  padding: 0 0.9rem;
  border: 1px solid ${C.border};
  border-radius: 10px;
  background: ${C.surface2};
  color: ${C.white};
  font-size: 0.95rem;
  letter-spacing: 0.08em;

  &::placeholder { color: ${C.dim}; letter-spacing: 0; }
  &:focus { outline: none; border-color: ${C.white}; box-shadow: 0 0 0 4px rgba(229, 9, 20, 0.3); }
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
  margin-top: 1rem;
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

const Stars = ({ value }) => (
  <MiniStars aria-label={`${value} out of 5`}>
    {[1, 2, 3, 4, 5].map((n) => <FaStar key={n} className={n <= value ? 'on' : ''} />)}
  </MiniStars>
);

/* ---------- Page ---------- */
const AdminSettings = () => {
  const [tab, setTab] = useState('feedback'); // feedback | settings
  const [toast, setToast] = useState(null);

  // feedback
  const [items, setItems] = useState([]);
  const [fbLoading, setFbLoading] = useState(true);
  const [fbError, setFbError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('new'); // all | new | resolved
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(null);

  // settings
  const [site, setSite] = useState(SITE_DEFAULTS);
  const [siteLoading, setSiteLoading] = useState(true);
  const [savingKey, setSavingKey] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(null); // 'export-results' | 'export-feedback' | 'wipe' | 'clear-resolved' | 'reset'
  const [confirmClear, setConfirmClear] = useState(false);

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
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(firebaseAuth, (u) => setAdmin(u));
    return () => unsub();
  }, []);

  /* ----- load feedback ----- */
  const loadFeedback = useCallback(async () => {
    try {
      setFbLoading(true);
      setFbError(null);
      const snap = await getDocs(collection(firebaseFirestore, 'feedback'));
      const list = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({
          id: d.id,
          ...data,
          status: data.status === 'resolved' ? 'resolved' : 'new',
          date: data.createdAt?.toDate ? data.createdAt.toDate() : null,
        });
      });
      list.sort((a, b) => (b.date ? b.date.getTime() : 0) - (a.date ? a.date.getTime() : 0));
      setItems(list);
    } catch (err) {
      console.error('Error loading feedback:', err);
      setFbError('Failed to load feedback. Please try again.');
    } finally {
      setFbLoading(false);
    }
  }, []);

  /* ----- load site settings ----- */
  const loadSite = useCallback(async () => {
    try {
      setSiteLoading(true);
      const snap = await getDoc(doc(firebaseFirestore, 'settings', 'site'));
      setSite({ ...SITE_DEFAULTS, ...(snap.exists() ? snap.data() : {}) });
    } catch (err) {
      console.error('Error loading site settings:', err);
    } finally {
      setSiteLoading(false);
    }
  }, []);

  useEffect(() => { loadFeedback(); loadSite(); }, [loadFeedback, loadSite]);

  /* ----- feedback actions ----- */
  const setStatus = async (item, status) => {
    const prev = items;
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, status } : i)));
    try {
      await updateDoc(doc(firebaseFirestore, 'feedback', item.id), { status });
    } catch (err) {
      console.error('Error updating feedback:', err);
      setItems(prev);
      showToast('Could not update that item', false);
    }
  };

  const removeItem = async (item) => {
    const prev = items;
    setConfirmDelete(null);
    setItems((list) => list.filter((i) => i.id !== item.id));
    try {
      await deleteDoc(doc(firebaseFirestore, 'feedback', item.id));
      showToast('Feedback deleted');
    } catch (err) {
      console.error('Error deleting feedback:', err);
      setItems(prev);
      showToast('Could not delete that item', false);
    }
  };

  const counts = useMemo(() => {
    const rated = items.filter((i) => i.rating);
    return {
      all: items.length,
      new: items.filter((i) => i.status === 'new').length,
      resolved: items.filter((i) => i.status === 'resolved').length,
      avg: rated.length ? rated.reduce((a, i) => a + i.rating, 0) / rated.length : 0,
      rated: rated.length,
    };
  }, [items]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (statusFilter !== 'all' && i.status !== statusFilter) return false;
      if (typeFilter !== 'all' && (i.type || 'other') !== typeFilter) return false;
      if (!q) return true;
      return String(i.message || '').toLowerCase().includes(q) || String(i.email || '').toLowerCase().includes(q);
    });
  }, [items, statusFilter, typeFilter, search]);

  /* ----- settings actions ----- */
  const toggleSite = async (key) => {
    const next = { ...site, [key]: !site[key] };
    setSite(next);
    setSavingKey(key);
    try {
      await setDoc(doc(firebaseFirestore, 'settings', 'site'), next, { merge: true });
      showToast('Setting saved');
    } catch (err) {
      console.error('Error saving setting:', err);
      setSite(site);
      showToast(err.code === 'permission-denied' ? 'Not allowed to save. Check your Firestore rules.' : 'Failed to save setting', false);
    } finally {
      setSavingKey(null);
    }
  };

  const sendReset = async () => {
    if (!admin?.email) return;
    try {
      await sendPasswordResetEmail(firebaseAuth, admin.email);
      showToast(`Password reset email sent to ${admin.email}`);
    } catch (err) {
      console.error('Error sending reset email:', err);
      showToast('Could not send the reset email', false);
    }
  };

  const exportResults = async () => {
    try {
      setBusy('export-results');
      const snap = await getDocs(collection(firebaseFirestore, 'quizResults'));
      const rows = [];
      snap.forEach((d) => {
        const r = d.data();
        const date = r.timestamp?.toDate ? r.timestamp.toDate().toISOString() : '';
        rows.push([date, r.email || 'Anonymous', r.userName || '', r.score ?? 0, r.totalQuestions ?? 0, r.percentage ?? 0, r.passed ?? '']);
      });
      rows.sort((a, b) => String(b[0]).localeCompare(String(a[0])));
      downloadCsv(`quiz-results-${today()}.csv`, ['Date', 'Email', 'Name', 'Score', 'Total', 'Percentage', 'Passed'], rows);
    } catch (err) {
      console.error(err);
      showToast('Export failed', false);
    } finally {
      setBusy(null);
    }
  };

  const exportFeedback = () => {
    setBusy('export-feedback');
    downloadCsv(
      `feedback-${today()}.csv`,
      ['Date', 'Type', 'Status', 'Rating', 'Email', 'Page', 'Message'],
      items.map((i) => [i.date ? i.date.toISOString() : '', i.type || 'other', i.status, i.rating || '', i.email || '', i.page || '', i.message || ''])
    );
    setBusy(null);
  };

  const deleteInChunks = async (colName, filterFn) => {
    const snap = await getDocs(collection(firebaseFirestore, colName));
    const refs = [];
    snap.forEach((d) => { if (!filterFn || filterFn(d.data())) refs.push(d.ref); });
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(firebaseFirestore);
      refs.slice(i, i + 400).forEach((r) => batch.delete(r));
      // eslint-disable-next-line no-await-in-loop
      await batch.commit();
    }
    return refs.length;
  };

  const wipeResults = async () => {
    try {
      setBusy('wipe');
      const n = await deleteInChunks('quizResults');
      setConfirmText('');
      showToast(`Deleted ${n} quiz result${n !== 1 ? 's' : ''}`);
    } catch (err) {
      console.error(err);
      showToast(err.code === 'permission-denied' ? 'Not allowed. Check your Firestore rules.' : 'Delete failed', false);
    } finally {
      setBusy(null);
    }
  };

  const clearResolved = async () => {
    try {
      setBusy('clear-resolved');
      const n = await deleteInChunks('feedback', (d) => d.status === 'resolved');
      setConfirmClear(false);
      await loadFeedback();
      showToast(`Cleared ${n} resolved item${n !== 1 ? 's' : ''}`);
    } catch (err) {
      console.error(err);
      showToast('Could not clear resolved feedback', false);
    } finally {
      setBusy(null);
    }
  };

  /* ----- render ----- */
  return (
    <PageContainer>
      <AdminNavbar />
      <Content>
        <Hero>
          <h1>Feedback &amp; Settings</h1>
          <p>Read what learners are saying and manage how the app behaves.</p>
        </Hero>

        <Tabs role="tablist">
          <Tab type="button" role="tab" aria-selected={tab === 'feedback'} $active={tab === 'feedback'} onClick={() => setTab('feedback')}>
            <FaCommentDots /> Feedback
            {counts.new > 0 && <span className="count">{counts.new}</span>}
          </Tab>
          <Tab type="button" role="tab" aria-selected={tab === 'settings'} $active={tab === 'settings'} onClick={() => setTab('settings')}>
            <FaCog /> Settings
          </Tab>
        </Tabs>

        {tab === 'feedback' ? (
          fbLoading ? (
            <div aria-busy="true"><KpiGrid>{[0, 1, 2].map((i) => <Skeleton key={i} $h="96px" />)}</KpiGrid><Skeleton $h="360px" /></div>
          ) : fbError ? (
            <StateBox role="alert">
              <FaExclamationCircle size={28} color={C.red} />
              <p>{fbError}</p>
              <GhostButton type="button" onClick={loadFeedback}>Try again</GhostButton>
            </StateBox>
          ) : (
            <>
              <KpiGrid>
                <Kpi $accent={C.red}>
                  <div className="l">Needs a look</div>
                  <div className="v">{counts.new}</div>
                  <div className="s">{counts.new === 0 ? 'You are all caught up' : 'Unresolved messages'}</div>
                </Kpi>
                <Kpi $accent={C.green} $delay={60}>
                  <div className="l">Resolved</div>
                  <div className="v">{counts.resolved}</div>
                  <div className="s">Out of {counts.all} total</div>
                </Kpi>
                <Kpi $accent={C.amber} $delay={120}>
                  <div className="l">Average rating</div>
                  <div className="v">{counts.rated ? counts.avg.toFixed(1) : '-'}{counts.rated > 0 && <FaStar />}</div>
                  <div className="s">{counts.rated ? `From ${counts.rated} rating${counts.rated !== 1 ? 's' : ''}` : 'No ratings yet'}</div>
                </Kpi>
              </KpiGrid>

              <Toolbar>
                {[
                  { k: 'new', l: `New (${counts.new})` },
                  { k: 'resolved', l: `Resolved (${counts.resolved})` },
                  { k: 'all', l: `All (${counts.all})` },
                ].map((f) => (
                  <Chip key={f.k} type="button" $active={statusFilter === f.k} onClick={() => setStatusFilter(f.k)}>{f.l}</Chip>
                ))}
                <span className="sep" />
                <Chip type="button" $active={typeFilter === 'all'} onClick={() => setTypeFilter('all')}>Any type</Chip>
                {Object.entries(TYPES).map(([k, t]) => (
                  <Chip key={k} type="button" $active={typeFilter === k} onClick={() => setTypeFilter(typeFilter === k ? 'all' : k)}>{t.label}</Chip>
                ))}
                <span className="spacer" />
                <SearchWrap>
                  <span className="ico"><FaSearch size={13} /></span>
                  <input type="text" placeholder="Search messages..." value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search feedback" />
                  {search && (
                    <button type="button" className="clear" onClick={() => setSearch('')} aria-label="Clear search"><FaTimes size={12} /></button>
                  )}
                </SearchWrap>
              </Toolbar>

              {visible.length === 0 ? (
                <StateBox>
                  <FaInbox size={28} color={C.dim} />
                  <p>
                    {items.length === 0
                      ? 'No feedback yet. Messages from learners will show up here.'
                      : statusFilter === 'new' && !search && typeFilter === 'all'
                        ? 'Nothing new. Nice work!'
                        : 'No feedback matches these filters.'}
                  </p>
                </StateBox>
              ) : (
                <List>
                  {visible.map((i) => {
                    const t = typeOf(i.type);
                    const open = !!expanded[i.id];
                    const long = String(i.message || '').length > 180;
                    return (
                      <Item key={i.id} $color={t.color} $resolved={i.status === 'resolved'} $open={open}>
                        <div className="top">
                          <Pill $bg={`${t.color}26`} $color={t.color}>{t.label}</Pill>
                          {i.status === 'new' && <Pill $bg="rgba(229, 9, 20, 0.18)" $color="#ff8b92">New</Pill>}
                          {i.rating > 0 && <Stars value={i.rating} />}
                          <span className="date">{fmtDate(i.date)}</span>
                        </div>
                        <p className="msg">{i.message}</p>
                        {long && (
                          <button type="button" className="more" onClick={() => setExpanded((e) => ({ ...e, [i.id]: !open }))}>
                            {open ? 'Show less' : 'Show more'}
                          </button>
                        )}
                        <div className="foot">
                          <span className="who">
                            <FaUserCircle />
                            <span title={i.email || 'Anonymous'}>{i.email || 'Anonymous'}</span>
                            {i.page && <Pill $bg={C.surface3} $color={C.gray}>{i.page}</Pill>}
                          </span>
                          <div className="btns">
                            {i.status === 'new' ? (
                              <GhostButton type="button" $small onClick={() => setStatus(i, 'resolved')}><FaCheck size={11} /> Resolve</GhostButton>
                            ) : (
                              <GhostButton type="button" $small onClick={() => setStatus(i, 'new')}><FaUndo size={11} /> Reopen</GhostButton>
                            )}
                            {confirmDelete === i.id ? (
                              <>
                                <GhostButton type="button" $small $danger $solid onClick={() => removeItem(i)}>Confirm delete</GhostButton>
                                <GhostButton type="button" $small onClick={() => setConfirmDelete(null)}>Cancel</GhostButton>
                              </>
                            ) : (
                              <GhostButton type="button" $small $danger onClick={() => setConfirmDelete(i.id)} aria-label="Delete feedback">
                                <FaTrashAlt size={11} />
                              </GhostButton>
                            )}
                          </div>
                        </div>
                      </Item>
                    );
                  })}
                </List>
              )}
            </>
          )
        ) : (
          <>
            {/* Access */}
            <Panel>
              <PanelHead>
                <h2>Learner access</h2>
                <p>Changes apply right away.</p>
              </PanelHead>
              {siteLoading ? (
                <Skeleton $h="120px" />
              ) : (
                <>
                  <SettingRow>
                    <div>
                      <div className="t">Allow anonymous quiz attempts</div>
                      <p className="d">When off, learners must be logged in to start the quiz.</p>
                    </div>
                    <Switch
                      type="button" role="switch" aria-checked={site.allowAnonymous} aria-label="Allow anonymous quiz attempts"
                      $on={site.allowAnonymous} disabled={savingKey === 'allowAnonymous'} onClick={() => toggleSite('allowAnonymous')}
                    />
                  </SettingRow>
                  <SettingRow>
                    <div>
                      <div className="t">Accept learner feedback</div>
                      <p className="d">Shows the "Send feedback" button to learners. Existing messages stay here either way.</p>
                    </div>
                    <Switch
                      type="button" role="switch" aria-checked={site.feedbackEnabled} aria-label="Accept learner feedback"
                      $on={site.feedbackEnabled} disabled={savingKey === 'feedbackEnabled'} onClick={() => toggleSite('feedbackEnabled')}
                    />
                  </SettingRow>
                </>
              )}
            </Panel>

            {/* Account */}
            <Panel $delay={60}>
              <PanelHead>
                <h2>Your account</h2>
                <p>The admin you are signed in as.</p>
              </PanelHead>
              <SettingRow>
                <AccountBox>
                  <span className="av"><FaUserCircle /></span>
                  <div style={{ minWidth: 0 }}>
                    <div className="em">{admin?.email || 'Loading...'}</div>
                    <div className="rl">Administrator</div>
                  </div>
                </AccountBox>
                <div className="btns">
                  <GhostButton type="button" onClick={sendReset} disabled={!admin?.email}><FaKey size={12} /> Send password reset</GhostButton>
                  <GhostButton type="button" onClick={() => signOut(firebaseAuth)}><FaPowerOff size={12} /> Sign out</GhostButton>
                </div>
              </SettingRow>
            </Panel>

            {/* Data */}
            <Panel $delay={120}>
              <PanelHead>
                <h2>Data</h2>
                <p>Download a copy of your data as CSV.</p>
              </PanelHead>
              <SettingRow>
                <div>
                  <div className="t">Quiz results</div>
                  <p className="d">Every quiz attempt with score, percentage and date.</p>
                </div>
                <GhostButton type="button" onClick={exportResults} disabled={busy === 'export-results'}>
                  <FaDownload size={12} /> {busy === 'export-results' ? 'Exporting...' : 'Export CSV'}
                </GhostButton>
              </SettingRow>
              <SettingRow>
                <div>
                  <div className="t">Feedback</div>
                  <p className="d">All feedback messages with type, rating and status.</p>
                </div>
                <GhostButton type="button" onClick={exportFeedback} disabled={items.length === 0}>
                  <FaDownload size={12} /> Export CSV
                </GhostButton>
              </SettingRow>
            </Panel>

            {/* Danger zone */}
            <Panel $danger $delay={180}>
              <PanelHead $danger>
                <h2>Danger zone</h2>
                <p>These actions cannot be undone. Export a CSV first if you might need the data.</p>
              </PanelHead>
              <SettingRow>
                <div>
                  <div className="t">Clear resolved feedback</div>
                  <p className="d">Permanently deletes every feedback item marked as resolved ({counts.resolved}).</p>
                </div>
                {confirmClear ? (
                  <div className="btns">
                    <GhostButton type="button" $danger $solid onClick={clearResolved} disabled={busy === 'clear-resolved'}>
                      {busy === 'clear-resolved' ? 'Clearing...' : 'Yes, clear them'}
                    </GhostButton>
                    <GhostButton type="button" onClick={() => setConfirmClear(false)}>Cancel</GhostButton>
                  </div>
                ) : (
                  <GhostButton type="button" $danger onClick={() => setConfirmClear(true)} disabled={counts.resolved === 0}>
                    <FaTrashAlt size={12} /> Clear resolved
                  </GhostButton>
                )}
              </SettingRow>
              <SettingRow>
                <div>
                  <div className="t">Delete all quiz results</div>
                  <p className="d">Wipes every attempt and resets the Stats page. Type DELETE to confirm.</p>
                </div>
                <div className="btns">
                  <ConfirmInput
                    type="text" value={confirmText} placeholder="Type DELETE"
                    onChange={(e) => setConfirmText(e.target.value)} aria-label="Type DELETE to confirm"
                  />
                  <GhostButton type="button" $danger $solid onClick={wipeResults} disabled={confirmText !== 'DELETE' || busy === 'wipe'}>
                    <FaTrashAlt size={12} /> {busy === 'wipe' ? 'Deleting...' : 'Delete all'}
                  </GhostButton>
                </div>
              </SettingRow>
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

export default AdminSettings;