// Export helpers for downloadable reports. Kept free of React so the CSV
// building logic can be unit tested in isolation.

function escapeCsv(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function csvRow(values = []) {
  return values.map(escapeCsv).join(',');
}

/**
 * Build a CSV document from an ordered list of sections.
 * A section is `{ title?, note?, headers?, rows? }`.
 */
export function buildCsv(sections = []) {
  const lines = [];
  sections.forEach((section, index) => {
    if (index > 0) lines.push('');
    if (section.title) lines.push(csvRow([section.title]));
    if (section.note) lines.push(csvRow([section.note]));
    if (section.headers) lines.push(csvRow(section.headers));
    (section.rows || []).forEach((row) => lines.push(csvRow(row)));
  });
  return lines.join('\n');
}

/** Trigger a client-side file download for a text payload. */
export function downloadTextFile(filename, content, mime = 'text/csv;charset=utf-8;') {
  if (typeof document === 'undefined') return;
  const blob = new Blob([`\uFEFF${content}`], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
