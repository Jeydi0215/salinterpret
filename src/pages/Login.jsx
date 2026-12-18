import React, { useEffect, useState } from 'react';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { firebaseAuth } from '../utils/firebase-config';
import { useNavigate } from 'react-router-dom';
import { getFirestore, doc, getDoc, setDoc, serverTimestamp, collection, query, where, getDocs } from 'firebase/firestore';
import logo from '../assets/logo.png';
import lopit from '../assets/lopit.png';

const db = getFirestore();

const PHOTOS = [
  { src: lopit, alt: 'People communicating with sign language' },
];
const BG_IMAGE = lopit;

const C = {
  black: '#000000',
  red: '#E50914',
  white: '#FFFFFF',
  gray: '#B3B3B3',
  dim: '#737373',
  blue: '#4061E7',
};
const FONT = "'Figtree', 'Segoe UI', Helvetica, Arial, sans-serif";

const trackPage = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
};
const trackCard = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  e.currentTarget.style.setProperty('--cx', `${x}px`);
  e.currentTarget.style.setProperty('--cy', `${y}px`);
  e.currentTarget.style.setProperty('--px', ((x / r.width) * 2 - 1).toFixed(3));
  e.currentTarget.style.setProperty('--py', ((y / r.height) * 2 - 1).toFixed(3));
};

const EMPTY = { name: '', email: '', password: '', confirmPassword: '' };

const signUpErrorMessage = (code) => {
  switch (code) {
    case 'auth/email-already-in-use': return 'That email already has an account. Sign in instead.';
    case 'auth/invalid-email': return 'Enter a valid email address.';
    case 'auth/weak-password': return 'Use a password with at least 6 characters.';
    case 'auth/network-request-failed': return 'Network error. Check your connection and try again.';
    default: return 'Could not create your account. Try again.';
  }
};

