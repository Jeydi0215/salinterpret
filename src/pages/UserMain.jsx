import React, { useEffect, useMemo, useState } from 'react';
import { getStorage, ref, listAll, getDownloadURL, getMetadata } from 'firebase/storage';
import UserNavbar from '../components/UserNavbar';
import styled, { keyframes } from 'styled-components';
import background from '../assets/login.jpg';
import MovieLogo from '../assets/homeTitle.webp';
import { FaPlay, FaSearch, FaTimes, FaVideo } from 'react-icons/fa';
import { AiOutlineInfoCircle } from 'react-icons/ai';
import { useNavigate } from 'react-router-dom';

/* ---------- Tokens (same family as the login and admin pages) ---------- */
const C = {
  bg: '#0b0b0b',
  surface: '#141414',
  surface2: '#1a1a1a',
  surface3: '#222222',
  border: 'rgba(255, 255, 255, 0.09)',
  red: '#E50914',
  redHover: '#f6121d',
  white: '#FFFFFF',
  gray: '#B3B3B3',
  dim: '#737373',
  blue: '#4061E7',
};
const FONT = "'Figtree', 'Segoe UI', Helvetica, Arial, sans-serif";

const Main = () => {
  // State declarations
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mediaItems, setMediaItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedVideoUrl, setSelectedVideoUrl] = useState(null);
  const [selectedVideoTitle, setSelectedVideoTitle] = useState(null);
  const [showMoreInfo, setShowMoreInfo] = useState(false);
  const [error, setError] = useState(null);

  const navigate = useNavigate();
  const storage = getStorage();

  // Load the font once
  useEffect(() => {
    if (document.getElementById('figtree-font')) return;
    const link = document.createElement('link');
    link.id = 'figtree-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  // Handle scrolling effect
  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.pageYOffset > 0);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Fetch media items from Firebase
  useEffect(() => {
    const fetchMediaItems = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const mediaRef = ref(storage, 'easy');
        const mediaList = await listAll(mediaRef);

        const itemPromises = mediaList.items.map(async (item) => {
          try {
            const url = await getDownloadURL(item);
            const metadata = await getMetadata(item);
            const customData = metadata.customMetadata || {};

            return {
              id: item.name,
              url,
              title: customData.title || item.name,
              timestamp: metadata.timeCreated,
            };
          } catch (err) {
            console.error('Error fetching item:', err);
            return null;
          }
        });

        const results = await Promise.all(itemPromises);
        setMediaItems(results.filter((item) => item !== null));
      } catch (err) {
        console.error('Error fetching media items:', err);
        setError('Failed to load videos. Please try again later.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchMediaItems();
  }, [storage]);

  // Video player functions
  const playVideo = (url, title) => {
    setSelectedVideoUrl(url);
    setSelectedVideoTitle(title);
    document.body.style.overflow = 'hidden';
  };

  const closeVideo = () => {
    setSelectedVideoUrl(null);
    setSelectedVideoTitle(null);
    document.body.style.overflow = 'auto';
  };

  // Modal toggle
  const toggleMoreInfo = () => {
    setShowMoreInfo(!showMoreInfo);
    document.body.style.overflow = showMoreInfo ? 'auto' : 'hidden';
  };

  // Close modals with Escape
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (selectedVideoUrl) {
        setSelectedVideoUrl(null);
        setSelectedVideoTitle(null);
        document.body.style.overflow = 'auto';
      } else if (showMoreInfo) {
        setShowMoreInfo(false);
        document.body.style.overflow = 'auto';
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedVideoUrl, showMoreInfo]);

  // Search functions
  const handleSearchChange = (e) => setSearchQuery(e.target.value);
  const clearSearch = () => setSearchQuery('');

  // Filter media items based on search query
  const filteredMediaItems = useMemo(
    () => mediaItems.filter((item) => item.title.toLowerCase().includes(searchQuery.toLowerCase())),
    [mediaItems, searchQuery]
  );

  const formatDate = (dateString) =>
    new Date(dateString).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

  return (
    <Container>
      <UserNavbar isScrolled={isScrolled} />

      {/* Hero section */}
      <HeroSection>
        <HeroBackground src={background} alt="" />
        <HeroFade aria-hidden="true" />
        <HeroContent>
          <LogoContainer>
            <img src={MovieLogo} alt="Salinterpret" />
          </LogoContainer>
          <HeroTagline>
            Bridging communication between hearing-impaired and non-hearing-impaired people.
          </HeroTagline>
          <HeroButtons>
            <PlayButton onClick={() => navigate('/Player')}>
              <FaPlay className="icon" />
              Play
            </PlayButton>
            <InfoButton onClick={toggleMoreInfo}>
              <AiOutlineInfoCircle className="icon" />
              More info
            </InfoButton>
          </HeroButtons>
        </HeroContent>
      </HeroSection>

      {/* Content section */}
      <ContentSection>
        <SectionHeader>
          <div>
            <SectionTitle>
              {searchQuery ? `Results for "${searchQuery}"` : 'Available videos'}
            </SectionTitle>
            {!isLoading && !error && (
              <SectionCount>
                {filteredMediaItems.length} video{filteredMediaItems.length !== 1 ? 's' : ''}
              </SectionCount>
            )}
          </div>

          <SearchWrapper>
            <SearchIcon><FaSearch /></SearchIcon>
            <SearchBar
              type="text"
              placeholder="Search videos..."
              value={searchQuery}
              onChange={handleSearchChange}
              aria-label="Search videos"
            />
            {searchQuery && (
              <ClearButton onClick={clearSearch} aria-label="Clear search">
                <FaTimes />
              </ClearButton>
            )}
          </SearchWrapper>
        </SectionHeader>

        {isLoading ? (
          <VideoGrid aria-busy="true" aria-label="Loading videos">
            {Array.from({ length: 8 }).map((_, i) => (
              <SkeletonCard key={i}>
                <SkeletonThumb />
                <SkeletonLine $w="65%" />
                <SkeletonLine $w="35%" />
              </SkeletonCard>
            ))}
          </VideoGrid>
        ) : error ? (
          <StateBox role="alert">
            <p>{error}</p>
          </StateBox>
        ) : filteredMediaItems.length === 0 ? (
          <StateBox>
            <FaVideo size={28} color={C.dim} />
            <p>No videos found{searchQuery ? ' matching your search' : ''}.</p>
            {searchQuery && <GhostButton onClick={clearSearch}>Clear search</GhostButton>}
          </StateBox>
        ) : (
          <VideoGrid>
            {filteredMediaItems.map((item, index) => (
              <VideoCard
                key={item.id || index}
                type="button"
                onClick={() => playVideo(item.url, item.title)}
                aria-label={`Play ${item.title}`}
              >
                <VideoThumbnail>
                  <video src={`${item.url}#t=0.5`} muted preload="metadata" />
                  <VideoOverlay>
                    <PlayIcon><FaPlay /></PlayIcon>
                  </VideoOverlay>
                </VideoThumbnail>
                <CardBody>
                  <CardTitle title={item.title}>{item.title}</CardTitle>
                  <CardMeta>{formatDate(item.timestamp)}</CardMeta>
                </CardBody>
              </VideoCard>
            ))}
          </VideoGrid>
        )}
      </ContentSection>

      {/* Video player modal */}
      {selectedVideoUrl && (
        <Modal onClick={closeVideo}>
          <ModalContent $wide onClick={(e) => e.stopPropagation()}>
            <ModalHeader>
              <h3>{selectedVideoTitle}</h3>
              <CloseButton onClick={closeVideo} aria-label="Close"><FaTimes /></CloseButton>
            </ModalHeader>
            <VideoPlayer src={selectedVideoUrl} controls autoPlay />
          </ModalContent>
        </Modal>
      )}

      {/* Info modal */}
      {showMoreInfo && (
        <Modal onClick={toggleMoreInfo}>
          <ModalContent onClick={(e) => e.stopPropagation()}>
            <ModalHeader>
              <h2>Salinterpret</h2>
              <CloseButton onClick={toggleMoreInfo} aria-label="Close"><FaTimes /></CloseButton>
            </ModalHeader>
            <ModalBody>
              <p>
                A word play of Salin and Interpret. Salinterpret is a PWA used to create a bridge of
                communication between hearing-impaired and non-hearing-impaired persons and create a
                more welcoming environment for them.
              </p>
              <p>
                Our app includes some features that can be a solution to the problem,
                it includes real-time translation, and we also included a sign-to-word language
                feature which will also help non-hearing-impaired communicate with hearing-impaired persons.
              </p>
            </ModalBody>
          </ModalContent>
        </Modal>
      )}

      <Footer>
        <p>&copy; {new Date().getFullYear()} Numbros</p>
      </Footer>
    </Container>
  );
};

