const API_URL = '/api/notes';

// App State
let allNotes = [];
let currentPage = 1;
let limit = 6;
let currentSearch = '';
let activeTag = '';
let activeDate = '';
let totalPages = 1;
let viewMode = localStorage.getItem('notes_view') || 'grid';
let pinnedIds = new Set(JSON.parse(localStorage.getItem('notes_pinned_ids') || '[]'));
let searchTimer = null;

// Pending 5s undoable deletes
const pendingDeletes = new Map();

// Command Palette state
let paletteItems = [];
let paletteIndex = 0;

// Alarm / Reminder state
let activeAlarmNote = null;
let alarmChimeTimer = null;
let audioCtx = null;
const triggeredAlarmIds = new Set();

// Media & Voice Recorder state
let currentAttachments = [];
let unsavedUploadedUrls = new Set();
let currentlyPlayingAudio = null;
let mediaRecorder = null;
let mediaStream = null;
let recordedChunks = [];
let recordInterval = null;
let recordSeconds = 0;
let recordWaveformRaf = null;
let recordAnalyser = null;
let recordAudioCtx = null;
let pendingVoiceBlob = null;
let pendingVoiceExt = 'webm';
let pendingVoiceDuration = 0;
let pendingVoicePreviewUrl = null;

// DOM Elements
const greetingText = document.getElementById('greetingText');
const todayDate = document.getElementById('todayDate');
const searchInput = document.getElementById('searchInput');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const tagsList = document.getElementById('tagsList');
const clearTagBtn = document.getElementById('clearTagBtn');
const clearDateBtn = document.getElementById('clearDateBtn');
const heatmapPeriodLabel = document.getElementById('heatmapPeriodLabel');
const activeTagIndicator = document.getElementById('activeTagIndicator');
const activeDateIndicator = document.getElementById('activeDateIndicator');
const activityHeatmap = document.getElementById('activityHeatmap');
const heatmapTooltip = document.getElementById('heatmapTooltip');

const pinnedSection = document.getElementById('pinnedSection');
const pinnedList = document.getElementById('pinnedList');
const notesSectionLabel = document.getElementById('notesSectionLabel');
const notesList = document.getElementById('notesList');

const totalCountBadge = document.getElementById('totalCountBadge');
const showingRange = document.getElementById('showingRange');
const limitSelect = document.getElementById('limitSelect');
const gridViewBtn = document.getElementById('gridViewBtn');
const listViewBtn = document.getElementById('listViewBtn');
const pagination = document.getElementById('pagination');
const prevPageBtn = document.getElementById('prevPageBtn');
const nextPageBtn = document.getElementById('nextPageBtn');
const pageInfo = document.getElementById('pageInfo');

const themeToggleBtn = document.getElementById('themeToggleBtn');
const themeIcon = document.getElementById('themeIcon');
const newNoteBtn = document.getElementById('newNoteBtn');
const askNotesBtn = document.getElementById('askNotesBtn');
const cmdPaletteBtn = document.getElementById('cmdPaletteBtn');

// Full-Screen Editor
const noteModal = document.getElementById('noteModal');
const modalTitle = document.getElementById('modalTitle');
const noteForm = document.getElementById('noteForm');
const noteIdInput = document.getElementById('noteId');
const titleInput = document.getElementById('title');
const contentInput = document.getElementById('content');
const reminderInput = document.getElementById('reminderInput');
const clearReminderBtn = document.getElementById('clearReminderBtn');
const titleCounter = document.getElementById('titleCounter');
const contentStats = document.getElementById('contentStats');
const submitBtn = document.getElementById('submitBtn');
const closeNoteModalBtn = document.getElementById('closeNoteModalBtn');
const editorDeleteBtn = document.getElementById('editorDeleteBtn');
const editorTimestamps = document.getElementById('editorTimestamps');
const editorCanvas = document.getElementById('editorCanvas');
const mediaFileInput = document.getElementById('mediaFileInput');
const attachMediaBtn = document.getElementById('attachMediaBtn');
const micRecordBtn = document.getElementById('micRecordBtn');
const uploadProgressWrap = document.getElementById('uploadProgressWrap');
const uploadProgressBar = document.getElementById('uploadProgressBar');
const uploadProgressText = document.getElementById('uploadProgressText');
const editorMediaGallery = document.getElementById('editorMediaGallery');

// Voice Recorder DOM
const voiceRecorderBar = document.getElementById('voiceRecorderBar');
const recDot = document.getElementById('recDot');
const recordTimer = document.getElementById('recordTimer');
const voiceWaveform = document.getElementById('voiceWaveform');
const recorderLiveActions = document.getElementById('recorderLiveActions');
const pauseRecordBtn = document.getElementById('pauseRecordBtn');
const stopRecordBtn = document.getElementById('stopRecordBtn');
const discardRecordBtn = document.getElementById('discardRecordBtn');
const recorderPreviewActions = document.getElementById('recorderPreviewActions');
const recorderPreviewPlayer = document.getElementById('recorderPreviewPlayer');
const attachRecordingBtn = document.getElementById('attachRecordingBtn');
const discardPreviewBtn = document.getElementById('discardPreviewBtn');

// Media Lightbox DOM
const mediaLightbox = document.getElementById('mediaLightbox');
const closeLightboxBtn = document.getElementById('closeLightboxBtn');
const lightboxContent = document.getElementById('lightboxContent');

// Command Palette
const commandPalette = document.getElementById('commandPalette');
const paletteInput = document.getElementById('paletteInput');
const paletteResults = document.getElementById('paletteResults');

// Ask Your Notes Panel
const askPanel = document.getElementById('askPanel');
const closeAskPanelBtn = document.getElementById('closeAskPanelBtn');
const clearAskChatBtn = document.getElementById('clearAskChatBtn');
const askMessages = document.getElementById('askMessages');
const askEmptyState = document.getElementById('askEmptyState');
const askSuggestions = document.getElementById('askSuggestions');
const askForm = document.getElementById('askForm');
const askInput = document.getElementById('askInput');
const askCharCount = document.getElementById('askCharCount');
const askSubmitBtn = document.getElementById('askSubmitBtn');

let isAsking = false;

const ASK_SUGGESTED_QUESTIONS = [
  'What reminders do I have coming up?',
  'Summarize my notes from this week',
  'What did I write about today?',
  'List any action items or tasks in my notes',
];

// Alarm Modal
const alarmModal = document.getElementById('alarmModal');
const alarmTitle = document.getElementById('alarmTitle');
const alarmPreview = document.getElementById('alarmPreview');
const alarmTimeLabel = document.getElementById('alarmTimeLabel');
const snoozeAlarmBtn = document.getElementById('snoozeAlarmBtn');
const dismissAlarmBtn = document.getElementById('dismissAlarmBtn');

const toastContainer = document.getElementById('toastContainer');

