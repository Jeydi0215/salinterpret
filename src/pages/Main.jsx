import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  listMedia, deleteMedia, uploadMedia, updateMedia, fetchDescription, CATEGORIES, MAX_UPLOAD_MB,
} from '../utils/supabaseVideos';
import AdminNavbar from '../components/AdminNavbar';
import styled, { keyframes } from 'styled-components';
import {
  FaPlay, FaSearch, FaTimes, FaTrash, FaCloudUploadAlt, FaEdit, FaImage, FaVideo,
  FaArrowUp, FaArrowDown, FaCheckCircle, FaExclamationCircle, FaFileUpload, FaPlus, FaTag,
} from 'react-icons/fa';

/* ---------- Tokens (same family as the login page) ---------- */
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
  green: '#46d369',
};
const CUSTOM_CATEGORY_KEY = 'numbros_custom_categories';
const MAX_TAGS = 10;
const MAX_THUMB_MB = 5;
const normCat = (c) => String(c || '').trim().toLowerCase().replace(/[\s_]+/g, '_');
const FONT = "'Figtree', 'Segoe UI', Helvetica, Arial, sans-serif";

const AdminMain = () => {
  // State declarations
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mediaItems, setMediaItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedVideoUrl, setSelectedVideoUrl] = useState(null);
  const [selectedVideoTitle, setSelectedVideoTitle] = useState(null);
  const [error, setError] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null); // the item awaiting confirmation
  const [isDeleting, setIsDeleting] = useState(false);
  const [sortCriteria, setSortCriteria] = useState('date');
  const [sortDirection, setSortDirection] = useState('desc');
  const [contentType, setContentType] = useState('videos');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [currentEditItem, setCurrentEditItem] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [toast, setToast] = useState({ message: '', type: '', visible: false });
  const [refreshKey, setRefreshKey] = useState(0);

  // Upload popup state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [upFile, setUpFile] = useState(null);
  const [upTitle, setUpTitle] = useState('');
  const [upLocation, setUpLocation] = useState('main');
  const [upCategory, setUpCategory] = useState('');
  const [upError, setUpError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Tags, custom categories, custom thumbnail (upload popup)
  const [upTags, setUpTags] = useState([]);
  const [upThumb, setUpThumb] = useState(null);
  const [upDescription, setUpDescription] = useState('');
  const [customCategories, setCustomCategories] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CUSTOM_CATEGORY_KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  // Edit popup extras
  const [editCategory, setEditCategory] = useState('');
  const [editTags, setEditTags] = useState([]);
  const [editThumb, setEditThumb] = useState(null);
  const [editRemoveThumb, setEditRemoveThumb] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editDescription, setEditDescription] = useState('');
  const [editDescOrig, setEditDescOrig] = useState('');
  const [editDescStatus, setEditDescStatus] = useState('ready'); // loading | ready | error
  const descReq = useRef(0);

  const fileInputRef = useRef(null);

  const label = contentType === 'videos' ? 'video' : 'course image';
  const Label = contentType === 'videos' ? 'Video' : 'Course image';

  // Built-in categories + ones you added + any already used by saved items
  const allCategories = useMemo(() => {
    const seen = new Set();
    const out = [];
    const push = (value, label) => {
      const key = normCat(value);
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push({ value, label: label || value });
    };
    CATEGORIES.forEach((c) => push(c.value, c.label));
    customCategories.forEach((c) => push(c));
    mediaItems.forEach((m) => push(m.category));
    return out;
  }, [customCategories, mediaItems]);

  // Add a category (or find the existing one) and return its value
  const registerCategory = (name) => {
    const clean = name.trim();
    if (!clean) return '';
    const existing = allCategories.find((c) => normCat(c.value) === normCat(clean));
    if (existing) return existing.value;
    setCustomCategories((prev) => [...prev, clean]);
    return clean;
  };

  // Load the font once
  useEffect(() => {
    if (document.getElementById('figtree-font')) return;
    const link = document.createElement('link');
    link.id = 'figtree-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800;900&display=swap';
    document.head.appendChild(link);
  }, []);

  // Keep custom categories between visits
  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_CATEGORY_KEY, JSON.stringify(customCategories));
    } catch {
      /* storage unavailable, categories just won't persist */
    }
  }, [customCategories]);

  // Handle scrolling effect
  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.pageYOffset > 0);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Fetch media items from the Supabase bucket
  useEffect(() => {
    const fetchMediaItems = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const folderPath = contentType === 'videos' ? 'easy' : 'courses';
        const items = await listMedia(folderPath);
        setMediaItems(items);
      } catch (err) {
        console.error('Error fetching media items:', err);
        setError('Failed to load media. Please try again later.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchMediaItems();
  }, [contentType, refreshKey]);

  // Toast notification
  const showToast = (message, type = 'success') => {
    setToast({ message, type, visible: true });
    setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 3000);
  };

  // Video player functions
  const playVideo = (e, url, title) => {
    e.stopPropagation();
    setSelectedVideoUrl(url);
    setSelectedVideoTitle(title);
    document.body.style.overflow = 'hidden';
  };

  const closeVideo = () => {
    setSelectedVideoUrl(null);
    setSelectedVideoTitle(null);
    document.body.style.overflow = 'auto';
  };

  // Edit functions
  const openEditModal = (item) => {
    const match = allCategories.find((c) => normCat(c.value) === normCat(item.category));
    setCurrentEditItem(item);
    setEditTitle(item.title);
    setEditCategory(match ? match.value : item.category || '');
    setEditTags(item.tags || []);
    setEditThumb(null);
    setEditRemoveThumb(false);
    setEditDescription('');
    setEditDescOrig('');
    const reqId = ++descReq.current;
    if (item.descriptionUrl) {
      setEditDescStatus('loading');
      fetchDescription(item)
        .then((text) => {
          if (reqId !== descReq.current) return;
          setEditDescription(text);
          setEditDescOrig(text);
          setEditDescStatus('ready');
        })
        .catch(() => {
          if (reqId !== descReq.current) return;
          setEditDescStatus('error');
        });
    } else {
      setEditDescStatus('ready');
    }
    setEditModalOpen(true);
  };

  const closeEditModal = () => {
    if (isSavingEdit) return;
    setEditModalOpen(false);
    setCurrentEditItem(null);
    setEditTitle('');
    setEditCategory('');
    setEditTags([]);
    setEditThumb(null);
    setEditRemoveThumb(false);
    setEditDescription('');
    setEditDescOrig('');
    descReq.current += 1;
  };

  const handleEditTitleChange = (e) => setEditTitle(e.target.value);

  const saveEdit = async () => {
    if (!editTitle.trim()) {
      showToast('Title cannot be empty', 'error');
      return;
    }
    setIsSavingEdit(true);
    try {
      await updateMedia(currentEditItem, {
        title: editTitle.trim(),
        tags: editTags,
        category: editCategory,
        thumbnail: editThumb || undefined,
        removeThumbnail: editRemoveThumb && !editThumb,
        description:
          currentEditItem.path.startsWith('courses/') &&
          editDescStatus === 'ready' &&
          editDescription !== editDescOrig
            ? editDescription
            : undefined,
      });
      showToast(`${Label} updated successfully`);
      setIsSavingEdit(false);
      setEditModalOpen(false);
      setCurrentEditItem(null);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      console.error('Error updating item:', err);
      showToast(`Failed to update ${label}`, 'error');
      setIsSavingEdit(false);
    }
  };

  // Close modals with Escape
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (selectedVideoUrl) closeVideo();
      if (editModalOpen) closeEditModal();
      if (uploadOpen && !isUploading) closeUpload();
      if (confirmDelete && !isDeleting) cancelDelete();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedVideoUrl, editModalOpen, uploadOpen, isUploading, confirmDelete, isDeleting]);

  // Upload popup functions
  const resetUpload = () => {
    setUploadOpen(false);
    setUpFile(null);
    setUpTitle('');
    setUpCategory('');
    setUpError('');
    setIsDragging(false);
    setUpTags([]);
    setUpThumb(null);
    setUpDescription('');
  };

  const openUpload = () => {
    resetUpload();
    setUpLocation(contentType === 'videos' ? 'main' : 'courses');
    setUploadOpen(true);
  };

  const closeUpload = () => {
    if (isUploading) return;
    resetUpload();
  };

  const pickFile = (file) => {
    if (!file) return;
    if (!/^(image|video)\//.test(file.type)) {
      setUpError('Please choose an image or a video file.');
      return;
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setUpError(`That file is over ${MAX_UPLOAD_MB} MB, the upload limit on the Supabase free plan.`);
      return;
    }
    setUpError('');
    setUpFile(file);
    if (!upTitle.trim()) setUpTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    pickFile(e.dataTransfer.files[0]);
  };

  const handleUpload = async () => {
    if (!upFile) return setUpError('Please choose a file first.');
    if (!upTitle.trim()) return setUpError('Please enter a title.');
    if (upLocation === 'courses' && !upCategory) return setUpError('Please select a category.');

    setIsUploading(true);
    setUpError('');
    try {
      const folder = upLocation === 'courses' ? 'courses' : 'easy';
      const result = await uploadMedia({
        file: upFile,
        folder,
        title: upTitle.trim(),
        category: upCategory || undefined,
        tags: upTags,
        thumbnail: upFile.type.startsWith('video/') ? upThumb || undefined : undefined,
        description: upLocation === 'courses' ? upDescription : undefined,
      });
      if (result && result.thumbnailFailed) {
        showToast('Uploaded, but the thumbnail failed. Add it from Edit.', 'error');
      } else if (result && result.descriptionFailed) {
        showToast('Uploaded, but the description failed. Add it from Edit.', 'error');
      } else {
        showToast('Uploaded successfully');
      }
      resetUpload();

      // Show the list the file landed in
      const target = folder === 'easy' ? 'videos' : 'images';
      if (target !== contentType) setContentType(target);
      else setRefreshKey((k) => k + 1);
    } catch (err) {
      console.error('Upload failed:', err);
      setUpError(err.message || 'Upload failed. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  // Search functions
  const handleSearchChange = (e) => setSearchQuery(e.target.value);
  const clearSearch = () => setSearchQuery('');

  // Delete functions
  const initiateDelete = (e, item) => {
    e.stopPropagation();
    setConfirmDelete(item);
  };

  const cancelDelete = () => {
    if (isDeleting) return;
    setConfirmDelete(null);
  };

  const confirmDeleteItem = async () => {
    if (!confirmDelete) return;
    const item = confirmDelete;
    setIsDeleting(true);
    try {
      await deleteMedia(item);
      setMediaItems((prev) => prev.filter((m) => m.id !== item.id));
      setConfirmDelete(null);
      showToast(`"${item.title}" was deleted`);
    } catch (err) {
      console.error('Error deleting media:', err);
      showToast(`Failed to delete ${label}`, 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  // Sorting
  const handleSortChange = (e) => setSortCriteria(e.target.value);
  const toggleSortDirection = () => setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));

  // Switch between videos and images
  const selectContentType = (type) => {
    if (type === contentType) return;
    setContentType(type);
    setSearchQuery('');
    setConfirmDelete(null);
  };

  // Sort and filter media items
  const sortedAndFilteredItems = useMemo(() => {
    const filtered = mediaItems.filter((item) =>
      item.title.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return filtered.sort((a, b) => {
      let valueA;
      let valueB;

      if (sortCriteria === 'date') {
        valueA = new Date(a.timestamp);
        valueB = new Date(b.timestamp);
      } else if (sortCriteria === 'name') {
        valueA = a.title.toLowerCase();
        valueB = b.title.toLowerCase();
      } else if (sortCriteria === 'size') {
        valueA = a.size;
        valueB = b.size;
      }

      if (sortDirection === 'asc') return valueA > valueB ? 1 : -1;
      return valueA < valueB ? 1 : -1;
    });
  }, [mediaItems, searchQuery, sortCriteria, sortDirection]);

  // Format file size
  const formatFileSize = (bytes) => {
    if (bytes < 1024) return `${bytes} bytes`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  };

  // Format date
  const formatDate = (dateString) =>
    new Date(dateString).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

  // Check if file is an image
  const isImage = (fileType) => !!fileType && fileType.startsWith('image/');

  return (
    <PageContainer>
      <AdminNavbar isScrolled={isScrolled} />

      <AdminHeader>
        <HeaderText>
          <h1>{Label} management</h1>
          <p>Upload, rename and remove what learners see.</p>
        </HeaderText>
        <AdminActions>
          <Segmented role="tablist" aria-label="Content type">
            <SegButton
              type="button"
              role="tab"
              aria-selected={contentType === 'videos'}
              $active={contentType === 'videos'}
              onClick={() => selectContentType('videos')}
            >
              <FaVideo /> Videos
            </SegButton>
            <SegButton
              type="button"
              role="tab"
              aria-selected={contentType === 'images'}
              $active={contentType === 'images'}
              onClick={() => selectContentType('images')}
            >
              <FaImage /> Course images
            </SegButton>
          </Segmented>
        </AdminActions>
      </AdminHeader>

      <ContentWrapper>
        {/* Search and filters */}
        <ControlsSection>
          <SearchWrapper>
            <SearchIcon><FaSearch /></SearchIcon>
            <SearchBar
              type="text"
              placeholder={`Search ${contentType === 'videos' ? 'videos' : 'course images'} by title...`}
              value={searchQuery}
              onChange={handleSearchChange}
              aria-label="Search by title"
            />
            {searchQuery && (
              <ClearButton onClick={clearSearch} aria-label="Clear search">
                <FaTimes />
              </ClearButton>
            )}
          </SearchWrapper>

          <FilterSection>
            <SortByControl>
              <label htmlFor="sortBy">Sort by</label>
              <select id="sortBy" value={sortCriteria} onChange={handleSortChange}>
                <option value="date">Date</option>
                <option value="name">Name</option>
                <option value="size">Size</option>
              </select>
            </SortByControl>

            <SortDirectionButton onClick={toggleSortDirection}>
              {sortDirection === 'asc' ? <FaArrowUp /> : <FaArrowDown />}
              {sortDirection === 'asc' ? 'Ascending' : 'Descending'}
            </SortDirectionButton>
          </FilterSection>
        </ControlsSection>

        <MediaCount>
          {sortedAndFilteredItems.length} {label}
          {sortedAndFilteredItems.length !== 1 ? 's' : ''} available
          {searchQuery && ` for "${searchQuery}"`}
        </MediaCount>

        {/* Content area */}
        {isLoading ? (
          <Grid aria-busy="true" aria-label={`Loading ${label}s`}>
            {Array.from({ length: 8 }).map((_, i) => (
              <SkeletonCard key={i}>
                <SkeletonThumb />
                <SkeletonLine $w="70%" />
                <SkeletonLine $w="40%" />
              </SkeletonCard>
            ))}
          </Grid>
        ) : error ? (
          <StateBox role="alert">
            <FaExclamationCircle size={28} color={C.red} />
            <p>{error}</p>
          </StateBox>
        ) : sortedAndFilteredItems.length === 0 ? (
          <StateBox>
            {contentType === 'videos' ? <FaVideo size={28} color={C.dim} /> : <FaImage size={28} color={C.dim} />}
            <p>
              No {contentType === 'videos' ? 'videos' : 'course images'} found
              {searchQuery ? ' matching your search' : ''}.
            </p>
            {searchQuery ? (
              <GhostButton onClick={clearSearch}>Clear search</GhostButton>
            ) : (
              <GhostButton onClick={openUpload}>Add the first one</GhostButton>
            )}
          </StateBox>
        ) : (
          <Grid>
            {sortedAndFilteredItems.map((item) => {
              const image = isImage(item.type);
              return (
                <Card key={item.id}>
                  <Thumb>
                    {image ? (
                      <ThumbImg src={item.url} alt={item.title} loading="lazy" />
                    ) : (
                      <>
                        {item.thumbnailUrl ? (
                          <ThumbImg src={item.thumbnailUrl} alt={item.title} loading="lazy" />
                        ) : (
                          <ThumbVideo src={`${item.url}#t=0.5`} muted preload="metadata" />
                        )}
                        <ThumbOverlay>
                          <PlayCircle
                            type="button"
                            onClick={(e) => playVideo(e, item.url, item.title)}
                            aria-label={`Play ${item.title}`}
                          >
                            <FaPlay />
                          </PlayCircle>
                        </ThumbOverlay>
                      </>
                    )}
                    <SizeBadge>{formatFileSize(item.size)}</SizeBadge>
                  </Thumb>

                  <CardBody>
                    <CardTitle title={item.title}>{item.title}</CardTitle>
                    <CardMeta>Uploaded {formatDate(item.timestamp)}</CardMeta>
                    {(item.category || (item.tags && item.tags.length > 0)) && (
                      <CardTags>
                        {item.category && <CategoryPill>{item.category.replace(/_/g, ' ')}</CategoryPill>}
                        {(item.tags || []).slice(0, 4).map((t) => <TagPill key={t}>#{t}</TagPill>)}
                        {item.tags && item.tags.length > 4 && <TagPill>+{item.tags.length - 4}</TagPill>}
                      </CardTags>
                    )}

                    <CardActions>
                      {!image && (
                        <ActionButton
                          $variant="play"
                          onClick={(e) => playVideo(e, item.url, item.title)}
                          aria-label={`Play ${item.title}`}
                          title="Play"
                        >
                          <FaPlay />
                        </ActionButton>
                      )}
                      <ActionButton
                        $variant="edit"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditModal(item);
                        }}
                        aria-label={`Edit ${item.title}`}
                        title="Edit"
                      >
                        <FaEdit />
                      </ActionButton>
                      <ActionButton
                        $variant="delete"
                        onClick={(e) => initiateDelete(e, item)}
                        aria-label={`Delete ${item.title}`}
                        title="Delete"
                      >
                        <FaTrash />
                      </ActionButton>
                    </CardActions>
                  </CardBody>
                </Card>
              );
            })}
          </Grid>
        )}
      </ContentWrapper>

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

      {/* Edit modal */}
      {editModalOpen && currentEditItem && (
        <Modal onClick={closeEditModal}>
          <ModalContent onClick={(e) => e.stopPropagation()}>
            <ModalHeader>
              <h3>Edit {label}</h3>
              <CloseButton onClick={closeEditModal} aria-label="Close"><FaTimes /></CloseButton>
            </ModalHeader>
            <EditForm>
              <PreviewContainer>
                {isImage(currentEditItem.type) ? (
                  <ImagePreview src={currentEditItem.url} alt={currentEditItem.title} />
                ) : (
                  <VideoPreview src={currentEditItem.url} muted controls />
                )}
              </PreviewContainer>
              <FormGroup>
                <FieldLabel htmlFor="edit-title">Title</FieldLabel>
                <Input
                  id="edit-title"
                  type="text"
                  value={editTitle}
                  onChange={handleEditTitleChange}
                  placeholder="Enter new title"
                  autoFocus
                />
              </FormGroup>
              <CategoryField
                id="edit-category"
                label="Category"
                categories={allCategories}
                value={editCategory}
                onChange={setEditCategory}
                onCreate={registerCategory}
                disabled={isSavingEdit}
              />

              <TagsField id="edit-tags" tags={editTags} onChange={setEditTags} disabled={isSavingEdit} />

              {currentEditItem.path.startsWith('courses/') && (
                <DescriptionField
                  id="edit-description"
                  value={editDescription}
                  onChange={setEditDescription}
                  disabled={isSavingEdit}
                  status={editDescStatus}
                />
              )}

              {!isImage(currentEditItem.type) && (
                <ThumbField
                  file={editThumb}
                  onFile={setEditThumb}
                  existingUrl={currentEditItem.thumbnailUrl}
                  removed={editRemoveThumb}
                  onRemoveExisting={() => setEditRemoveThumb(true)}
                  onError={(m) => showToast(m, 'error')}
                  disabled={isSavingEdit}
                />
              )}

              <ButtonGroup>
                <CancelButton onClick={closeEditModal} disabled={isSavingEdit}>Cancel</CancelButton>
                <SaveButton onClick={saveEdit} disabled={isSavingEdit}>
                  {isSavingEdit ? 'Saving...' : 'Save changes'}
                </SaveButton>
              </ButtonGroup>
            </EditForm>
          </ModalContent>
        </Modal>
      )}

      {/* Floating upload button */}
      <Fab type="button" onClick={openUpload} aria-label="Upload media">
        <FaCloudUploadAlt /> <span>Upload</span>
      </Fab>

      {/* Upload modal */}
      {uploadOpen && (
        <Modal onClick={closeUpload}>
          <ModalContent onClick={(e) => e.stopPropagation()}>
            <ModalHeader>
              <h3>Upload media</h3>
              <CloseButton onClick={closeUpload} aria-label="Close" disabled={isUploading}>
                <FaTimes />
              </CloseButton>
            </ModalHeader>
            <EditForm>
              <HiddenInput
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={(e) => {
                  pickFile(e.target.files[0]);
                  e.target.value = '';
                }}
              />

              <Dropzone
                type="button"
                $dragging={isDragging}
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                disabled={isUploading}
              >
                <FaFileUpload size={28} color={isDragging ? C.red : C.gray} />
                <strong>{upFile ? 'Choose a different file' : 'Drag and drop a file here'}</strong>
                <span>or click to browse. Images or videos, up to {MAX_UPLOAD_MB} MB.</span>
              </Dropzone>

              {upFile && (
                <FileChip>
                  {upFile.type.startsWith('image/') ? <FaImage /> : <FaVideo />}
                  <span>{upFile.name}</span>
                  <small>{(upFile.size / 1048576).toFixed(1)} MB</small>
                </FileChip>
              )}

              <FormGroup style={{ marginTop: '1.25rem' }}>
                <FieldLabel htmlFor="up-title">Title</FieldLabel>
                <Input
                  id="up-title"
                  type="text"
                  value={upTitle}
                  onChange={(e) => setUpTitle(e.target.value)}
                  placeholder="Enter a title"
                  disabled={isUploading}
                />
              </FormGroup>

              <FormGroup>
                <FieldLabel htmlFor="up-location">Where should it go?</FieldLabel>
                <SelectField
                  id="up-location"
                  value={upLocation}
                  onChange={(e) => { setUpLocation(e.target.value); setUpCategory(''); }}
                  disabled={isUploading}
                >
                  <option value="main">Main videos</option>
                  <option value="courses">Courses</option>
                </SelectField>
              </FormGroup>

              <CategoryField
                id="up-category"
                label={`Category${upLocation === 'courses' ? '' : ' (optional)'}`}
                categories={allCategories}
                value={upCategory}
                onChange={setUpCategory}
                onCreate={registerCategory}
                disabled={isUploading}
              />

              <TagsField id="up-tags" tags={upTags} onChange={setUpTags} disabled={isUploading} />

              {upLocation === 'courses' && (
                <DescriptionField
                  id="up-description"
                  value={upDescription}
                  onChange={setUpDescription}
                  disabled={isUploading}
                />
              )}

              {upFile && upFile.type.startsWith('video/') && (
                <ThumbField
                  file={upThumb}
                  onFile={setUpThumb}
                  onError={setUpError}
                  disabled={isUploading}
                />
              )}

              {upError && <FieldError role="alert">{upError}</FieldError>}

              {isUploading && (
                <ProgressWrap aria-live="polite">
                  <BarTrack><BarFill /></BarTrack>
                  <small>Uploading, please keep this window open...</small>
                </ProgressWrap>
              )}

              <ButtonGroup>
                <CancelButton onClick={closeUpload} disabled={isUploading}>Cancel</CancelButton>
                <SaveButton onClick={handleUpload} disabled={!upFile || isUploading}>
                  {isUploading ? 'Uploading...' : 'Upload'}
                </SaveButton>
              </ButtonGroup>
            </EditForm>
          </ModalContent>
        </Modal>
      )}

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <Modal onClick={cancelDelete}>
          <ModalContent $narrow role="alertdialog" aria-modal="true" aria-labelledby="delete-title" onClick={(e) => e.stopPropagation()}>
            <ConfirmBody>
              <ConfirmIcon><FaTrash /></ConfirmIcon>
              <h3 id="delete-title">Delete this {label}?</h3>
              <p>
                <strong>{confirmDelete.title}</strong> will be permanently removed
                {confirmDelete.thumbPath ? ' along with its thumbnail' : ''}. This can't be undone.
              </p>
              <ButtonGroup style={{ justifyContent: 'center', marginTop: '1.5rem' }}>
                <CancelButton onClick={cancelDelete} disabled={isDeleting} autoFocus>Cancel</CancelButton>
                <SaveButton onClick={confirmDeleteItem} disabled={isDeleting}>
                  {isDeleting ? 'Deleting...' : 'Yes, delete'}
                </SaveButton>
              </ButtonGroup>
            </ConfirmBody>
          </ModalContent>
        </Modal>
      )}

      {/* Toast notification */}
      {toast.visible && (
        <ToastNotification $type={toast.type} role="status">
          {toast.type === 'error' ? <FaExclamationCircle /> : <FaCheckCircle />}
          {toast.message}
        </ToastNotification>
      )}

      <Footer>
        <p>&copy; {new Date().getFullYear()} Numbros Admin Panel</p>
      </Footer>
    </PageContainer>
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

const toastPop = keyframes`
  from { opacity: 0; transform: translate(-50%, -46%) scale(0.96); }
  to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
`;

const slideBar = keyframes`
  0% { transform: translateX(-100%); }
  100% { transform: translateX(250%); }
`;

/* ---------- Layout ---------- */
const PageContainer = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  color: ${C.white};
  font-family: ${FONT};
  -webkit-font-smoothing: antialiased;
  line-height: 1.5;
  background:
    radial-gradient(900px 420px at 85% -80px, rgba(229, 9, 20, 0.16), transparent 70%),
    radial-gradient(700px 400px at 0% 0%, rgba(64, 97, 231, 0.1), transparent 70%),
    ${C.bg};

  *, *::before, *::after { box-sizing: border-box; }
  button, input, select { font-family: ${FONT}; }
  button:focus-visible, a:focus-visible, select:focus-visible {
    outline: 3px solid ${C.white};
    outline-offset: 2px;
  }
`;

const AdminHeader = styled.header`
  margin-top: 100px;
  padding: 2rem 5% 1.5rem;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1.5rem;
  flex-wrap: wrap;

  @media (max-width: 860px) {
    align-items: flex-start;
    flex-direction: column;
  }
`;

const HeaderText = styled.div`
  h1 {
    margin: 0;
    font-size: clamp(1.8rem, 4vw, 2.6rem);
    font-weight: 900;
    letter-spacing: -0.02em;
    line-height: 1.1;
  }
  p {
    margin: 0.4rem 0 0;
    color: ${C.gray};
    font-size: 1rem;
  }
`;

const AdminActions = styled.div`
  display: flex;
  align-items: center;
  gap: 0.9rem;
  flex-wrap: wrap;

  @media (max-width: 600px) {
    width: 100%;
    flex-direction: column;
    align-items: stretch;
  }
`;

const Segmented = styled.div`
  display: inline-grid;
  grid-template-columns: 1fr 1fr;
  padding: 4px;
  border-radius: 12px;
  background: ${C.surface2};
  border: 1px solid ${C.border};
`;

const SegButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.6rem 1rem;
  border: 0;
  border-radius: 9px;
  font-weight: 600;
  font-size: 0.92rem;
  white-space: nowrap;
  cursor: pointer;
  background: ${(p) => (p.$active ? C.red : 'transparent')};
  color: ${(p) => (p.$active ? C.white : C.gray)};
  transition: background 0.2s ease, color 0.2s ease;

  &:hover {
    color: ${C.white};
    background: ${(p) => (p.$active ? C.red : 'rgba(255, 255, 255, 0.06)')};
  }
`;

const ContentWrapper = styled.main`
  flex: 1;
  padding: 0.5rem 5% 3rem;
`;

/* ---------- Controls ---------- */
const ControlsSection = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.25rem;

  @media (max-width: 768px) {
    flex-direction: column;
    align-items: stretch;
  }
`;

const SearchWrapper = styled.div`
  position: relative;
  width: 100%;
  max-width: 460px;
  display: flex;
  align-items: center;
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

const FilterSection = styled.div`
  display: flex;
  gap: 0.75rem;
  align-items: center;

  @media (max-width: 768px) {
    justify-content: space-between;
  }
`;

const SortByControl = styled.div`
  display: flex;
  align-items: center;
  gap: 0.6rem;

  label {
    font-size: 0.9rem;
    color: ${C.gray};
  }

  select {
    height: 44px;
    padding: 0 2rem 0 0.9rem;
    border: 1px solid ${C.border};
    border-radius: 10px;
    background: ${C.surface2};
    color: ${C.white};
    font-size: 0.92rem;
    cursor: pointer;
    transition: border-color 0.2s ease;

    &:hover { border-color: rgba(255, 255, 255, 0.25); }
    &:focus { outline: none; border-color: ${C.white}; }
    option { background: ${C.surface2}; color: ${C.white}; }
  }
`;

const SortDirectionButton = styled.button`
  height: 44px;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0 1rem;
  border: 1px solid ${C.border};
  border-radius: 10px;
  background: ${C.surface2};
  color: ${C.white};
  font-size: 0.92rem;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease;

  &:hover { background: ${C.surface3}; border-color: rgba(255, 255, 255, 0.25); }
`;

const MediaCount = styled.div`
  font-size: 0.9rem;
  color: ${C.gray};
  margin-bottom: 1.1rem;
`;

/* ---------- Card grid ---------- */
const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
  gap: 1.4rem;
`;

const Card = styled.article`
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 14px;
  background: ${C.surface};
  border: 1px solid ${C.border};
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;

  &:hover {
    transform: translateY(-4px);
    border-color: rgba(229, 9, 20, 0.55);
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.6), 0 0 40px rgba(229, 9, 20, 0.12);
  }
`;

const Thumb = styled.div`
  position: relative;
  aspect-ratio: 16 / 9;
  background: #050505;
  overflow: hidden;
`;

const ThumbImg = styled.img`
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.4s ease;

  ${Card}:hover & { transform: scale(1.05); }
`;

const ThumbVideo = styled.video`
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  pointer-events: none;
`;

const ThumbOverlay = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.65), rgba(0, 0, 0, 0.1) 60%);
  opacity: 0;
  transition: opacity 0.2s ease;

  ${Card}:hover &, &:focus-within { opacity: 1; }

  @media (hover: none) { opacity: 1; background: rgba(0, 0, 0, 0.2); }
`;

const PlayCircle = styled.button`
  width: 54px;
  height: 54px;
  border-radius: 50%;
  border: 2px solid ${C.white};
  background: rgba(0, 0, 0, 0.55);
  color: ${C.white};
  display: flex;
  align-items: center;
  justify-content: center;
  padding-left: 3px;
  cursor: pointer;
  transition: background 0.2s ease, transform 0.2s ease, border-color 0.2s ease;

  &:hover { background: ${C.red}; border-color: ${C.red}; transform: scale(1.08); }
`;

const SizeBadge = styled.span`
  position: absolute;
  top: 10px;
  left: 10px;
  padding: 3px 9px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.7);
  border: 1px solid ${C.border};
  color: ${C.white};
  font-size: 0.75rem;
  font-weight: 600;
  backdrop-filter: blur(4px);
`;

const CardBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.95rem 1rem 1rem;
`;

const CardTitle = styled.h3`
  margin: 0;
  font-size: 1.02rem;
  font-weight: 600;
  color: ${C.white};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const CardMeta = styled.p`
  margin: 0;
  font-size: 0.85rem;
  color: ${C.dim};
`;

const CardActions = styled.div`
  display: flex;
  gap: 0.5rem;
  align-items: center;
  margin-top: 0.8rem;
  min-height: 36px;
`;

const ActionButton = styled.button`
  width: 36px;
  height: 36px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
  background: ${C.surface3};
  color: ${C.gray};

  &:hover {
    color: ${C.white};
    background: ${(p) => (p.$variant === 'delete' ? C.red : p.$variant === 'edit' ? C.blue : '#333')};
  }
`;

/* ---------- Loading / empty / error ---------- */
const SkeletonCard = styled.div`
  padding-bottom: 1rem;
  border-radius: 14px;
  background: ${C.surface};
  border: 1px solid ${C.border};
  overflow: hidden;
`;

const shimmerBg = `
  background: linear-gradient(90deg, #181818 0%, #252525 50%, #181818 100%);
  background-size: 800px 100%;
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
  background: rgba(0, 0, 0, 0.82);
  backdrop-filter: blur(6px);
  animation: ${fadeIn} 0.2s ease-out;
`;

const ModalContent = styled.div`
  width: 100%;
  max-width: ${(p) => (p.$wide ? '960px' : p.$narrow ? '440px' : '560px')};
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
  border-bottom: 1px solid ${C.border};

  h3 {
    margin: 0;
    font-size: 1.1rem;
    font-weight: 700;
    color: ${C.white};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const CloseButton = styled.button`
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: ${C.gray};
  font-size: 1.05rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;

  &:hover { color: ${C.white}; background: rgba(255, 255, 255, 0.1); }
`;

const VideoPlayer = styled.video`
  display: block;
  width: 100%;
  max-height: 78vh;
  background: #000;
`;

const EditForm = styled.div`
  padding: 1.25rem;
`;

const PreviewContainer = styled.div`
  display: flex;
  justify-content: center;
  margin-bottom: 1.25rem;
  border-radius: 10px;
  overflow: hidden;
  background: #050505;
`;

const ImagePreview = styled.img`
  max-width: 100%;
  max-height: 300px;
  object-fit: contain;
`;

const VideoPreview = styled.video`
  max-width: 100%;
  max-height: 300px;
`;

const FormGroup = styled.div`
  margin-bottom: 1.25rem;
`;

const FieldLabel = styled.label`
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 600;
  font-size: 0.9rem;
  color: ${C.gray};
`;

const Input = styled.input`
  width: 100%;
  height: 50px;
  padding: 0 1rem;
  border: 1px solid ${C.border};
  border-radius: 10px;
  background: ${C.surface2};
  color: ${C.white};
  font-size: 1rem;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;

  &:focus {
    outline: none;
    border-color: ${C.white};
    background: ${C.surface3};
    box-shadow: 0 0 0 4px rgba(229, 9, 20, 0.3);
  }
`;

const ButtonGroup = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
`;

const CancelButton = styled.button`
  padding: 0.75rem 1.4rem;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 10px;
  background: transparent;
  color: ${C.white};
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease;

  &:hover { background: rgba(255, 255, 255, 0.08); }
`;

const SaveButton = styled.button`
  padding: 0.75rem 1.4rem;
  border: 0;
  border-radius: 10px;
  background: ${C.red};
  color: ${C.white};
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease, box-shadow 0.2s ease;

  &:hover:not(:disabled) { background: ${C.redHover}; box-shadow: 0 8px 20px rgba(229, 9, 20, 0.35); }
  &:disabled { opacity: 0.6; cursor: not-allowed; }
`;

/* ---------- Upload popup ---------- */
const Fab = styled.button`
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 900;
  height: 56px;
  padding: 0 1.4rem 0 1.15rem;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  border: 0;
  border-radius: 999px;
  background: ${C.red};
  color: ${C.white};
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 12px 30px rgba(229, 9, 20, 0.45);
  transition: background 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;

  svg { font-size: 1.3rem; }

  &:hover {
    background: ${C.redHover};
    transform: translateY(-2px);
    box-shadow: 0 16px 36px rgba(229, 9, 20, 0.55);
  }

  @media (max-width: 480px) {
    right: 16px;
    bottom: 16px;
  }
`;

const HiddenInput = styled.input`
  display: none;
`;

const Dropzone = styled.button`
  width: 100%;
  padding: 1.6rem 1rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  text-align: center;
  color: ${C.white};
  cursor: pointer;
  border-radius: 12px;
  border: 2px dashed ${(p) => (p.$dragging ? C.red : 'rgba(255, 255, 255, 0.2)')};
  background: ${(p) => (p.$dragging ? 'rgba(229, 9, 20, 0.08)' : C.surface2)};
  transition: border-color 0.2s ease, background 0.2s ease;

  span { font-size: 0.85rem; color: ${C.gray}; }
  &:hover:not(:disabled) { border-color: ${C.red}; }
  &:disabled { opacity: 0.6; cursor: not-allowed; }
`;

const FileChip = styled.div`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-top: 0.8rem;
  padding: 0.65rem 0.9rem;
  border-radius: 10px;
  background: ${C.surface3};
  border: 1px solid ${C.border};
  font-size: 0.9rem;

  svg { flex-shrink: 0; color: ${C.red}; }
  span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  small { color: ${C.gray}; }
`;

const SelectField = styled.select`
  width: 100%;
  height: 50px;
  padding: 0 1rem;
  border: 1px solid ${C.border};
  border-radius: 10px;
  background: ${C.surface2};
  color: ${C.white};
  font-size: 1rem;
  cursor: pointer;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:focus {
    outline: none;
    border-color: ${C.white};
    box-shadow: 0 0 0 4px rgba(229, 9, 20, 0.3);
  }
  option { background: ${C.surface2}; color: ${C.white}; }
  &:disabled { opacity: 0.6; cursor: not-allowed; }
`;

const FieldError = styled.div`
  margin-bottom: 1rem;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  border-left: 4px solid ${C.red};
  background: rgba(229, 9, 20, 0.14);
  color: #ffb3b8;
  font-size: 0.92rem;
`;

const ProgressWrap = styled.div`
  margin-bottom: 1rem;

  small { display: block; margin-top: 0.5rem; color: ${C.gray}; }
`;

const BarTrack = styled.div`
  position: relative;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: ${C.surface3};
`;

const BarFill = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  width: 40%;
  border-radius: 999px;
  background: ${C.red};
  animation: ${slideBar} 1.2s ease-in-out infinite;
`;

/* ---------- Category / tags / thumbnail ---------- */
const CategoryRow = styled.div`
  display: flex;
  gap: 0.6rem;
`;

const AddCategoryButton = styled.button`
  flex-shrink: 0;
  width: 50px;
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  border: 1px solid ${(p) => (p.$open ? C.red : C.border)};
  background: ${(p) => (p.$open ? 'rgba(229, 9, 20, 0.14)' : C.surface2)};
  color: ${C.white};
  font-size: 1rem;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease, transform 0.2s ease;

  svg { transition: transform 0.2s ease; transform: rotate(${(p) => (p.$open ? '45deg' : '0deg')}); }
  &:hover:not(:disabled) { border-color: ${C.red}; background: rgba(229, 9, 20, 0.14); }
  &:disabled { opacity: 0.6; cursor: not-allowed; }
`;

const NewCategoryRow = styled.div`
  display: flex;
  gap: 0.6rem;
  margin-top: 0.6rem;
  animation: ${fadeIn} 0.2s ease-out;

  ${SaveButton} { flex-shrink: 0; height: 50px; padding: 0 1.2rem; }
`;

const TagBox = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  min-height: 50px;
  padding: 0.45rem 0.7rem;
  border: 1px solid ${C.border};
  border-radius: 10px;
  background: ${C.surface2};
  cursor: text;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:focus-within {
    border-color: ${C.white};
    box-shadow: 0 0 0 4px rgba(229, 9, 20, 0.3);
  }
`;

const TagChip = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.25rem 0.35rem 0.25rem 0.6rem;
  border-radius: 999px;
  background: ${C.surface3};
  border: 1px solid ${C.border};
  font-size: 0.85rem;
  font-weight: 600;

  > svg { font-size: 0.7rem; color: ${C.red}; }

  button {
    width: 20px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: ${C.gray};
    font-size: 0.65rem;
    cursor: pointer;
  }
  button:hover:not(:disabled) { color: ${C.white}; background: rgba(255, 255, 255, 0.14); }
`;

const TagTextInput = styled.input`
  flex: 1;
  min-width: 140px;
  height: 34px;
  border: 0;
  background: transparent;
  color: ${C.white};
  font-size: 1rem;

  &:focus { outline: none; }
  &::placeholder { color: ${C.dim}; }
`;

const FieldHint = styled.small`
  display: block;
  margin-top: 0.4rem;
  color: ${C.dim};
  font-size: 0.8rem;
`;

const ThumbPicker = styled.div`
  display: flex;
  gap: 1rem;
  align-items: center;
  padding: 0.8rem;
  border: 1px solid ${C.border};
  border-radius: 12px;
  background: ${C.surface2};

  @media (max-width: 480px) { flex-direction: column; align-items: stretch; }
`;

const ThumbBox = styled.div`
  flex-shrink: 0;
  width: 160px;
  aspect-ratio: 16 / 9;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 8px;
  background: #050505;
  border: 1px ${(p) => (p.$has ? 'solid' : 'dashed')} rgba(255, 255, 255, 0.2);
  color: ${C.dim};
  font-size: 1.6rem;

  img { width: 100%; height: 100%; object-fit: cover; }
  @media (max-width: 480px) { width: 100%; }
`;

const ThumbPickerText = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;

  strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  span { font-size: 0.82rem; color: ${C.gray}; }
`;

const ThumbActions = styled.div`
  display: flex;
  gap: 0.5rem;
  margin-top: 0.5rem;
  flex-wrap: wrap;
`;

/* ---------- Reusable form fields ---------- */
const CategoryField = ({ id, label, categories, value, onChange, onCreate, disabled }) => {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');

  const submit = () => {
    const created = onCreate(name);
    if (!created) return;
    onChange(created);
    setName('');
    setAdding(false);
  };

  return (
    <FormGroup>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <CategoryRow>
        <SelectField id={id} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
          <option value="">Select category</option>
          {categories.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </SelectField>
        <AddCategoryButton
          type="button"
          onClick={() => setAdding((v) => !v)}
          disabled={disabled}
          aria-label="Add a new category"
          aria-expanded={adding}
          title="Add your own category"
          $open={adding}
        >
          <FaPlus />
        </AddCategoryButton>
      </CategoryRow>

      {adding && (
        <NewCategoryRow>
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); submit(); }
              if (e.key === 'Escape') { e.stopPropagation(); setAdding(false); setName(''); }
            }}
            placeholder="New category name"
            maxLength={40}
            autoFocus
            aria-label="New category name"
          />
          <SaveButton type="button" onClick={submit} disabled={!name.trim()}>Add</SaveButton>
        </NewCategoryRow>
      )}
    </FormGroup>
  );
};