export default function Login() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [formValues, setFormValues] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [slide, setSlide] = useState(0);

  const isSignUp = mode === 'signup';

  useEffect(() => {
    if (document.getElementById('figtree-font')) return;
    const link = document.createElement('link');
    link.id = 'figtree-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  useEffect(() => {
    if (PHOTOS.length < 2) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setSlide((s) => (s + 1) % PHOTOS.length), 5000);
    return () => clearInterval(t);
  }, []);

  const handleChange = (e) => setFormValues({ ...formValues, [e.target.name]: e.target.value });

  const switchMode = (next) => {
    if (next === mode) return;
    setMode(next);
    setError('');
    setShowPassword(false);
    // keep email so people don't retype it, clear the rest
    setFormValues({ ...EMPTY, email: formValues.email });
  };

  const checkIfAdmin = async (user) => {
    try {
      let userData = null;

      // 1) Look for a doc whose ID is the user's UID
      const byUid = await getDoc(doc(db, 'salinterpret', user.uid));
      if (byUid.exists()) {
        userData = byUid.data();
      } else {
        // 2) Fall back to a doc that has the same email (e.g. made by hand with an auto ID)
        const snap = await getDocs(
          query(collection(db, 'salinterpret'), where('email', '==', user.email))
        );
        if (!snap.empty) userData = snap.docs[0].data();
      }

      const isAdmin =
        !!userData &&
        (userData.isAdmin === true ||
          userData.isAdmin === 'true' ||
          (Array.isArray(userData.roles) && userData.roles.includes('admin')));

      navigate(isAdmin ? '/Main' : '/UserMain');
    } catch (err) {
      console.error('Error checking admin status:', err);
      navigate('/UserMain');
    } finally {
      setLoading(false);
    }
  };

  const handleLogIn = async () => {
    if (!formValues.email || !formValues.password) {
      setError('Enter both your email and password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { email, password } = formValues;
      const userCredential = await signInWithEmailAndPassword(firebaseAuth, email, password);
      await checkIfAdmin(userCredential.user);
    } catch (err) {
      console.log('Error during sign-in:', err);
      setError('Incorrect email or password. Try again.');
      setLoading(false);
    }
  };

  const handleSignUp = async () => {
    const { name, email, password, confirmPassword } = formValues;
    if (!name.trim() || !email || !password || !confirmPassword) {
      setError('Fill in all the fields.');
      return;
    }
    if (password.length < 6) {
      setError('Use a password with at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const cred = await createUserWithEmailAndPassword(firebaseAuth, email, password);
      try {
        await updateProfile(cred.user, { displayName: name.trim() });
      } catch (err) {
        console.error('Could not set display name:', err);
      }
      try {
        // NOTE: adjust these fields to match what your old Signup page saved.
        await setDoc(doc(db, 'salinterpret', cred.user.uid), {
          name: name.trim(),
          email,
          roles: ['user'],
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.error('Could not save user profile:', err);
      }
      navigate('/UserMain');
    } catch (err) {
      console.log('Error during sign-up:', err);
      setError(signUpErrorMessage(err.code));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    return isSignUp ? handleSignUp() : handleLogIn();
  };

  const goHome = (e) => { e.preventDefault(); navigate('/'); };
  const onTab = (next) => (e) => { e.preventDefault(); switchMode(next); };

  return (
    <main className="sl-page" onMouseMove={trackPage}>
      <style>{css}</style>

      <div className="sl-bg" aria-hidden="true">
        <img src={BG_IMAGE} alt="" />
      </div>
      <div className="sl-glow" aria-hidden="true" />

      <div className="sl-stage">
        <div className="sl-card" onMouseMove={trackCard}>
          <section className="sl-media">
            {PHOTOS.map((p, i) => (
              <img key={i} src={p.src} alt={p.alt} className={`sl-photo${i === slide ? ' on' : ''}`} />
            ))}
            <div className="sl-shade" aria-hidden="true" />

            <a href="/" className="sl-brand" aria-label="Salinterpret home" onClick={goHome}>
              <img src={logo} alt="Salinterpret" />
            </a>

            {PHOTOS.length > 1 && (
              <div className="sl-dots" role="group" aria-label="Choose photo">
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

          <section className="sl-form">
            <a href="/" className="sl-mobile-brand" aria-label="Salinterpret home" onClick={goHome}>
              <img src={logo} alt="Salinterpret" />
            </a>

            <div className="sl-tabs" role="tablist" aria-label="Account">
              <button
                type="button"
                role="tab"
                aria-selected={!isSignUp}
                className={!isSignUp ? 'on' : ''}
                onClick={onTab('signin')}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isSignUp}
                className={isSignUp ? 'on' : ''}
                onClick={onTab('signup')}
              >
                Sign up
              </button>
            </div>

            <h1 className="sl-title">{isSignUp ? 'Create your account' : 'Welcome back'}</h1>
            <p className="sl-lede">
              {isSignUp ? 'Sign up to start interpreting.' : 'Sign in to start interpreting.'}
            </p>

            {error && <div className="sl-error" role="alert">{error}</div>}

            <form onSubmit={handleSubmit} noValidate>
              {isSignUp && (
                <div className="sl-field">
                  <input
                    id="sl-name"
                    type="text"
                    name="name"
                    placeholder=" "
                    autoComplete="name"
                    value={formValues.name}
                    onChange={handleChange}
                  />
                  <label htmlFor="sl-name">Full name</label>
                </div>
              )}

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
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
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

              {isSignUp && (
                <div className="sl-field">
                  <input
                    id="sl-confirm"
                    type={showPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    placeholder=" "
                    autoComplete="new-password"
                    value={formValues.confirmPassword}
                    onChange={handleChange}
                  />
                  <label htmlFor="sl-confirm">Confirm password</label>
                </div>
              )}

              <div className="sl-footer">
                {!isSignUp ? (
                  <label className="sl-remember" htmlFor="sl-remember">
                    <input type="checkbox" id="sl-remember" />
                    <span>Remember me</span>
                  </label>
                ) : <span />}
                <a href="mailto:salinterpretasl@gmail.com" className="sl-help">Need help?</a>
              </div>

              <button className="sl-submit" type="submit" disabled={loading}>
                {isSignUp
                  ? (loading ? 'Creating account...' : 'Create account')
                  : (loading ? 'Signing in...' : 'Sign in')}
              </button>
            </form>

            <p className="sl-signup">
              {isSignUp ? 'Already have an account?' : 'New here?'}
              <a href="#" onClick={onTab(isSignUp ? 'signin' : 'signup')}>
                {isSignUp ? 'Sign in' : 'Sign up now'}
              </a>
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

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

.sl-bg { position: fixed; inset: 0; z-index: 0; overflow: hidden; background: #050505; }
.sl-bg img {
  width: 100%; height: 100%; object-fit: cover;
  filter: blur(2px) saturate(1.15);
  transform: scale(1.05);
}

.sl-glow {
  position: fixed; inset: 0; z-index: 0; pointer-events: none;
  background:
    radial-gradient(520px circle at var(--mx) var(--my), rgba(229, 9, 20, 0.22), transparent 65%),
    radial-gradient(900px 520px at 100% 0%, rgba(64, 97, 231, 0.18), transparent 60%),
    radial-gradient(800px 500px at 0% 100%, rgba(229, 9, 20, 0.14), transparent 60%),
    linear-gradient(to bottom, rgba(0, 0, 0, 0.45) 0%, rgba(0, 0, 0, 0.28) 50%, rgba(0, 0, 0, 0.6) 100%);
}
.sl-glow::after {
  content: ''; position: absolute; inset: 0;
  background: radial-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1.4px) 0 0 / 26px 26px;
  -webkit-mask-image: radial-gradient(380px circle at var(--mx) var(--my), #000, transparent 70%);
          mask-image: radial-gradient(380px circle at var(--mx) var(--my), #000, transparent 70%);
}

.sl-stage {
  position: relative; z-index: 1;
  min-height: 100%;
  display: flex; align-items: center; justify-content: center;
  padding: 32px 20px;
}
.sl-card {
  --cx: 50%; --cy: 0%; --px: 0; --py: 0;
  position: relative;
  width: 100%;
  max-width: 1000px;
  min-height: 620px;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  overflow: hidden;
  border-radius: 28px;
  background: #0b0b0b;
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 40px 100px rgba(0, 0, 0, 0.7), 0 0 100px rgba(229, 9, 20, 0.16);
}
.sl-card::after {
  content: ''; position: absolute; inset: 0; z-index: 3; border-radius: inherit; padding: 1px; pointer-events: none;
  background: radial-gradient(300px circle at var(--cx) var(--cy), rgba(229, 9, 20, 0.9), rgba(64, 97, 231, 0.35) 45%, transparent 70%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
          mask-composite: exclude;
}

.sl-media { position: relative; overflow: hidden; min-height: 320px; background: #060606; isolation: isolate; }
.sl-photo {
  position: absolute; inset: 0; width: 100%; height: 100%;
  object-fit: cover; opacity: 0;
  transform: scale(1.08) translate3d(calc(var(--px) * -10px), calc(var(--py) * -10px), 0);
  transition: opacity 1s ease, transform 0.35s ease-out;
}
.sl-photo.on { opacity: 1; }
.sl-shade {
  position: absolute; inset: 0; pointer-events: none;
  background:
    radial-gradient(360px circle at var(--cx) var(--cy), rgba(229, 9, 20, 0.28), transparent 65%),
    linear-gradient(to bottom, rgba(0, 0, 0, 0.78) 0%, rgba(0, 0, 0, 0.1) 32%, rgba(0, 0, 0, 0.1) 70%, rgba(0, 0, 0, 0.8) 100%);
}
.sl-brand { position: absolute; top: 30px; left: 32px; z-index: 2; border-radius: 6px; }
.sl-brand img { display: block; height: 44px; width: auto; }

.sl-dots { position: absolute; left: 32px; bottom: 28px; z-index: 2; display: flex; gap: 8px; }
.sl-dots button {
  width: 28px; height: 6px; padding: 0; border: 0; border-radius: 3px;
  background: rgba(255, 255, 255, 0.35); cursor: pointer;
  transition: background 0.2s ease, width 0.2s ease;
}
.sl-dots button:hover { background: rgba(255, 255, 255, 0.6); }
.sl-dots button.on { width: 44px; background: ${C.red}; }

.sl-form {
  position: relative;
  display: flex; flex-direction: column; justify-content: center;
  padding: 44px clamp(24px, 5vw, 52px);
  background: linear-gradient(180deg, #101010, #0a0a0a);
}
.sl-form::before {
  content: ''; position: absolute; inset: 0 auto 0 0; width: 2px;
  background: linear-gradient(to bottom, transparent, ${C.red} 30%, ${C.blue} 70%, transparent);
}
.sl-mobile-brand { display: none; width: fit-content; margin-bottom: 24px; border-radius: 6px; }
.sl-mobile-brand img { display: block; height: 40px; width: auto; }

.sl-tabs {
  display: grid; grid-template-columns: 1fr 1fr;
  padding: 4px; margin-bottom: 28px;
  border-radius: 12px; background: #1a1a1a;
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.sl-tabs button {
  padding: 10px; border: 0; border-radius: 9px; text-align: center;
  background: transparent; color: ${C.gray}; cursor: pointer;
  font: 600 0.95rem ${FONT};
  transition: background 0.2s ease, color 0.2s ease;
}
.sl-tabs button:hover { color: ${C.white}; background: rgba(255, 255, 255, 0.06); }
.sl-tabs button.on, .sl-tabs button.on:hover { background: ${C.red}; color: ${C.white}; }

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

.sl-tabs button:focus-visible, .sl-submit:focus-visible, .sl-toggle:focus-visible,
.sl-help:focus-visible, .sl-brand:focus-visible, .sl-mobile-brand:focus-visible,
.sl-dots button:focus-visible, .sl-signup a:focus-visible { outline: 3px solid ${C.white}; outline-offset: 3px; }

@media (max-width: 860px) {
  .sl-card { grid-template-columns: 1fr; max-width: 460px; min-height: 0; }
  .sl-media { display: none; }
  .sl-form { padding: 32px 24px 30px; }
  .sl-form::before { inset: 0 0 auto 0; width: auto; height: 2px; background: linear-gradient(90deg, transparent, ${C.red} 25%, ${C.blue} 75%, transparent); }
  .sl-mobile-brand { display: block; }
}
@media (max-width: 480px) {
  .sl-card { border-radius: 22px; }
  .sl-title { font-size: 1.7rem; }
}
@media (prefers-reduced-motion: reduce) {
  .sl-photo, .sl-field label, .sl-submit, .sl-dots button { transition: none; }
  .sl-photo { transform: scale(1.08); }
}
`;