const PIN_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
const EDIT_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
const DELETE_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`;

// --- Greeting & Date ---
function updateGreeting() {
  const now = new Date();
  const hour = now.getHours();
  if (hour < 12) greetingText.textContent = 'Good morning.';
  else if (hour < 17) greetingText.textContent = 'Good afternoon.';
  else greetingText.textContent = 'Good evening.';

  todayDate.textContent = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

// --- Theme Setup (Dark by default) ---
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('notes_theme', theme);
  themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
}

applyTheme(localStorage.getItem('notes_theme') || 'dark');

function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  applyTheme(next);
}

themeToggleBtn.addEventListener('click', toggleTheme);

// --- View Mode (Masonry Grid / Compact List) ---
function applyViewMode(mode) {
  viewMode = mode;
  localStorage.setItem('notes_view', mode);
  const cls = mode === 'list' ? 'notes-list-view' : 'notes-masonry';
  pinnedList.className = cls;
  notesList.className = cls;
  gridViewBtn.classList.toggle('active', mode === 'grid');
  listViewBtn.classList.toggle('active', mode === 'list');
}

applyViewMode(viewMode);
gridViewBtn.addEventListener('click', () => {
  applyViewMode('grid');
  renderView();
});
listViewBtn.addEventListener('click', () => {
  applyViewMode('list');
  renderView();
});

// --- Toast Notifications ---
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// --- API Request Wrapper ---
async function apiFetch(method, url, body = null) {
  const options = { method, headers: {} };
  if (body) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const res = await fetch(url, options);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = { success: false, message: `Server returned HTTP ${res.status}`, data: null };
  }
  return { res, data };
}

// --- Date Helpers ---
function formatCardDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatReminderTime(iso) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatExactDate(iso) {
  return new Date(iso).toLocaleString();
}

function toDatetimeLocalValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

function formatDuration(sec) {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}
function toLocalDayKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// --- Load ALL Notes ---
async function loadAllNotes() {
  try {
    const collected = [];
    let page = 1;
    let pages = 1;

    do {
      const { data: result } = await apiFetch('GET', `${API_URL}?page=${page}&limit=100`);
      if (!result.success) {
        showToast(result.message || 'Failed to load notes', 'error');
        return;
      }
      collected.push(...result.data.notes);
      pages = result.data.totalPages || 1;
      page += 1;
    } while (page <= pages);

    allNotes = collected;
    renderAll();
    checkDueReminders();
  } catch {
    showToast('Could not connect to server', 'error');
  }
}

function getVisibleSourceNotes() {
  return allNotes.filter((n) => !pendingDeletes.has(n._id));
}

// --- Hashtags ---
function extractTags(content) {
  const matches = content.match(/#([a-zA-Z0-9_-]+)/g) || [];
  return [...new Set(matches.map((t) => t.slice(1).toLowerCase()))];
}

function renderTags(notes) {
  const counts = new Map();
  notes.forEach((note) => {
    extractTags(note.content).forEach((tag) => {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    });
  });

  clearTagBtn.classList.toggle('hidden', !activeTag);
  if (activeTag) {
    activeTagIndicator.textContent = `#${activeTag}`;
    activeTagIndicator.classList.remove('hidden');
  } else {
    activeTagIndicator.classList.add('hidden');
  }

  tagsList.innerHTML = '';
  if (counts.size === 0) {
    const empty = document.createElement('span');
    empty.className = 'muted-empty';
    empty.textContent = 'No #tags yet';
    tagsList.appendChild(empty);
    return;
  }

  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  sorted.forEach(([tag, count]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tag-chip${activeTag === tag ? ' active' : ''}`;
    const tagLabel = document.createElement('span');
    tagLabel.textContent = `#${tag}`;
    const tagCount = document.createElement('span');
    tagCount.className = 'tag-count';
    tagCount.textContent = count;
    btn.append(tagLabel, tagCount);
    btn.addEventListener('click', () => {
      activeTag = activeTag === tag ? '' : tag;
      currentPage = 1;
      renderAll();
    });
    tagsList.appendChild(btn);
  });
}

clearTagBtn.addEventListener('click', () => {
  activeTag = '';
  currentPage = 1;
  renderAll();
});

// --- 12-Week Heatmap with Glass Tooltip & Day Click Filter ---
function showHeatmapTooltip(cell, text) {
  const rect = cell.getBoundingClientRect();
  heatmapTooltip.textContent = text;
  heatmapTooltip.style.left = `${rect.left + rect.width / 2}px`;
  heatmapTooltip.style.top = `${rect.top - 8}px`;
  heatmapTooltip.classList.remove('hidden');
}

function hideHeatmapTooltip() {
  heatmapTooltip.classList.add('hidden');
}

function renderHeatmap(notes) {
  const countsByDay = new Map();
  notes.forEach((note) => {
    const key = toLocalDayKey(new Date(note.createdAt));
    countsByDay.set(key, (countsByDay.get(key) || 0) + 1);
  });

  clearDateBtn.classList.toggle('hidden', !activeDate);
  heatmapPeriodLabel.classList.toggle('hidden', Boolean(activeDate));

  if (activeDate) {
    const [y, m, d] = activeDate.split('-').map(Number);
    const label = new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    activeDateIndicator.textContent = label;
    activeDateIndicator.classList.remove('hidden');
  } else {
    activeDateIndicator.classList.add('hidden');
  }

  activityHeatmap.innerHTML = '';
  const totalDays = 84;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let offset = totalDays - 1; offset >= 0; offset -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const key = toLocalDayKey(d);
    const count = countsByDay.get(key) || 0;

    const cell = document.createElement('button');
    cell.type = 'button';
    let level = '';
    if (count === 1) level = 'level-1';
    else if (count === 2) level = 'level-2';
    else if (count >= 3) level = 'level-3';

    cell.className = `heat-cell ${level}${activeDate === key ? ' selected' : ''}`.trim();
    const shortDate = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const tooltipText = `${count} ${count === 1 ? 'note' : 'notes'} · ${shortDate}`;
    cell.setAttribute('aria-label', tooltipText);

    cell.addEventListener('mouseenter', () => showHeatmapTooltip(cell, tooltipText));
    cell.addEventListener('focus', () => showHeatmapTooltip(cell, tooltipText));
    cell.addEventListener('mouseleave', hideHeatmapTooltip);
    cell.addEventListener('blur', hideHeatmapTooltip);
    cell.addEventListener('click', () => {
      activeDate = activeDate === key ? '' : key;
      currentPage = 1;
      renderAll();
    });

    activityHeatmap.appendChild(cell);
  }
}

clearDateBtn.addEventListener('click', () => {
  activeDate = '';
  currentPage = 1;
  renderAll();
});

// --- Pinning ---
function savePins() {
  localStorage.setItem('notes_pinned_ids', JSON.stringify([...pinnedIds]));
}

function togglePin(noteId) {
  if (pinnedIds.has(noteId)) pinnedIds.delete(noteId);
  else pinnedIds.add(noteId);
  savePins();
  renderView();
}