const TagsField = ({ id, tags, onChange, disabled }) => {
  const [input, setInput] = useState('');

  const commit = (raw) => {
    const parts = raw.split(',').map((t) => t.trim()).filter(Boolean);
    if (!parts.length) return;
    const next = [...tags];
    parts.forEach((t) => {
      if (next.length < MAX_TAGS && !next.some((x) => x.toLowerCase() === t.toLowerCase())) next.push(t);
    });
    onChange(next);
    setInput('');
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commit(input);
    } else if (e.key === 'Backspace' && !input && tags.length) {
      onChange(tags.slice(0, -1));
    }
  };

  return (
    <FormGroup>
      <FieldLabel htmlFor={id}>Tags (optional)</FieldLabel>
      <TagBox onClick={() => document.getElementById(id)?.focus()}>
        {tags.map((tag) => (
          <TagChip key={tag}>
            <FaTag />
            {tag}
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onChange(tags.filter((t) => t !== tag)); }}
              aria-label={`Remove tag ${tag}`}
              disabled={disabled}
            >
              <FaTimes />
            </button>
          </TagChip>
        ))}
        <TagTextInput
          id={id}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => commit(input)}
          placeholder={tags.length ? '' : 'Type a tag, press Enter or comma'}
          disabled={disabled || tags.length >= MAX_TAGS}
        />
      </TagBox>
      <FieldHint>Up to {MAX_TAGS} tags. Press Backspace to remove the last one.</FieldHint>
    </FormGroup>
  );
};