/* ---------- Animations ---------- */
const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;
const popIn = keyframes`
  from { opacity: 0; transform: translateY(12px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
`;
const shimmer = keyframes`
  0% { background-position: -400px 0; }
  100% { background-position: 400px 0; }
`;

/* ---------- Layout ---------- */
const Container = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: ${C.bg};
  color: ${C.white};
  font-family: ${FONT};
  -webkit-font-smoothing: antialiased;
  line-height: 1.5;

  *, *::before, *::after { box-sizing: border-box; }
  button, input { font-family: ${FONT}; }
  button:focus-visible, a:focus-visible {
    outline: 3px solid ${C.white};
    outline-offset: 2px;
  }
`;

/* ---------- Hero ---------- */
const HeroSection = styled.div`
  position: relative;
  height: 85vh;
  min-height: 520px;
  overflow: hidden;
`;

const HeroBackground = styled.img`
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: brightness(60%) saturate(125%);
`;

const HeroFade = styled.div`
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(700px 400px at 90% 0%, rgba(229, 9, 20, 0.22), transparent 70%),
    linear-gradient(to right, rgba(0, 0, 0, 0.85) 0%, rgba(0, 0, 0, 0.35) 55%, rgba(0, 0, 0, 0.1) 100%),
    linear-gradient(to bottom, rgba(0, 0, 0, 0.55) 0%, transparent 25%, transparent 55%, ${C.bg} 100%);
