import React, { useState } from 'react';
import styled, { createGlobalStyle } from 'styled-components';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { firebaseAuth } from '../utils/firebase-config';
import { useNavigate } from 'react-router-dom';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import logo from '../assets/logo.png';
import lopit from '../assets/lopit.png';
import Hacker from '../assets/Dimalanta.jpg';
import Hipster from '../assets/Acar.jpg';
import Member from '../assets/Mamangun.jpg';

const db = getFirestore();

/* The photo section. Swap these for any images you like.
   The first one is shown wide, the next three are shown as small tiles. */
const PHOTOS = [
  { src: lopit, alt: 'People signing and talking together' },
  { src: Hacker, alt: 'Salinterpret team member' },
  { src: Hipster, alt: 'Salinterpret team member' },
  { src: Member, alt: 'Salinterpret team member' },
];

/* ---------- Tokens (same as the landing page) ---------- */
const C = {
  black: '#000000',
  red: '#E50914',
  white: '#FFFFFF',
  gray: '#B3B3B3',
  dim: '#737373',
  panel: '#2D2D2D',
  green: '#46D369',
  blue: '#4061E7',
};
const FONT = "'Figtree', 'Segoe UI', Helvetica, Arial, sans-serif";

const GlobalStyle = createGlobalStyle`
  @import url('https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap');
  body { margin: 0; background: ${C.black}; font-family: ${FONT}; -webkit-font-smoothing: antialiased; }
`;

/* Cursor tracking for the spotlight and the photo parallax */
const trackPointer = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  e.currentTarget.style.setProperty('--mx', `${x}px`);
  e.currentTarget.style.setProperty('--my', `${y}px`);
  e.currentTarget.style.setProperty('--px', ((x / r.width) * 2 - 1).toFixed(3));
  e.currentTarget.style.setProperty('--py', ((y / r.height) * 2 - 1).toFixed(3));
};