const ThumbField = ({ file, onFile, existingUrl, removed, onRemoveExisting, onError, disabled }) => {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!file) { setPreview(null); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (f) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) return onError('The thumbnail must be an image (JPG, PNG or WebP).');
    if (f.size > MAX_THUMB_MB * 1024 * 1024) return onError(`The thumbnail is over ${MAX_THUMB_MB} MB. Please pick a smaller image.`);
    onError('');
    onFile(f);
  };

  const shown = preview || (!removed && existingUrl) || null;
  const hasCurrent = !!file || (!!existingUrl && !removed);

  return (
    <FormGroup>
      <FieldLabel as="div">Thumbnail (optional)</FieldLabel>
      <HiddenInput
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={(e) => { pick(e.target.files[0]); e.target.value = ''; }}
      />
      <ThumbPicker>
        <ThumbBox $has={!!shown}>
          {shown ? <img src={shown} alt="Thumbnail preview" /> : <FaImage />}
        </ThumbBox>
        <ThumbPickerText>
          <strong>{file ? file.name : existingUrl && !removed ? 'Current thumbnail' : 'Custom thumbnail'}</strong>
          <span>
            {file
              ? `${(file.size / 1048576).toFixed(1)} MB`
              : `16:9 works best. JPG, PNG or WebP, up to ${MAX_THUMB_MB} MB.`}
          </span>
          <ThumbActions>
            <GhostButton type="button" onClick={() => inputRef.current && inputRef.current.click()} disabled={disabled}>
              {hasCurrent ? 'Change' : 'Upload thumbnail'}
            </GhostButton>
            {hasCurrent && (
              <GhostButton
                type="button"
                onClick={() => (file ? onFile(null) : onRemoveExisting && onRemoveExisting())}
                disabled={disabled}
              >
                Remove
              </GhostButton>
            )}
          </ThumbActions>
        </ThumbPickerText>
      </ThumbPicker>
    </FormGroup>
  );
};

