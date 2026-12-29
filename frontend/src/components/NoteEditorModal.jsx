import React, { useEffect, useRef, useState } from 'react';
import AudioPlayer, { stopActiveAudio } from './AudioPlayer';
import {
  API_URL,
  apiFetch,
  formatDuration,
  formatExactDate,
  measureAudioDuration,
  pickSupportedAudioFormat,
  toDatetimeLocalValue,
  validateClientFile,
} from '../utils/notes';

export default function NoteEditorModal({
  isOpen,
  note,
  onClose,
  onSaved,
  onDelete,
  onOpenLightbox,
  showToast,
}) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [reminder, setReminder] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [dragOver, setDragOver] = useState(false);

  // Voice recorder state
  const [recorderOpen, setRecorderOpen] = useState(false);
  const [recordingPaused, setRecordingPaused] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [previewBlob, setPreviewBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewDuration, setPreviewDuration] = useState(0);

  const titleRef = useRef(null);
  const fileInputRef = useRef(null);
  const waveformRef = useRef(null);
  const unsavedUrlsRef = useRef(new Set());
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const recordIntervalRef = useRef(null);
  const recordRafRef = useRef(null);
  const recordAudioCtxRef = useRef(null);
  const recordAnalyserRef = useRef(null);
  const pendingExtRef = useRef('webm');
  const recordSecondsRef = useRef(0);

  const stopMicStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (recordRafRef.current) {
      cancelAnimationFrame(recordRafRef.current);
      recordRafRef.current = null;
    }
    if (recordAudioCtxRef.current) {
      recordAudioCtxRef.current.close().catch(() => {});
      recordAudioCtxRef.current = null;
      recordAnalyserRef.current = null;
    }
    if (recordIntervalRef.current) {
      clearInterval(recordIntervalRef.current);
      recordIntervalRef.current = null;
    }
  };

  const resetVoiceRecorder = () => {
    stopMicStream();
    mediaRecorderRef.current = null;
    recordedChunksRef.current = [];
    setPreviewBlob(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setRecordSeconds(0);
    recordSecondsRef.current = 0;
    setRecordingPaused(false);
    setRecorderOpen(false);
  };

  const cleanupUnsavedUploads = () => {
    unsavedUrlsRef.current.forEach((url) => {
      const filename = url.split('/').pop();
      fetch(`${API_URL}/upload/${encodeURIComponent(filename)}`, { method: 'DELETE' }).catch(() => {});
    });
    unsavedUrlsRef.current.clear();
  };

  useEffect(() => {
    if (!isOpen) {
      resetVoiceRecorder();
      stopActiveAudio();
      return;
    }
    unsavedUrlsRef.current.clear();
    if (note) {
      setTitle(note.title || '');
      setContent(note.content || '');
      setReminder(toDatetimeLocalValue(note.reminderAt));
      setAttachments(Array.isArray(note.attachments) ? note.attachments.map((a) => ({ ...a })) : []);
    } else {
      setTitle('');
      setContent('');
      setReminder('');
      setAttachments([]);
    }
    setUploadProgress(null);
    setTimeout(() => titleRef.current?.focus(), 0);
  }, [isOpen, note]);

  useEffect(() => {
    return () => {
      stopMicStream();
    };
  }, []);

  const uploadFilesWithProgress = (fileList, durationOverrides = []) => {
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
    setUploadProgress(0);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/upload`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        setUploadProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = async () => {
      setUploadProgress(null);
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
          unsavedUrlsRef.current.add(item.url);
        }
        setAttachments((prev) => [...prev, ...uploaded]);
        showToast('Media attached');
      } catch {
        showToast('Upload failed', 'error');
      }
    };

    xhr.onerror = () => {
      setUploadProgress(null);
      showToast('Network error during upload', 'error');
    };

    xhr.send(formData);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onPaste = (e) => {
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
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [isOpen]);

  const drawWaveform = () => {
    const analyser = recordAnalyserRef.current;
    const canvas = waveformRef.current;
    if (!analyser || !canvas) return;
    const ctx = canvas.getContext('2d');
    const data = new Uint8Array(analyser.frequencyBinCount);
    const w = canvas.width;
    const h = canvas.height;

    const renderFrame = () => {
      if (!recordAnalyserRef.current) return;
      recordAnalyserRef.current.getByteFrequencyData(data);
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
      recordRafRef.current = requestAnimationFrame(renderFrame);
    };
    renderFrame();
  };

  const startVoiceRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      showToast('Voice recording is not supported in this browser', 'error');
      return;
    }
    if (recorderOpen) return;

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      showToast('Microphone permission denied. Please allow mic access to record.', 'error');
      return;
    }

    mediaStreamRef.current = stream;
    const fmt = pickSupportedAudioFormat();
    pendingExtRef.current = fmt.ext;
    recordedChunksRef.current = [];
    recordSecondsRef.current = 0;
    setRecordSeconds(0);
    setRecordingPaused(false);
    setPreviewBlob(null);

    let recorder;
    try {
      recorder = fmt.mime
        ? new MediaRecorder(stream, { mimeType: fmt.mime })
        : new MediaRecorder(stream);
    } catch {
      stopMicStream();
      showToast('Could not start audio recorder', 'error');
      return;
    }

    mediaRecorderRef.current = recorder;

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      const audioCtx = new AudioContextClass();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      recordAudioCtxRef.current = audioCtx;
      recordAnalyserRef.current = analyser;
    }

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      stopMicStream();
      if (recordedChunksRef.current.length === 0) return;
      const blob = new Blob(recordedChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      const url = URL.createObjectURL(blob);
      setPreviewBlob(blob);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setPreviewDuration(recordSecondsRef.current);
    };

    recorder.start(250);
    setRecorderOpen(true);
    setTimeout(drawWaveform, 0);

    recordIntervalRef.current = setInterval(() => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
      }
    }, 1000);
  };

  const handleClose = () => {
    cleanupUnsavedUploads();
    resetVoiceRecorder();
    stopActiveAudio();
    onClose();
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    const reminderVal = reminder ? new Date(reminder).toISOString() : null;
    const payload = {
      title: title.trim(),
      content: content.trim(),
      reminderAt: reminderVal,
      attachments,
    };

    if (!payload.title || !payload.content) {
      showToast('Title and content are required', 'error');
      return;
    }

    if (reminderVal && 'Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // Ignore notification permission errors
      }
    }

    try {
      const isEdit = Boolean(note?._id);
      const { res, data: result } = await apiFetch(
        isEdit ? 'PUT' : 'POST',
        isEdit ? `${API_URL}/${note._id}` : API_URL,
        payload
      );

      if (!res.ok || !result?.success) {
        showToast(result?.message || 'Validation failed', 'error');
        return;
      }

      unsavedUrlsRef.current.clear();
      resetVoiceRecorder();
      stopActiveAudio();
      showToast(result.message);
      onSaved(isEdit, note?._id);
    } catch {
      showToast('Request failed', 'error');
    }
  };

  if (!isOpen) return null;

  const trimmedContent = content.trim();
  const wordCount = trimmedContent ? trimmedContent.split(/\s+/).length : 0;

  return (
    <div className="editor-overlay glass" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
      <form
        className="editor-shell"
        onSubmit={handleSave}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            handleSave();
          }
        }}
      >
        <div className="editor-topbar">
          <div className="editor-topbar-left">
            <button type="button" className="btn btn-secondary" onClick={handleClose}>
              &larr; Back
            </button>
            <span className="editor-label" id="modalTitle">
              {note ? 'Editing entry' : 'New entry'}
            </span>
          </div>
          <div className="editor-topbar-right">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              multiple
              accept=".jpg,.jpeg,.png,.webp,.gif,.mp4,.webm,.mp3,.wav,.m4a,.ogg,image/*,video/*,audio/*"
              onChange={(e) => {
                if (e.target.files.length > 0) {
                  uploadFilesWithProgress(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              className="btn btn-secondary"
              title="Attach image, video, or audio"
              onClick={() => fileInputRef.current?.click()}
            >
              Attach
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              title="Record voice note"
              onClick={startVoiceRecording}
            >
              🎙 Record
            </button>
            <div className="reminder-picker-wrap" title="Optional reminder alarm">
              <span className="bell-icon" aria-hidden="true">🔔</span>
              <input
                type="datetime-local"
                value={reminder}
                onChange={(e) => setReminder(e.target.value)}
                aria-label="Reminder date and time"
              />
              {reminder && (
                <button
                  type="button"
                  className="clear-inline-btn"
                  title="Clear reminder"
                  onClick={() => setReminder('')}
                >
                  &times;
                </button>
              )}
            </div>
            <span className="editor-stats">
              {wordCount} words &middot; {content.length} chars
            </span>
            {note && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  handleClose();
                  onDelete(note);
                }}
              >
                Delete
              </button>
            )}
            <button type="submit" className="btn btn-primary" title="Save (Ctrl+Enter)">
              {note ? 'Save changes' : 'Save note'}
            </button>
          </div>
        </div>

        <div
          className={`editor-canvas${dragOver ? ' drag-over' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer?.files?.length) {
              uploadFilesWithProgress(e.dataTransfer.files);
            }
          }}
        >
          {recorderOpen && (
            <div className="voice-recorder glass">
              <div className="recorder-left">
                <span className={`rec-dot${recordingPaused ? ' paused' : ''}`}></span>
                <span className="record-timer">{formatDuration(recordSeconds).padStart(5, '0')}</span>
                <canvas ref={waveformRef} className="voice-waveform" width="180" height="32" aria-hidden="true" />
              </div>

              {!previewBlob ? (
                <div className="recorder-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      const rec = mediaRecorderRef.current;
                      if (!rec) return;
                      if (rec.state === 'recording') {
                        rec.pause();
                        setRecordingPaused(true);
                      } else if (rec.state === 'paused') {
                        rec.resume();
                        setRecordingPaused(false);
                      }
                    }}
                  >
                    {recordingPaused ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      const rec = mediaRecorderRef.current;
                      if (rec && rec.state !== 'inactive') rec.stop();
                    }}
                  >
                    Stop
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      const rec = mediaRecorderRef.current;
                      if (rec && rec.state !== 'inactive') {
                        recordedChunksRef.current = [];
                        rec.onstop = () => stopMicStream();
                        rec.stop();
                      }
                      resetVoiceRecorder();
                    }}
                  >
                    Delete
                  </button>
                </div>
              ) : (
                <div className="recorder-actions">
                  <div className="recorder-preview-player">
                    {previewUrl && <AudioPlayer src={previewUrl} knownDuration={previewDuration} />}
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      const now = new Date();
                      const stamp = `${now.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ${now
                        .toTimeString()
                        .slice(0, 5)
                        .replace(':', '-')}`;
                      const filename = `Voice Note ${stamp}.${pendingExtRef.current}`;
                      const file = new File([previewBlob], filename, { type: previewBlob.type || 'audio/webm' });
                      const dur = previewDuration;
                      resetVoiceRecorder();
                      uploadFilesWithProgress([file], [dur]);
                    }}
                  >
                    Attach
                  </button>
                  <button type="button" className="btn btn-danger" onClick={resetVoiceRecorder}>
                    Delete
                  </button>
                </div>
              )}
            </div>
          )}

          {uploadProgress !== null && (
            <div className="upload-progress-wrap">
              <div className="upload-progress-track">
                <div className="upload-progress-bar" style={{ width: `${uploadProgress}%` }}></div>
              </div>
              <span className="upload-progress-text">Uploading {uploadProgress}%</span>
            </div>
          )}

          <div className="editor-title-row">
            <input
              ref={titleRef}
              type="text"
              className="editor-title-input"
              maxLength={100}
              placeholder="Untitled entry..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <span className="char-counter">{title.length} / 100</span>
          </div>

          {note && (
            <div className="editor-timestamps">
              Created {formatExactDate(note.createdAt)} &middot; Last updated {formatExactDate(note.updatedAt)}
            </div>
          )}

          <textarea
            className="editor-body-input"
            placeholder="Start writing... (Drop media, paste images, use #tags, or Ctrl+Enter to save)"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
          />

          {attachments.length > 0 && (
            <div className="editor-media-gallery">
              {attachments.map((att, idx) => (
                <div key={`${att.url}-${idx}`} className={att.type === 'audio' ? 'media-item audio-item' : 'media-item'}>
                  {att.type === 'image' && (
                    <img
                      src={att.url}
                      alt={att.name}
                      className="media-thumb"
                      onClick={() => onOpenLightbox(att)}
                    />
                  )}
                  {att.type === 'video' && (
                    <>
                      <video src={att.url} controls preload="metadata" playsInline className="media-video" />
                      <button
                        type="button"
                        className="media-expand-btn"
                        onClick={() => onOpenLightbox(att)}
                      >
                        Full screen
                      </button>
                    </>
                  )}
                  {att.type === 'audio' && <AudioPlayer src={att.url} knownDuration={att.duration} />}
                  <div className="media-item-footer">
                    <span className="media-name">{att.name}</span>
                    <button
                      type="button"
                      className="media-remove-btn"
                      onClick={() => {
                        setAttachments((prev) => prev.filter((_, i) => i !== idx));
                        if (unsavedUrlsRef.current.has(att.url)) {
                          unsavedUrlsRef.current.delete(att.url);
                          const filename = att.url.split('/').pop();
                          fetch(`${API_URL}/upload/${encodeURIComponent(filename)}`, { method: 'DELETE' }).catch(() => {});
                        }
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
