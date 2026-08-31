(function () {
  const API_BASE = window.location.origin.includes('5000') || window.location.port === '5000'
    ? '' // served from same backend
    : 'http://localhost:5000';

  // ---------- THEME ----------
  const body = document.body;
  const themeToggle = document.getElementById('themeToggle');
  const iconSun = document.getElementById('iconSun');
  const iconMoon = document.getElementById('iconMoon');

  function setTheme(theme) {
    body.setAttribute('data-theme', theme);
    localStorage.setItem('resumefit_theme', theme);
    iconSun.style.display = theme === 'dark' ? 'none' : 'block';
    iconMoon.style.display = theme === 'dark' ? 'block' : 'none';
  }
  const savedTheme = localStorage.getItem('resumefit_theme') ||
    (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  setTheme(savedTheme);
  themeToggle.addEventListener('click', () => {
    const current = body.getAttribute('data-theme');
    setTheme(current === 'dark' ? 'light' : 'dark');
  });

  // ---------- LANGUAGE ----------
  const langSelect = document.getElementById('langSelect');
  const savedLang = localStorage.getItem('resumefit_lang') || 'en';
  langSelect.value = savedLang;
  applyTranslations(savedLang);
  langSelect.addEventListener('change', (e) => applyTranslations(e.target.value));

  // ---------- MOBILE NAV ----------
  const hamburgerBtn = document.getElementById('hamburgerBtn');
  const mainNav = document.getElementById('mainNav');
  hamburgerBtn.addEventListener('click', () => mainNav.classList.toggle('open'));
  mainNav.querySelectorAll('a').forEach((a) =>
    a.addEventListener('click', () => mainNav.classList.remove('open'))
  );

  // ---------- YEAR ----------
  document.getElementById('year').textContent = new Date().getFullYear();

  // ---------- FILE UPLOAD ----------
  const dropzone = document.getElementById('dropzone');
  const resumeInput = document.getElementById('resumeInput');
  const fileInfo = document.getElementById('fileInfo');
  const fileNameEl = document.getElementById('fileName');
  const removeFileBtn = document.getElementById('removeFile');
  let selectedFile = null;

  dropzone.addEventListener('click', (e) => {
    if (e.target.closest('#removeFile')) return;
    resumeInput.click();
  });
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
  });
  resumeInput.addEventListener('change', (e) => {
    if (e.target.files.length) handleFile(e.target.files[0]);
  });
  removeFileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    selectedFile = null;
    resumeInput.value = '';
    fileInfo.hidden = true;
  });

  function handleFile(file) {
    const allowedExt = ['pdf', 'docx', 'txt'];
    const ext = file.name.split('.').pop().toLowerCase();
    if (!allowedExt.includes(ext)) {
      showError('Please upload a PDF, DOCX, or TXT file.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      showError('File is too large. Max size is 8MB.');
      return;
    }
    selectedFile = file;
    fileNameEl.textContent = `${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
    fileInfo.hidden = false;
    clearError();
  }

  // ---------- JOB DESCRIPTION ----------
  const jdInput = document.getElementById('jdInput');
  const jdCharCount = document.getElementById('jdCharCount');
  jdInput.addEventListener('input', () => {
    jdCharCount.textContent = jdInput.value.length;
  });

  // ---------- ERROR HANDLING ----------
  const formError = document.getElementById('formError');
  function showError(msg) {
    formError.textContent = msg;
    formError.hidden = false;
  }
  function clearError() {
    formError.hidden = true;
    formError.textContent = '';
  }

  // ---------- TAILOR ACTION ----------
  const tailorBtn = document.getElementById('tailorBtn');
  const loadingScreen = document.getElementById('loadingScreen');
  const progressFill = document.getElementById('progressFill');
  const resultsSection = document.getElementById('resultsSection');

  let currentJobId = null;

  tailorBtn.addEventListener('click', async () => {
    clearError();

    if (!selectedFile) {
      showError('Please upload your resume first.');
      return;
    }
    if (jdInput.value.trim().length < 20) {
      showError('Please paste a job description (at least 20 characters).');
      return;
    }

    resultsSection.hidden = true;
    loadingScreen.hidden = false;
    tailorBtn.disabled = true;
    animateProgress();

    try {
      const formData = new FormData();
      formData.append('resume', selectedFile);
      formData.append('jobDescription', jdInput.value.trim());

      const res = await fetch(`${API_BASE}/api/tailor`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Something went wrong. Please try again.');
      }

      renderResults(data);
    } catch (err) {
      showError(err.message || 'Network error — is the backend running?');
    } finally {
      loadingScreen.hidden = true;
      tailorBtn.disabled = false;
      progressFill.style.width = '0%';
    }
  });

  function animateProgress() {
    let pct = 0;
    const interval = setInterval(() => {
      if (loadingScreen.hidden) {
        clearInterval(interval);
        return;
      }
      pct = Math.min(pct + Math.random() * 12, 92);
      progressFill.style.width = pct + '%';
    }, 300);
  }

  function renderResults(data) {
    currentJobId = data.jobId;

    // Score circle
    const scoreCircle = document.getElementById('scoreCircle');
    const scoreValue = document.getElementById('scoreValue');
    scoreValue.textContent = `${data.matchScore}%`;
    scoreCircle.style.background = `conic-gradient(var(--accent) ${data.matchScore * 3.6}deg, var(--border) 0deg)`;

    document.getElementById('detectedJobTitle').textContent = `Target role: ${data.jobTitle}`;

    const matchedEl = document.getElementById('matchedKeywords');
    matchedEl.innerHTML = data.matchedKeywords.length
      ? data.matchedKeywords.map((k) => `<span>${escapeHtml(k)}</span>`).join('')
      : '<span>—</span>';

    const missingEl = document.getElementById('missingKeywords');
    missingEl.innerHTML = data.missingKeywords.length
      ? data.missingKeywords.slice(0, 12).map((k) => `<span>${escapeHtml(k)}</span>`).join('')
      : '<span>None — great match!</span>';

    // Preview
    const preview = document.getElementById('resumePreview');
    preview.innerHTML = data.sections
      .map((sec) => {
        const header = sec.header !== 'Header' ? `<h5>${escapeHtml(sec.header)}</h5>` : '';
        const body = sec.lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('');
        return header + body;
      })
      .join('');

    resultsSection.hidden = false;
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ---------- DOWNLOADS ----------
  document.getElementById('downloadPdf').addEventListener('click', () => {
    if (!currentJobId) return;
    window.location.href = `${API_BASE}/api/download/${currentJobId}/pdf`;
  });
  document.getElementById('downloadDocx').addEventListener('click', () => {
    if (!currentJobId) return;
    window.location.href = `${API_BASE}/api/download/${currentJobId}/docx`;
  });

  // ---------- START OVER ----------
  document.getElementById('startOverBtn').addEventListener('click', () => {
    resultsSection.hidden = true;
    selectedFile = null;
    resumeInput.value = '';
    fileInfo.hidden = true;
    jdInput.value = '';
    jdCharCount.textContent = '0';
    document.getElementById('tool').scrollIntoView({ behavior: 'smooth' });
  });

  // ---------- CONTACT FORM (demo only) ----------
  const contactForm = document.getElementById('contactForm');
  const contactSuccess = document.getElementById('contactSuccess');
  contactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    contactSuccess.hidden = false;
    contactForm.reset();
    setTimeout(() => (contactSuccess.hidden = true), 4000);
  });
})();