// --- Build Single Note Card ---
function createNoteCard(note, index, isFeatured, isPinned) {
  const card = document.createElement('article');
  card.className = isFeatured ? 'note-card featured' : 'note-card';
  card.style.setProperty('--i', index);
  card.tabIndex = 0;

  card.addEventListener('click', () => openNoteModal(note));
  card.addEventListener('keydown', (e) => {
    if (e.target === card && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      openNoteModal(note);
    }
  });

  const top = document.createElement('div');
  top.className = 'note-card-top';

  const titleEl = document.createElement('h3');
  titleEl.className = 'note-title';
  titleEl.textContent = note.title;

  const actions = document.createElement('div');
  actions.className = `note-actions${isPinned ? ' has-pinned' : ''}`;

  const pinBtn = document.createElement('button');
  pinBtn.type = 'button';
  pinBtn.className = `icon-action-btn${isPinned ? ' pinned' : ''}`;
  pinBtn.title = isPinned ? 'Unpin note' : 'Pin note';
  pinBtn.setAttribute('aria-label', isPinned ? `Unpin ${note.title}` : `Pin ${note.title}`);
  pinBtn.innerHTML = PIN_ICON_SVG;
  pinBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePin(note._id);
  });

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'icon-action-btn';
  editBtn.title = 'Edit note';
  editBtn.setAttribute('aria-label', `Edit ${note.title}`);
  editBtn.innerHTML = EDIT_ICON_SVG;
  editBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openNoteModal(note);
  });

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'icon-action-btn delete';
  delBtn.title = 'Delete note';
  delBtn.setAttribute('aria-label', `Delete ${note.title}`);
  delBtn.innerHTML = DELETE_ICON_SVG;
  delBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    scheduleDelete(note);
  });

  actions.append(pinBtn, editBtn, delBtn);
  top.append(titleEl, actions);

  const contentEl = document.createElement('p');
  contentEl.className = 'note-content';
  contentEl.textContent = note.content;

  card.append(top);

  const attachments = Array.isArray(note.attachments) ? note.attachments : [];
  const visualCover = attachments.find((a) => a.type === 'image' || a.type === 'video');
  if (visualCover) {
    const coverWrap = document.createElement('div');
    coverWrap.className = 'card-cover';
    if (visualCover.type === 'image') {
      const img = document.createElement('img');
      img.src = visualCover.url;
      img.alt = visualCover.name;
      img.loading = 'lazy';
      coverWrap.appendChild(img);
    } else {
      const vid = document.createElement('video');
      vid.src = visualCover.url;
      vid.muted = true;
      vid.preload = 'metadata';
      vid.playsInline = true;
      coverWrap.appendChild(vid);
    }
    if (attachments.length > 1) {
      const more = document.createElement('span');
      more.className = 'cover-more-badge';
      more.textContent = `+${attachments.length - 1}`;
      coverWrap.appendChild(more);
    }
    card.appendChild(coverWrap);
  }

  card.appendChild(contentEl);

  const audioClip = attachments.find((a) => a.type === 'audio');
  if (note.reminderAt || audioClip) {
    const footer = document.createElement('div');
    footer.className = 'note-footer';

    if (audioClip) {
      const audioSpan = document.createElement('span');
      audioSpan.className = 'audio-pill';
      audioSpan.textContent = `🎙 ${audioClip.duration ? formatDuration(audioClip.duration) : 'Audio'}`;
      footer.appendChild(audioSpan);
    }

    if (note.reminderAt) {
      const bellSpan = document.createElement('span');
      bellSpan.className = 'reminder-pill';
      bellSpan.textContent = `🔔 ${formatReminderTime(note.reminderAt)}`;
      footer.appendChild(bellSpan);
    }
    card.appendChild(footer);
  }

  return card;
}

// --- Render Main View ---
function renderAll() {
  const source = getVisibleSourceNotes();
  renderTags(source);
  renderHeatmap(source);
  renderView();
}

function renderView() {
  const source = getVisibleSourceNotes();
  const q = currentSearch.toLowerCase();

  const filtered = source.filter((note) => {
    const matchesSearch =
      !q ||
      note.title.toLowerCase().includes(q) ||
      note.content.toLowerCase().includes(q);
    const matchesTag =
      !activeTag || extractTags(note.content).includes(activeTag);
    const matchesDate =
      !activeDate || toLocalDayKey(new Date(note.createdAt)) === activeDate;
    return matchesSearch && matchesTag && matchesDate;
  });

  const pinned = filtered.filter((n) => pinnedIds.has(n._id));
  const regular = filtered.filter((n) => !pinnedIds.has(n._id));

  totalPages = Math.max(1, Math.ceil(regular.length / limit));
  if (currentPage > totalPages) currentPage = totalPages;

  const startIdx = (currentPage - 1) * limit;
  const pageNotes = regular.slice(startIdx, startIdx + limit);

  const totalVisible = filtered.length;
  totalCountBadge.textContent = totalVisible;
  const shownCount = pinned.length + pageNotes.length;
  showingRange.textContent = totalVisible === 0 ? '0' : `${shownCount} of ${totalVisible}`;

  pinnedList.innerHTML = '';
  if (pinned.length > 0) {
    pinnedSection.classList.remove('hidden');
    pinned.forEach((note, idx) => {
      pinnedList.appendChild(createNoteCard(note, idx, false, true));
    });
  } else {
    pinnedSection.classList.add('hidden');
  }

  notesList.innerHTML = '';
  notesSectionLabel.classList.toggle('hidden', pinned.length === 0 || pageNotes.length === 0);

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';

    const heading = document.createElement('h3');
    heading.textContent = currentSearch || activeTag || activeDate ? 'No entries found' : 'A quiet page awaits';

    const sub = document.createElement('p');
    if (activeDate) sub.textContent = `No notes created on ${activeDate}.`;
    else if (activeTag) sub.textContent = `No notes tagged with #${activeTag}.`;
    else if (currentSearch) sub.textContent = `Nothing in your journal matched "${currentSearch}".`;
    else sub.textContent = 'Begin your personal journal with your first note.';

    empty.append(heading, sub);

    if (!currentSearch && !activeTag && !activeDate) {
      const cta = document.createElement('button');
      cta.type = 'button';
      cta.className = 'btn btn-primary';
      cta.textContent = '+ Write first note';
      cta.addEventListener('click', () => openNoteModal());
      empty.appendChild(cta);
    }

    notesList.appendChild(empty);
  } else {
    pageNotes.forEach((note, idx) => {
      const isFeatured =
        idx === 0 &&
        currentPage === 1 &&
        !currentSearch &&
        !activeTag &&
        !activeDate &&
        pinned.length === 0 &&
        viewMode === 'grid';
      notesList.appendChild(createNoteCard(note, idx, isFeatured, false));
    });

    const writeCard = document.createElement('button');
    writeCard.type = 'button';
    writeCard.className = 'write-new-card';
    writeCard.innerHTML = `<span class="serif-label">Write something new</span><span class="hint-label">Click to open distraction-free editor</span>`;
    writeCard.addEventListener('click', () => openNoteModal());
    notesList.appendChild(writeCard);
  }

  updatePagination();
}

