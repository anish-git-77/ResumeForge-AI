const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const resumeRoutes = require('./routes/resume');

const app = express();
const PORT = process.env.PORT || 5000;

// Ensure required dirs exist
['uploads', 'outputs'].forEach((dir) => {
  const dirPath = path.join(__dirname, dir);
  if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
});

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api', resumeRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Resume Tailor backend is running.' });
});

// Serve frontend (static) so the whole app can run from one process
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');
if (fs.existsSync(FRONTEND_DIR)) {
  app.use(express.static(FRONTEND_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
  });
}

// Error handler (e.g. multer errors)
app.use((err, req, res, next) => {
  console.error(err.message);
  const status = err.message && err.message.includes('Only PDF, DOCX, or TXT') ? 400 : (err.status || 500);
  res.status(status).json({ error: err.message || 'Server error.' });
});

// Safety net: log unexpected errors from third-party libs instead of crashing the process
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception (non-fatal, server stays up):', err.message);
});
process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection (non-fatal, server stays up):', err);
});

app.listen(PORT, () => {
  console.log(`✅ Resume Tailor backend running at http://localhost:${PORT}`);
});
