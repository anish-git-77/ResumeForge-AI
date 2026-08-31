const fs = require('fs');
const path = require('path');
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Spacing,
} = require('docx');
const PDFDocument = require('pdfkit');

async function generateDocx(tailored, outputPath) {
  const children = [];

  children.push(
    new Paragraph({
      text: 'Tailored Resume',
      heading: HeadingLevel.TITLE,
      spacing: { after: 200 },
    })
  );

  tailored.sections.forEach((sec) => {
    if (sec.header !== 'Header') {
      children.push(
        new Paragraph({
          text: sec.header.toUpperCase(),
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 120 },
        })
      );
    }
    sec.lines.forEach((line) => {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: line, size: 22 })],
          spacing: { after: 80 },
        })
      );
    });
  });

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(outputPath, buffer);
  return outputPath;
}

function generatePdf(tailored, outputPath) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50 });
      const stream = fs.createWriteStream(outputPath);
      doc.pipe(stream);

      doc.fontSize(20).font('Helvetica-Bold').text('Tailored Resume', { align: 'left' });
      doc.moveDown(0.5);

      tailored.sections.forEach((sec) => {
        if (sec.header !== 'Header') {
          doc.moveDown(0.6);
          doc
            .fontSize(13)
            .font('Helvetica-Bold')
            .fillColor('#2b2b2b')
            .text(sec.header.toUpperCase());
          doc.moveDown(0.2);
        }
        doc.fontSize(10.5).font('Helvetica').fillColor('#000000');
        sec.lines.forEach((line) => {
          doc.text(line, { align: 'left' });
        });
      });

      doc.end();
      stream.on('finish', () => resolve(outputPath));
      stream.on('error', reject);
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generateDocx, generatePdf };
