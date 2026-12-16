import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { firebaseAuth } from '../utils/firebase-config';
import { useNavigate } from 'react-router-dom';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import logo from '../assets/logo.png';
import lopit from '../assets/lopit.png';

const db = getFirestore();

/* The photo section (left side). Add more imports here to get a slideshow;
   with a single photo it just fills the panel. */
const PHOTOS = [
  { src: lopit, alt: 'People communicating with sign language' },
];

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

/* Spotlight that follows the cursor over the photo panel */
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
  const [slide, setSlide] = useState(0);

  // Load the font with a plain <link> (once), instead of an @import inside a global style.
  useEffect(() => {
    if (document.getElementById('figtree-font')) return;
    const link = document.createElement('link');
    link.id = 'figtree-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  // Photo slideshow (only when there is more than one photo)
  useEffect(() => {
    if (PHOTOS.length < 2) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setSlide((s) => (s + 1) % PHOTOS.length), 5000);
    return () => clearInterval(t);
  }, []);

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

  const goHome = (e) => { e.preventDefault(); navigate('/'); };
  const goSignup = (e) => { e.preventDefault(); navigate('/signup'); };

  return (
    <Page>
      <div className="split">
        {/* Left: logo + photos */}
        <section className="showcase" onMouseMove={trackPointer}>
          {PHOTOS.map((p, i) => (
            <img key={i} src={p.src} alt={p.alt} className={`photo${i === slide ? ' on' : ''}`} />
          ))}
          <div className="shade" aria-hidden="true" />

          <a href="/" className="brand" aria-label="Salinterpret home" onClick={goHome}>
            <img src={logo} alt="Salinterpret" />
          </a>

          {PHOTOS.length > 1 && (
            <div className="dots" role="group" aria-label="Choose photo">
              {PHOTOS.map((p, i) => (
                <button
                  key={i}
                  type="button"
                  className={i === slide ? 'on' : ''}
                  aria-label={`Show photo ${i + 1}`}
                  aria-pressed={i === slide}
                  onClick={() => setSlide(i)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Right: sign in / sign up */}
        <section className="auth">
          <a href="/" className="mobile-brand" aria-label="Salinterpret home" onClick={goHome}>
            <img src={logo} alt="Salinterpret" />
          </a>

          <div className="card">
            <nav className="tabs" aria-label="Account">
              <span aria-current="page">Sign in</span>
              <a href="/signup" onClick={goSignup}>Sign up</a>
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
              <a href="/signup" onClick={goSignup}>Sign up now</a>
            </p>
          </div>
        </section>
      </div>
    </Page>
  );
}

/* Everything is scoped to Page, so the page styles itself and does not depend on
   (or fight with) any global style from other pages. */
const Page = styled.main`
  position: fixed;
  inset: 0;
  overflow-y: auto;
  background: ${C.black};
  color: ${C.white};
  font-family: ${FONT};
  -webkit-font-smoothing: antialiased;

  *, *::before, *::after { box-sizing: border-box; }

  .split {
    min-height: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
  }

  /* ---------- Left: photos ---------- */
  .showcase {
    --mx: 60%;
    --my: 35%;
    position: relative;
    overflow: hidden;
    min-height: 560px;
    background: #060606;
    isolation: isolate;
  }
  .photo {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0;
    transition: opacity 1s ease;
    z-index: 0;
  }
  .photo.on { opacity: 1; }
  .shade {
    position: absolute;
    inset: 0;
    z-index: 1;
    pointer-events: none;
    background:
      radial-gradient(480px circle at var(--mx) var(--my), rgba(229, 9, 20, 0.28), transparent 65%),
      linear-gradient(to bottom, rgba(0, 0, 0, 0.75) 0%, rgba(0, 0, 0, 0.12) 32%, rgba(0, 0, 0, 0.12) 68%, rgba(0, 0, 0, 0.8) 100%);
  }
  .brand { position: absolute; top: 28px; left: clamp(24px, 4vw, 56px); z-index: 2; }
  .brand img { display: block; height: 44px; width: auto; }

  .dots {
    position: absolute;
    left: clamp(24px, 4vw, 56px);
    bottom: 32px;
    z-index: 2;
    display: flex;
    gap: 8px;
  }
  .dots button {
    width: 28px;
    height: 6px;
    padding: 0;
    border: 0;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.35);
    cursor: pointer;
    transition: background 0.2s ease, width 0.2s ease;
  }
  .dots button:hover { background: rgba(255, 255, 255, 0.6); }
  .dots button.on { width: 44px; background: ${C.red}; }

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

  .card { width: 100%; max-width: 420px; }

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
  .brand:focus-visible,
  .mobile-brand:focus-visible,
  .dots button:focus-visible,
  .signup-now a:focus-visible { outline: 3px solid ${C.white}; outline-offset: 3px; }

  h1 { margin: 0 0 6px; font-size: 2.1rem; font-weight: 900; letter-spacing: -0.02em; line-height: 1.15; }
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
    .split { grid-template-columns: 1fr; }
    .showcase { display: none; }
    .auth::before {
      inset: 0 0 auto 0;
      width: auto;
      height: 2px;
      background: linear-gradient(90deg, transparent, ${C.red} 25%, ${C.blue} 75%, transparent);
    }
    .mobile-brand { display: block; margin-bottom: 28px; }
    .mobile-brand img { display: block; height: 40px; width: auto; }
  }
  @media (max-width: 480px) {
    h1 { font-size: 1.7rem; }
  }
  @media (prefers-reduced-motion: reduce) {
    .photo, .field label, .signin-button, .dots button { transition: none; }
  }
`;
