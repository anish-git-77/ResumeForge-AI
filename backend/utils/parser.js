const fs = require('fs');
const PDFParser = require('pdf2json');
const mammoth = require('mammoth');

/**
 * Extracts text from a PDF using pdf2json (handles a wider variety of
 * PDF producers than the older pdf-parse library, e.g. PDFs from pdfkit).
 */
function extractWithPdf2Json(filePath) {
  return new Promise((resolve, reject) => {
    const parser = new PDFParser();
    parser.on('pdfParser_dataError', (errData) =>
      reject(new Error(errData.parserError || 'Failed to parse PDF.'))
    );
    parser.on('pdfParser_dataReady', (pdfData) => {
      let text = '';
      (pdfData.Pages || []).forEach((page) => {
        (page.Texts || []).forEach((t) => {
          (t.R || []).forEach((r) => {
            let str = r.T || '';
            try {
              str = decodeURIComponent(str);
            } catch (e) {
              // leave as-is if it can't be decoded
            }
            text += str + ' ';
          });
        });
        text += '\n';
      });
      resolve(text);
    });
    parser.loadPDF(filePath);
  });
}

async function extractPdfText(filePath) {
  const text = await extractWithPdf2Json(filePath);
  if (!text || !text.trim().length) {
    throw new Error(
      'Could not extract any text from this PDF. It may be a scanned image — try a text-based PDF or DOCX instead.'
    );
  }
  return text;
}

/**
 * Extracts raw text + rough line structure from an uploaded resume file.
 * Supports .pdf and .docx
 */
async function extractResumeText(filePath, mimeType, originalName) {
  const ext = (originalName.split('.').pop() || '').toLowerCase();

  let rawText = '';

  if (ext === 'pdf' || mimeType === 'application/pdf') {
    rawText = await extractPdfText(filePath);
  } else if (
    ext === 'docx' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const buffer = fs.readFileSync(filePath);
    const result = await mammoth.extractRawText({ buffer });
    rawText = result.value;
  } else if (ext === 'doc') {
    throw new Error('Legacy .doc files are not supported. Please upload .docx or .pdf.');
  } else if (ext === 'txt') {
    rawText = fs.readFileSync(filePath, 'utf-8');
  } else {
    throw new Error('Unsupported file type. Please upload a PDF or DOCX resume.');
  }

  // Normalize line breaks, strip excessive blank lines
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l, idx, arr) => !(l === '' && arr[idx - 1] === ''));

  return {
    rawText,
    lines: lines.filter((l) => l.length > 0),
  };
}

module.exports = { extractResumeText };