function updatePagination() {
  pagination.classList.toggle('hidden', totalPages <= 1);
  pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;
  prevPageBtn.disabled = currentPage <= 1;
  nextPageBtn.disabled = currentPage >= totalPages;
}

// --- Custom Audio Player (one clip at a time, no autoplay) ---
function createCustomAudioPlayer(src, knownDuration = null) {
  const audio = new Audio(src);
  audio.preload = 'metadata';

  const wrap = document.createElement('div');
  wrap.className = 'custom-audio-player';

  const playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className = 'audio-play-btn';
  playBtn.textContent = '▶';
  playBtn.setAttribute('aria-label', 'Play audio');

  const seek = document.createElement('input');
  seek.type = 'range';
  seek.className = 'audio-seek';
  seek.min = 0;
  seek.max = 100;
  seek.value = 0;

  const timeLabel = document.createElement('span');
  timeLabel.className = 'audio-time';
  const initialDur = knownDuration ? formatDuration(knownDuration) : '0:00';
  timeLabel.textContent = `0:00 / ${initialDur}`;

  const getDur = () => (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : knownDuration || 0);

  audio.addEventListener('loadedmetadata', () => {
    timeLabel.textContent = `${formatDuration(audio.currentTime)} / ${formatDuration(getDur())}`;
  });

  audio.addEventListener('timeupdate', () => {
    const dur = getDur();
    if (dur > 0) seek.value = String((audio.currentTime / dur) * 100);
    timeLabel.textContent = `${formatDuration(audio.currentTime)} / ${formatDuration(dur)}`;
  });

  audio.addEventListener('ended', () => {
    playBtn.textContent = '▶';
    seek.value = '0';
    if (currentlyPlayingAudio === audio) currentlyPlayingAudio = null;
  });

  audio.addEventListener('pause', () => {
    playBtn.textContent = '▶';
  });

  playBtn.addEventListener('click', () => {
    if (audio.paused) {
      if (currentlyPlayingAudio && currentlyPlayingAudio !== audio) {
        currentlyPlayingAudio.pause();
      }
      currentlyPlayingAudio = audio;
      audio.play().catch(() => {});
      playBtn.textContent = '❚❚';
    } else {
      audio.pause();
    }
  });

  seek.addEventListener('input', () => {
    const dur = getDur();
    if (dur > 0) audio.currentTime = (Number(seek.value) / 100) * dur;
  });

  wrap.append(playBtn, seek, timeLabel);
  return { element: wrap, audio };
}

// --- Media Lightbox ---
function openLightbox(att) {
  lightboxContent.innerHTML = '';
  if (att.type === 'image') {
    const img = document.createElement('img');
    img.src = att.url;
    img.alt = att.name;
    lightboxContent.appendChild(img);
  } else if (att.type === 'video') {
    const vid = document.createElement('video');
    vid.src = att.url;
    vid.controls = true;
    vid.playsInline = true;
    lightboxContent.appendChild(vid);
  }
  mediaLightbox.classList.remove('hidden');
}

function closeLightbox() {
  mediaLightbox.classList.add('hidden');
  lightboxContent.innerHTML = '';
}

closeLightboxBtn.addEventListener('click', closeLightbox);
mediaLightbox.addEventListener('click', (e) => {
  if (e.target === mediaLightbox) closeLightbox();
});

// --- Editor Media Gallery ---
function renderEditorMedia() {
  editorMediaGallery.innerHTML = '';
  editorMediaGallery.classList.toggle('hidden', currentAttachments.length === 0);

  currentAttachments.forEach((att, idx) => {
    const item = document.createElement('div');
    item.className = att.type === 'audio' ? 'media-item audio-item' : 'media-item';

    if (att.type === 'image') {
      const img = document.createElement('img');
      img.src = att.url;
      img.alt = att.name;
      img.className = 'media-thumb';
      img.addEventListener('click', () => openLightbox(att));
      item.appendChild(img);
    } else if (att.type === 'video') {
      const vid = document.createElement('video');
      vid.src = att.url;
      vid.controls = true;
      vid.preload = 'metadata';
      vid.playsInline = true;
      vid.className = 'media-video';
      item.appendChild(vid);

      const expandBtn = document.createElement('button');
      expandBtn.type = 'button';
      expandBtn.className = 'media-expand-btn';
      expandBtn.textContent = 'Full screen';
      expandBtn.addEventListener('click', () => openLightbox(att));
      item.appendChild(expandBtn);
    } else if (att.type === 'audio') {
      const { element } = createCustomAudioPlayer(att.url, att.duration);
      item.appendChild(element);
    }

    const footer = document.createElement('div');
    footer.className = 'media-item-footer';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'media-name';
    nameSpan.textContent = att.name;

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'media-remove-btn';
    removeBtn.textContent = 'Remove';
    removeBtn.addEventListener('click', async () => {
      currentAttachments.splice(idx, 1);
      if (unsavedUploadedUrls.has(att.url)) {
        unsavedUploadedUrls.delete(att.url);
        const filename = att.url.split('/').pop();
        fetch(`${API_URL}/upload/${encodeURIComponent(filename)}`, { method: 'DELETE' }).catch(() => {});
      }
      renderEditorMedia();
    });

    footer.append(nameSpan, removeBtn);
    item.appendChild(footer);
    editorMediaGallery.appendChild(item);
  });
}

// --- Client-side Validation & Upload with Progress Bar ---
function validateClientFile(file) {
  const name = file.name || 'file';
  const ext = name.includes('.') ? `.${name.split('.').pop().toLowerCase()}` : '';
  const mime = (file.type || '').toLowerCase();

  const isImg = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) || mime.startsWith('image/');
  const isAud = ['.mp3', '.wav', '.m4a', '.ogg'].includes(ext) || mime.startsWith('audio/');
  const isVid = ['.mp4', '.webm'].includes(ext) || mime.startsWith('video/');

  if (isImg) {
    if (file.size > 5 * 1024 * 1024) return `"${name}" exceeds the 5 MB image limit`;
    return null;
  }
  if (isAud) {
    if (file.size > 20 * 1024 * 1024) return `"${name}" exceeds the 20 MB audio limit`;
    return null;
  }
  if (isVid) {
    if (file.size > 50 * 1024 * 1024) return `"${name}" exceeds the 50 MB video limit`;
    return null;
  }
  return `Unsupported file type: "${name}"`;
}

function measureAudioDuration(url) {
  return new Promise((resolve) => {
    const a = new Audio(url);
    a.preload = 'metadata';
    a.addEventListener('loadedmetadata', () => {
      resolve(Number.isFinite(a.duration) ? Math.round(a.duration) : null);
    });
    a.addEventListener('error', () => resolve(null));
  });
}

