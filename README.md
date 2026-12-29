# AI Study Studio

AI Study Studio is a professional open-source application for organizing study materials. This repository is the initial foundation: a React frontend and a FastAPI backend that run independently. AI features are not included yet.

## Layout

| Path | Purpose |
| --- | --- |
| `frontend/` | Web app (React, TypeScript, Vite, Tailwind CSS) |
| `backend/` | HTTP API (Python, FastAPI) |
| `docs/` | Project documentation |
| `storage/uploads/` | Local files uploaded by the application |

Uploaded file contents are ignored by git. The `storage/uploads/` directory itself is kept.

# Syllabus Studio

<p align="center">
  <img src="Images/logo.png" width="500" alt="Syllabus Studio Banner">
</p>

<p align="center">
  <strong>Transform Your Syllabus Into Exam-Ready Study Material</strong>
</p>

<p align="center">
  AI-powered notes, important questions, answers and MCQs.
</p>

---

## Screenshots

### Dashboard
![Dashboard](Images/Dashboard.png)

### Upload and open syllabus
![Upload and open syllabus](Images/Uploade-syllabus.png)

### AI Notes Generation
![AI Notes](Images/My-Notes.png)

### Important Questions
![Important Questions](Images/Study-workspace.png)

---

## Prerequisites

- Node.js 20 or newer, with npm
- Python 3.11 or newer

## Frontend

From the repository root:

```bash
cd frontend
npm install
npm run dev
```

Vite prints a local URL, usually http://localhost:5173. The homepage title is AI Study Studio.

`npm run build` typechecks the project and writes a production bundle to `frontend/dist/`.

## Backend

From the repository root:

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

- Windows: `.venv\Scripts\activate`
- macOS and Linux: `source .venv/bin/activate`

Then install dependencies and start the API:

```bash
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

The API listens on http://127.0.0.1:8000. The health check is http://127.0.0.1:8000/api/health and returns:

```json
{"status": "ok"}
```

Interactive API docs are available at http://127.0.0.1:8000/docs while the server is running.
