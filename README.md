# Notes — Personal Journal & AI Notes App

A full-stack personal journal and notes application built with **MongoDB**, **Express.js**, **React**, and **Node.js**, featuring a glassmorphism UI, media attachments, in-browser voice notes, scheduled reminders, and an **Ask your notes** AI assistant powered by Google Gemini.

## Objectives
- Build a RESTful Notes API using Express.js and MongoDB (Mongoose) with full CRUD operations, search, pagination, and media uploads.
- Provide a responsive React + Vite frontend with dark/light glassmorphism themes, voice recording, reminders, and AI-assisted note querying.
- Maintain a clean, modular `backend/` and `frontend/` repository structure with proper `.gitignore` configuration.

## Project Structure
```text
notes-api/
├── backend/                # Express.js server, MongoDB models, controllers, routes & middleware
│   ├── config/             # MongoDB connection configuration (db.js)
│   ├── controllers/        # Request handlers for notes and AI queries
│   ├── middleware/         # Error handling and Multer file upload middleware
│   ├── models/             # Mongoose schemas (Note.js)
│   ├── public/             # Fallback static frontend
│   ├── routes/             # Express API routes (noteRoutes.js, askRoutes.js)
│   ├── .env.example        # Sample environment variables
│   ├── package.json        # Backend dependencies and scripts
│   └── server.js           # Express application entry point
├── frontend/               # React 19 + Vite client application
│   ├── src/                # Components, styles, and utility functions
│   ├── index.html          # HTML entry point
│   ├── package.json        # Frontend dependencies and scripts
│   └── vite.config.js      # Vite configuration with API/uploads proxy
├── .gitignore              # Excluded files (node_modules, .env, dist, uploads, etc.)
└── README.md               # Project documentation
```

## Technologies & Dependencies
- **Database**: MongoDB & Mongoose (`^8.9.5`)
- **Backend**: Node.js, Express (`^4.21.2`), `cors` (`^2.8.5`), `dotenv` (`^16.4.7`), `multer` (`^2.5.0`), `nodemon` (`^3.1.9` dev)
- **Frontend**: React (`^19.0.0`), React DOM (`^19.0.0`), Vite (`^6.2.0`), `@vitejs/plugin-react` (`^4.3.4`), Glassmorphism CSS, Web Audio API, MediaRecorder API
- **AI**: Google Gemini API (`generateContent` via server-side `fetch`, `GEMINI_API_KEY` stored in `.env`)

## Features
- **Notes CRUD & 5-Second Undo Delete**: Create, edit, and delete notes with instant toast feedback and a 5-second undo window.
- **Search, `#tags`, Pins & Pagination**: Filter by keyword, hashtag, or 12-week writing activity heatmap day; pin important notes; switch between Masonry Grid and List views with configurable pagination.
- **Media Attachments & Voice Recorder**: Upload images (max 5 MB), audio (max 20 MB), and video (max 50 MB) via file picker, drag-and-drop, or clipboard paste, or record voice notes directly in the browser.
- **Reminders & Alarms**: Schedule optional `datetime-local` reminders with Web Audio chimes, browser notifications, 10-minute snooze, and dismiss.
- **Ask Your Notes (AI)**: Glass chat panel (accessible from the sidebar **Ask** button or `Ctrl+K` command palette) with suggested questions, loading indicator, and clickable source links—grounded strictly in your saved note titles, text, dates, and reminders.
- **Dark & Light Themes**: Warm amber glassmorphism in both dark and light modes, responsive down to mobile widths.
- **Security & Validation**: Strict attachment URL path-traversal checks, 100 KB JSON body limit, 500-character AI question limit, text-only AI context (media files are never sent to Gemini), and prompt-injection grounding rules.

## Installation Instructions
1. **Clone the repository**:
   ```bash
   git clone https://github.com/manas-3321/notes-api.git
   cd notes-api
   ```
2. **Install backend dependencies**:
   ```bash
   cd backend
   npm install
   ```
3. **Install frontend dependencies**:
   ```bash
   cd ../frontend
   npm install
   ```
4. **Configure environment variables**:
   Copy `backend/.env.example` to `backend/.env` and fill in your values:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/notes_app
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
   *(The core Notes app works without `GEMINI_API_KEY`; only the "Ask your notes" feature requires it.)*

## Steps to Execute the Project
### Development Mode (Two Terminals)
```bash
# Terminal 1: Express API (http://localhost:5000)
cd backend
npm run dev

# Terminal 2: Vite + React dev server (http://localhost:5173, proxies /api & /uploads)
cd frontend
npm run dev
```
Open `http://localhost:5173` in your browser.

### Production Mode (Served from Express)
```bash
cd frontend
npm run build

cd ../backend
npm start
```
Open `http://localhost:5000` in your browser.

## API Endpoints
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/notes` | Create a new note |
| `GET` | `/api/notes` | List notes (newest first, supports `?search=`, `?page=`, `?limit=`) |
| `GET` | `/api/notes/:id` | Get a single note by ID |
| `PUT` | `/api/notes/:id` | Update a note by ID |
| `DELETE` | `/api/notes/:id` | Delete a note and its uploaded attachments |
| `POST` | `/api/notes/upload` | Upload media files (`files`, up to 10 per request) |
| `DELETE` | `/api/notes/upload/:filename` | Delete an uploaded media file |
| `POST` | `/api/ask` | Ask a question grounded in saved text notes (`{ "question": "..." }`) |

## Keyboard Shortcuts
- `Ctrl+K` / `Cmd+K`: Open command palette (search notes, run actions, or open **Ask your notes**)
- `/`: Focus sidebar search input
- `Ctrl+Enter` / `Cmd+Enter`: Save note inside the editor
- `Esc`: Close active modal, lightbox, command palette, or Ask panel