export default function Login() {
  const navigate = useNavigate();
  const [formValues, setFormValues] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => setFormValues({ ...formValues, [e.target.name]: e.target.value });

  const checkIfAdmin = async (uid) => {
    try {
      const docSnap = await getDoc(doc(db, 'salinterpret', uid));
      if (docSnap.exists()) {
        const userData = docSnap.data();
        if (Array.isArray(userData.roles) && userData.roles.includes('admin')) {
          navigate('/Main');
        } else {
          navigate('/UserMain');
        }
      } else {
        navigate('/UserMain');
      }
    } catch (err) {
      console.error('Error checking admin status:', err);
      navigate('/UserMain');
    } finally {
      setLoading(false);
    }
  };

  const handleLogIn = async (e) => {
    e.preventDefault();
    if (!formValues.email || !formValues.password) {
      setError('Enter both your email and password.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { email, password } = formValues;
      const userCredential = await signInWithEmailAndPassword(firebaseAuth, email, password);
      await checkIfAdmin(userCredential.user.uid);
    } catch (err) {
      console.log('Error during sign-in:', err);
      setError('Incorrect email or password. Try again.');
      setLoading(false);
    }
  };

  return (
    <Page>
      <GlobalStyle />

      {/* Left: logo + photos */}
      <section className="showcase" onMouseMove={trackPointer}>
        <a href="/" className="brand" aria-label="Salinterpret home" onClick={(e) => { e.preventDefault(); navigate('/'); }}>
          <img src={logo} alt="Salinterpret" />
        </a>

        <div className="copy">
          <h2>Your hands already say it. Now everyone can read it.</h2>
          <p>Real-time ASL to text, for signers and non-signers.</p>
        </div>

        <div className="mosaic">
          {PHOTOS.slice(0, 4).map((p, i) => (
            <figure key={i} className={`tile${i === 0 ? ' wide' : ''}`} style={{ '--k': [0.6, 1.2, 1.6, 1][i] }}>
              <img src={p.src} alt={p.alt} />
              {i === 0 && (
                <figcaption className="chip">
                  <span>Reading</span>
                  <strong>I love you</strong>
                  <em>99% match</em>
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      </section>

      {/* Right: sign in / sign up */}
      <section className="auth">
        <div className="mobile-brand">
          <img src={logo} alt="Salinterpret" />
        </div>

        <div className="card">
          <nav className="tabs" aria-label="Account">
            <span aria-current="page">Sign in</span>
            <a href="/signup" onClick={(e) => { e.preventDefault(); navigate('/signup'); }}>Sign up</a>
          </nav>

          <h1>Welcome back</h1>
          <p className="lede">Sign in to start interpreting.</p>

          {error && <div className="error-message" role="alert">{error}</div>}

          <form onSubmit={handleLogIn} noValidate>
            <div className="field">
              <input
                id="email"
                type="email"
                name="email"
                placeholder=" "
                autoComplete="email"
                value={formValues.email}
                onChange={handleChange}
              />
              <label htmlFor="email">Email address</label>
            </div>

            <div className="field">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                placeholder=" "
                autoComplete="current-password"
                value={formValues.password}
                onChange={handleChange}
                className="has-toggle"
              />
              <label htmlFor="password">Password</label>
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                  {showPassword && <line x1="1" y1="1" x2="23" y2="23" />}
                </svg>
              </button>
            </div>

            <div className="form-footer">
              <label className="remember-me" htmlFor="remember">
                <input type="checkbox" id="remember" />
                <span>Remember me</span>
              </label>
              <a href="mailto:salinterpretasl@gmail.com" className="help-link">Need help?</a>
            </div>

            <button className="signin-button" type="submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="signup-now">
            New here?
            <a href="/signup" onClick={(e) => { e.preventDefault(); navigate('/signup'); }}>Sign up now</a>
          </p>
        </div>
      </section>
    </Page>
  );
}

const Page = styled.main`
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
  background: ${C.black};
  color: ${C.white};
  font-family: ${FONT};

  /* ---------- Left: showcase ---------- */
  .showcase {
    --mx: 60%;
    --my: 30%;
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 28px;
    padding: 32px clamp(24px, 4vw, 56px) 40px;
    background:
      radial-gradient(circle at 15% 105%, rgba(64, 97, 231, 0.22), transparent 55%),
      #060606;
    isolation: isolate;
  }
  .showcase::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    background: radial-gradient(520px circle at var(--mx) var(--my), rgba(229, 9, 20, 0.22), transparent 65%);
  }
  .showcase::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    background: radial-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1.4px) 0 0 / 26px 26px;
    -webkit-mask-image: radial-gradient(360px circle at var(--mx) var(--my), #000, transparent 70%);
            mask-image: radial-gradient(360px circle at var(--mx) var(--my), #000, transparent 70%);
  }

  .brand img { height: 44px; width: auto; }

  .copy h2 {
    font-size: clamp(1.9rem, 3.4vw, 3rem);
    font-weight: 900;
    line-height: 1.08;
    letter-spacing: -0.02em;
    max-width: 18ch;
    margin: 0 0 12px;
  }
  .copy p { margin: 0; font-size: clamp(1rem, 1.4vw, 1.2rem); color: ${C.gray}; max-width: 34ch; }

  .mosaic {
    flex: 1;
    min-height: 300px;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: minmax(0, 1.5fr) minmax(0, 1fr);
    gap: 12px;
  }
  .tile {
    position: relative;
    margin: 0;
    overflow: hidden;
    border-radius: 16px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    background: #151515;
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.5);
    transform: translate3d(calc(var(--px, 0) * var(--k, 1) * 9px), calc(var(--py, 0) * var(--k, 1) * 9px), 0);
    transition: transform 0.25s ease-out, border-color 0.25s ease;
  }
  .tile:hover { border-color: rgba(229, 9, 20, 0.7); }
  .tile.wide { grid-column: 1 / -1; }
  .tile img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s ease; }
  .tile:hover img { transform: scale(1.06); }

  .chip {
    position: absolute;
    left: 14px;
    bottom: 14px;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 9px 14px;
    border-left: 4px solid ${C.red};
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.72);
    backdrop-filter: blur(8px);
    font-size: 0.85rem;
  }
  .chip span { color: ${C.gray}; }
  .chip strong { font-size: 1.15rem; font-weight: 900; }
  .chip em { font-style: normal; color: ${C.green}; font-weight: 600; }

  /* ---------- Right: form ---------- */
  .auth {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 40px clamp(20px, 4vw, 56px);
    background: #0b0b0b;
  }
  /* glowing divider, like the curve on the landing page */
  .auth::before {
    content: '';
    position: absolute;
    inset: 0 auto 0 0;
    width: 2px;
    background: linear-gradient(to bottom, transparent, ${C.red} 30%, ${C.blue} 70%, transparent);
  }
  .mobile-brand { display: none; }

  .card {
    width: 100%;
    max-width: 420px;
  }

  .tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    padding: 4px;
    margin-bottom: 32px;
    border-radius: 12px;
    background: #1a1a1a;
    border: 1px solid rgba(255, 255, 255, 0.08);
  }
  .tabs span,
  .tabs a {
    padding: 10px;
    border-radius: 9px;
    text-align: center;
    text-decoration: none;
    font-weight: 600;
    font-size: 0.95rem;
    transition: background 0.2s ease, color 0.2s ease;
  }
  .tabs span { background: ${C.red}; color: ${C.white}; }
  .tabs a { color: ${C.gray}; }
  .tabs a:hover { color: ${C.white}; background: rgba(255, 255, 255, 0.06); }
  .tabs a:focus-visible,
  .signin-button:focus-visible,
  .password-toggle:focus-visible,
  .help-link:focus-visible,
  .signup-now a:focus-visible { outline: 3px solid ${C.white}; outline-offset: 3px; }

  h1 { margin: 0 0 6px; font-size: 2.1rem; font-weight: 900; letter-spacing: -0.02em; }
  .lede { margin: 0 0 24px; color: ${C.gray}; font-size: 1.02rem; }

  .error-message {
    margin-bottom: 18px;
    padding: 12px 16px;
    border-radius: 8px;
    border-left: 4px solid ${C.red};
    background: rgba(229, 9, 20, 0.14);
    color: #ffb3b8;
    font-size: 0.92rem;
  }

  .field { position: relative; margin-bottom: 16px; }
  .field input {
    width: 100%;
    height: 58px;
    padding: 22px 16px 6px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 10px;
    background: #1a1a1a;
    color: ${C.white};
    font: 400 1rem ${FONT};
    transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
    box-sizing: border-box;
  }
  .field input.has-toggle { padding-right: 54px; }
  .field input:focus {
    outline: none;
    border-color: ${C.white};
    background: #202020;
    box-shadow: 0 0 0 4px rgba(229, 9, 20, 0.3);
  }
  .field label {
    position: absolute;
    left: 17px;
    top: 29px;
    transform: translateY(-50%);
    transform-origin: left;
    color: #8c8c8c;
    pointer-events: none;
    transition: top 0.18s ease, transform 0.18s ease, color 0.18s ease;
  }
  .field input:focus + label,
  .field input:not(:placeholder-shown) + label {
    top: 16px;
    transform: translateY(-50%) scale(0.76);
    color: ${C.gray};
  }

  .password-toggle {
    position: absolute;
    right: 8px;
    top: 50%;
    transform: translateY(-50%);
    width: 42px;
    height: 42px;
    display: grid;
    place-items: center;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: #8c8c8c;
    cursor: pointer;
  }
  .password-toggle:hover { color: ${C.white}; background: rgba(255, 255, 255, 0.06); }

  .form-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin: 4px 0 24px;
    font-size: 0.9rem;
    color: ${C.gray};
  }
  .remember-me { display: flex; align-items: center; gap: 8px; cursor: pointer; }
  .remember-me input { width: 16px; height: 16px; accent-color: ${C.red}; margin: 0; }
  .help-link { color: ${C.gray}; text-decoration: none; }
  .help-link:hover { color: ${C.white}; text-decoration: underline; }

  .signin-button {
    width: 100%;
    padding: 16px;
    border: 0;
    border-radius: 10px;
    background: ${C.red};
    color: ${C.white};
    font: 700 1.1rem ${FONT};
    cursor: pointer;
    transition: background 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
  }
  .signin-button:hover:not(:disabled) {
    background: #f6121d;
    transform: translateY(-1px);
    box-shadow: 0 10px 24px rgba(229, 9, 20, 0.35);
  }
  .signin-button:disabled { opacity: 0.7; cursor: not-allowed; }

  .signup-now { margin: 26px 0 0; text-align: center; color: ${C.dim}; font-size: 1rem; }
  .signup-now a { margin-left: 6px; color: ${C.white}; font-weight: 600; text-decoration: none; }
  .signup-now a:hover { text-decoration: underline; }

  /* ---------- Responsive ---------- */
  @media (max-width: 960px) {
    grid-template-columns: 1fr;
    .showcase { display: none; }
    .auth { min-height: 100vh; min-height: 100dvh; }
    .auth::before { inset: 0 0 auto 0; width: auto; height: 2px; background: linear-gradient(90deg, transparent, ${C.red} 25%, ${C.blue} 75%, transparent); }
    .mobile-brand { display: block; margin-bottom: 28px; }
    .mobile-brand img { height: 40px; width: auto; }
  }
  @media (max-width: 480px) {
    h1 { font-size: 1.7rem; }
  }
  @media (prefers-reduced-motion: reduce) {
    .tile, .tile img, .field label, .signin-button { transition: none; transform: none; }
  }
`;
