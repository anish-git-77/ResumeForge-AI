const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const { extractResumeText } = require('../utils/parser');
const { tailorResume } = require('../utils/tailor');
const { generateDocx, generatePdf } = require('../utils/generator');

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const OUTPUT_DIR = path.join(__dirname, '..', 'outputs');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const id = uuidv4();
    cb(null, `${id}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 }, // 8MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.docx', '.txt'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.includes(ext)) {
      return cb(new Error('Only PDF, DOCX, or TXT files are allowed.'));
    }
    cb(null, true);
  },
});

// In-memory job store for generated files (fine for local/demo use)
const jobStore = new Map();

router.post('/tailor', upload.single('resume'), async (req, res) => {
  const filePath = req.file ? req.file.path : null;
  try {
    const jobDescription = (req.body.jobDescription || '').trim();
    if (!req.file) {
      return res.status(400).json({ error: 'No resume file uploaded.' });
    }
    if (!jobDescription || jobDescription.length < 20) {
      return res
        .status(400)
        .json({ error: 'Please provide a valid job description (at least 20 characters).' });
    }

    const { lines } = await extractResumeText(
      filePath,
      req.file.mimetype,
      req.file.originalname
    );

    if (!lines.length) {
      return res
        .status(422)
        .json({ error: 'Could not read any text from the uploaded resume. Try another file.' });
    }

    const tailored = tailorResume(lines, jobDescription);

    const jobId = uuidv4();
    const docxPath = path.join(OUTPUT_DIR, `${jobId}.docx`);
    const pdfPath = path.join(OUTPUT_DIR, `${jobId}.pdf`);

    await generateDocx(tailored, docxPath);
    await generatePdf(tailored, pdfPath);

    jobStore.set(jobId, { docxPath, pdfPath, createdAt: Date.now() });

    // Clean up upload
    fs.unlink(filePath, () => {});

    res.json({
      jobId,
      matchScore: tailored.matchScore,
      matchedKeywords: tailored.matchedKeywords,
      missingKeywords: tailored.missingKeywords,
      jobTitle: tailored.jobTitle || 'this role',
      summary: tailored.generatedSummary,
      sections: tailored.sections,
      downloads: {
        docx: `/api/download/${jobId}/docx`,
        pdf: `/api/download/${jobId}/pdf`,
      },
    });
  } catch (err) {
    if (filePath && fs.existsSync(filePath)) fs.unlink(filePath, () => {});
    console.error(err);
    res.status(500).json({ error: err.message || 'Something went wrong while tailoring the resume.' });
  }
});

router.get('/download/:jobId/:format', (req, res) => {
  const { jobId, format } = req.params;
  const job = jobStore.get(jobId);
  if (!job) return res.status(404).json({ error: 'File not found or expired.' });

  if (format === 'docx') {
    return res.download(job.docxPath, 'tailored-resume.docx');
  }
  if (format === 'pdf') {
    return res.download(job.pdfPath, 'tailored-resume.pdf');
  }
  res.status(400).json({ error: 'Invalid format. Use pdf or docx.' });
});

// Periodic cleanup of files older than 1 hour
setInterval(() => {
  const now = Date.now();
  for (const [jobId, job] of jobStore.entries()) {
    if (now - job.createdAt > 60 * 60 * 1000) {
      fs.unlink(job.docxPath, () => {});
      fs.unlink(job.pdfPath, () => {});
      jobStore.delete(jobId);
    }
  }
}, 15 * 60 * 1000);

module.exports = router;
