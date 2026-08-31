const STOPWORDS = new Set(
  `a about above after again against all am an and any are aren't as at be because been
  before being below between both but by can't cannot could couldn't did didn't do does
  doesn't doing don't down during each few for from further had hadn't has hasn't have
  haven't having he he'd he'll he's her here here's hers herself him himself his how how's
  i i'd i'll i'm i've if in into is isn't it it's its itself let's me more most mustn't my
  myself no nor not of off on once only or other ought our ours ourselves out over own
  same shan't she she'd she'll she's should shouldn't so some such than that that's the
  their theirs them themselves then there there's these they they'd they'll they're they've
  this those through to too under until up very was wasn't we we'd we'll we're we've were
  weren't what what's when when's where where's which while who who's whom why why's with
  won't would wouldn't you you'd you'll you're you've your yours yourself yourselves will
  strong ability including using etc within across role team work years experience
  looking join company job description responsibilities requirements preferred plus
  including help ensure new must have knowledge understanding excellent good great`
    .split(/\s+/)
    .filter(Boolean)
);

// A curated list of common professional / tech / soft skills to prioritize when found
const SKILL_HINTS = [
  'javascript','typescript','python','java','c\\+\\+','c#','react','angular','vue','node',
  'express','django','flask','spring','sql','nosql','mongodb','postgresql','mysql','aws',
  'azure','gcp','docker','kubernetes','ci/cd','git','agile','scrum','rest','api','graphql',
  'machine learning','deep learning','tensorflow','pytorch','data analysis','excel','tableau',
  'power bi','sql server','html','css','sass','figma','photoshop','illustrator','ui/ux',
  'leadership','communication','project management','stakeholder management','budgeting',
  'sales','marketing','seo','sem','content strategy','copywriting','salesforce','hubspot',
  'customer service','negotiation','analytics','forecasting','logistics','supply chain',
  'accounting','finance','financial modeling','quickbooks','sap','erp','crm','testing',
  'qa','automation','selenium','jira','confluence','linux','bash','shell scripting',
  'security','cybersecurity','networking','devops','microservices','architecture'
];

