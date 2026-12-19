import React, { useState, useEffect, useCallback } from 'react';
import styled from 'styled-components';
import logo from '../assets/logo.png';
import {
  FaPowerOff, FaUserCircle, FaFilm, FaChartBar, FaQuestionCircle, FaCog,
} from 'react-icons/fa';
import { firebaseAuth, firebaseFirestore } from '../utils/firebase-config';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, query, where, getCountFromServer } from 'firebase/firestore';
import { Link, useNavigate, useLocation } from 'react-router-dom';

/* ---------- Tokens (same family as the other pages) ---------- */
const C = {
  bg: '#0b0b0b',
  red: '#E50914',
  redHover: '#f6121d',
  white: '#FFFFFF',
  gray: '#B3B3B3',
  dim: '#737373',
};
const FONT = "'Figtree', 'Segoe UI', Helvetica, Arial, sans-serif";

// Make sure these paths match your routes in App.jsx
const LINKS = [
  { name: 'Library', short: 'Library', link: '/Main', icon: <FaFilm /> },
  { name: 'Quiz', short: 'Quiz', link: '/AdminQuiz', icon: <FaQuestionCircle /> },
    { name: 'Roadmap', short: 'Roadmap', link: '/AdminRoadmap', icon: <FaQuestionCircle /> },
  { name: 'Stats', short: 'Stats', link: '/Stats', icon: <FaChartBar /> },
  { name: 'Feedback & Settings', short: 'Settings', link: '/AdminSettings', icon: <FaCog />, badge: true },
];