function uploadFilesWithProgress(fileList, durationOverrides = []) {
  const files = Array.from(fileList);
  if (files.length === 0) return;

  for (const f of files) {
    const err = validateClientFile(f);
    if (err) {
      showToast(err, 'error');
      return;
    }
  }

  const formData = new FormData();
  files.forEach((f) => formData.append('files', f));

  uploadProgressWrap.classList.remove('hidden');
  uploadProgressBar.style.width = '0%';
  uploadProgressText.textContent = 'Uploading 0%';

  const xhr = new XMLHttpRequest();
  xhr.open('POST', `${API_URL}/upload`);

  xhr.upload.onprogress = (e) => {
    if (e.lengthComputable) {
      const pct = Math.round((e.loaded / e.total) * 100);
      uploadProgressBar.style.width = `${pct}%`;
      uploadProgressText.textContent = `Uploading ${pct}%`;
    }
  };

  xhr.onload = async () => {
    uploadProgressWrap.classList.add('hidden');
    try {
      const res = JSON.parse(xhr.responseText);
      if (xhr.status >= 400 || !res.success) {
        showToast(res.message || 'Upload failed', 'error');
        return;
      }

      const uploaded = res.data || [];
      for (let i = 0; i < uploaded.length; i += 1) {
        const item = uploaded[i];
        if (item.type === 'audio') {
          item.duration = durationOverrides[i] || (await measureAudioDuration(item.url));
        }
        unsavedUploadedUrls.add(item.url);
        currentAttachments.push(item);
      }
      renderEditorMedia();
      showToast('Media attached');
    } catch {
      showToast('Upload failed', 'error');
    }
  };

  xhr.onerror = () => {
    uploadProgressWrap.classList.add('hidden');
    showToast('Network error during upload', 'error');
  };

  xhr.send(formData);
}

attachMediaBtn.addEventListener('click', () => mediaFileInput.click());
mediaFileInput.addEventListener('change', () => {
  if (mediaFileInput.files.length > 0) {
    uploadFilesWithProgress(mediaFileInput.files);
    mediaFileInput.value = '';
  }
});

// Drag-and-Drop onto Editor
editorCanvas.addEventListener('dragover', (e) => {
  e.preventDefault();
  editorCanvas.classList.add('drag-over');
});

editorCanvas.addEventListener('dragleave', () => {
  editorCanvas.classList.remove('drag-over');
});

editorCanvas.addEventListener('drop', (e) => {
  e.preventDefault();
  editorCanvas.classList.remove('drag-over');
  if (e.dataTransfer?.files?.length) {
    uploadFilesWithProgress(e.dataTransfer.files);
  }
});

// Paste Images from Clipboard when Editor is open
document.addEventListener('paste', (e) => {
  if (noteModal.classList.contains('hidden')) return;
  const items = e.clipboardData?.items;
  if (!items) return;
  const imageFiles = [];
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      const f = item.getAsFile();
      if (f) {
        const ext = f.type.split('/')[1] || 'png';
        imageFiles.push(new File([f], `pasted-${Date.now()}.${ext}`, { type: f.type }));
      }
    }
  }
  if (imageFiles.length > 0) {
    uploadFilesWithProgress(imageFiles);
  }
});

// --- MediaRecorder Voice Note ---
function stopMicStream() {
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
    mediaStream = null;
  }
  if (recordWaveformRaf) {
    cancelAnimationFrame(recordWaveformRaf);
    recordWaveformRaf = null;
  }
  if (recordAudioCtx) {
    recordAudioCtx.close().catch(() => {});
    recordAudioCtx = null;
    recordAnalyser = null;
  }
  if (recordInterval) {
    clearInterval(recordInterval);
    recordInterval = null;
  }
}

function drawWaveform() {
  if (!recordAnalyser) return;
  const ctx = voiceWaveform.getContext('2d');
  const data = new Uint8Array(recordAnalyser.frequencyBinCount);
  const w = voiceWaveform.width;
  const h = voiceWaveform.height;

  const renderFrame = () => {
    if (!recordAnalyser) return;
    recordAnalyser.getByteFrequencyData(data);
    ctx.clearRect(0, 0, w, h);

    const bars = 24;
    const step = Math.max(1, Math.floor(data.length / bars));
    const barW = Math.floor(w / bars) - 2;
    ctx.fillStyle = '#D9A05B';

    for (let i = 0; i < bars; i += 1) {
      const val = data[i * step] / 255;
      const barH = Math.max(4, Math.round(val * (h - 4)));
      const x = i * (barW + 2);
      const y = Math.round((h - barH) / 2);
      ctx.fillRect(x, y, barW, barH);
    }
    recordWaveformRaf = requestAnimationFrame(renderFrame);
  };
  renderFrame();
}

function resetVoiceRecorderUI() {
  stopMicStream();
  mediaRecorder = null;
  recordedChunks = [];
  pendingVoiceBlob = null;
  if (pendingVoicePreviewUrl) {
    URL.revokeObjectURL(pendingVoicePreviewUrl);
    pendingVoicePreviewUrl = null;
  }
  recordSeconds = 0;
  recordTimer.textContent = '00:00';
  recDot.classList.remove('paused');
  pauseRecordBtn.textContent = 'Pause';
  recorderLiveActions.classList.remove('hidden');
  recorderPreviewActions.classList.add('hidden');
  recorderPreviewPlayer.innerHTML = '';
  voiceRecorderBar.classList.add('hidden');
}

function pickSupportedAudioFormat() {
  const candidates = [
    { mime: 'audio/webm;codecs=opus', ext: 'webm' },
    { mime: 'audio/webm', ext: 'webm' },
    { mime: 'audio/ogg;codecs=opus', ext: 'ogg' },
    { mime: 'audio/mp4', ext: 'm4a' },
  ];
  for (const c of candidates) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(c.mime)) return c;
  }
  return { mime: '', ext: 'webm' };
}

micRecordBtn.addEventListener('click', async () => {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    showToast('Voice recording is not supported in this browser', 'error');
    return;
  }

  if (!voiceRecorderBar.classList.contains('hidden')) return;

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    showToast('Microphone permission denied. Please allow mic access to record.', 'error');
    return;
  }

  const fmt = pickSupportedAudioFormat();
  pendingVoiceExt = fmt.ext;
  recordedChunks = [];
  recordSeconds = 0;
  recordTimer.textContent = '00:00';

  try {
    mediaRecorder = fmt.mime
      ? new MediaRecorder(mediaStream, { mimeType: fmt.mime })
      : new MediaRecorder(mediaStream);
  } catch {
    stopMicStream();
    showToast('Could not start audio recorder', 'error');
    return;
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (AudioContextClass) {
    recordAudioCtx = new AudioContextClass();
    const source = recordAudioCtx.createMediaStreamSource(mediaStream);
    recordAnalyser = recordAudioCtx.createAnalyser();
    recordAnalyser.fftSize = 64;
    source.connect(recordAnalyser);
    drawWaveform();
  }

  mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) recordedChunks.push(e.data);
  };

  mediaRecorder.onstop = () => {
    stopMicStream();
    if (recordedChunks.length === 0) return;
    pendingVoiceBlob = new Blob(recordedChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
    pendingVoiceDuration = recordSeconds;

    if (pendingVoicePreviewUrl) {
      URL.revokeObjectURL(pendingVoicePreviewUrl);
    }
    pendingVoicePreviewUrl = URL.createObjectURL(pendingVoiceBlob);
    recorderPreviewPlayer.innerHTML = '';
    const { element } = createCustomAudioPlayer(pendingVoicePreviewUrl, pendingVoiceDuration);
    recorderPreviewPlayer.appendChild(element);

    recorderLiveActions.classList.add('hidden');
    recorderPreviewActions.classList.remove('hidden');
  };

  mediaRecorder.start(250);
  voiceRecorderBar.classList.remove('hidden');

  recordInterval = setInterval(() => {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      recordSeconds += 1;
      recordTimer.textContent = formatDuration(recordSeconds).padStart(5, '0');
    }
  }, 1000);
});

