import React, { useEffect, useRef, useState } from "react";
import styled, { keyframes } from "styled-components";
import { FaInfo, FaBackspace, FaTrashAlt } from "react-icons/fa";
import Navbar from "../components/UserNavbar";

/* ---------- Tokens (same as the Courses / Quiz pages) ---------- */
const C = {
  bg: '#0b0b0b',
  surface: '#141414',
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
const BOX_COLOR = C.red; // hand-tracking box drawn on the camera

const confidenceColor = (p) => {
  const n = parseFloat(p);
  if (n >= 80) return C.green;
  if (n >= 60) return C.amber;
  return '#ff6b73';
};

/* ---------- Animations ---------- */
const popIn = keyframes`
  from { opacity: 0; transform: translateY(14px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
`;
const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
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
  button { font-family: ${FONT}; }
  button:focus-visible {
    outline: 3px solid ${C.white};
    outline-offset: 2px;
  }
`;

const Content = styled.main`
  flex: 1;
  width: 100%;
  max-width: 1640px;
  margin: 0 auto;
  padding: 92px 2.5% 1.5rem;

  @media (max-width: 768px) { padding: 5rem 3% 6.5rem; }
`;

const Hero = styled.header`
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 0.9rem;

  h1 {
    margin: 0;
    font-size: clamp(1.7rem, 3.2vw, 2.4rem);
    font-weight: 900;
    letter-spacing: -0.02em;
    line-height: 1.05;
  }
  p {
    margin: 0.3rem 0 0;
    color: ${C.gray};
    font-size: 1rem;
  }
`;

const StatusPill = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.45rem 1rem;
  border-radius: 999px;
  border: 1px solid ${(p) => (p.$status === 'error' ? 'rgba(229, 9, 20, 0.6)' : 'rgba(255, 255, 255, 0.2)')};
  color: ${(p) => (p.$status === 'error' ? '#ff8b92' : C.white)};
  font-size: 0.92rem;
  font-weight: 700;
  white-space: nowrap;

  i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: ${(p) => (p.$status === 'error' ? C.red : p.$status === 'translating' ? C.amber : C.green)};
    animation: ${(p) => (p.$status === 'translating' ? pulse : 'none')} 1s ease-in-out infinite;
  }

  @media (prefers-reduced-motion: reduce) { i { animation: none; } }
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 2.3fr) minmax(320px, 1fr);
  gap: 1rem;
  align-items: start;

  @media (max-width: 960px) { grid-template-columns: minmax(0, 1fr); }
`;

/* ---------- Camera ---------- */
const CameraPanel = styled.section`
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 16px;
  border: 1px solid ${C.border};
  background: #000;
  box-shadow: 0 40px 100px rgba(0, 0, 0, 0.6), 0 0 80px rgba(229, 9, 20, 0.1);
  overflow: hidden;

  @media (max-width: 480px) { aspect-ratio: 4 / 3; border-radius: 12px; }
`;

const VideoFeed = styled.video`
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
`;

const CanvasOverlay = styled.canvas`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
`;

const InfoButton = styled.button`
  position: absolute;
  top: 14px;
  left: 14px;
  z-index: 10;
  width: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.35);
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(6px);
  color: ${C.white};
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease;

  &:hover { background: rgba(255, 255, 255, 0.16); border-color: rgba(255, 255, 255, 0.6); }

  @media (max-width: 480px) { top: 10px; left: 10px; width: 34px; height: 34px; }
`;

const CameraWord = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 5;
  padding: 3rem 1.2rem 1rem;
  text-align: center;
  pointer-events: none;
  background: linear-gradient(0deg, rgba(0, 0, 0, 0.85), transparent);

  .word {
    font-size: clamp(2rem, 4.4vw, 3.4rem);
    font-weight: 900;
    letter-spacing: -0.01em;
    line-height: 1.1;
    word-break: break-word;
  }
  .hint { color: ${C.gray}; font-size: 1.05rem; font-weight: 600; }
`;

/* ---------- Side cards ---------- */
const Panel = styled.section`
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 1.1rem 1.3rem 1.3rem;
  border-radius: 16px;
  border: 1px solid ${C.border};
  background: linear-gradient(180deg, #121212, #0b0b0b);

  &:last-child { flex: 1; }

  h2 {
    margin: 0 0 0.8rem;
    font-size: 1.2rem;
    font-weight: 800;
    letter-spacing: -0.01em;
  }
`;

const SideColumn = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
  align-self: stretch;
`;

const Confidence = styled.div`
  .top {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 1rem;
  }
  .word {
    font-size: clamp(1.9rem, 3vw, 2.7rem);
    font-weight: 900;
    letter-spacing: -0.02em;
    line-height: 1.1;
    word-break: break-word;
    color: ${(p) => (p.$empty ? C.dim : C.white)};
  }
  .pct {
    flex-shrink: 0;
    font-size: 1.1rem;
    font-weight: 800;
    color: ${(p) => (p.$empty ? C.dim : confidenceColor(p.$value))};
  }
  .track {
    margin-top: 0.9rem;
    height: 6px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.12);
    overflow: hidden;
  }
  .fill {
    height: 100%;
    width: ${(p) => (p.$empty ? 0 : Math.max(0, Math.min(100, parseFloat(p.$value) || 0)))}%;
    border-radius: 3px;
    background: ${(p) => confidenceColor(p.$value)};
    transition: width 0.3s ease, background 0.3s ease;
  }
  .label { margin: 0.6rem 0 0; color: ${C.dim}; font-size: 0.85rem; }
`;

const TranslationText = styled.p`
  margin: 0;
  flex: 1;
  min-height: 7rem;
  padding: 1rem 1.1rem;
  border-radius: 10px;
  border: 1px solid ${C.border};
  background: ${C.surface2};
  font-size: clamp(1.5rem, 2.4vw, 2.1rem);
  font-weight: 700;
  line-height: 1.35;
  word-break: break-word;
  color: ${(p) => (p.$empty ? C.dim : C.white)};
`;

const ButtonRow = styled.div`
  margin-top: 0.9rem;
  display: flex;
  gap: 0.7rem;
  flex-wrap: wrap;
`;

const PrimaryButton = styled.button`
  flex: 1;
  min-width: 140px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  height: 46px;
  padding: 0 1.4rem;
  border: 0;
  border-radius: 10px;
  background: ${C.red};
  color: ${C.white};
  font-size: 1rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 12px 30px rgba(229, 9, 20, 0.35);
  transition: background 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;

  &:hover:not(:disabled) {
    background: ${C.redHover};
    transform: translateY(-2px);
    box-shadow: 0 16px 36px rgba(229, 9, 20, 0.5);
  }
  &:active { transform: translateY(0); }
  &:disabled { opacity: 0.45; cursor: not-allowed; box-shadow: none; }
`;

const GhostButton = styled.button`
  flex: 1;
  min-width: 140px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  height: 46px;
  padding: 0 1.2rem;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 10px;
  background: transparent;
  color: ${C.white};
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease;

  &:hover:not(:disabled) { background: rgba(255, 255, 255, 0.08); }
  &:disabled { opacity: 0.45; cursor: not-allowed; }
`;

/* ---------- Instructions modal ---------- */
const Modal = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 1rem;
  background: rgba(0, 0, 0, 0.72);
  backdrop-filter: blur(4px);
`;

const ModalContent = styled.div`
  width: 100%;
  max-width: 480px;
  max-height: 90vh;
  overflow-y: auto;
  padding: 1.8rem 1.6rem 1.6rem;
  border-radius: 16px;
  border: 1px solid ${C.border};
  background: linear-gradient(180deg, #161616, #0d0d0d);
  box-shadow: 0 40px 100px rgba(0, 0, 0, 0.7), 0 0 80px rgba(229, 9, 20, 0.12);
  animation: ${popIn} 0.25s ease-out;

  h2 {
    margin: 0 0 1rem;
    font-size: 1.6rem;
    font-weight: 900;
    letter-spacing: -0.02em;
  }
  ol {
    margin: 0;
    padding-left: 1.3rem;
    color: ${C.gray};
    font-size: 1.02rem;
  }
  li { margin: 0.45rem 0; padding-left: 0.2rem; }
  li::marker { color: ${C.red}; font-weight: 800; }

  .tip {
    margin: 1.2rem 0 0;
    padding: 0.85rem 1rem;
    border-radius: 10px;
    border: 1px solid rgba(229, 9, 20, 0.45);
    background: rgba(229, 9, 20, 0.1);
    color: #ffd5d8;
    font-size: 0.95rem;
    font-weight: 600;
  }

  ${PrimaryButton} { width: 100%; margin-top: 1.4rem; flex: none; }

  @media (prefers-reduced-motion: reduce) { animation: none; }
`;

function ASLWordsTranslator() {
  const videoRef = useRef(null);
  const hiddenCanvasRef = useRef(document.createElement("canvas"));
  const canvasRef = useRef(null);
  const lastTranslatedTimeRef = useRef(0);
  const lastApiCallTimeRef = useRef(0);
  const isProcessingRef = useRef(false);
  const isMountedRef = useRef(true);
  const animationFrameRef = useRef(null);
  
  // Smooth tracking state
  const currentBboxRef = useRef(null);
  const targetBboxRef = useRef(null);
  const lastBboxUpdateRef = useRef(0);

  const [translation, setTranslation] = useState("");
  const [lastWord, setLastWord] = useState("");
  const [currentPrediction, setCurrentPrediction] = useState({ word: "", probability: 0 });
  const [showInstructions, setShowInstructions] = useState(true);
  const [status, setStatus] = useState('ready');

  // Load the font once (same as the other pages)
  useEffect(() => {
    if (document.getElementById('figtree-font')) return;
    const link = document.createElement('link');
    link.id = 'figtree-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  // UPDATED: Changed to your Hugging Face Spaces URL
  const apiBase = "https://soleil0215-asl-words.hf.space";
  const confidenceThreshold = 0.4;

  // Health check function
  const checkApiHealth = async () => {
    try {
      const response = await fetch(`${apiBase}/health`, {
        method: "GET",
        headers: {
          'Accept': 'application/json',
        },
        mode: 'cors'
      });
      
      if (response.ok) {
        console.log("API health check passed");
        return true;
      } else {
        console.log("API health check failed:", response.status);
        return false;
      }
    } catch (error) {
      console.log("API health check error:", error);
      return false;
    }
  };

  // Smooth interpolation function
  const lerp = (start, end, factor) => {
    return start + (end - start) * factor;
  };

  // Smooth bounding box animation
  const animateBoundingBox = () => {
    if (!canvasRef.current || !isMountedRef.current || !videoRef.current) {
      return;
    }

    const video = videoRef.current;
    const ctx = canvasRef.current.getContext("2d");
    const overlayCanvas = canvasRef.current;

    // Set canvas size to match display size
    overlayCanvas.width = overlayCanvas.offsetWidth;
    overlayCanvas.height = overlayCanvas.offsetHeight;
    
    // Clear canvas
    ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

    // If we have target and current bboxes, interpolate between them
    if (targetBboxRef.current && currentBboxRef.current) {
      const now = Date.now();
      const timeSinceUpdate = now - lastBboxUpdateRef.current;
      const interpolationDuration = 500; // 500ms smooth transition
      
      let factor = Math.min(timeSinceUpdate / interpolationDuration, 1);
      // Ease out function for smoother animation
      factor = 1 - Math.pow(1 - factor, 3);

      const videoW = video.videoWidth;
      const videoH = video.videoHeight;
      const scaleX = overlayCanvas.width / videoW;
      const scaleY = overlayCanvas.height / videoH;

      // Interpolate between current and target positions
      const interpolatedBbox = [
        lerp(currentBboxRef.current[0], targetBboxRef.current[0], factor),
        lerp(currentBboxRef.current[1], targetBboxRef.current[1], factor),
        lerp(currentBboxRef.current[2], targetBboxRef.current[2], factor),
        lerp(currentBboxRef.current[3], targetBboxRef.current[3], factor)
      ];

      // Update current bbox to interpolated position
      currentBboxRef.current = interpolatedBbox;

      // Draw the bounding box
      const [x, y, w, h] = interpolatedBbox;
      const sx = x * scaleX;
      const sy = y * scaleY;
      const sw = w * scaleX;
      const sh = h * scaleY;

      ctx.strokeStyle = BOX_COLOR;
      ctx.lineWidth = 3;
      ctx.strokeRect(sx, sy, sw, sh);

      // Add corner indicators for better visual feedback
      const cornerSize = 15;
      ctx.fillStyle = BOX_COLOR;
      
      // Top-left corner
      ctx.fillRect(sx - 2, sy - 2, cornerSize, 4);
      ctx.fillRect(sx - 2, sy - 2, 4, cornerSize);
      
      // Top-right corner
      ctx.fillRect(sx + sw - cornerSize + 2, sy - 2, cornerSize, 4);
      ctx.fillRect(sx + sw - 2, sy - 2, 4, cornerSize);
      
      // Bottom-left corner
      ctx.fillRect(sx - 2, sy + sh - 2, cornerSize, 4);
      ctx.fillRect(sx - 2, sy + sh - cornerSize + 2, 4, cornerSize);
      
      // Bottom-right corner
      ctx.fillRect(sx + sw - cornerSize + 2, sy + sh - 2, cornerSize, 4);
      ctx.fillRect(sx + sw - 2, sy + sh - cornerSize + 2, 4, cornerSize);
    }

    // Continue animation
    if (isMountedRef.current) {
      animationFrameRef.current = requestAnimationFrame(animateBoundingBox);
    }
  };

  // Function to update target bounding box (called when new data arrives)
  const updateTargetBoundingBox = (bboxData, video) => {
    if (!bboxData || !isMountedRef.current || !video) {
      return;
    }

    const bboxes = Array.isArray(bboxData[0]) ? bboxData : [bboxData];
    
    if (bboxes.length > 0) {
      const newTargetBbox = bboxes[0]; // Use first detected hand
      
      // If this is the first bbox, set both current and target to avoid jump
      if (!currentBboxRef.current) {
        currentBboxRef.current = [...newTargetBbox];
        targetBboxRef.current = [...newTargetBbox];
      } else {
        // Set new target for smooth interpolation
        targetBboxRef.current = [...newTargetBbox];
      }
      
      lastBboxUpdateRef.current = Date.now();
      
      // Start animation if not already running
      if (!animationFrameRef.current) {
        animateBoundingBox();
      }
    }
  };

  // Function to clear bounding boxes
  const clearBoundingBoxes = () => {
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    
    // Clear tracking state
    currentBboxRef.current = null;
    targetBboxRef.current = null;
    
    // Cancel animation
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  };

  // UPDATED: API call for words translation with smooth tracking
  const makeApiCall = async (retryCount = 0) => {
    if (!isMountedRef.current) return;

    const now = Date.now();
    
    if (now - lastApiCallTimeRef.current < 2000) {
      return;
    }
    
    if (isProcessingRef.current) {
      return;
    }
    
    const video = videoRef.current;
    const canvas = hiddenCanvasRef.current;
    
    if (!video || !canvas || video.readyState !== 4) {
      return;
    }
    
    isProcessingRef.current = true;
    lastApiCallTimeRef.current = now;
    
    if (isMountedRef.current) {
      setStatus('translating');
    }
    
    try {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Convert canvas to blob for FormData
      canvas.toBlob(async (blob) => {
        if (!blob || !isMountedRef.current) {
          isProcessingRef.current = false;
          return;
        }

        const formData = new FormData();
        formData.append('file', blob, 'image.jpg');

        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 30000);

          const response = await fetch(`${apiBase}/translate-words`, {
            method: "POST",
            body: formData,
            signal: controller.signal,
            mode: 'cors'
          });

          clearTimeout(timeoutId);

          if (!isMountedRef.current) {
            isProcessingRef.current = false;
            return;
          }

          if (response.ok) {
            const data = await response.json();
            
            if (isMountedRef.current) {
              // Update bounding boxes with smooth tracking
              if (data.bbox) {
                updateTargetBoundingBox(data.bbox, video);
              }

              // Update current prediction
              const word = data.prediction || data.label || "";
              const confidence = data.confidence || 0;
              
              setCurrentPrediction({
                word: word,
                probability: (confidence * 100).toFixed(0),
              });

              // Update translation if conditions are met
              if (
                confidence >= confidenceThreshold &&
                word !== lastWord &&
                word !== "" &&
                now - lastTranslatedTimeRef.current >= 2000
              ) {
                setTranslation((prev) => prev ? `${prev} ${word}` : word);
                setLastWord(word);
                lastTranslatedTimeRef.current = now;
              }
              
              setStatus('ready');
            }
          } else {
            console.error(`API Error: ${response.status} ${response.statusText}`);
            
            // Try to parse response even on error to check for bbox data
            try {
              const errorData = await response.json();
              // Some APIs return bbox data even in error responses
              if (errorData.bbox && isMountedRef.current) {
                updateTargetBoundingBox(errorData.bbox, video);
              }
            } catch (parseError) {
              console.error('Could not parse error response as JSON');
            }
            
            // Handle 503 Service Unavailable with retry logic (Hugging Face cold start)
            if (response.status === 503 && retryCount < 3) {
              console.log(`Service unavailable, retrying... (attempt ${retryCount + 1})`);
              isProcessingRef.current = false;
              setTimeout(() => {
                if (isMountedRef.current) {
                  makeApiCall(retryCount + 1);
                }
              }, 5000);
              return;
            }
            
            if (response.status === 400) {
              // Bad request - possibly no hand detected
              if (isMountedRef.current) {
                clearBoundingBoxes();
                setCurrentPrediction({
                  word: "No hand detected",
                  probability: 0
                });
                setStatus('ready');
              }
            } else if (response.status === 503) {
              if (isMountedRef.current) {
                setStatus('error');
                setCurrentPrediction({
                  word: "Service starting up...",
                  probability: 0
                });
              }
            } else {
              if (isMountedRef.current) {
                setStatus('error');
                setCurrentPrediction({
                  word: `Error ${response.status}`,
                  probability: 0
                });
              }
            }
          }
        } catch (err) {
          console.error("Fetch error:", err);
          
          if (isMountedRef.current) {
            clearBoundingBoxes();
            
            if (err.name === 'AbortError') {
              setStatus('error');
              setCurrentPrediction({
                word: "Request timeout",
                probability: 0
              });
            } else {
              setStatus('error');
              setCurrentPrediction({
                word: "Connection error",
                probability: 0
              });
            }
          }
        } finally {
          isProcessingRef.current = false;
        }
      }, "image/jpeg", 0.8);
      
    } catch (err) {
      console.error("Canvas error:", err);
      isProcessingRef.current = false;
      if (isMountedRef.current) {
        clearBoundingBoxes();
        setStatus('error');
        setCurrentPrediction({
          word: "Camera error",
          probability: 0
        });
      }
    }
  };

  useEffect(() => {
    let stream = null;
    let intervalId = null;
    isMountedRef.current = true;

    const startCamera = async () => {
      try {
        // Check API health before starting camera
        console.log("Checking API health...");
        const isHealthy = await checkApiHealth();
        
        if (!isHealthy) {
          console.warn("API health check failed, but continuing anyway...");
        }

        stream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            width: { ideal: 640 },
            height: { ideal: 480 }
          } 
        });
        
        if (!isMountedRef.current) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          
          videoRef.current.onloadedmetadata = () => {
            if (isMountedRef.current) {
              intervalId = setInterval(() => {
                if (isMountedRef.current) {
                  makeApiCall();
                }
              }, 2000);
            }
          };
        }

      } catch (err) {
        console.error("Camera access error:", err);
        if (isMountedRef.current) {
          setStatus('error');
          setCurrentPrediction({
            word: "Camera access denied",
            probability: 0
          });
        }
      }
    };

    startCamera();

    return () => {
      isMountedRef.current = false;
      
      // Cancel animation frame
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      
      if (intervalId) {
        clearInterval(intervalId);
      }
      
      if (stream) {
        stream.getTracks().forEach((track) => {
          track.stop();
        });
      }
      
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      
      isProcessingRef.current = false;
    };
  }, []);

  const deleteLastWord = () => {
    const words = translation.split(' ').filter(word => word.length > 0);
    words.pop();
    setTranslation(words.join(' '));
  };

  const clearAll = () => {
    setTranslation("");
    setLastWord("");
  };

  const getStatusMessage = () => {
    switch (status) {
      case 'translating':
        return 'Reading your sign';
      case 'error':
        return 'Connection issue, retrying';
      default:
        return 'Ready';
    }
  };

  return (
    <PageContainer>
      <Navbar />

      <Content>
        <Hero>
          <div>
            <h1>Sign translator</h1>
            <p>Sign a word to the camera and it appears as text.</p>
          </div>
          <StatusPill $status={status} role="status">
            <i aria-hidden="true" />
            {getStatusMessage()}
          </StatusPill>
        </Hero>

        <Grid>
          <CameraPanel>
            <VideoFeed ref={videoRef} autoPlay playsInline muted />
            <CanvasOverlay ref={canvasRef} />
            <InfoButton type="button" onClick={() => setShowInstructions(true)} aria-label="How it works">
              <FaInfo size={14} />
            </InfoButton>
            <CameraWord aria-live="polite">
              {currentPrediction.word ? (
                <div className="word">{currentPrediction.word}</div>
              ) : (
                <div className="hint">Show your hand to the camera</div>
              )}
            </CameraWord>
          </CameraPanel>

          <SideColumn>
            <Panel>
              <h2>Current sign</h2>
              <Confidence
                $empty={!currentPrediction.word}
                $value={currentPrediction.probability}
              >
                <div className="top">
                  <span className="word">{currentPrediction.word || 'Waiting...'}</span>
                  <span className="pct">
                    {currentPrediction.word ? `${currentPrediction.probability}%` : ''}
                  </span>
                </div>
                <div className="track" aria-hidden="true"><div className="fill" /></div>
                <p className="label">Confidence</p>
              </Confidence>
            </Panel>

            <Panel>
              <h2>Translation</h2>
              <TranslationText $empty={!translation} aria-live="polite">
                {translation || 'Waiting for signs...'}
              </TranslationText>
              <ButtonRow>
                <GhostButton type="button" onClick={deleteLastWord} disabled={!translation}>
                  <FaBackspace size={15} /> Delete last word
                </GhostButton>
                <PrimaryButton type="button" onClick={clearAll} disabled={!translation && !lastWord}>
                  <FaTrashAlt size={14} /> Clear all
                </PrimaryButton>
              </ButtonRow>
            </Panel>
          </SideColumn>
        </Grid>
      </Content>

      {showInstructions && (
        <Modal>
          <ModalContent role="dialog" aria-modal="true" aria-labelledby="how-title">
            <h2 id="how-title">How it works</h2>
            <ol>
              <li>Sign complete words in front of the camera.</li>
              <li>Your signs are read every 2 seconds.</li>
            </ol>
            <p className="tip">
              For best results, keep your device 10 to 15 inches away and sign clearly.
            </p>
            <PrimaryButton type="button" onClick={() => setShowInstructions(false)}>
              Got it
            </PrimaryButton>
          </ModalContent>
        </Modal>
      )}
    </PageContainer>
  );
}

export default ASLWordsTranslator;