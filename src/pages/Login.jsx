import React, { useEffect, useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { firebaseAuth } from '../utils/firebase-config';
import { useNavigate } from 'react-router-dom';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import logo from '../assets/logo.png';
import lopit from '../assets/lopit.png';

const db = getFirestore();

/* Background photos. Add more imports here to get a crossfading slideshow;
   with a single photo it just fills the screen. */
const PHOTOS = [
  { src: lopit, alt: '' },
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

/* Page spotlight and card-edge glow follow the cursor */
const trackPage = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
};
const trackCard = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--cx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--cy', `${e.clientY - r.top}px`);
};

export default function Login() {
  const navigate = useNavigate();
  const [formValues, setFormValues] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [slide, setSlide] = useState(0);

  // Load the font with a plain <link> (once)
  useEffect(() => {
    if (document.getElementById('figtree-font')) return;
    const link = document.createElement('link');
    link.id = 'figtree-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  // Background slideshow (only when there is more than one photo)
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
    <main className="sl-page" onMouseMove={trackPage}>
      {/* Plain <style> tag: applies the moment the page mounts, no style-injection timing involved */}
      <style>{css}</style>

      <div className="sl-bg" aria-hidden="true">
        {PHOTOS.map((p, i) => (
          <img key={i} src={p.src} alt={p.alt} className={`sl-photo${i === slide ? ' on' : ''}`} />
        ))}
        <div className="sl-shade" />
      </div>

      <div className="sl-stage">
        <div className="sl-card" onMouseMove={trackCard}>
          <a href="/" className="sl-brand" aria-label="Salinterpret home" onClick={goHome}>
            <img src={logo} alt="Salinterpret" />
          </a>

          <nav className="sl-tabs" aria-label="Account">
            <span aria-current="page">Sign in</span>
            <a href="/signup" onClick={goSignup}>Sign up</a>
          </nav>

          <h1 className="sl-title">Welcome back</h1>
          <p className="sl-lede">Sign in to start interpreting.</p>

          {error && <div className="sl-error" role="alert">{error}</div>}

          <form onSubmit={handleLogIn} noValidate>
            <div className="sl-field">
              <input
                id="sl-email"
                type="email"
                name="email"
                placeholder=" "
                autoComplete="email"
                value={formValues.email}
                onChange={handleChange}
              />
              <label htmlFor="sl-email">Email address</label>
            </div>

            <div className="sl-field">
              <input
                id="sl-password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                placeholder=" "
                autoComplete="current-password"
                value={formValues.password}
                onChange={handleChange}
                className="has-toggle"
              />
              <label htmlFor="sl-password">Password</label>
              <button
                type="button"
                className="sl-toggle"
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

            <div className="sl-footer">
              <label className="sl-remember" htmlFor="sl-remember">
                <input type="checkbox" id="sl-remember" />
                <span>Remember me</span>
              </label>
              <a href="mailto:salinterpretasl@gmail.com" className="sl-help">Need help?</a>
            </div>

            <button className="sl-submit" type="submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="sl-signup">
            New here?
            <a href="/signup" onClick={goSignup}>Sign up now</a>
          </p>
        </div>
      </div>

      {PHOTOS.length > 1 && (
        <div className="sl-dots" role="group" aria-label="Choose background photo">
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
    </main>
  );
}

/* All class names are prefixed "sl-" so nothing else in the app can collide with them. */
const css = `
.sl-page {
  --mx: 50%;
  --my: 40%;
  position: fixed;
  inset: 0;
  overflow-y: auto;
  background: ${C.black};
  color: ${C.white};
  font-family: ${FONT};
  -webkit-font-smoothing: antialiased;
  line-height: 1.5;
  isolation: isolate;
}
.sl-page *, .sl-page *::before, .sl-page *::after { box-sizing: border-box; }

/* ---------- Background photo(s) ---------- */
.sl-bg { position: fixed; inset: 0; z-index: 0; background: #060606; }
.sl-photo {
  position: absolute; inset: 0; width: 100%; height: 100%;
  object-fit: cover; opacity: 0; transition: opacity 1s ease;
}
.sl-photo.on { opacity: 1; }
.sl-shade {
  position: absolute; inset: 0;
  background:
    radial-gradient(520px circle at var(--mx) var(--my), rgba(229, 9, 20, 0.24), transparent 65%),
    linear-gradient(to bottom, rgba(0, 0, 0, 0.82) 0%, rgba(0, 0, 0, 0.62) 50%, rgba(0, 0, 0, 0.92) 100%);
}
.sl-shade::after {
  content: ''; position: absolute; inset: 0;
  background: radial-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1.4px) 0 0 / 26px 26px;
  -webkit-mask-image: radial-gradient(360px circle at var(--mx) var(--my), #000, transparent 70%);
          mask-image: radial-gradient(360px circle at var(--mx) var(--my), #000, transparent 70%);
}

/* ---------- Centered floating card ---------- */
.sl-stage {
  position: relative; z-index: 1;
  min-height: 100%;
  display: flex; align-items: center; justify-content: center;
  padding: 40px 20px;
}
.sl-card {
  --cx: 50%;
  --cy: 0%;
  position: relative;
  width: 100%;
  max-width: 440px;
  padding: 36px 40px 34px;
  border-radius: 24px;
  background: rgba(10, 10, 10, 0.8);
  -webkit-backdrop-filter: blur(16px);
          backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 40px 90px rgba(0, 0, 0, 0.65), 0 0 90px rgba(229, 9, 20, 0.16);
}
/* edge glow that follows the cursor */
.sl-card::before {
  content: ''; position: absolute; inset: -1px; border-radius: inherit; padding: 1px; pointer-events: none;
  background: radial-gradient(280px circle at var(--cx) var(--cy), rgba(229, 9, 20, 0.9), rgba(64, 97, 231, 0.35) 45%, transparent 70%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
          mask-composite: exclude;
  opacity: 0.85;
}

.sl-brand { display: block; width: fit-content; margin: 0 auto 26px; border-radius: 6px; }
.sl-brand img { display: block; height: 44px; width: auto; }

.sl-tabs {
  display: grid; grid-template-columns: 1fr 1fr;
  padding: 4px; margin-bottom: 28px;
  border-radius: 12px; background: #1a1a1a;
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.sl-tabs span, .sl-tabs a {
  padding: 10px; border-radius: 9px; text-align: center; text-decoration: none;
  font-weight: 600; font-size: 0.95rem;
  transition: background 0.2s ease, color 0.2s ease;
}
.sl-tabs span { background: ${C.red}; color: ${C.white}; }
.sl-tabs a { color: ${C.gray}; }
.sl-tabs a:hover { color: ${C.white}; background: rgba(255, 255, 255, 0.06); }

.sl-title { margin: 0 0 6px; font-size: 2rem; font-weight: 900; letter-spacing: -0.02em; line-height: 1.15; }
.sl-lede { margin: 0 0 22px; color: ${C.gray}; font-size: 1.02rem; }

.sl-error {
  margin-bottom: 18px; padding: 12px 16px; border-radius: 8px;
  border-left: 4px solid ${C.red}; background: rgba(229, 9, 20, 0.14);
  color: #ffb3b8; font-size: 0.92rem;
}

.sl-field { position: relative; margin-bottom: 16px; }
.sl-field input {
  width: 100%; height: 58px; padding: 22px 16px 6px;
  border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 10px;
  background: #1a1a1a; color: ${C.white};
  font: 400 1rem ${FONT};
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}
.sl-field input.has-toggle { padding-right: 54px; }
.sl-field input:focus {
  outline: none; border-color: ${C.white}; background: #202020;
  box-shadow: 0 0 0 4px rgba(229, 9, 20, 0.3);
}
.sl-field label {
  position: absolute; left: 17px; top: 29px; transform: translateY(-50%); transform-origin: left;
  color: #8c8c8c; pointer-events: none;
  transition: top 0.18s ease, transform 0.18s ease, color 0.18s ease;
}
.sl-field input:focus + label,
.sl-field input:not(:placeholder-shown) + label {
  top: 16px; transform: translateY(-50%) scale(0.76); color: ${C.gray};
}

.sl-toggle {
  position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
  width: 42px; height: 42px; display: grid; place-items: center;
  border: 0; border-radius: 8px; background: transparent; color: #8c8c8c; cursor: pointer;
}
.sl-toggle:hover { color: ${C.white}; background: rgba(255, 255, 255, 0.06); }

.sl-footer {
  display: flex; justify-content: space-between; align-items: center;
  margin: 4px 0 22px; font-size: 0.9rem; color: ${C.gray};
}
.sl-remember { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.sl-remember input { width: 16px; height: 16px; accent-color: ${C.red}; margin: 0; }
.sl-help { color: ${C.gray}; text-decoration: none; }
.sl-help:hover { color: ${C.white}; text-decoration: underline; }

.sl-submit {
  width: 100%; padding: 16px; border: 0; border-radius: 10px;
  background: ${C.red}; color: ${C.white};
  font: 700 1.1rem ${FONT}; cursor: pointer;
  transition: background 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
}
.sl-submit:hover:not(:disabled) {
  background: #f6121d; transform: translateY(-1px); box-shadow: 0 10px 24px rgba(229, 9, 20, 0.35);
}
.sl-submit:disabled { opacity: 0.7; cursor: not-allowed; }

.sl-signup { margin: 24px 0 0; text-align: center; color: ${C.dim}; font-size: 1rem; }
.sl-signup a { margin-left: 6px; color: ${C.white}; font-weight: 600; text-decoration: none; }
.sl-signup a:hover { text-decoration: underline; }

.sl-tabs a:focus-visible, .sl-submit:focus-visible, .sl-toggle:focus-visible,
.sl-help:focus-visible, .sl-brand:focus-visible, .sl-dots button:focus-visible,
.sl-signup a:focus-visible { outline: 3px solid ${C.white}; outline-offset: 3px; }

/* ---------- Slideshow dots ---------- */
.sl-dots { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); z-index: 2; display: flex; gap: 8px; }
.sl-dots button {
  width: 28px; height: 6px; padding: 0; border: 0; border-radius: 3px;
  background: rgba(255, 255, 255, 0.35); cursor: pointer;
  transition: background 0.2s ease, width 0.2s ease;
}
.sl-dots button:hover { background: rgba(255, 255, 255, 0.6); }
.sl-dots button.on { width: 44px; background: ${C.red}; }

@media (max-width: 480px) {
  .sl-card { padding: 28px 22px 26px; border-radius: 20px; }
  .sl-title { font-size: 1.7rem; }
}
@media (prefers-reduced-motion: reduce) {
  .sl-photo, .sl-field label, .sl-submit, .sl-dots button { transition: none; }
}
`;
