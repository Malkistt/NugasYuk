/**
 * Utilitas untuk membedah dan menghasilkan URL Google Drive tanpa OAuth / API key.
 * Mendukung format:
 * - https://drive.google.com/file/d/{id}/view
 * - https://drive.google.com/open?id={id}
 * - https://drive.google.com/drive/folders/{id}
 * - https://drive.google.com/uc?id={id}
 * - plain ID
 */
const parseDriveUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;

  const trimmed = rawUrl.trim();
  let fileId = null;
  let isFolder = false;

  // Regex pencocokan URL Google Drive
  const fileRegex = /\/file\/d\/([a-zA-Z0-9_-]+)/;
  const openRegex = /[?&]id=([a-zA-Z0-9_-]+)/;
  const folderRegex = /\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/;
  const ucRegex = /\/uc\?(?:.*&)?id=([a-zA-Z0-9_-]+)/;

  if (folderRegex.test(trimmed)) {
    const match = trimmed.match(folderRegex);
    fileId = match ? match[1] : null;
    isFolder = true;
  } else if (fileRegex.test(trimmed)) {
    const match = trimmed.match(fileRegex);
    fileId = match ? match[1] : null;
  } else if (openRegex.test(trimmed)) {
    const match = trimmed.match(openRegex);
    fileId = match ? match[1] : null;
  } else if (ucRegex.test(trimmed)) {
    const match = trimmed.match(ucRegex);
    fileId = match ? match[1] : null;
  } else if (/^[a-zA-Z0-9_-]{25,}$/.test(trimmed)) {
    fileId = trimmed;
  }

  if (!fileId) {
    return {
      fileId: null,
      isFolder: false,
      rawUrl: trimmed,
      previewUrl: trimmed,
      downloadUrl: trimmed,
    };
  }

  if (isFolder) {
    return {
      fileId,
      isFolder: true,
      rawUrl: trimmed,
      previewUrl: `https://drive.google.com/drive/folders/${fileId}`,
      downloadUrl: `https://drive.google.com/drive/folders/${fileId}`,
    };
  }

  return {
    fileId,
    isFolder: false,
    rawUrl: trimmed,
    previewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
    downloadUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
  };
};

module.exports = {
  parseDriveUrl,
};