const DescriptionField = ({ id, value, onChange, disabled, status = 'ready' }) => {
  const steps = value.split('\n').map((l) => l.trim()).filter(Boolean).length;
  const placeholder =
    status === 'loading'
      ? 'Loading the current description...'
      : status === 'error'
        ? 'Could not load the current description. Close and reopen Edit to try again.'
        : 'Hold your hand flat, palm facing out\nMove it in a small circle near your chest\nEnd with your fingers pointing forward';
  return (
    <FormGroup>
      <FieldLabel htmlFor={id}>Description: step by step (optional)</FieldLabel>
      <TextArea
        id={id}
        rows={6}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled || status !== 'ready'}
      />
      <FieldHint>
        One step per line. Learners see them as a numbered list
        {steps > 0 ? ` (${steps} step${steps !== 1 ? 's' : ''})` : ''}.
      </FieldHint>
    </FormGroup>
  );
};

const TextArea = styled.textarea`
  width: 100%;
  min-height: 140px;
  padding: 0.85rem 1rem;
  border: 1px solid ${C.border};
  border-radius: 10px;
  background: ${C.surface2};
  color: ${C.white};
  font-family: ${FONT};
  font-size: 1rem;
  line-height: 1.6;
  resize: vertical;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;

  &::placeholder { color: ${C.dim}; }
  &:focus {
    outline: none;
    border-color: ${C.white};
    background: ${C.surface3};
    box-shadow: 0 0 0 4px rgba(229, 9, 20, 0.3);
  }
  &:disabled { opacity: 0.6; cursor: not-allowed; }
`;