pauseRecordBtn.addEventListener('click', () => {
  if (!mediaRecorder) return;
  if (mediaRecorder.state === 'recording') {
    mediaRecorder.pause();
    pauseRecordBtn.textContent = 'Resume';
    recDot.classList.add('paused');
  } else if (mediaRecorder.state === 'paused') {
    mediaRecorder.resume();
    pauseRecordBtn.textContent = 'Pause';
    recDot.classList.remove('paused');
  }
});

stopRecordBtn.addEventListener('click', () => {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }
});

discardRecordBtn.addEventListener('click', () => {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    recordedChunks = [];
    mediaRecorder.onstop = () => stopMicStream();
    mediaRecorder.stop();
  }
  resetVoiceRecorderUI();
});

discardPreviewBtn.addEventListener('click', resetVoiceRecorderUI);

attachRecordingBtn.addEventListener('click', () => {
  if (!pendingVoiceBlob) return;
  const now = new Date();
  const stamp = `${now.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ${now
    .toTimeString()
    .slice(0, 5)
    .replace(':', '-')}`;
  const filename = `Voice Note ${stamp}.${pendingVoiceExt}`;
  const file = new File([pendingVoiceBlob], filename, { type: pendingVoiceBlob.type || 'audio/webm' });
  const dur = pendingVoiceDuration;
  resetVoiceRecorderUI();
  uploadFilesWithProgress([file], [dur]);
});

// --- Full-Screen Editor ---
function updateCounters() {
  titleCounter.textContent = `${titleInput.value.length} / 100`;
  const text = contentInput.value.trim();
  const words = text ? text.split(/\s+/).length : 0;
  contentStats.textContent = `${words} words · ${contentInput.value.length} chars`;
}

function updateReminderClearVisibility() {
  clearReminderBtn.classList.toggle('hidden', !reminderInput.value);
}

function openNoteModal(note = null) {
  resetVoiceRecorderUI();
  unsavedUploadedUrls.clear();
  if (note) {
    noteIdInput.value = note._id;
    titleInput.value = note.title;
    contentInput.value = note.content;
    reminderInput.value = toDatetimeLocalValue(note.reminderAt);
    currentAttachments = Array.isArray(note.attachments) ? note.attachments.map((a) => ({ ...a })) : [];
    modalTitle.textContent = 'Editing entry';
    submitBtn.textContent = 'Save changes';
    editorDeleteBtn.classList.remove('hidden');
    editorTimestamps.textContent = `Created ${formatExactDate(note.createdAt)} · Last updated ${formatExactDate(note.updatedAt)}`;
    editorTimestamps.classList.remove('hidden');
  } else {
    noteForm.reset();
    noteIdInput.value = '';
    reminderInput.value = '';
    currentAttachments = [];
    modalTitle.textContent = 'New entry';
    submitBtn.textContent = 'Save note';
    editorDeleteBtn.classList.add('hidden');
    editorTimestamps.textContent = '';
    editorTimestamps.classList.add('hidden');
  }
  renderEditorMedia();
  updateCounters();
  updateReminderClearVisibility();
  noteModal.classList.remove('hidden');
  titleInput.focus();
}

function closeNoteModal() {
  resetVoiceRecorderUI();
  if (currentlyPlayingAudio) {
    currentlyPlayingAudio.pause();
    currentlyPlayingAudio = null;
  }
  // Clean up any uploaded files that were never saved to a note
  unsavedUploadedUrls.forEach((url) => {
    const filename = url.split('/').pop();
    fetch(`${API_URL}/upload/${encodeURIComponent(filename)}`, { method: 'DELETE' }).catch(() => {});
  });
  unsavedUploadedUrls.clear();
  noteModal.classList.add('hidden');
}

titleInput.addEventListener('input', updateCounters);
contentInput.addEventListener('input', updateCounters);
reminderInput.addEventListener('input', updateReminderClearVisibility);
clearReminderBtn.addEventListener('click', () => {
  reminderInput.value = '';
  updateReminderClearVisibility();
});

newNoteBtn.addEventListener('click', () => openNoteModal());
closeNoteModalBtn.addEventListener('click', closeNoteModal);

editorDeleteBtn.addEventListener('click', () => {
  const id = noteIdInput.value;
  const note = allNotes.find((n) => n._id === id);
  closeNoteModal();
  if (note) scheduleDelete(note);
});

async function saveCurrentNote() {
  const id = noteIdInput.value;
  const reminderVal = reminderInput.value ? new Date(reminderInput.value).toISOString() : null;
  const payload = {
    title: titleInput.value.trim(),
    content: contentInput.value.trim(),
    reminderAt: reminderVal,
    attachments: currentAttachments,
  };

  if (!payload.title || !payload.content) {
    showToast('Title and content are required', 'error');
    return;
  }

  // Ask for browser notification permission ONLY when a reminder is set
  if (reminderVal && 'Notification' in window && Notification.permission === 'default') {
    try {
      await Notification.requestPermission();
    } catch {
      // Ignore permission prompt errors
    }
  }

  try {
    const isEdit = Boolean(id);
    const { data: result } = await apiFetch(
      isEdit ? 'PUT' : 'POST',
      isEdit ? `${API_URL}/${id}` : API_URL,
      payload
    );

    if (!result.success) {
      showToast(result.message || 'Validation failed', 'error');
      return;
    }

    if (id) triggeredAlarmIds.delete(id);
    unsavedUploadedUrls.clear();
    closeNoteModal();
    showToast(result.message);
    if (!isEdit) currentPage = 1;
    await loadAllNotes();
  } catch {
    showToast('Request failed', 'error');
  }
}

noteForm.addEventListener('submit', (e) => {
  e.preventDefault();
  saveCurrentNote();
});

noteForm.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    saveCurrentNote();
  }
});

// --- Web Audio API Chime & Reminder Alarm ---
function playChimeOnce() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const notes = [587.33, 880]; // Warm D5 -> A5 chime
    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.18);
      gain.gain.setValueAtTime(0.001, now + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.18 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.18 + 0.65);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.18);
      osc.stop(now + idx * 0.18 + 0.7);
    });
  } catch {
    // Audio playback may be blocked before user interaction
  }
}

