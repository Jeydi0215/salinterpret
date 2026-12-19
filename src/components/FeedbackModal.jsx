import React, { useEffect, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { FaTimes, FaStar, FaCheckCircle } from 'react-icons/fa';
import { firebaseFirestore } from '../utils/firebase-config';

/*
  Reusable learner feedback form. Saves to the "feedback" collection, which the
  admin "Feedback & Settings" page reads.

  Usage:
    <FeedbackModal open={open} onClose={() => setOpen(false)} user={currentUser} page="quiz" />
*/

const C = {
  bg: '#0b0b0b',
  surface2: '#1a1a1a',
  surface3: '#222222',
  border: 'rgba(255, 255, 255, 0.09)',
  red: '#E50914',
  redHover: '#f6121d',
  green: '#46d369',
  amber: '#f5a623',
  white: '#FFFFFF',
  gray: '#B3B3B3',
  dim: '#737373',
};
const FONT = "'Figtree', 'Segoe UI', Helvetica, Arial, sans-serif";

export const FEEDBACK_TYPES = [
  { key: 'bug', label: 'Something is broken' },
  { key: 'content', label: 'Wrong or unclear content' },
  { key: 'suggestion', label: 'Idea or suggestion' },
  { key: 'other', label: 'Other' },
];

const fadeIn = keyframes`from { opacity: 0; } to { opacity: 1; }`;
const popIn = keyframes`
  from { opacity: 0; transform: translateY(14px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
`;

const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
  background: rgba(0, 0, 0, 0.82);
  backdrop-filter: blur(4px);
  animation: ${fadeIn} 0.2s ease;
  font-family: ${FONT};
`;

const Box = styled.div`
  position: relative;
  width: 100%;
  max-width: 520px;
  max-height: 92vh;
  overflow-y: auto;
  padding: 1.5rem 1.6rem 1.6rem;
  border-radius: 16px;
  color: ${C.white};
  background: linear-gradient(180deg, #121212, #0b0b0b);
  border: 1px solid ${C.border};
  box-shadow: 0 40px 100px rgba(0, 0, 0, 0.7), 0 0 80px rgba(229, 9, 20, 0.14);
  animation: ${popIn} 0.25s ease-out;

  *, *::before, *::after { box-sizing: border-box; }
  button, input, textarea { font-family: ${FONT}; }
  button:focus-visible, input:focus-visible, textarea:focus-visible { outline: 3px solid ${C.white}; outline-offset: 2px; }

  h2 { margin: 0; font-size: 1.6rem; font-weight: 900; letter-spacing: -0.01em; }
  .sub { margin: 0.3rem 2rem 0 0; color: ${C.gray}; font-size: 0.95rem; }
  .label { margin: 1.2rem 0 0.45rem; color: ${C.gray}; font-size: 0.85rem; font-weight: 700; }
  .error { margin: 0.8rem 0 0; color: #ff8b92; font-size: 0.88rem; font-weight: 600; }
`;

const CloseBtn = styled.button`
  position: absolute;
  top: 0.8rem; right: 0.8rem;
  width: 36px; height: 36px;
  display: flex; align-items: center; justify-content: center;
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  color: ${C.white};
  cursor: pointer;
  transition: background 0.2s ease;

  &:hover { background: rgba(255, 255, 255, 0.2); }
`;

const Chips = styled.div`display: flex; flex-wrap: wrap; gap: 0.5rem;`;

const Chip = styled.button`
  padding: 0.45rem 0.95rem;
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

const Stars = styled.div`
  display: flex;
  gap: 0.2rem;

  button {
    padding: 0.2rem;
    border: 0;
    background: transparent;
    color: ${C.surface3};
    font-size: 1.6rem;
    line-height: 1;
    cursor: pointer;
    display: flex;
    transition: transform 0.15s ease, color 0.15s ease;
  }
  button.on { color: ${C.amber}; }
  button:hover { transform: scale(1.15); }
`;

const Field = styled.div`
  textarea, input {
    width: 100%;
    padding: 0.8rem 1rem;
    border: 1px solid ${C.border};
    border-radius: 10px;
    background: ${C.surface2};
    color: ${C.white};
    font-size: 1rem;
    transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
  }
  textarea { min-height: 120px; resize: vertical; }
  textarea::placeholder, input::placeholder { color: ${C.dim}; }
  textarea:focus, input:focus {
    outline: none;
    border-color: ${C.white};
    background: ${C.surface3};
    box-shadow: 0 0 0 4px rgba(229, 9, 20, 0.3);
  }
  .count { margin-top: 0.3rem; text-align: right; color: ${C.dim}; font-size: 0.78rem; }
`;

const Footer = styled.div`
  margin-top: 1.4rem;
  display: flex;
  justify-content: flex-end;
  gap: 0.7rem;
`;

const Primary = styled.button`
  padding: 0.75rem 1.7rem;
  border: 0;
  border-radius: 10px;
  background: ${C.red};
  color: ${C.white};
  font-size: 1rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 12px 30px rgba(229, 9, 20, 0.35);
  transition: background 0.2s ease, transform 0.2s ease;

  &:hover:not(:disabled) { background: ${C.redHover}; transform: translateY(-2px); }
  &:disabled { opacity: 0.5; cursor: not-allowed; box-shadow: none; }
`;

const Ghost = styled.button`
  padding: 0.75rem 1.3rem;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 10px;
  background: transparent;
  color: ${C.white};
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease;

  &:hover { background: rgba(255, 255, 255, 0.08); }
`;

const Thanks = styled.div`
  padding: 1.5rem 0.5rem 0.5rem;
  text-align: center;

  svg { color: ${C.green}; font-size: 3rem; }
  h2 { margin-top: 0.8rem; }
  p { margin: 0.4rem 0 0; color: ${C.gray}; }
`;

const FeedbackModal = ({ open, onClose, user, page = 'quiz' }) => {
  const [type, setType] = useState('suggestion');
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error

  // Reset every time it opens
  useEffect(() => {
    if (open) {
      setType('suggestion');
      setRating(0);
      setMessage('');
      setContact('');
      setStatus('idle');
    }
  }, [open]);

  // Escape to close + lock page scroll
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  // Auto close a moment after sending
  useEffect(() => {
    if (status !== 'sent') return undefined;
    const t = setTimeout(onClose, 1800);
    return () => clearTimeout(t);
  }, [status, onClose]);

  if (!open) return null;

  const trimmed = message.trim();
  const canSend = trimmed.length >= 5 && status !== 'sending';

  const submit = async (e) => {
    e.preventDefault();
    if (!canSend) return;
    try {
      setStatus('sending');
      await addDoc(collection(firebaseFirestore, 'feedback'), {
        type,
        rating: rating || null,
        message: trimmed,
        email: user?.email || contact.trim() || null,
        userId: user?.uid || null,
        userName: user?.displayName || null,
        page,
        status: 'new',
        createdAt: serverTimestamp(),
      });
      setStatus('sent');
    } catch (err) {
      console.error('Error sending feedback:', err);
      setStatus('error');
    }
  };

  return (
    <Backdrop onClick={onClose}>
      <Box role="dialog" aria-modal="true" aria-label="Send feedback" onClick={(e) => e.stopPropagation()}>
        <CloseBtn type="button" onClick={onClose} aria-label="Close"><FaTimes /></CloseBtn>

        {status === 'sent' ? (
          <Thanks>
            <FaCheckCircle />
            <h2>Thanks for the feedback!</h2>
            <p>We read every message.</p>
          </Thanks>
        ) : (
          <form onSubmit={submit}>
            <h2>Send feedback</h2>
            <p className="sub">Found a problem or have an idea? Tell us.</p>

            <div className="label">What is it about?</div>
            <Chips>
              {FEEDBACK_TYPES.map((t) => (
                <Chip key={t.key} type="button" $active={type === t.key} onClick={() => setType(t.key)}>
                  {t.label}
                </Chip>
              ))}
            </Chips>

            <div className="label">How is your experience so far? (optional)</div>
            <Stars role="radiogroup" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={`${n} star${n > 1 ? 's' : ''}`}
                  className={n <= rating ? 'on' : ''}
                  onClick={() => setRating(rating === n ? 0 : n)}
                >
                  <FaStar />
                </button>
              ))}
            </Stars>

            <div className="label">Your message</div>
            <Field>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={500}
                placeholder="Tell us what happened or what you would like to see..."
                aria-label="Your message"
              />
              <div className="count">{message.length}/500</div>
            </Field>

            {!user && (
              <>
                <div className="label">Email, if you want a reply (optional)</div>
                <Field>
                  <input
                    type="email"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="you@example.com"
                    aria-label="Email"
                  />
                </Field>
              </>
            )}

            {status === 'error' && <p className="error" role="alert">Could not send your feedback. Please try again.</p>}

            <Footer>
              <Ghost type="button" onClick={onClose}>Cancel</Ghost>
              <Primary type="submit" disabled={!canSend}>{status === 'sending' ? 'Sending...' : 'Send'}</Primary>
            </Footer>
          </form>
        )}
      </Box>
    </Backdrop>
  );
};

export default FeedbackModal;