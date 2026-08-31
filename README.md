# ResumeFit — AI-Assisted Resume Tailor

A full-stack web app that takes your resume (PDF/DOCX/TXT) and a job description, then
generates a tailored version of your resume — reordering relevant experience, adding a
custom summary, and highlighting matched keywords — downloadable as **PDF** or **Word (.docx)**.

## Features

- Interactive UI with drag-and-drop resume upload
- Resume parsing for PDF, DOCX, and TXT
- Keyword extraction & matching against the job description
- Automatic resume reordering/tailoring + generated summary
- Match-score visualization (matched vs. missing keywords)
- Loading screen with progress bar while processing
- Download tailored resume as PDF or DOCX
- Header: Home / Tool / Help / FAQ / Contact nav, language switcher (EN/ES/FR/HI), light/dark mode
- Footer: Home, About Us, Contact, Tools, FAQ links
- Fully responsive (mobile hamburger menu)

## Project Structure

```
resume-tailor-app/
  backend/
    server.js              # Express entry point (also serves the frontend)
    routes/resume.js        # /api/tailor and /api/download endpoints
    utils/parser.js         # PDF/DOCX/TXT text extraction
    utils/tailor.js         # Keyword extraction + resume tailoring logic
    utils/generator.js      # DOCX/PDF file generation
    uploads/, outputs/       # Temp storage (auto-created, auto-cleaned)
  frontend/
    index.html
    css/style.css
    js/app.js               # UI logic, API calls
    js/i18n.js               # Language translations
```

## How it works

1. You upload a resume and paste a job description.
2. The backend extracts the resume text and pulls key skills/terms from the job description
   (using a curated skills list plus frequency analysis).
3. It scores each resume line against those keywords, reorders experience bullet points by
   relevance, inserts/updates a tailored professional summary, and adds a "Key Skills" line
   with matched keywords.
4. It generates both a `.docx` and a `.pdf` version of the result and returns a match score
   plus a live preview.
5. You download whichever format you need.

> Note: This uses rule-based keyword matching (no external AI API required), so it runs
> fully offline once dependencies are installed — nothing leaves your machine.

## Setup & Run

Requires **Node.js 18+**.

```bash
cd backend
npm install
npm start
```

Then open **http://localhost:5000** in your browser — the backend serves the frontend
automatically, so you only need to run one process.

(Optional) For backend auto-reload during development:
```bash
npm run dev
```

### Running frontend/backend separately (optional)

If you'd rather serve the frontend from a different static server/port, you can — just make
sure `frontend/js/app.js`'s `API_BASE` points at wherever the backend is running
(defaults to `http://localhost:5000` when not served from port 5000 itself).

## Notes & Limitations

- Uploaded files are deleted immediately after processing; generated PDF/DOCX outputs are
  auto-deleted after 1 hour (or on server restart, since job data is stored in memory).
- Max upload size: 8MB. Supported input formats: PDF, DOCX, TXT (legacy `.doc` is not supported).
- Scanned/image-based PDFs (no selectable text) can't be parsed — use a text-based PDF or DOCX.
- The tailoring logic is deterministic and rule-based; it does not fabricate experience —
  it only reorders, highlights, and summarizes content that's already in your resume.
- The Contact form on the frontend is a UI demo only (no email is actually sent).

## Tech Stack

- **Backend:** Node.js, Express, Multer (uploads), pdf2json (PDF parsing), mammoth (DOCX
  parsing), `docx` (DOCX generation), `pdfkit` (PDF generation)
- **Frontend:** Vanilla HTML/CSS/JS (no build step), CSS variables for theming