function startRepeatingChime() {
  stopRepeatingChime();
  playChimeOnce();
  alarmChimeTimer = setInterval(playChimeOnce, 3000);
}

function stopRepeatingChime() {
  if (alarmChimeTimer) {
    clearInterval(alarmChimeTimer);
    alarmChimeTimer = null;
  }
}

function triggerAlarm(note) {
  if (activeAlarmNote && activeAlarmNote._id === note._id) return;
  activeAlarmNote = note;
  triggeredAlarmIds.add(note._id);

  alarmTitle.textContent = note.title;
  alarmPreview.textContent = note.content;
  alarmTimeLabel.textContent = `Scheduled for ${formatExactDate(note.reminderAt)}`;
  alarmModal.classList.remove('hidden');

  startRepeatingChime();

  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(`Reminder: ${note.title}`, {
        body: note.content.slice(0, 120),
      });
    } catch {
      // Ignore notification errors
    }
  }
}

function checkDueReminders() {
  if (activeAlarmNote) return;
  const now = Date.now();
  const due = getVisibleSourceNotes().find(
    (n) => n.reminderAt && !triggeredAlarmIds.has(n._id) && new Date(n.reminderAt).getTime() <= now
  );
  if (due) triggerAlarm(due);
}

snoozeAlarmBtn.addEventListener('click', async () => {
  if (!activeAlarmNote) return;
  const note = activeAlarmNote;
  stopRepeatingChime();
  alarmModal.classList.add('hidden');
  activeAlarmNote = null;

  const snoozedAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  try {
    const { res, data: result } = await apiFetch('PUT', `${API_URL}/${note._id}`, {
      title: note.title,
      content: note.content,
      reminderAt: snoozedAt,
    });
    if (!res.ok || !result?.success) {
      showToast(result?.message || 'Failed to snooze reminder', 'error');
      return;
    }
    triggeredAlarmIds.delete(note._id);
    showToast('Snoozed for 10 minutes');
    await loadAllNotes();
  } catch {
    showToast('Failed to snooze reminder', 'error');
  }
});

dismissAlarmBtn.addEventListener('click', async () => {
  if (!activeAlarmNote) return;
  const note = activeAlarmNote;
  stopRepeatingChime();
  alarmModal.classList.add('hidden');
  activeAlarmNote = null;

  try {
    const { res, data: result } = await apiFetch('PUT', `${API_URL}/${note._id}`, {
      title: note.title,
      content: note.content,
      reminderAt: null,
    });
    if (!res.ok || !result?.success) {
      showToast(result?.message || 'Failed to dismiss reminder', 'error');
      return;
    }
    await loadAllNotes();
  } catch {
    showToast('Failed to dismiss reminder', 'error');
  }
});

setInterval(checkDueReminders, 5000);

// --- 5-Second Undo Delete ---
function scheduleDelete(note) {
  if (pendingDeletes.has(note._id)) return;

  const toast = document.createElement('div');
  toast.className = 'toast';

  const msg = document.createElement('span');
  msg.textContent = `Deleted "${note.title}"`;

  const undoBtn = document.createElement('button');
  undoBtn.type = 'button';
  undoBtn.className = 'toast-undo-btn';
  undoBtn.textContent = 'Undo';

  toast.append(msg, undoBtn);
  toastContainer.appendChild(toast);

  const timerId = setTimeout(async () => {
    toast.remove();
    pendingDeletes.delete(note._id);

    try {
      const { data: result } = await apiFetch('DELETE', `${API_URL}/${note._id}`);
      if (!result.success) {
        showToast(result.message || 'Failed to delete note', 'error');
        renderAll();
        return;
      }
      if (pinnedIds.has(note._id)) {
        pinnedIds.delete(note._id);
        savePins();
      }
      allNotes = allNotes.filter((n) => n._id !== note._id);
      if (pinnedIds.delete(note._id)) savePins();
      renderAll();
    } catch {
      showToast('Failed to delete note', 'error');
      renderAll();
    }
  }, 5000);

  pendingDeletes.set(note._id, { note, timerId, toastEl: toast });

  undoBtn.addEventListener('click', () => {
    clearTimeout(timerId);
    pendingDeletes.delete(note._id);
    toast.remove();
    renderAll();
  });

  renderAll();
}

// --- Command Palette (Ctrl+K) ---
function openCommandPalette() {
  paletteInput.value = '';
  paletteIndex = 0;
  renderPaletteItems('');
  commandPalette.classList.remove('hidden');
  paletteInput.focus();
}

function closeCommandPalette() {
  commandPalette.classList.add('hidden');
}

function renderPaletteItems(query) {
  const q = query.trim().toLowerCase();
  const actions = [
    { label: 'Ask your notes', type: 'AI', run: openAskPanel },
    { label: 'New note', type: 'Action', run: () => openNoteModal() },
    { label: 'Toggle Dark / Light theme', type: 'Theme', run: toggleTheme },
    {
      label: viewMode === 'grid' ? 'Switch to List view' : 'Switch to Grid view',
      type: 'View',
      run: () => {
        applyViewMode(viewMode === 'grid' ? 'list' : 'grid');
        renderView();
      },
    },
  ];

  const matchingNotes = getVisibleSourceNotes()
    .filter((n) => !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q))
    .slice(0, 6)
    .map((n) => ({
      label: n.title,
      type: 'Note',
      run: () => openNoteModal(n),
    }));

  const matchingActions = actions.filter((a) => !q || a.label.toLowerCase().includes(q));
  paletteItems = [...matchingNotes, ...matchingActions];
  if (paletteIndex >= paletteItems.length) paletteIndex = 0;

  paletteResults.innerHTML = '';
  if (paletteItems.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'palette-item';
    empty.textContent = 'No matching notes or commands';
    paletteResults.appendChild(empty);
    return;
  }

  paletteItems.forEach((item, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `palette-item${idx === paletteIndex ? ' active' : ''}`;
    const labelSpan = document.createElement('span');
    labelSpan.textContent = item.label;
    const typeSpan = document.createElement('span');
    typeSpan.className = 'palette-item-type';
    typeSpan.textContent = item.type;
    btn.append(labelSpan, typeSpan);
    btn.addEventListener('click', () => {
      closeCommandPalette();
      item.run();
    });
    paletteResults.appendChild(btn);
  });
}

cmdPaletteBtn.addEventListener('click', openCommandPalette);

paletteInput.addEventListener('input', () => {
  paletteIndex = 0;
  renderPaletteItems(paletteInput.value);
});

paletteInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (paletteItems.length > 0) {
      paletteIndex = (paletteIndex + 1) % paletteItems.length;
      renderPaletteItems(paletteInput.value);
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (paletteItems.length > 0) {
      paletteIndex = (paletteIndex - 1 + paletteItems.length) % paletteItems.length;
      renderPaletteItems(paletteInput.value);
    }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const selected = paletteItems[paletteIndex];
    if (selected) {
      closeCommandPalette();
      selected.run();
    }
  } else if (e.key === 'Escape') {
    closeCommandPalette();
  }
});

