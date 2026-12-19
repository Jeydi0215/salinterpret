import React, { useState, useEffect } from 'react';
import styled from 'styled-components';
import logo from '../assets/logo.png';
import { FaPowerOff, FaHome, FaBook, FaComment, FaSpellCheck } from 'react-icons/fa';
import { firebaseAuth } from '../utils/firebase-config';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { Link, useNavigate, useLocation } from 'react-router-dom';

/* ---------- Tokens (same family as the other pages) ---------- */
const C = {
  bg: '#0b0b0b',
  red: '#E50914',
  redHover: '#f6121d',
  white: '#FFFFFF',
  gray: '#B3B3B3',
  dim: '#8c8c8c',
  border: 'rgba(255, 255, 255, 0.1)',
};
const FONT = "'Figtree', 'Segoe UI', Helvetica, Arial, sans-serif";

export default function Navbar({ isScrolled }) {
  const [isMobile, setIsMobile] = useState(false);

  const links = [
    { name: 'Home', link: '/UserMain', icon: <FaHome /> },
    { name: 'Courses', link: '/Courses', icon: <FaBook /> },
    { name: 'Words', link: '/Translation', icon: <FaComment /> },
     { name: 'Roadmap', link: '/Roadmap', icon: <FaSpellCheck /> },
    { name: 'Letters', link: '/TranslationLetters', icon: <FaSpellCheck /> },
  ];

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Redirect to login when signed out (subscribed once, and cleaned up on unmount)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      if (!currentUser) navigate('/login');
    });
    return unsubscribe;
  }, [navigate]);

  const isLinkActive = (link) => location.pathname === link;

  if (isMobile) {
    return (
      <>
        {/* Top header (mobile) */}
        <MobileTopHeader>
          <Link to="/UserMain" className="brand" aria-label="Home">
            <img src={logo} alt="Salinterpret" />
          </Link>
          <button
            type="button"
            className="logout-btn"
            onClick={() => signOut(firebaseAuth)}
            aria-label="Sign out"
          >
            <FaPowerOff />
          </button>
        </MobileTopHeader>

        {/* Bottom navigation (mobile) */}
        <MobileBottomNav aria-label="Main">
          {links.map(({ name, link, icon }) => (
            <Link
              key={name}
              to={link}
              className={`nav-item ${isLinkActive(link) ? 'active' : ''}`}
              aria-current={isLinkActive(link) ? 'page' : undefined}
            >
              <div className="icon">{icon}</div>
              <span className="label">{name}</span>
            </Link>
          ))}
        </MobileBottomNav>
      </>
    );
  }

  // Desktop navigation
  return (
    <Container>
      <nav className={isScrolled ? 'scrolled' : ''} aria-label="Main">
        <div className="left">
          <Link to="/UserMain" className="brand" aria-label="Home">
            <img src={logo} alt="Salinterpret" />
          </Link>
          <ul className="links">
            {links.map(({ name, link }) => (
              <li key={name}>
                <Link
                  to={link}
                  className={isLinkActive(link) ? 'active' : ''}
                  aria-current={isLinkActive(link) ? 'page' : undefined}
                >
                  {name === 'Words' ? 'TranslateWords' : name === 'Letters' ? 'TranslateLetters' : name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="right">
          <button
            type="button"
            className="logout"
            onClick={() => signOut(firebaseAuth)}
            aria-label="Sign out"
            title="Sign out"
          >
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
  top: 0;
  left: 0;
  right: 0;
  height: 4rem;
  padding: 0 1rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  z-index: 1000;
  font-family: ${FONT};
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0.92), rgba(0, 0, 0, 0.55));
  backdrop-filter: blur(14px);
  border-bottom: 1px solid ${C.border};

  .brand {
    display: flex;
    border-radius: 6px;
    img { display: block; height: 2.5rem; width: auto; }
  }

  .logout-btn {
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid ${C.border};
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.06);
    color: ${C.gray};
    cursor: pointer;
    transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;

    svg { font-size: 1rem; }

    &:hover, &:active {
      background: ${C.red};
      border-color: ${C.red};
      color: ${C.white};
    }
  }

  .brand:focus-visible, .logout-btn:focus-visible {
    outline: 3px solid ${C.white};
    outline-offset: 2px;
  }
`;

const MobileBottomNav = styled.nav`
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  height: calc(4.4rem + env(safe-area-inset-bottom, 0px));
  padding: 0 0.5rem env(safe-area-inset-bottom, 0px);
  display: flex;
  align-items: stretch;
  justify-content: space-around;
  z-index: 1000;
  font-family: ${FONT};
  background: rgba(11, 11, 11, 0.96);
  backdrop-filter: blur(18px);
  border-top: 1px solid ${C.border};

  .nav-item {
    position: relative;
    flex: 1;
    max-width: 6rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    text-decoration: none;
    color: ${C.dim};
    transition: color 0.2s ease;

    .icon { font-size: 1.25rem; display: flex; transition: transform 0.2s ease; }
    .label { font-size: 0.7rem; font-weight: 600; }

    &:hover { color: ${C.white}; }

    &.active {
      color: ${C.white};

      .icon { transform: translateY(-1px) scale(1.08); }

      &::before {
        content: '';
        position: absolute;
        top: 0;
        left: 50%;
        transform: translateX(-50%);
        width: 28px;
        height: 3px;
        border-radius: 0 0 3px 3px;
        background: ${C.red};
        box-shadow: 0 0 12px rgba(229, 9, 20, 0.8);
      }
    }

    &:focus-visible {
      outline: 3px solid ${C.white};
      outline-offset: -3px;
      border-radius: 10px;
    }
  }

  @media screen and (max-width: 480px) {
    .nav-item .label { font-size: 0.65rem; }
  }
`;

/* ---------- Desktop ---------- */
const Container = styled.div`
  font-family: ${FONT};

  nav {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 50;
    width: 100%;
    height: 6.5rem;
    padding: 0 4rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: linear-gradient(to bottom, rgba(0, 0, 0, 0.9) 0%, rgba(0, 0, 0, 0.55) 55%, transparent 100%);
    border-bottom: 1px solid transparent;
    transition: background 0.35s ease, height 0.35s ease, border-color 0.35s ease, box-shadow 0.35s ease;

    &.scrolled {
      height: 5rem;
      background: ${C.bg};
      border-bottom-color: ${C.border};
      box-shadow: 0 8px 30px rgba(0, 0, 0, 0.55);
    }

    .left {
      display: flex;
      align-items: center;
      gap: 2.5rem;

      .brand {
        display: flex;
        border-radius: 6px;
        img { display: block; height: 3.6rem; width: auto; transition: height 0.35s ease; }
      }

      .links {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        margin: 0;
        padding: 0;
        list-style: none;

        a {
          position: relative;
          display: block;
          padding: 0.6rem 1rem;
          border-radius: 8px;
          color: ${C.gray};
          text-decoration: none;
          font-size: 0.97rem;
          font-weight: 600;
          transition: color 0.2s ease, background 0.2s ease;

          /* red underline that grows in, like a selected tab */
          &::after {
            content: '';
            position: absolute;
            left: 1rem;
            right: 1rem;
            bottom: 0.2rem;
            height: 3px;
            border-radius: 3px;
            background: ${C.red};
            box-shadow: 0 0 10px rgba(229, 9, 20, 0.7);
            transform: scaleX(0);
            transform-origin: left;
            transition: transform 0.25s ease;
          }

          &:hover {
            color: ${C.white};
            background: rgba(255, 255, 255, 0.07);
          }

          &.active {
            color: ${C.white};
            font-weight: 800;
            &::after { transform: scaleX(1); }
          }

          &:focus-visible {
            outline: 3px solid ${C.white};
            outline-offset: 2px;
          }
        }
      }
    }

    &.scrolled .left .brand img { height: 3rem; }

    .right {
      display: flex;
      align-items: center;
      gap: 1rem;

      .logout {
        width: 42px;
        height: 42px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid ${C.border};
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.06);
        color: ${C.gray};
        cursor: pointer;
        transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;

        svg { font-size: 1.05rem; }

        &:hover {
          background: ${C.red};
          border-color: ${C.red};
          color: ${C.white};
          transform: scale(1.06);
          box-shadow: 0 8px 20px rgba(229, 9, 20, 0.4);
        }

        &:focus-visible {
          outline: 3px solid ${C.white};
          outline-offset: 3px;
        }
      }
    }
  }

  @media screen and (max-width: 1024px) {
    nav { padding: 0 2rem; }
    nav .left { gap: 1.25rem; }
    nav .left .links a { padding: 0.55rem 0.7rem; font-size: 0.9rem; }
  }

  @media screen and (max-width: 768px) {
    display: none; /* mobile uses the top and bottom bars */
  }
`;