const CardTags = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-top: 0.5rem;
`;

const CategoryPill = styled.span`
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  background: rgba(229, 9, 20, 0.16);
  color: #ff8b92;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: capitalize;
`;

const TagPill = styled.span`
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  background: ${C.surface3};
  color: ${C.gray};
  font-size: 0.75rem;
`;

const ConfirmBody = styled.div`
  padding: 2rem 1.5rem 1.5rem;
  text-align: center;

  h3 { margin: 1rem 0 0.5rem; font-size: 1.3rem; font-weight: 800; }
  p { margin: 0; color: ${C.gray}; font-size: 0.95rem; word-break: break-word; }
  strong { color: ${C.white}; }
`;

const ConfirmIcon = styled.div`
  width: 56px;
  height: 56px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(229, 9, 20, 0.16);
  color: ${C.red};
  font-size: 1.3rem;
`;

/* ---------- Toast + footer ---------- */
const ToastNotification = styled.div`
  position: fixed;
  top: 50%;
  left: 50%;
  z-index: 1200;
  width: max-content;
  min-width: 260px;
  max-width: min(440px, calc(100vw - 32px));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  padding: 2rem 1.75rem;
  border-radius: 16px;
  text-align: center;
  font-weight: 700;
  font-size: 1.1rem;
  word-break: break-word;
  background: linear-gradient(180deg, #121212, #0b0b0b);
  color: ${C.white};
  border: 1px solid ${C.border};
  box-shadow: 0 40px 100px rgba(0, 0, 0, 0.7), 0 0 80px rgba(229, 9, 20, 0.14);
  transform: translate(-50%, -50%);
  pointer-events: none;
  animation: ${toastPop} 0.25s ease-out;

  svg {
    flex-shrink: 0;
    width: 56px;
    height: 56px;
    padding: 14px;
    border-radius: 50%;
    background: ${(p) => (p.$type === 'error' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(229, 9, 20, 0.16)')};
    color: ${(p) => (p.$type === 'error' ? C.white : C.red)};
  }
`;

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

export default AdminMain;