commandPalette.addEventListener('click', (e) => {
  if (e.target === commandPalette) closeCommandPalette();
});

// --- Search & Pagination ---
searchInput.addEventListener('input', () => {
  clearSearchBtn.classList.toggle('hidden', !searchInput.value);
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    currentSearch = searchInput.value.trim();
    currentPage = 1;
    renderView();
  }, 180);
});

clearSearchBtn.addEventListener('click', () => {
  searchInput.value = '';
  clearSearchBtn.classList.add('hidden');
  currentSearch = '';
  currentPage = 1;
  renderView();
});

limitSelect.addEventListener('change', () => {
  limit = parseInt(limitSelect.value, 10) || 6;
  currentPage = 1;
  renderView();
});

prevPageBtn.addEventListener('click', () => {
  if (currentPage > 1) {
    currentPage -= 1;
    renderView();
  }
});

nextPageBtn.addEventListener('click', () => {
  if (currentPage < totalPages) {
    currentPage += 1;
    renderView();
  }
});

// --- Global Keyboard Shortcuts ---
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (commandPalette.classList.contains('hidden')) openCommandPalette();
    else closeCommandPalette();
    return;
  }

  if (e.key === 'Escape') {
    if (!mediaLightbox.classList.contains('hidden')) {
      closeLightbox();
      return;
    }
    if (!askPanel.classList.contains('hidden')) {
      closeAskPanel();
      return;
    }
    closeCommandPalette();
    closeNoteModal();
  }

  if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
    e.preventDefault();
    searchInput.focus();
  }
});

// --- Ask Your Notes Glass Chat Panel ---
function renderAskSuggestions() {
  askSuggestions.innerHTML = '';
  ASK_SUGGESTED_QUESTIONS.forEach((question) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ask-suggestion-chip';
    btn.textContent = question;
    btn.addEventListener('click', () => {
      submitAskQuestion(question);
    });
    askSuggestions.appendChild(btn);
  });
}

function updateAskCharCount() {
  askCharCount.textContent = `${askInput.value.length} / 500`;
}

function openAskPanel() {
  if (!askSuggestions.children.length) {
    renderAskSuggestions();
  }
  updateAskCharCount();
  askPanel.classList.remove('hidden');
  askInput.focus();
}

function closeAskPanel() {
  askPanel.classList.add('hidden');
}

function clearAskChat() {
  if (isAsking) return;
  Array.from(askMessages.children).forEach((child) => {
    if (child !== askEmptyState) child.remove();
  });
  askEmptyState.classList.remove('hidden');
  clearAskChatBtn.classList.add('hidden');
}

async function openNoteFromAsk(noteId) {
  let note = allNotes.find((n) => n._id === noteId);
  if (!note) {
    try {
      const { res, data } = await apiFetch('GET', `${API_URL}/${noteId}`);
      if (res.ok && data?.data) {
        note = data.data;
      }
    } catch {
      note = null;
    }
  }
  if (!note) {
    showToast('That note could not be found (it may have been deleted).', 'error');
    return;
  }
  closeAskPanel();
  openNoteModal(note);
}

function appendAskMessage({ role, text, sources = [], isError = false }) {
  askEmptyState.classList.add('hidden');
  clearAskChatBtn.classList.remove('hidden');

  const wrapper = document.createElement('div');
  wrapper.className = `ask-msg ${role === 'user' ? 'ask-msg-user' : 'ask-msg-ai'}${isError ? ' ask-msg-error' : ''}`;

  const bubble = document.createElement('div');
  bubble.className = 'ask-bubble';
  bubble.textContent = text;
  wrapper.appendChild(bubble);

  if (role === 'ai' && Array.isArray(sources) && sources.length > 0) {
    const sourcesRow = document.createElement('div');
    sourcesRow.className = 'ask-sources';

    const label = document.createElement('span');
    label.className = 'ask-sources-label';
    label.textContent = 'Sources:';
    sourcesRow.appendChild(label);

    sources.forEach((src) => {
      const linkBtn = document.createElement('button');
      linkBtn.type = 'button';
      linkBtn.className = 'ask-source-link';
      linkBtn.textContent = src.title || 'Untitled';
      linkBtn.addEventListener('click', () => openNoteFromAsk(src._id));
      sourcesRow.appendChild(linkBtn);
    });

    wrapper.appendChild(sourcesRow);
  }

  askMessages.appendChild(wrapper);
  askMessages.scrollTop = askMessages.scrollHeight;
  return wrapper;
}

function appendAskLoading() {
  askEmptyState.classList.add('hidden');
  const wrapper = document.createElement('div');
  wrapper.className = 'ask-msg ask-msg-ai';

  const bubble = document.createElement('div');
  bubble.className = 'ask-bubble ask-typing';
  bubble.setAttribute('aria-label', 'Searching your notes');
  for (let i = 0; i < 3; i += 1) {
    const dot = document.createElement('span');
    dot.className = 'ask-typing-dot';
    bubble.appendChild(dot);
  }

  wrapper.appendChild(bubble);
  askMessages.appendChild(wrapper);
  askMessages.scrollTop = askMessages.scrollHeight;
  return wrapper;
}

async function submitAskQuestion(rawQuestion) {
  const question = rawQuestion.trim();
  if (!question || isAsking) return;

  isAsking = true;
  askSubmitBtn.disabled = true;
  askInput.value = '';
  updateAskCharCount();

  appendAskMessage({ role: 'user', text: question });
  const loadingEl = appendAskLoading();

  try {
    const res = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });

    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    loadingEl.remove();

    if (!res.ok || !data?.success) {
      const errMsg =
        data?.message || `Could not get an answer (HTTP ${res.status}). Please try again.`;
      appendAskMessage({ role: 'ai', text: errMsg, isError: true });
      return;
    }

    appendAskMessage({
      role: 'ai',
      text: data.data?.answer || "I couldn't find an answer in your saved notes.",
      sources: data.data?.sources || [],
    });
  } catch {
    loadingEl.remove();
    appendAskMessage({
      role: 'ai',
      text: 'Network error: could not reach the server. Check your connection and try again.',
      isError: true,
    });
  } finally {
    isAsking = false;
    askSubmitBtn.disabled = false;
    askInput.focus();
  }
}

askNotesBtn.addEventListener('click', openAskPanel);
closeAskPanelBtn.addEventListener('click', closeAskPanel);
clearAskChatBtn.addEventListener('click', clearAskChat);
askInput.addEventListener('input', updateAskCharCount);

askPanel.addEventListener('click', (e) => {
  if (e.target === askPanel) closeAskPanel();
});

askForm.addEventListener('submit', (e) => {
  e.preventDefault();
  submitAskQuestion(askInput.value);
});

// Initial Boot
updateGreeting();
loadAllNotes();