`;

const HeroContent = styled.div`
  position: absolute;
  bottom: 14%;
  left: 0;
  width: 100%;
  padding: 0 5%;

  @media (max-width: 768px) {
    bottom: 12%;
  }
`;

const LogoContainer = styled.div`
  width: 40%;
  max-width: 500px;
  min-width: 250px;
  margin-bottom: 1.25rem;

  img {
    display: block;
    width: 100%;
    height: auto;
    filter: drop-shadow(0 8px 24px rgba(0, 0, 0, 0.6));
  }

  @media (max-width: 768px) { width: 60%; }
  @media (max-width: 480px) { width: 80%; }
`;

const HeroTagline = styled.p`
  max-width: 520px;
  margin: 0 0 1.75rem;
  font-size: clamp(1rem, 1.6vw, 1.25rem);
  color: #e5e5e5;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.7);
`;

const HeroButtons = styled.div`
  display: flex;
  gap: 0.9rem;

  @media (max-width: 480px) {
    flex-direction: column;
    width: 80%;
  }
`;

const buttonBase = `
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.85rem 2rem;
  border: 0;
  border-radius: 10px;
  font-size: 1.1rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;

  .icon { margin-right: 0.7rem; font-size: 1rem; }
  &:active { transform: scale(0.98); }

  @media (max-width: 768px) {
    padding: 0.7rem 1.5rem;
    font-size: 1rem;
  }
`;

const PlayButton = styled.button`
  ${buttonBase}
  background: ${C.red};
  color: ${C.white};

  &:hover {
    background: ${C.redHover};
    transform: translateY(-2px);
    box-shadow: 0 12px 28px rgba(229, 9, 20, 0.4);
  }
`;

const InfoButton = styled.button`
  ${buttonBase}
  background: rgba(109, 109, 110, 0.55);
  color: ${C.white};
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.18);

  &:hover {
    background: rgba(109, 109, 110, 0.8);
    transform: translateY(-2px);
  }
`;

/* ---------- Content ---------- */
const ContentSection = styled.main`
  flex: 1;
  padding: 0 5% 3rem;
  margin-top: -2rem;
  position: relative;
  z-index: 1;
`;

const SectionHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.5rem;
`;

const SectionTitle = styled.h2`
  margin: 0;
  font-size: clamp(1.4rem, 2.6vw, 1.9rem);
  font-weight: 800;
  letter-spacing: -0.01em;
`;

const SectionCount = styled.p`
  margin: 0.15rem 0 0;
  font-size: 0.9rem;
  color: ${C.gray};
`;

const SearchWrapper = styled.div`
  position: relative;
  width: 100%;
  max-width: 400px;
  display: flex;
  align-items: center;

  @media (max-width: 640px) { max-width: none; }
`;

const SearchIcon = styled.span`
  position: absolute;
  left: 16px;
  color: ${C.dim};
  display: flex;
  pointer-events: none;
`;

const SearchBar = styled.input`
  width: 100%;
  height: 48px;
  padding: 0 2.75rem;
  border-radius: 999px;
  border: 1px solid ${C.border};
  background: ${C.surface2};
  color: ${C.white};
  font-size: 0.95rem;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;

  &::placeholder { color: ${C.dim}; }
  &:focus {
    outline: none;
    border-color: ${C.white};
    background: ${C.surface3};
    box-shadow: 0 0 0 4px rgba(229, 9, 20, 0.3);
  }
`;

const ClearButton = styled.button`
  position: absolute;
  right: 10px;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: ${C.dim};
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;

  &:hover { color: ${C.white}; background: rgba(255, 255, 255, 0.08); }
`;

/* ---------- Grid + cards ---------- */
const VideoGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1.5rem;

  @media (max-width: 768px) { grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
  @media (max-width: 480px) { grid-template-columns: 1fr 1fr; gap: 1rem; }
`;

const VideoThumbnail = styled.div`
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: #050505;

  video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    pointer-events: none;
    transition: transform 0.4s ease;
  }
