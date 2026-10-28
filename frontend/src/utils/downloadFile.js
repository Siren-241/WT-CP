/**
 * Trigger a file download from a Blob object.
 * @param {Blob} blob        - The file content as a Blob
 * @param {string} filename  - Suggested filename for download
 * @param {string} mimeType  - MIME type (e.g., 'text/csv', 'application/pdf')
 */
export function downloadFile(blob, filename, mimeType) {
  const url = URL.createObjectURL(new Blob([blob], { type: mimeType }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  // Revoke the object URL after a short delay to allow the download to start
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
