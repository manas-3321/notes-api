export const API_URL = '/api/notes';

export async function apiFetch(method, url, body = null) {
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

export function getGreetingText(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning.';
  if (hour < 17) return 'Good afternoon.';
  return 'Good evening.';
}

export function formatTodayDate(date = new Date()) {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatReminderTime(iso) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatExactDate(iso) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function toDatetimeLocalValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export function formatDuration(sec) {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function toLocalDayKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function extractTags(content = '') {
  const matches = content.match(/#([a-zA-Z0-9_-]+)/g) || [];
  return [...new Set(matches.map((t) => t.slice(1).toLowerCase()))];
}

export function validateClientFile(file) {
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

export function measureAudioDuration(url) {
  return new Promise((resolve) => {
    const a = new Audio(url);
    a.preload = 'metadata';
    a.addEventListener('loadedmetadata', () => {
      resolve(Number.isFinite(a.duration) ? Math.round(a.duration) : null);
    });
    a.addEventListener('error', () => resolve(null));
  });
}

export function pickSupportedAudioFormat() {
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
