// Shared color contrast & photo date (EXIF) helpers

export function parseHex(hex) {
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

export function rgbLuminance(r, g, b) {
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function hexLuminance(hex) {
  const rgb = parseHex(hex);
  return rgb ? rgbLuminance(rgb[0], rgb[1], rgb[2]) : 0.2;
}

export function getReadableTextColor(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  let [r, g, b] = rgb;
  const bgLum = rgbLuminance(253, 248, 240);
  const contrast = (l1, l2) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  let lum = rgbLuminance(r, g, b);
  let steps = 0;
  while (contrast(bgLum, lum) < 4.8 && steps < 30) {
    r = Math.max(0, Math.floor(r * 0.88));
    g = Math.max(0, Math.floor(g * 0.88));
    b = Math.max(0, Math.floor(b * 0.88));
    lum = rgbLuminance(r, g, b);
    steps++;
  }
  return `rgb(${r}, ${g}, ${b})`;
}

export function getOnAccentColor(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return '#ffffff';
  return rgbLuminance(rgb[0], rgb[1], rgb[2]) > 0.35 ? '#1f1f14' : '#ffffff';
}

export function darkenHex(hex, factor = 0.82) {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  const [r, g, b] = rgb.map((c) => Math.max(0, Math.floor(c * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

// Format YYYY-MM-DD in local time
export function toYmd(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Resolve a Firestore memory or profileNote into a sortable Date object
export function getEntryDate(entry) {
  if (entry?.takenAt && /^\d{4}-\d{2}-\d{2}/.test(entry.takenAt)) {
    const [y, m, d] = entry.takenAt.slice(0, 10).split('-').map(Number);
    const created = entry.createdAt?.toDate ? entry.createdAt.toDate() : null;
    if (created && !isNaN(created.getTime())) {
      return new Date(y, m - 1, d, created.getHours(), created.getMinutes(), created.getSeconds());
    }
    return new Date(y, m - 1, d, 12, 0, 0);
  }
  if (entry?.createdAt?.toDate) return entry.createdAt.toDate();
  if (entry?.createdAt) {
    const d = new Date(entry.createdAt);
    if (!isNaN(d.getTime())) return d;
  }
  return new Date(0);
}

export function formatShortDate(date) {
  if (!date || isNaN(date.getTime()) || date.getTime() === 0) return '';
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function formatMonthYear(date) {
  if (!date || isNaN(date.getTime()) || date.getTime() === 0) return 'Undated';
  return date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

export function getMonthKey(date) {
  if (!date || isNaN(date.getTime()) || date.getTime() === 0) return '0000-00';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

// Read the photo's real "date taken" from EXIF metadata on the phone (via exifr),
// falling back to file.lastModified and then today.
export async function extractPhotoDate(file) {
  try {
    const exifr = await import('exifr');
    const parseFn = exifr.parse || exifr.default?.parse;
    if (parseFn) {
      const data = await parseFn(file, ['DateTimeOriginal', 'CreateDate']);
      const dt = data?.DateTimeOriginal || data?.CreateDate;
      if (dt instanceof Date && !isNaN(dt.getTime())) {
        return { date: toYmd(dt), source: 'camera' };
      }
    }
  } catch {
    // Screenshots and messaging apps strip EXIF — fall back quietly.
  }
  if (file?.lastModified) {
    const dt = new Date(file.lastModified);
    if (!isNaN(dt.getTime())) {
      return { date: toYmd(dt), source: 'file' };
    }
  }
  return { date: toYmd(new Date()), source: 'today' };
}