`;

const VideoOverlay = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.65), rgba(0, 0, 0, 0.1) 60%);
  opacity: 0;
  transition: opacity 0.25s ease;
`;

const PlayIcon = styled.div`
  width: 54px;
  height: 54px;
  padding-left: 3px;
  border-radius: 50%;
  border: 2px solid ${C.white};
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;

  svg { color: ${C.white}; font-size: 1.1rem; }
`;

const CardBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  padding: 0.85rem 1rem 1rem;
  text-align: left;
`;

const CardTitle = styled.h3`
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: ${C.white};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const CardMeta = styled.p`
  margin: 0;
  font-size: 0.83rem;
  color: ${C.dim};
`;

const VideoCard = styled.button`
  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
  text-align: left;
  color: inherit;
  border-radius: 14px;
  background: ${C.surface};
  border: 1px solid ${C.border};
  cursor: pointer;
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;

  &:hover, &:focus-visible {
    transform: translateY(-5px);
    border-color: rgba(229, 9, 20, 0.55);
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.6), 0 0 40px rgba(229, 9, 20, 0.14);
  }

  &:hover ${VideoOverlay}, &:focus-visible ${VideoOverlay} { opacity: 1; }
  &:hover ${PlayIcon} { background: ${C.red}; border-color: ${C.red}; transform: scale(1.08); }
  &:hover ${VideoThumbnail} video { transform: scale(1.05); }

  @media (hover: none) {
    ${VideoOverlay} { opacity: 1; background: rgba(0, 0, 0, 0.2); }
  }
`;

/* ---------- Loading / empty / error ---------- */
const shimmerBg = `
  background: linear-gradient(90deg, #181818 0%, #252525 50%, #181818 100%);
  background-size: 800px 100%;
`;

const SkeletonCard = styled.div`
  padding-bottom: 1rem;
  border-radius: 14px;
  background: ${C.surface};
  border: 1px solid ${C.border};
  overflow: hidden;
`;

const SkeletonThumb = styled.div`
  aspect-ratio: 16 / 9;
  ${shimmerBg}
  animation: ${shimmer} 1.4s linear infinite;
`;

const SkeletonLine = styled.div`
  height: 12px;
  width: ${(p) => p.$w};
  margin: 0.9rem 1rem 0;
  border-radius: 6px;
  ${shimmerBg}
  animation: ${shimmer} 1.4s linear infinite;
`;

const StateBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  text-align: center;
  padding: 4rem 1.5rem;
  border-radius: 14px;
  background: ${C.surface};
  border: 1px dashed rgba(255, 255, 255, 0.16);

  p { margin: 0; color: ${C.gray}; }
`;

const GhostButton = styled.button`
  margin-top: 0.4rem;
  padding: 0.6rem 1.2rem;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 10px;
  background: transparent;
  color: ${C.white};
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease;

  &:hover { background: rgba(255, 255, 255, 0.08); }
`;

/* ---------- Modals ---------- */
const Modal = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.88);
  backdrop-filter: blur(6px);
  animation: ${fadeIn} 0.2s ease-out;
`;

const ModalContent = styled.div`
  width: 100%;
  max-width: ${(p) => (p.$wide ? '960px' : '600px')};
  max-height: 90vh;
  overflow-y: auto;
  border-radius: 16px;
  background: linear-gradient(180deg, #121212, #0b0b0b);
  border: 1px solid ${C.border};
  box-shadow: 0 40px 100px rgba(0, 0, 0, 0.7), 0 0 80px rgba(229, 9, 20, 0.14);
  animation: ${popIn} 0.25s ease-out;
`;

const ModalHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 1rem 1.25rem;

  h2, h3 {
    margin: 0;
    font-weight: 800;
    color: ${C.white};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  h2 { font-size: 1.5rem; }
  h3 { font-size: 1.1rem; font-weight: 700; }
`;

const ModalBody = styled.div`
  padding: 0 1.5rem 1.75rem;
  line-height: 1.65;
  color: #d2d2d2;

  p { margin: 0; }
  p:not(:last-child) { margin-bottom: 1rem; }
`;

const VideoPlayer = styled.video`
  display: block;
  width: 100%;
  max-height: 78vh;
  background: #000;
`;

const CloseButton = styled.button`
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
  color: ${C.white};
  font-size: 1rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s ease;

  &:hover { background: ${C.red}; }
`;

/* ---------- Footer ---------- */
const Footer = styled.footer`
  padding: 1.25rem;
  text-align: center;
  border-top: 1px solid ${C.border};
  background: rgba(0, 0, 0, 0.4);

  p {
    margin: 0;
    font-size: 0.88rem;
    color: ${C.dim};
  }
`;

export default Main;
