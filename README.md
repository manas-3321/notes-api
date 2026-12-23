# Notes — Personal Journal & AI Notes App

A full-stack personal journal and notes application with glassmorphism UI, media attachments, voice notes, reminders, and an **Ask your notes** AI assistant powered by Google Gemini.

## Features
- **Notes CRUD & 5-Second Undo Delete**: Create, edit, and delete notes with instant toast feedback and a 5-second undo window.
- **Search, `#tags`, Pins & Pagination**: Filter by keyword, hashtag, or 12-week writing activity heatmap day; pin important notes; switch between Masonry Grid and List views with configurable pagination.
- **Media Attachments & Voice Recorder**: Upload images (max 5 MB), audio (max 20 MB), and video (max 50 MB) via picker, drag-and-drop, or clipboard paste, or record voice notes directly in the browser.
- **Reminders & Alarms**: Schedule optional `datetime-local` reminders with Web Audio chimes, browser notifications, snooze, and dismiss.
- **Ask Your Notes (AI)**: Glass chat panel (accessible from the sidebar or `Ctrl+K` command palette) that answers questions strictly from your saved text notes, dates, and reminders, with clickable source links.
- **Dark & Light Themes**: Warm amber glassmorphism in both dark and light modes, responsive down to mobile widths.

## Tech Stack
- **Backend**: Node.js, Express 4, MongoDB, Mongoose, Multer, dotenv, cors
- **Frontend**: Vanilla HTML5, CSS3 (Glassmorphism), JavaScript (ES6+), Web Audio API, MediaRecorder API
- **AI**: Google Gemini API (`generateContent` via `fetch`, server-side only)

## Setup Steps
1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   Copy `.env.example` to `.env` and fill in your values:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/notes_app
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
   *(The app works without `GEMINI_API_KEY`; only the "Ask your notes" feature requires it.)*
3. **Start the server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5000` in your browser.
