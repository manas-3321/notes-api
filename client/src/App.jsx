import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Sidebar from './components/Sidebar';
import NoteCard from './components/NoteCard';
import NoteEditorModal from './components/NoteEditorModal';
import CommandPalette from './components/CommandPalette';
import AskPanel from './components/AskPanel';
import AlarmModal from './components/AlarmModal';
import {
  API_URL,
  apiFetch,
  extractTags,
  formatTodayDate,
  getGreetingText,
  toLocalDayKey,
} from './utils/notes';

export default function App() {
  const [allNotes, setAllNotes] = useState([]);
  const [theme, setTheme] = useState(() => localStorage.getItem('notes_theme') || 'dark');
  const [viewMode, setViewMode] = useState(() => localStorage.getItem('notes_view') || 'grid');
  const [pinnedIds, setPinnedIds] = useState(
    () => new Set(JSON.parse(localStorage.getItem('notes_pinned_ids') || '[]'))
  );

  const [searchInputValue, setSearchInputValue] = useState('');
  const [currentSearch, setCurrentSearch] = useState('');
  const [activeTag, setActiveTag] = useState('');
  const [activeDate, setActiveDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(6);

  // Modals & UI state
  const [editorState, setEditorState] = useState({ open: false, note: null });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [lightboxAtt, setLightboxAtt] = useState(null);
  const [activeAlarmNote, setActiveAlarmNote] = useState(null);

  // Pending 5s undoable deletes & toasts
  const [pendingDeleteIds, setPendingDeleteIds] = useState(() => new Set());
  const [toasts, setToasts] = useState([]);

  const searchInputRef = useRef(null);
  const pendingTimersRef = useRef(new Map());
  const triggeredAlarmIdsRef = useRef(new Set());
  const audioCtxRef = useRef(null);
  const alarmChimeTimerRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  // Theme sync
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('notes_theme', theme);
  }, [theme]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setCurrentSearch(searchInputValue.trim());
      setCurrentPage(1);
    }, 180);
    return () => clearTimeout(t);
  }, [searchInputValue]);

  const loadAllNotes = useCallback(async () => {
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
      setAllNotes(collected);
    } catch {
      showToast('Could not connect to server', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadAllNotes();
  }, [loadAllNotes]);

  const visibleSourceNotes = useMemo(
    () => allNotes.filter((n) => !pendingDeleteIds.has(n._id)),
    [allNotes, pendingDeleteIds]
  );

  // Alarm chime helpers
  const playChimeOnce = useCallback(() => {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioContextClass();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume();

      const now = ctx.currentTime;
      [587.33, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.18);
        gain.gain.setValueAtTime(0.001, now + idx * 0.18);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.18 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.18 + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.18);
        osc.stop(now + idx * 0.18 + 0.7);
      });
    } catch {
      // Audio playback may be blocked before user interaction
    }
  }, []);

  const stopRepeatingChime = useCallback(() => {
    if (alarmChimeTimerRef.current) {
      clearInterval(alarmChimeTimerRef.current);
      alarmChimeTimerRef.current = null;
    }
  }, []);

  const triggerAlarm = useCallback(
    (note) => {
      triggeredAlarmIdsRef.current.add(note._id);
      setActiveAlarmNote(note);
      stopRepeatingChime();
      playChimeOnce();
      alarmChimeTimerRef.current = setInterval(playChimeOnce, 3000);

      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(`Reminder: ${note.title}`, {
            body: note.content.slice(0, 120),
          });
        } catch {
          // Ignore notification errors
        }
      }
    },
    [playChimeOnce, stopRepeatingChime]
  );

  useEffect(() => {
    const check = () => {
      if (activeAlarmNote) return;
      const now = Date.now();
      const due = visibleSourceNotes.find(
        (n) =>
          n.reminderAt &&
          !triggeredAlarmIdsRef.current.has(n._id) &&
          new Date(n.reminderAt).getTime() <= now
      );
      if (due) triggerAlarm(due);
    };
    check();
    const id = setInterval(check, 5000);
    return () => clearInterval(id);
  }, [visibleSourceNotes, activeAlarmNote, triggerAlarm]);

  useEffect(() => () => stopRepeatingChime(), [stopRepeatingChime]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const toggleViewMode = useCallback(() => {
    setViewMode((prev) => {
      const next = prev === 'grid' ? 'list' : 'grid';
      localStorage.setItem('notes_view', next);
      return next;
    });
  }, []);

  const setSpecificViewMode = (mode) => {
    setViewMode(mode);
    localStorage.setItem('notes_view', mode);
  };

  const togglePin = (noteId) => {
    setPinnedIds((prev) => {
      const next = new Set(prev);
      if (next.has(noteId)) next.delete(noteId);
      else next.add(noteId);
      localStorage.setItem('notes_pinned_ids', JSON.stringify([...next]));
      return next;
    });
  };

  const scheduleDelete = (note) => {
    if (pendingTimersRef.current.has(note._id)) return;

    setPendingDeleteIds((prev) => new Set(prev).add(note._id));

    const timerId = setTimeout(async () => {
      pendingTimersRef.current.delete(note._id);
      try {
        const { data: result } = await apiFetch('DELETE', `${API_URL}/${note._id}`);
        if (!result.success) {
          showToast(result.message || 'Failed to delete note', 'error');
          setPendingDeleteIds((prev) => {
            const next = new Set(prev);
            next.delete(note._id);
            return next;
          });
          return;
        }
        setPinnedIds((prev) => {
          if (!prev.has(note._id)) return prev;
          const next = new Set(prev);
          next.delete(note._id);
          localStorage.setItem('notes_pinned_ids', JSON.stringify([...next]));
          return next;
        });
        setPendingDeleteIds((prev) => {
          const next = new Set(prev);
          next.delete(note._id);
          return next;
        });
        await loadAllNotes();
      } catch {
        showToast('Failed to delete note', 'error');
        setPendingDeleteIds((prev) => {
          const next = new Set(prev);
          next.delete(note._id);
          return next;
        });
      }
    }, 5000);

    pendingTimersRef.current.set(note._id, { timerId, note });
  };

  const undoDelete = (noteId) => {
    const pending = pendingTimersRef.current.get(noteId);
    if (!pending) return;
    clearTimeout(pending.timerId);
    pendingTimersRef.current.delete(noteId);
    setPendingDeleteIds((prev) => {
      const next = new Set(prev);
      next.delete(noteId);
      return next;
    });
    showToast('Note restored');
  };

  const handleOpenNoteById = async (noteId) => {
    let note = allNotes.find((n) => n._id === noteId);
    if (!note) {
      try {
        const { res, data } = await apiFetch('GET', `${API_URL}/${noteId}`);
        if (res.ok && data?.data) note = data.data;
      } catch {
        note = null;
      }
    }
    if (!note) {
      showToast('That note could not be found (it may have been deleted).', 'error');
      return;
    }
    setAskOpen(false);
    setEditorState({ open: true, note });
  };

  const handleSnoozeAlarm = async (note) => {
    stopRepeatingChime();
    setActiveAlarmNote(null);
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
      triggeredAlarmIdsRef.current.delete(note._id);
      showToast('Snoozed for 10 minutes');
      await loadAllNotes();
    } catch {
      showToast('Failed to snooze reminder', 'error');
    }
  };

  const handleDismissAlarm = async (note) => {
    stopRepeatingChime();
    setActiveAlarmNote(null);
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
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape') {
        if (lightboxAtt) {
          setLightboxAtt(null);
          return;
        }
        if (askOpen) {
          setAskOpen(false);
          return;
        }
        if (paletteOpen) {
          setPaletteOpen(false);
          return;
        }
        if (editorState.open) {
          setEditorState({ open: false, note: null });
        }
        return;
      }
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [lightboxAtt, askOpen, paletteOpen, editorState.open]);

  // Filtering & pagination
  const filteredNotes = useMemo(() => {
    const q = currentSearch.toLowerCase();
    return visibleSourceNotes.filter((note) => {
      const matchesSearch =
        !q || note.title.toLowerCase().includes(q) || note.content.toLowerCase().includes(q);
      const matchesTag = !activeTag || extractTags(note.content).includes(activeTag);
      const matchesDate = !activeDate || toLocalDayKey(new Date(note.createdAt)) === activeDate;
      return matchesSearch && matchesTag && matchesDate;
    });
  }, [visibleSourceNotes, currentSearch, activeTag, activeDate]);

  const pinnedNotes = useMemo(
    () => filteredNotes.filter((n) => pinnedIds.has(n._id)),
    [filteredNotes, pinnedIds]
  );
  const regularNotes = useMemo(
    () => filteredNotes.filter((n) => !pinnedIds.has(n._id)),
    [filteredNotes, pinnedIds]
  );

  const totalPages = Math.max(1, Math.ceil(regularNotes.length / limit));
  const safePage = Math.min(currentPage, totalPages);
  const pageNotes = regularNotes.slice((safePage - 1) * limit, safePage * limit);
  const shownCount = pinnedNotes.length + pageNotes.length;

  const activeDateLabel = useMemo(() => {
    if (!activeDate) return '';
    const [y, m, d] = activeDate.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }, [activeDate]);

  const pendingDeleteList = useMemo(() => {
    return [...pendingDeleteIds]
      .map((id) => pendingTimersRef.current.get(id)?.note)
      .filter(Boolean);
  }, [pendingDeleteIds]);

  return (
    <>
      <div className="bg-blobs" aria-hidden="true">
        <div className="blob blob-1"></div>
        <div className="blob blob-2"></div>
        <div className="blob blob-3"></div>
      </div>
      <div className="paper-grain" aria-hidden="true"></div>

      <div className="app-shell">
        <Sidebar
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenPalette={() => setPaletteOpen(true)}
          onNewNote={() => setEditorState({ open: true, note: null })}
          onOpenAsk={() => setAskOpen(true)}
          searchQuery={searchInputValue}
          onSearchChange={setSearchInputValue}
          searchInputRef={searchInputRef}
          notes={visibleSourceNotes}
          activeTag={activeTag}
          onSelectTag={(tag) => {
            setActiveTag(tag);
            setCurrentPage(1);
          }}
          activeDate={activeDate}
          onSelectDate={(date) => {
            setActiveDate(date);
            setCurrentPage(1);
          }}
        />

        <div className="main-area">
          <header className="journal-header">
            <div>
              <h2 className="greeting">{getGreetingText()}</h2>
              <p className="journal-meta">
                <span>{formatTodayDate()}</span>
                <span className="meta-sep">&middot;</span>
                <span>{filteredNotes.length}</span> notes
                <span className="meta-sep">&middot;</span>
                Showing <span>{filteredNotes.length === 0 ? '0' : `${shownCount} of ${filteredNotes.length}`}</span>
                {activeTag && <span className="active-filter-pill">#{activeTag}</span>}
                {activeDate && <span className="active-filter-pill">{activeDateLabel}</span>}
              </p>
            </div>

            <div className="view-controls">
              <label className="select-wrap">
                <span>Per page</span>
                <select
                  aria-label="Notes per page"
                  value={limit}
                  onChange={(e) => {
                    setLimit(parseInt(e.target.value, 10) || 6);
                    setCurrentPage(1);
                  }}
                >
                  <option value={6}>6</option>
                  <option value={9}>9</option>
                  <option value={12}>12</option>
                </select>
              </label>

              <div className="segmented-control" role="group" aria-label="View mode">
                <button
                  type="button"
                  className={`seg-btn${viewMode === 'grid' ? ' active' : ''}`}
                  title="Masonry grid view"
                  onClick={() => setSpecificViewMode('grid')}
                >
                  Grid
                </button>
                <button
                  type="button"
                  className={`seg-btn${viewMode === 'list' ? ' active' : ''}`}
                  title="List view"
                  onClick={() => setSpecificViewMode('list')}
                >
                  List
                </button>
              </div>
            </div>
          </header>

          {pinnedNotes.length > 0 && (
            <section className="pinned-section" aria-label="Pinned notes">
              <div className="section-label">Pinned</div>
              <div className={viewMode === 'list' ? 'notes-list' : 'notes-masonry'}>
                {pinnedNotes.map((note, idx) => (
                  <NoteCard
                    key={note._id}
                    note={note}
                    index={idx}
                    isFeatured={false}
                    isPinned={true}
                    onOpen={(n) => setEditorState({ open: true, note: n })}
                    onTogglePin={togglePin}
                    onDelete={scheduleDelete}
                  />
                ))}
              </div>
            </section>
          )}

          <main>
            {pinnedNotes.length > 0 && pageNotes.length > 0 && (
              <div className="section-label">All entries</div>
            )}
            <div className={viewMode === 'list' ? 'notes-list' : 'notes-masonry'} aria-live="polite">
              {filteredNotes.length === 0 ? (
                <div className="empty-state">
                  <h3>{currentSearch || activeTag || activeDate ? 'No entries found' : 'A quiet page awaits'}</h3>
                  <p>
                    {activeDate
                      ? `No notes created on ${activeDate}.`
                      : activeTag
                        ? `No notes tagged with #${activeTag}.`
                        : currentSearch
                          ? `Nothing in your journal matched "${currentSearch}".`
                          : 'Begin your personal journal with your first note.'}
                  </p>
                  {!currentSearch && !activeTag && !activeDate && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setEditorState({ open: true, note: null })}
                    >
                      + Write first note
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {pageNotes.map((note, idx) => {
                    const isFeatured =
                      idx === 0 &&
                      safePage === 1 &&
                      !currentSearch &&
                      !activeTag &&
                      !activeDate &&
                      pinnedNotes.length === 0 &&
                      viewMode === 'grid';
                    return (
                      <NoteCard
                        key={note._id}
                        note={note}
                        index={idx}
                        isFeatured={isFeatured}
                        isPinned={false}
                        onOpen={(n) => setEditorState({ open: true, note: n })}
                        onTogglePin={togglePin}
                        onDelete={scheduleDelete}
                      />
                    );
                  })}
                  <button
                    type="button"
                    className="write-new-card"
                    onClick={() => setEditorState({ open: true, note: null })}
                  >
                    <span className="serif-label">Write something new</span>
                    <span className="hint-label">Click to open distraction-free editor</span>
                  </button>
                </>
              )}
            </div>
          </main>

          {totalPages > 1 && (
            <nav className="pagination" aria-label="Pagination">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span className="page-info">
                Page {safePage} of {totalPages}
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </nav>
          )}
        </div>
      </div>

      <NoteEditorModal
        isOpen={editorState.open}
        note={editorState.note}
        onClose={() => setEditorState({ open: false, note: null })}
        onSaved={async (isEdit, noteId) => {
          if (noteId) triggeredAlarmIdsRef.current.delete(noteId);
          setEditorState({ open: false, note: null });
          if (!isEdit) setCurrentPage(1);
          await loadAllNotes();
        }}
        onDelete={scheduleDelete}
        onOpenLightbox={(att) => setLightboxAtt(att)}
        showToast={showToast}
      />

      <CommandPalette
        isOpen={paletteOpen}
        notes={visibleSourceNotes}
        viewMode={viewMode}
        onClose={() => setPaletteOpen(false)}
        onOpenNote={(n) => setEditorState({ open: true, note: n })}
        onNewNote={() => setEditorState({ open: true, note: null })}
        onOpenAsk={() => setAskOpen(true)}
        onToggleTheme={toggleTheme}
        onToggleView={toggleViewMode}
      />

      <AskPanel isOpen={askOpen} onClose={() => setAskOpen(false)} onOpenNoteById={handleOpenNoteById} />

      <AlarmModal note={activeAlarmNote} onSnooze={handleSnoozeAlarm} onDismiss={handleDismissAlarm} />

      {lightboxAtt && (
        <div
          className="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Media preview"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxAtt(null);
          }}
        >
          <button
            type="button"
            className="lightbox-close"
            aria-label="Close preview"
            onClick={() => setLightboxAtt(null)}
          >
            &times;
          </button>
          <div className="lightbox-content">
            {lightboxAtt.type === 'image' ? (
              <img src={lightboxAtt.url} alt={lightboxAtt.name} />
            ) : (
              <video src={lightboxAtt.url} controls playsInline />
            )}
          </div>
        </div>
      )}

      <div className="toast-container" aria-live="polite">
        {pendingDeleteList.map((note) => (
          <div key={`undo-${note._id}`} className="toast">
            <span>Deleted &ldquo;{note.title}&rdquo;</span>
            <button type="button" className="toast-undo-btn" onClick={() => undoDelete(note._id)}>
              Undo
            </button>
          </div>
        ))}
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>
    </>
  );
}
