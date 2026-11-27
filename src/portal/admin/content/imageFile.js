/**
 * Turn a chosen image file into a data URL that is small enough to store with the website content.
 * Photos are downscaled and re-encoded as WebP (which keeps transparency); SVG and GIF are kept as they are.
 */

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const MAX_EDGE = { brand: 640, team: 900, cases: 1600 };
const DEFAULT_MAX_EDGE = 1920;

export function checkImageFile(file) {
  if (!file) return 'No file was chosen.';
  if (!/^image\//.test(file.type)) return `"${file.name}" is not an image. Use JPG, PNG, WebP, GIF or SVG.`;
  if (file.size > MAX_UPLOAD_BYTES) return `"${file.name}" is larger than 10 MB. Choose a smaller image.`;
  return null;
}

const readAsDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
  reader.readAsDataURL(file);
});

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('That file could not be opened as an image.'));
  img.src = src;
});

export async function prepareImage(file, gallery) {
  const problem = checkImageFile(file);
  if (problem) throw new Error(problem);
  const original = await readAsDataUrl(file);
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') return original;

  const img = await loadImage(original);
  const maxEdge = MAX_EDGE[gallery] || DEFAULT_MAX_EDGE;
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  const compressed = canvas.toDataURL('image/webp', 0.82);
  // Browsers without WebP encoding return a PNG, which can be bigger than the original: keep whichever is smaller.
  return compressed.length < original.length ? compressed : original;
}