function extractKeywordsFromJD(jdText) {
  const lowerJD = jdText.toLowerCase();

  // 1. Curated skill hints present in JD
  const matchedHints = SKILL_HINTS.filter((skill) => {
    const re = new RegExp(`\\b${skill}\\b`, 'i');
    return re.test(lowerJD);
  });

  // 2. Frequency-based extraction of significant single/bi-gram words
  const words = lowerJD
    .replace(/[^a-z0-9+#./\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));

  const freq = {};
  words.forEach((w) => {
    freq[w] = (freq[w] || 0) + 1;
  });

  const frequent = Object.entries(freq)
    .filter(([w, c]) => c >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([w]) => w);

  // Merge, dedupe, keep readable casing (title case for display)
  const merged = Array.from(new Set([...matchedHints, ...frequent]));

  return merged.slice(0, 25).map((k) => k.replace(/\\\+\\\+/g, '++'));
}

function extractJobTitle(jdText) {
  const lines = jdText.split('\n').map((l) => l.trim()).filter(Boolean);
  // Heuristic: first non-empty short line, or a line containing "Job Title:" etc.
  const titleLine = lines.find((l) => /job title|position|role[:\-]/i.test(l));
  if (titleLine) {
    return titleLine.replace(/job title|position|role/i, '').replace(/[:\-]/g, '').trim();
  }
  if (lines.length && lines[0].length < 80) return lines[0];
  return null;
}

/**
 * Scores each line of the resume by how many JD keywords it contains.
 */
function scoreLines(lines, keywords) {
  return lines.map((line) => {
    const lower = line.toLowerCase();
    let score = 0;
    const hits = [];
    keywords.forEach((kw) => {
      const re = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (re.test(lower)) {
        score += 1;
        hits.push(kw);
      }
    });
    return { line, score, hits };
  });
}

/**
 * Detects which resume "section" a line belongs to using common headers.
 */
const SECTION_HEADERS = [
  'summary','objective','experience','work experience','professional experience',
  'education','skills','technical skills','projects','certifications','achievements',
  'awards','publications','languages','interests','volunteer'
];

function isSectionHeader(line) {
  const clean = line.trim().toLowerCase().replace(/[:]/g, '');
  return SECTION_HEADERS.some((h) => clean === h || clean.startsWith(h));
}

/**
 * Splits resume lines into sections keyed by header name (original casing preserved for header).
 */
function splitIntoSections(lines) {
  const sections = [];
  let current = { header: 'Header', lines: [] };

  lines.forEach((line) => {
    if (isSectionHeader(line)) {
      if (current.lines.length) sections.push(current);
      current = { header: line, lines: [] };
    } else {
      current.lines.push(line);
    }
  });
  if (current.lines.length) sections.push(current);
  return sections;
}

/**
 * Main tailoring function.
 * Produces a structured "tailoredResume" object ready for doc/pdf generation,
 * plus a match report.
 */
function tailorResume(resumeLines, jdText) {
  const keywords = extractKeywordsFromJD(jdText);
  const jobTitle = extractJobTitle(jdText);
  const sections = splitIntoSections(resumeLines);

  const scoredAll = scoreLines(resumeLines, keywords);
  const matchedKeywords = Array.from(
    new Set(scoredAll.flatMap((s) => s.hits))
  );
  const missingKeywords = keywords.filter(
    (k) => !matchedKeywords.some((m) => m.toLowerCase() === k.toLowerCase())
  );

  const matchScore = keywords.length
    ? Math.round((matchedKeywords.length / keywords.length) * 100)
    : 0;

  // Reorder bullets within Experience-like sections by relevance score (desc),
  // keeping non-bullet / header-ish lines (short lines without periods) in place at top of block.
  const tailoredSections = sections.map((sec) => {
    const isExperienceLike = /experience|projects|achievements/i.test(sec.header);
    if (!isExperienceLike) {
      return { header: sec.header, lines: sec.lines };
    }
    const scored = scoreLines(sec.lines, keywords);
    // Keep lines that look like job/company/date headers (short, no bullet char) in original order,
    // sort bullet-like lines (start with -, •, *, or long sentences) by score.
    const bulletLike = (l) => /^[-•*]/.test(l.trim()) || l.trim().length > 45;
    const headerLines = [];
    const bulletLines = [];
    scored.forEach((s) => {
      if (bulletLike(s.line)) bulletLines.push(s);
      else headerLines.push(s);
    });
    bulletLines.sort((a, b) => b.score - a.score);

    // Re-merge in original relative grouping is complex; simplest robust approach:
    // keep the original order but move highest scoring bullets up within their sub-block.
    // We do a lightweight interleave: emit header lines exactly where they occur, and
    // for consecutive bullet runs, sort just that run.
    const finalLines = [];
    let bulletBuffer = [];
    const flushBuffer = () => {
      bulletBuffer.sort((a, b) => b.score - a.score);
      bulletBuffer.forEach((b) => finalLines.push(b.line));
      bulletBuffer = [];
    };
    sec.lines.forEach((line) => {
      if (bulletLike(line)) {
        const found = scored.find((s) => s.line === line);
        bulletBuffer.push(found || { line, score: 0 });
      } else {
        flushBuffer();
        finalLines.push(line);
      }
    });
    flushBuffer();

    return { header: sec.header, lines: finalLines };
  });

  // Build a tailored professional summary
  const topKeywords = matchedKeywords.slice(0, 6);
  const summaryKeywordPhrase = topKeywords.length
    ? topKeywords.slice(0, 5).join(', ')
    : 'the core requirements of this role';
  const roleClause = jobTitle ? `the ${jobTitle} position` : 'this role';
  const generatedSummary = `Results-driven professional targeting ${roleClause}, bringing hands-on expertise in ${summaryKeywordPhrase}. Proven track record delivering measurable impact, with skills closely aligned to this role's requirements.`;

  // Insert or replace a Summary section right after Header
  const hasSummary = tailoredSections.some((s) =>
    /summary|objective/i.test(s.header)
  );
  let finalSections = [];
  if (hasSummary) {
    finalSections = tailoredSections.map((s) =>
      /summary|objective/i.test(s.header)
        ? { header: s.header, lines: [generatedSummary] }
        : s
    );
  } else {
    finalSections = [];
    tailoredSections.forEach((s, idx) => {
      finalSections.push(s);
      if (idx === 0) {
        finalSections.push({ header: 'Professional Summary', lines: [generatedSummary] });
      }
    });
  }

  // Add / augment a "Key Skills" section with matched + relevant missing keywords the user may want to add
  const skillsSectionIdx = finalSections.findIndex((s) => /skills/i.test(s.header));
  const skillsLine = Array.from(new Set([...matchedKeywords])).join(' • ');
  if (skillsSectionIdx >= 0 && skillsLine) {
    finalSections[skillsSectionIdx].lines = Array.from(
      new Set([...finalSections[skillsSectionIdx].lines, skillsLine])
    );
  } else if (skillsLine) {
    finalSections.push({ header: 'Key Skills', lines: [skillsLine] });
  }

  return {
    jobTitle,
    keywords,
    matchedKeywords,
    missingKeywords,
    matchScore,
    sections: finalSections,
    generatedSummary,
  };
}

module.exports = { tailorResume, extractKeywordsFromJD };
