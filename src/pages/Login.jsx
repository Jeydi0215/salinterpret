import React, { useState } from 'react';
import styled, { createGlobalStyle } from 'styled-components';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { firebaseAuth } from '../utils/firebase-config';
import { useNavigate } from 'react-router-dom';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import logo from '../assets/logo.png';
import lopit from '../assets/lopit.png';

const db = getFirestore();

/* ---------- Tokens (same as the landing page) ---------- */
const C = {
  black: '#000000',
  red: '#E50914',
  white: '#FFFFFF',
  gray: '#B3B3B3',
  dim: '#737373',
  blue: '#4061E7',
};
const FONT = "'Figtree', 'Segoe UI', Helvetica, Arial, sans-serif";

const GlobalStyle = createGlobalStyle`
  @import url('https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap');
  body { margin: 0; background: ${C.black}; font-family: ${FONT}; -webkit-font-smoothing: antialiased; }
`;

/* Red spotlight that follows the cursor */
const trackPointer = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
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
    <Page onMouseMove={trackPointer}>
      <GlobalStyle />

      <a href="/" className="brand" aria-label="Salinterpret home" onClick={(e) => { e.preventDefault(); navigate('/'); }}>
        <img src={logo} alt="Salinterpret" />
      </a>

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
    </Page>
  );
}

const Page = styled.main`
  --mx: 50%;
  --my: 40%;
  position: relative;
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 100px 20px 48px;
  box-sizing: border-box;
  overflow: hidden;
  color: ${C.white};
  font-family: ${FONT};
  isolation: isolate;
  background:
    linear-gradient(to bottom, rgba(0, 0, 0, 0.85) 0%, rgba(0, 0, 0, 0.7) 50%, rgba(0, 0, 0, 0.95) 100%),
    url(${lopit}) center / cover no-repeat;

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    background: radial-gradient(520px circle at var(--mx) var(--my), rgba(229, 9, 20, 0.22), transparent 65%);
  }
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    background: radial-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1.4px) 0 0 / 26px 26px;
    -webkit-mask-image: radial-gradient(360px circle at var(--mx) var(--my), #000, transparent 70%);
            mask-image: radial-gradient(360px circle at var(--mx) var(--my), #000, transparent 70%);
  }

  .brand { position: absolute; top: 24px; left: clamp(20px, 4vw, 56px); z-index: 2; }
  .brand img { height: 44px; width: auto; display: block; }

  .card {
    position: relative;
    width: 100%;
    max-width: 440px;
    padding: 40px 40px 36px;
    border-radius: 20px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    background: rgba(8, 8, 8, 0.78);
    backdrop-filter: blur(14px);
    box-shadow: 0 30px 80px rgba(0, 0, 0, 0.6), 0 0 80px rgba(229, 9, 20, 0.14);
  }
  /* glowing top edge, like the curve on the landing page */
  .card::before {
    content: '';
    position: absolute;
    inset: 0 24px auto 24px;
    height: 2px;
    border-radius: 2px;
    background: linear-gradient(90deg, transparent, ${C.red} 25%, ${C.blue} 75%, transparent);
  }

  .tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    padding: 4px;
    margin-bottom: 28px;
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
  .brand:focus-visible,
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

  @media (max-width: 480px) {
    padding-top: 90px;
    .card { padding: 30px 22px 28px; }
    h1 { font-size: 1.7rem; }
  }
  @media (prefers-reduced-motion: reduce) {
    .field label, .signin-button { transition: none; }
  }
`;