export default function Navbar({ isScrolled }) {
  const [isMobile, setIsMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [newFeedback, setNewFeedback] = useState(0);

  const navigate = useNavigate();
  const location = useLocation();

  const handleResize = useCallback(() => {
    requestAnimationFrame(() => setIsMobile(window.innerWidth <= 768));
  }, []);

  useEffect(() => {
    handleResize();
    let timeoutId;
    const debounced = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(handleResize, 100);
    };
    window.addEventListener('resize', debounced);
    return () => {
      window.removeEventListener('resize', debounced);
      clearTimeout(timeoutId);
    };
  }, [handleResize]);

  // Turn the bar solid black once the page scrolls (Netflix style)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Load the font once
  useEffect(() => {
    if (document.getElementById('figtree-font')) return;
    const l = document.createElement('link');
    l.id = 'figtree-font';
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap';
    document.head.appendChild(l);
  }, []);

  // Redirect to login when signed out
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      if (!currentUser) navigate('/login');
    });
    return () => unsubscribe();
  }, [navigate]);

  // Count unresolved feedback for the badge (refreshes when you change pages)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const snap = await getCountFromServer(
          query(collection(firebaseFirestore, 'feedback'), where('status', '==', 'new'))
        );
        if (!cancelled) setNewFeedback(snap.data().count);
      } catch (err) {
        // collection may not exist yet or rules may block it: just hide the badge
        if (!cancelled) setNewFeedback(0);
      }
    })();
    return () => { cancelled = true; };
  }, [location.pathname]);

  const isLinkActive = useCallback(
    (link) => location.pathname.toLowerCase().includes(link.replace(/^\/+/, '').toLowerCase()),
    [location.pathname]
  );

  // Ignore the harmless ResizeObserver loop error
  useEffect(() => {
    const handleError = (event) => {
      if (event.message && event.message.includes('ResizeObserver')) {
        event.preventDefault();
        event.stopPropagation();
        return false;
      }
      return undefined;
    };
    window.addEventListener('error', handleError);
    return () => window.removeEventListener('error', handleError);
  }, []);

  if (isMobile) {
    return (
      <>
        <MobileTopHeader>
          <div className="brand"><img src={logo} alt="logo" /></div>
          <div className="header-actions">
            <div className="user-profile"><FaUserCircle /></div>
            <button type="button" className="logout-btn" onClick={() => signOut(firebaseAuth)} aria-label="Sign out">
              <FaPowerOff />
            </button>
          </div>
        </MobileTopHeader>

        <MobileBottomNav>
          {LINKS.map(({ name, short, link, icon, badge }) => (
            <Link key={name} to={link} className={`nav-item ${isLinkActive(link) ? 'active' : ''}`}>
              <div className="icon">
                {icon}
                {badge && newFeedback > 0 && <span className="dot">{newFeedback > 9 ? '9+' : newFeedback}</span>}
              </div>
              <span className="label">{short}</span>
            </Link>
          ))}
        </MobileBottomNav>
      </>
    );
  }

  return (
    <Container>
      <nav className={isScrolled || scrolled ? 'scrolled' : ''}>
        <div className="left">
          <div className="brand"><img src={logo} alt="logo" /></div>
          <ul className="links">
            {LINKS.map(({ name, link, badge }) => (
              <li key={name}>
                <Link to={link} className={isLinkActive(link) ? 'active' : ''}>
                  {name}
                  {badge && newFeedback > 0 && <span className="badge">{newFeedback > 99 ? '99+' : newFeedback}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="right">
          <div className="user-profile" title="Admin"><FaUserCircle /></div>
          <button type="button" onClick={() => signOut(firebaseAuth)} aria-label="Sign out" title="Sign out">
            <FaPowerOff />
          </button>
        </div>
      </nav>
    </Container>
  );
}

/* ---------- Mobile ---------- */
const MobileTopHeader = styled.div`
  position: fixed;
  top: 0; left: 0; right: 0;
  height: 4rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 1rem;
  z-index: 1000;
  font-family: ${FONT};
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.95), rgba(0, 0, 0, 0.75));
  backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);

  .brand img { height: 2.5rem; }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 0.75rem;

    .user-profile { color: ${C.gray}; font-size: 1.5rem; display: flex; }

    .logout-btn {
      display: flex;
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.25);
      border-radius: 8px;
      padding: 0.5rem;
      cursor: pointer;
      transition: background 0.2s ease;

      &:hover { background: rgba(255, 255, 255, 0.1); }
      svg { color: ${C.white}; font-size: 1rem; }
    }
  }
`;

const MobileBottomNav = styled.div`
  position: fixed;
  bottom: 0; left: 0; right: 0;
  height: 4.5rem;
  display: flex;
  align-items: center;
  justify-content: space-around;
  padding: 0 0.5rem;
  z-index: 1000;
  font-family: ${FONT};
  background: rgba(10, 10, 10, 0.96);
  backdrop-filter: blur(12px);
  border-top: 1px solid rgba(255, 255, 255, 0.09);
  contain: layout style paint;

  .nav-item {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex: 1;
    max-width: 5.5rem;
    height: 3.4rem;
    border-radius: 10px;
    text-decoration: none;
    transition: background 0.2s ease;

    .icon {
      position: relative;
      font-size: 1.2rem;
      color: ${C.dim};
      margin-bottom: 0.2rem;
      display: flex;
      transition: color 0.2s ease;
    }
    .label {
      font-size: 0.68rem;
      color: ${C.dim};
      font-weight: 700;
      transition: color 0.2s ease;
    }
    .dot {
      position: absolute;
      top: -6px;
      right: -12px;
      min-width: 16px;
      height: 16px;
      padding: 0 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 999px;
      background: ${C.red};
      color: ${C.white};
      font-size: 0.62rem;
      font-weight: 800;
    }

    &:hover:not(.active) { background: rgba(255, 255, 255, 0.06); }
    &:hover:not(.active) .icon, &:hover:not(.active) .label { color: ${C.white}; }

    &.active .icon, &.active .label { color: ${C.white}; }
    &.active .icon { color: ${C.red}; }
    &.active::before {
      content: '';
      position: absolute;
      top: -0.55rem;
      left: 25%;
      right: 25%;
      height: 3px;
      border-radius: 0 0 3px 3px;
      background: ${C.red};
    }
  }
`;

/* ---------- Desktop ---------- */
const Container = styled.div`
  font-family: ${FONT};

  nav {
    position: fixed;
    top: 0; left: 0;
    z-index: 20;
    width: 100%;
    height: 5.2rem;
    padding: 0 4%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: linear-gradient(180deg, rgba(0, 0, 0, 0.9) 0%, rgba(0, 0, 0, 0) 100%);
    transition: background 0.3s ease, box-shadow 0.3s ease;
  }
  nav.scrolled {
    background: ${C.bg};
    box-shadow: 0 1px 0 rgba(255, 255, 255, 0.08);
  }

  .left {
    display: flex;
    align-items: center;
    gap: 2.2rem;

    .brand img { height: 3.2rem; display: block; }

    .links {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      gap: 0.4rem;

      a {
        position: relative;
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.5rem 0.9rem;
        border-radius: 6px;
        color: ${C.gray};
        text-decoration: none;
        font-size: 0.95rem;
        font-weight: 600;
        transition: color 0.2s ease, background 0.2s ease;

        &:hover { color: ${C.white}; background: rgba(255, 255, 255, 0.08); }

        &.active { color: ${C.white}; font-weight: 800; }
        &.active::after {
          content: '';
          position: absolute;
          left: 0.9rem;
          right: 0.9rem;
          bottom: -2px;
          height: 3px;
          border-radius: 2px;
          background: ${C.red};
        }

        &:focus-visible { outline: 3px solid ${C.white}; outline-offset: 2px; }
      }

      .badge {
        min-width: 20px;
        height: 20px;
        padding: 0 6px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 999px;
        background: ${C.red};
        color: ${C.white};
        font-size: 0.72rem;
        font-weight: 800;
      }
    }
  }

  .right {
    display: flex;
    align-items: center;
    gap: 0.8rem;

    .user-profile { display: flex; color: ${C.gray}; font-size: 1.6rem; }

    button {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 38px;
      height: 38px;
      border: 1px solid rgba(255, 255, 255, 0.25);
      border-radius: 10px;
      background: transparent;
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease;

      svg { color: ${C.white}; font-size: 1rem; }
      &:hover { background: rgba(229, 9, 20, 0.2); border-color: ${C.red}; }
      &:focus-visible { outline: 3px solid ${C.white}; outline-offset: 2px; }
    }
  }

  @media screen and (max-width: 768px) {
    display: none;
  }
`;