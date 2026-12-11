/**
 * RFC-4180 compliant CSV cell escaping and file download utility.
 * Neutralizes spreadsheet formula prefixes (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  if (/[",\r\n]/.test(safeText)) {
    return `"${safeText.replace(/"/g, '""')}"`;
  }
  return `"${safeText}"`;
}

export function buildCsvContent(headers, rows) {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...bodyLines].join('\r\n');
}

export function downloadBlob(blobOrText, filename, mimeType = 'text/csv;charset=utf-8;') {
  const blob = blobOrText instanceof Blob ? blobOrText : new Blob([blobOrText], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
