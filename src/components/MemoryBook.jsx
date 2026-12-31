import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { TEXT_TEMPLATES, PHOTO_FRAMES } from '../data/templates';
import { optimizeCloudinaryUrl } from '../firebase/storage';
import {
  getOnAccentColor,
  getEntryDate,
  formatShortDate,
  toYmd,
} from '../utils/colorAndDate';
import './LittleWinsBook.css';

export const BOOK_FONT_OPTIONS = [
  { id: 'Mansalva', label: 'mansalva', css: "'Mansalva', cursive" },
  { id: 'Nanum Pen Script', label: 'nanum pen', css: "'Nanum Pen Script', cursive" },
  { id: 'Caveat', label: 'caveat', css: "'Caveat', cursive" },
  { id: 'Dancing Script', label: 'dancing', css: "'Dancing Script', cursive" },
  { id: 'Shadows Into Light', label: 'shadows', css: "'Shadows Into Light', cursive" },
  { id: 'Patrick Hand', label: 'patrick hand', css: "'Patrick Hand', cursive" },
  { id: 'Indie Flower', label: 'indie flower', css: "'Indie Flower', cursive" },
  { id: 'Kalam', label: 'kalam', css: "'Kalam', cursive" },
  { id: 'Architects Daughter', label: 'architect', css: "'Architects Daughter', cursive" },
  { id: 'Permanent Marker', label: 'marker', css: "'Permanent Marker', cursive" },
  { id: 'Gloria Hallelujah', label: 'gloria', css: "'Gloria Hallelujah', cursive" },
  { id: 'Amatic SC', label: 'amatic', css: "'Amatic SC', cursive" },
  { id: 'Pacifico', label: 'pacifico', css: "'Pacifico', cursive" },
  { id: 'Handlee', label: 'handlee', css: "'Handlee', cursive" },
  { id: 'Special Elite', label: 'typewriter', css: "'Special Elite', cursive" },
  { id: 'Homemade Apple', label: 'apple script', css: "'Homemade Apple', cursive" },
  { id: 'Reenie Beanie', label: 'reenie', css: "'Reenie Beanie', cursive" },
  { id: 'Covered By Your Grace', label: 'grace', css: "'Covered By Your Grace', cursive" },
];

export function resolveBookFontCss(fontId) {
  return BOOK_FONT_OPTIONS.find((f) => f.id === fontId)?.css || "'Mansalva', 'Nanum Pen Script', cursive";
}

// Exact Little Wins rendered book covers (all assets in /public/book-art/)
const ART_COVERS = {
  black: '#17181b',
  navy: '#16264f',
  red: '#8c1f1a',
  green: '#1b4a34',
  tan: '#a9713c',
};

const DEFAULT_ROOMMATE_ART = {
  divine: 'red',
  endiong: 'green',
  nova: 'navy',
  esther: 'tan',
};

function hexToRgb(hex) {
  const clean = (hex || '').replace('#', '').trim();
  if (clean.length !== 6) return null;
  const n = parseInt(clean, 16);
  if (isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function resolveBookArtColor(roommateId, customHex) {
  const defaults = {
    divine: '#815a5b',
    endiong: '#2a6d7a',
    nova: '#6a4a7a',
    esther: '#be7d2d',
  };
  const key = (roommateId || '').toLowerCase();
  const norm = (customHex || '').toLowerCase().trim();
  if (!norm || norm === defaults[key]) {
    return DEFAULT_ROOMMATE_ART[key] || 'tan';
  }
  const rgb = hexToRgb(norm);
  if (!rgb) return DEFAULT_ROOMMATE_ART[key] || 'tan';
  let best = 'tan';
  let bestDist = Infinity;
  for (const [name, hex] of Object.entries(ART_COVERS)) {
    const c = hexToRgb(hex);
    if (!c) continue;
    const d = (rgb[0] - c[0]) ** 2 + (rgb[1] - c[1]) ** 2 + (rgb[2] - c[2]) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = name;
    }
  }
  return best;
}

const FRAMES = 20;
const PER = 4;
const BLANK_SPREADS = 40;
const SW = 500;
const SH = 90;
const TAPE_COLORS = ['#d9bd85', '#8fbcae'];
const TILTS = [-1.2, 1.0, 1.4, -0.9];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];
const PAPER_RULES = ['dots', 'lines', 'grid', 'plain'];

function getNoteTemplate(templateId) {
  return TEXT_TEMPLATES.find((t) => t.id === templateId) || TEXT_TEMPLATES[0];
}

function getNoteTemplateInlineStyle(tpl, forZoom = false) {
  const extra = tpl.extraStyle || {};
  const style = {
    backgroundColor: tpl.id === 'washi' ? 'rgba(250, 211, 253, 0.52)' : tpl.bg,
  };
  if (tpl.clipPath) {
    style.clipPath = tpl.clipPath;
    style.borderRadius = '0';
  }
  if (extra.boxShadow) style.boxShadow = extra.boxShadow;
  if (extra.backgroundImage) style.backgroundImage = extra.backgroundImage;
  if (extra.backgroundSize) style.backgroundSize = extra.backgroundSize;
  if (extra.backgroundPositionY) style.backgroundPositionY = extra.backgroundPositionY;
  if (extra.border) style.border = extra.border;
  if (extra.fontFamily) style.fontFamily = extra.fontFamily;
  if (forZoom && tpl.id === 'torn') {
    style.paddingLeft = '36px';
    style.paddingTop = '30px';
  }
  return style;
}

function decorateNoteDom(cardEl, tpl) {
  const inline = getNoteTemplateInlineStyle(tpl, false);
  Object.assign(cardEl.style, inline);
  if (tpl.washiStrips) {
    const topBar = document.createElement('div');
    topBar.className = 'lw-note-washi top';
    topBar.style.backgroundColor = `${tpl.border}88`;
    const bottomBar = document.createElement('div');
    bottomBar.className = 'lw-note-washi bottom';
    bottomBar.style.backgroundColor = `${tpl.border}88`;
    cardEl.append(topBar, bottomBar);
  }
  if (tpl.pinColor) {
    const pin = document.createElement('div');
    pin.className = 'lw-note-pin';
    pin.style.background = tpl.pinColor;
    cardEl.append(pin);
  }
}

function getPhotoFrame(frameId) {
  return PHOTO_FRAMES.find((f) => f.id === frameId) || PHOTO_FRAMES[0];
}

function decoratePhotoDom(printEl, frame, slotIdx) {
  if (frame.clipPath) printEl.style.clipPath = frame.clipPath;
  if (frame.sprockets) {
    ['left', 'right'].forEach((side) => {
      const strip = document.createElement('div');
      strip.className = `lw-sprockets ${side}`;
      for (let k = 0; k < 5; k++) {
        const hole = document.createElement('div');
        hole.className = 'lw-sprocket-hole';
        strip.append(hole);
      }
      printEl.append(strip);
    });
  } else if (frame.taped) {
    ['tl', 'br'].forEach((pos) => {
      const ct = document.createElement('div');
      ct.className = `lw-corner-tape ${pos}`;
      printEl.append(ct);
    });
  } else if (frame.id !== 'gallery' && !frame.clipPath) {
    const tape = document.createElement('div');
    tape.className = 'lw-tape';
    tape.style.setProperty('--tape', TAPE_COLORS[slotIdx % 2]);
    printEl.append(tape);
  }
}

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const sineInOut = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const isPhone = () => (typeof window !== 'undefined' ? window.innerWidth < 700 : false);

function tween(ms, fn) {
  return new Promise((done) => {
    const t0 = performance.now();
    const step = () => {
      const k = clamp((performance.now() - t0) / ms);
      fn(k);
      if (k < 1) requestAnimationFrame(step);
      else done();
    };
    step();
  });
}

// Exact matrix3d perspective quad transform from Little Wins book.js
function quad(p) {
  const s = [[0, 0], [SW, 0], [SW, SH], [0, SH]];
  const M = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = s[i];
    const [X, Y] = p[i];
    M.push([x, y, 1, 0, 0, 0, -x * X, -y * X, X], [0, 0, 0, x, y, 1, -x * Y, -y * Y, Y]);
  }
  for (let c = 0; c < 8; c++) {
    let r = c;
    for (let i = c + 1; i < 8; i++) if (Math.abs(M[i][c]) > Math.abs(M[r][c])) r = i;
    [M[c], M[r]] = [M[r], M[c]];
    for (let i = 0; i < 8; i++) {
      if (i !== c) {
        const k = M[i][c] / M[c][c];
        for (let j = c; j < 9; j++) M[i][j] -= k * M[c][j];
      }
    }
  }
  const h = M.map((row, i) => row[8] / row[i]);
  return `matrix3d(${h[0]},${h[3]},0,${h[6]},${h[1]},${h[4]},0,${h[7]},0,0,1,0,${h[2]},${h[5]},0,1)`;
}

function pagePoly(m, dir) {
  const r = m.u * 2.2;
  const X = (u) => m.sx + dir * u;
  const pts = [[X(0), m.y0]];
  for (let i = 0; i <= 6; i++) {
    const a = (Math.PI / 2) * (i / 6);
    pts.push([X(m.w - r + r * Math.sin(a)), m.y0 + r - r * Math.cos(a)]);
  }
  for (let i = 0; i <= 6; i++) {
    const a = (Math.PI / 2) * (i / 6);
    pts.push([X(m.w - r + r * Math.cos(a)), m.y0 + m.h - r + r * Math.sin(a)]);
  }
  pts.push([X(0), m.y0 + m.h]);
  return pts;
}

function clipPoly(poly, n, M, s) {
  const out = [];
  const f = (q) => s * ((q[0] - M.x) * n.x + (q[1] - M.y) * n.y);
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const fa = f(a);
    const fb = f(b);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

const polyCss = (poly) =>
  poly.length < 3
    ? 'polygon(0 0, 0 0, 0 0)'
    : `polygon(${poly.map((q) => `${q[0].toFixed(2)}px ${q[1].toFixed(2)}px`).join(',')})`;

function loadImg(src) {
  return new Promise((ok, bad) => {
    const im = new Image();
    im.draggable = false;
    im.onload = () => {
      Promise.race([im.decode().catch(() => {}), new Promise((r) => setTimeout(r, 350))]).then(() => ok(im));
    };
    im.onerror = () => bad(new Error(`missing ${src}`));
    im.src = src;
  });
}

async function downloadOriginalPhoto(url, filename) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(objUrl);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

// ── Exact Little Wins rendered book cover on the shelf ──────────────────────
export function BookCoverCard({ roommate, color, entryCount, onOpen, cardRef, highlight }) {
  const artColor = resolveBookArtColor(roommate.id, color);
  const isTan = artColor === 'tan';

  return (
    <motion.button
      ref={cardRef}
      type="button"
      onClick={onOpen}
      animate={highlight ? { scale: [1.07, 0.97, 1] } : undefined}
      transition={highlight ? { duration: 0.44, ease: 'easeOut' } : undefined}
      whileHover={{ y: -6, rotate: -1 }}
      whileTap={{ scale: 0.98 }}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: '3 / 4.55',
        border: 'none',
        padding: 0,
        background: 'transparent',
        cursor: 'pointer',
        overflow: 'visible',
      }}
      aria-label={`Open ${roommate.name}'s memory book`}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          borderRadius: '0.5rem',
        }}
      >
        <img
          src={`/book-art/${artColor}-cover.webp`}
          alt={`${roommate.name}'s memory book`}
          draggable={false}
          style={{
            position: 'absolute',
            width: '274%',
            height: '118%',
            left: '-86.7%',
            top: '-5.6%',
            maxWidth: 'none',
            objectFit: 'fill',
            pointerEvents: 'none',
            filter: 'drop-shadow(0 12px 18px rgba(0,0,0,0.32))',
          }}
        />
        <span
          style={{
            position: 'absolute',
            left: '6%',
            right: '14%',
            top: '74%',
            textAlign: 'center',
            fontFamily: "'Mansalva', cursive",
            fontSize: 'clamp(1.1rem, 2.2vw, 1.45rem)',
            color: isTan ? 'rgba(60, 30, 8, 0.7)' : 'rgba(255, 255, 255, 0.76)',
            textShadow: isTan
              ? '0 1px 0 rgba(255,255,255,0.28)'
              : '0 -1px 1px rgba(0,0,0,0.5), 0 1px 0 rgba(255,255,255,0.08)',
            pointerEvents: 'none',
          }}
        >
          {roommate.name.toLowerCase()}
        </span>
      </div>
      <span
        style={{
          display: 'block',
          textAlign: 'center',
          marginTop: '0.45rem',
          fontFamily: "'Mansalva', cursive",
          fontSize: '0.9rem',
          color: 'var(--on-surface-variant)',
        }}
      >
        {entryCount} {entryCount === 1 ? 'memory' : 'memories'}
      </span>
    </motion.button>
  );
}

// ── Bookshelf Grid ──────────────────────────────────────────────────────────
export function MemoryBookShelf({ roommates, themes, profileOverrides, countsByRoommate, onOpenBook, shelfRefs, landedBookId }) {
  return (
    <div className="lw-shelf-grid">
      {roommates.map((r) => {
        const color = profileOverrides?.[r.id]?.themeColor || themes[r.id]?.accentColor || '#815a5b';
        return (
          <BookCoverCard
            key={r.id}
            roommate={r}
            color={color}
            entryCount={countsByRoommate[r.id] || 0}
            onOpen={() => onOpenBook(r.id)}
            cardRef={(el) => {
              if (shelfRefs?.current) shelfRefs.current[r.id] = el;
            }}
            highlight={landedBookId === r.id}
          />
        );
      })}
    </div>
  );
}

// ── Write Note Modal (dropping a note inside another roommate's book) ───────
function WriteNoteModal({ roommate, accent, onAccent, bookFontCss, onClose, onSubmit }) {
  const [text, setText] = useState('');
  const [template, setTemplate] = useState('sticky');
  const [saving, setSaving] = useState(false);

  async function handleSend() {
    if (!text.trim()) return;
    setSaving(true);
    try {
      await onSubmit(text.trim(), template);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 450, background: 'rgba(5,7,12,0.62)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
    >
      <motion.div
        initial={{ scale: 0.92, y: 14, rotate: -0.6 }}
        animate={{ scale: 1, y: 0, rotate: -0.6 }}
        exit={{ scale: 0.94, opacity: 0 }}
        style={{
          width: 'min(440px, 88vw)',
          background: '#f4ecd8',
          color: '#1d2440',
          borderRadius: '3px',
          padding: '20px 26px 18px',
          boxShadow: '0 16px 50px rgba(0,0,0,0.5), 0 0 0 1px rgba(0,0,0,0.06)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <h3 style={{ fontFamily: bookFontCss, fontSize: '28px', color: '#9c2f28', margin: 0, lineHeight: 1.1 }}>
            write in {roommate.name.toLowerCase()}&apos;s book
          </h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#1d2440' }}>
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.65rem' }}>
          {TEXT_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTemplate(t.id)}
              style={{
                padding: '0.22rem 0.6rem',
                borderRadius: '999px',
                border: `1.5px solid ${template === t.id ? t.border : 'rgba(29,36,64,0.2)'}`,
                background: template === t.id ? t.bg : 'transparent',
                color: template === t.id ? t.accent : '#1d2440',
                fontFamily: 'var(--font-label)',
                fontWeight: 700,
                fontSize: '0.72rem',
                cursor: 'pointer',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder={`Write a note for ${roommate.name}...`}
          autoFocus
          style={{
            width: '100%',
            boxSizing: 'border-box',
            border: 0,
            borderBottom: '1px dashed rgba(29,36,64,0.35)',
            outline: 'none',
            background: 'transparent',
            fontFamily: bookFontCss,
            fontSize: '23px',
            lineHeight: 1.3,
            color: '#1d2440',
            resize: 'none',
            marginBottom: '10px',
          }}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <span style={{ fontFamily: bookFontCss, fontSize: '13.5px', color: 'rgba(29,36,64,0.55)' }}>
            edit typos anytime
          </span>
          <button
            type="button"
            disabled={!text.trim() || saving}
            onClick={handleSend}
            style={{
              padding: '0.42rem 1rem',
              border: 'none',
              borderRadius: '999px',
              background: text.trim() ? accent : 'rgba(29,36,64,0.18)',
              color: text.trim() ? onAccent : 'rgba(29,36,64,0.45)',
              fontFamily: bookFontCss,
              fontSize: '1rem',
              cursor: text.trim() ? 'pointer' : 'not-allowed',
            }}
          >
            {saving ? 'writing...' : 'paste into book'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Exact Little Wins Book Reader (20-frame render, real cover swing, real turn.js, exact zoom.js) ──
export function MemoryBookReader({
  roommate,
  bookColor,
  bookFont,
  onChangeBookFont,
  entries,
  currentUser,
  isAdminUser,
  externalModalOpen = false,
  getShelfTarget,
  onBack,
  onAddMemory,
  onAddNote,
  onSaveMemory,
  onDeleteMemory,
  onSaveNote,
  onDeleteNote,
}) {
  const [paperRule, setPaperRule] = useState(() => localStorage.getItem('clockkit_paper_rule') || 'dots');
  const [showLook, setShowLook] = useState(false);
  const [showWriteNote, setShowWriteNote] = useState(false);
  const [savingFont, setSavingFont] = useState(false);
  const [loadingArt, setLoadingArt] = useState(true);
  const [artError, setArtError] = useState('');
  const [navInfo, setNavInfo] = useState({ spread: 0, total: 1 });

  const deskRef = useRef(null);
  const deskBgRef = useRef(null);
  const topbarRef = useRef(null);
  const bottomNavRef = useRef(null);
  const dimRef = useRef(null);
  const bookRef = useRef(null);
  const liftRef = useRef(null);
  const framesBoxRef = useRef(null);
  const stampRef = useRef(null);
  const stampFlatRef = useRef(null);
  const flatRef = useRef(null);
  const leafRef = useRef(null);
  const tailShutRef = useRef(null);
  const slotLRef = useRef(null);
  const slotRRef = useRef(null);
  const preRef = useRef(null);
  const turnRef = useRef(null);
  const tCurRef = useRef(null);
  const tCurPaperRef = useRef(null);
  const tRibRef = useRef(null);
  const tRibGRef = useRef(null);
  const tCastRef = useRef(null);
  const tCastGRef = useRef(null);
  const tDropRef = useRef(null);
  const tFlapRef = useRef(null);
  const tFlapPaperRef = useRef(null);
  const tCurlRef = useRef(null);
  const tCurlGRef = useRef(null);
  const lookRef = useRef(null);

  const zDimRef = useRef(null);
  const zCardRef = useRef(null);
  const zNoteRef = useRef(null);
  const zFieldRef = useRef(null);
  const zDateRef = useRef(null);
  const [zoomState, setZoomState] = useState(null);
  const zoomRef = useRef(null);
  const zoomStateRef = useRef(null);
  zoomStateRef.current = zoomState;

  const artColor = resolveBookArtColor(roommate.id, bookColor);
  const accent = ART_COVERS[artColor] || bookColor || '#815a5b';
  const ink = getOnAccentColor(accent);
  const bookFontCss = resolveBookFontCss(bookFont);

  const isBookOwner = currentUser?.roommateId === roommate.id;
  const canAddMemory = isBookOwner && !isAdminUser;
  const canWriteNote = !!currentUser && !isBookOwner && !isAdminUser;

  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => getEntryDate(a).getTime() - getEntryDate(b).getTime()),
    [entries]
  );

  const liveRef = useRef({});
  liveRef.current = {
    entries: sortedEntries,
    roommate,
    currentUser,
    isAdminUser,
    isBookOwner,
    canAddMemory,
    canWriteNote,
    bookFontCss,
    onAddMemory,
    getShelfTarget,
    onBack,
    onSaveMemory,
    onDeleteMemory,
    onSaveNote,
    onDeleteNote,
    externalModalOpen,
    showWriteNote,
    showLook,
    setShowLook,
    setShowWriteNote,
  };

  const engRef = useRef({
    meta: null,
    frames: [],
    shown: -1,
    t: 0,
    state: 'shut', // shut | moving | open
    hoverStart: 0,
    pan: 1,
    panRun: 0,
    panAim: 1,
    spread: 0,
    built: new Map(),
    T: null,
    queue: [],
    idle: [],
    peelBlocked: false,
    wheelQuiet: 0,
    wheelIgnoreUntil: 0,
    press: null,
    deskDown: null,
    rafId: 0,
    mounted: true,
    restSize: 320,
    rest: { x: 0, y: 0 },
  });

  const writtenCount = () => Math.ceil(liveRef.current.entries.length / PER);
  const spreadCount = () => Math.max(1, writtenCount()) + BLANK_SPREADS;
  const latestSpread = () => Math.max(0, writtenCount() - 1);
  const pageForSpread = (sp) => (clamp(liveRef.current.entries.length - sp * PER, 0, PER) < 2 ? 0 : 1);

  const syncNavInfo = useCallback(() => {
    setNavInfo({ spread: engRef.current.spread, total: Math.max(1, writtenCount()) });
  }, []);

  const updateStampText = useCallback(() => {
    const label = liveRef.current.roommate.name.toLowerCase();
    for (const el of [stampRef.current, stampFlatRef.current]) {
      if (!el) continue;
      el.textContent = label;
      el.style.fontSize = '62px';
      const w = el.scrollWidth;
      if (w > SW) el.style.fontSize = `${Math.floor((62 * SW) / w)}px`;
    }
  }, []);

  const restGeometry = useCallback(() => {
    const e = engRef.current;
    const S = Math.round(clamp(Math.min(window.innerWidth * 0.9, window.innerHeight * 0.9), 200, 600));
    e.restSize = S;
    e.rest = { x: (window.innerWidth - S) / 2, y: (window.innerHeight - S) / 2 - 10 };
  }, []);

  const geometry = useCallback(() => {
    const e = engRef.current;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const O = e.meta.open;
    const C = e.meta.cover;
    const mid = (b) => b.x + b.w / 2;
    let H = Math.min(h * 0.89, (w * 0.92) / 0.74 / 1.5);
    let W = 1.5 * H;
    let oL = (w - W) / 2;
    if (isPhone()) {
      W = Math.min((w * 0.93) / O.rightPage.w, (1.5 * h) / 0.84);
      H = W / 1.5;
      oL = w / 2 - lerp(mid(O.leftPage), mid(O.rightPage), e.pan) * W;
    }
    const oT = (h - H) / 2 - (isPhone() ? 0 : h * 0.012);
    const gx = O.leftPage.x + O.leftPage.w;
    const dx = (gx - 0.007 - C.closed.x) * W;
    const slide0 = w / 2 - (oL + dx + mid(C.closed) * W);
    const px = (b) => ({ x: oL + b.x * W, y: oT + b.y * H, w: b.w * W, h: b.h * H });
    return { W, H, oL, oT, dx, slide0, book: px(O.book), left: px(O.leftPage), right: px(O.rightPage) };
  }, []);

  const drawBook = useCallback(() => {
    const e = engRef.current;
    if (!e.meta || !deskRef.current || !bookRef.current || !flatRef.current || !leafRef.current) return;
    const g = geometry();
    const L = e.meta.lift;
    const C = e.meta.cover;
    const t = e.t;
    const p = t >= 1 ? 1 : easeInOutCubic(clamp(t / 0.52));
    const f = t >= 1 ? 1 : sineInOut(clamp((t - 0.42) / 0.58));
    const i = Math.round(Math.min(1, p / 0.9) * (FRAMES - 1));
    const k = e.hoverStart * (1 - clamp(p / 0.3));
    const s0 = L[0].unit * e.restSize * (1 + 0.035 * k);
    const s1 = L[FRAMES - 1].unit * g.W;
    const c0 = { x: e.rest.x + L[0].cx * e.restSize, y: e.rest.y + L[0].cy * e.restSize - 4 * k };
    const c1 = { x: g.oL + g.dx + C.cx * g.W + g.slide0, y: g.oT + C.cy * g.H };
    const arc = Math.sin(Math.PI * p) * 0.04 * g.H;
    const S = s0 * Math.pow(s1 / s0, p);
    const size = S / L[i].unit;
    const cx = lerp(c0.x, c1.x, p) - g.slide0 * f;
    const cy = lerp(c0.y, c1.y, p) - arc;
    const flatOpacity = p >= 1 ? 1 : clamp((p - 0.9) / 0.1);

    if (i !== e.shown) {
      if (e.shown >= 0 && e.frames[e.shown]) e.frames[e.shown].style.visibility = 'hidden';
      if (e.frames[i]) e.frames[i].style.visibility = 'visible';
      e.shown = i;
    }

    const bs = bookRef.current.style;
    bs.left = `${cx - L[i].cx * size}px`;
    bs.top = `${cy - L[i].cy * size}px`;
    bs.width = bs.height = `${size}px`;
    bs.display = flatOpacity >= 1 ? 'none' : '';
    if (liftRef.current) liftRef.current.style.rotate = k ? `${-k}deg` : '';

    if (L[i].stamp && stampRef.current) {
      stampRef.current.style.transform = quad(L[i].stamp.map(([x, y]) => [x * size, y * size]));
    }
    if (C.stamp && stampFlatRef.current) {
      stampFlatRef.current.style.transform = quad(C.stamp.map(([x, y]) => [x * g.W, y * g.H]));
    }

    const fs = flatRef.current.style;
    fs.left = `${g.oL}px`;
    fs.top = `${g.oT}px`;
    fs.width = `${g.W}px`;
    fs.height = `${g.H}px`;
    fs.transform = `translate(${g.slide0 * (1 - f)}px, ${-arc}px)`;
    fs.opacity = String(flatOpacity);
    fs.visibility = flatOpacity > 0 ? 'visible' : 'hidden';
    fs.setProperty('--dx', `${g.dx}px`);
    fs.setProperty('--u', `${g.W / 100}px`);

    leafRef.current.style.transform = `rotateY(${-180 * f}deg)`;
    leafRef.current.style.setProperty('--shade', (1 - Math.sin(Math.PI * f) * 0.3).toFixed(3));
    if (tailShutRef.current) tailShutRef.current.style.opacity = String(1 - clamp(f / 0.22));
    flatRef.current.style.setProperty('--tail', String(clamp((f - 0.5) / 0.4)));
    if (dimRef.current) dimRef.current.style.opacity = String(0.5 * p);

    deskRef.current.classList.toggle('is-open', e.state === 'open');
    deskRef.current.classList.toggle('is-shut', e.state === 'shut');

    if (lookRef.current) {
      const R = e.meta.open.rightPage;
      lookRef.current.style.right = `${((1 - R.x - R.w) * 100 + 1.6).toFixed(2)}%`;
      lookRef.current.style.top = `${(R.y * 100 + 7).toFixed(2)}%`;
    }
  }, [geometry]);

  const placePages = useCallback(() => {
    const meta = engRef.current.meta;
    if (!meta) return;
    const O = meta.open;
    const pc = (v) => `${(v * 100).toFixed(3)}%`;
    for (const [el, b] of [
      [slotLRef.current, O.leftPage],
      [slotRRef.current, O.rightPage],
      [preRef.current, O.rightPage],
    ]) {
      if (!el) continue;
      el.style.left = pc(b.x);
      el.style.top = pc(b.y);
      el.style.width = pc(b.w);
      el.style.height = pc(b.h);
    }
  }, []);

  // Build one DOM page (safe textContent only!) — matches Little Wins pages.js
  const buildPageEl = useCallback((spread, side) => {
    const { entries: list, canAddMemory: allowMem, canWriteNote: allowNote, roommate: owner } = liveRef.current;
    const page = document.createElement('div');
    page.className = `lw-page ${side ? 'right' : 'left'}`;
    page.dataset.spread = String(spread);

    const first = spread * PER + side * 2;
    const slice = list.slice(first, first + 2);

    const mEl = document.createElement('div');
    mEl.className = 'lw-month';
    if (side === 0) {
      const lead = list[spread * PER];
      if (lead) {
        const d = getEntryDate(lead);
        if (d && !isNaN(d.getTime()) && d.getTime() > 0) mEl.textContent = MONTHS[d.getMonth()];
      }
    }
    page.append(mEl);

    slice.forEach((entry, i) => {
      const slotIdx = side * 2 + i;
      const slot = document.createElement('div');
      const isPeerNote = entry._entryType === 'peerNote';
      const isPhoto = entry._entryType === 'memory' && entry.type === 'photo' && entry.photoUrl;
      slot.className = `lw-slot${isPhoto ? '' : ' text'}${isPeerNote ? ' peer' : ''}`;
      slot.dataset.id = entry.id;
      slot.dataset.type = entry._entryType;

      const d = getEntryDate(entry);
      const dateSpan = document.createElement('span');
      dateSpan.className = 'lw-date';
      dateSpan.textContent = d && !isNaN(d.getTime()) && d.getTime() > 0 ? `${DAYS[d.getDay()]} ${d.getDate()}` : '';

      if (isPhoto) {
        const frame = getPhotoFrame(entry.frame);
        const print = document.createElement('div');
        const capText = (entry.caption || '').trim();
        print.className = `lw-print lw-frame-${frame.id}${capText.length > 20 ? ' has-long-cap' : ''}`;
        print.style.setProperty('--tilt', `${TILTS[slotIdx % 4]}deg`);
        decoratePhotoDom(print, frame, slotIdx);

        const img = document.createElement('img');
        img.src = optimizeCloudinaryUrl(entry.photoUrl, 900);
        img.alt = '';
        img.draggable = false;
        img.decoding = 'async';
        print.append(img);

        const cap = document.createElement('div');
        cap.className = 'lw-cap';
        cap.append(dateSpan);
        if (capText) {
          const noteSpan = document.createElement('span');
          noteSpan.className = 'lw-note';
          noteSpan.textContent = capText;
          cap.append(noteSpan);
        } else if (allowMem) {
          const addSpan = document.createElement('span');
          addSpan.className = 'lw-add-cap';
          addSpan.textContent = '+ note';
          cap.append(addSpan);
        }
        slot.append(print, cap);
      } else if (isPeerNote) {
        const tpl = getNoteTemplate(entry.template);
        const card = document.createElement('div');
        card.className = `lw-note-card lw-tpl-${tpl.id}`;
        card.style.setProperty('--tilt', `${TILTS[slotIdx % 4]}deg`);
        decorateNoteDom(card, tpl);
        const cap = document.createElement('div');
        cap.className = 'lw-cap';
        cap.append(dateSpan);
        const by = document.createElement('span');
        by.className = 'lw-note';
        by.style.color = tpl.accent || '#1d2440';
        by.textContent = `from ${(entry.author || '').toLowerCase()}`;
        cap.append(by);
        const written = document.createElement('div');
        written.className = 'lw-written';
        written.textContent = entry.text || '';
        card.append(cap, written);
        slot.append(card);
      } else {
        const tpl = getNoteTemplate(entry.template);
        const card = document.createElement('div');
        card.className = `lw-note-card lw-tpl-${tpl.id}`;
        card.style.setProperty('--tilt', `${TILTS[slotIdx % 4]}deg`);
        decorateNoteDom(card, tpl);
        const cap = document.createElement('div');
        cap.className = 'lw-cap';
        cap.append(dateSpan);
        if (entry.caption) {
          const title = document.createElement('span');
          title.className = 'lw-note';
          title.style.color = tpl.accent || '#1d2440';
          title.textContent = entry.caption;
          cap.append(title);
        }
        const written = document.createElement('div');
        written.className = 'lw-written';
        written.textContent = entry.text || '';
        card.append(cap, written);
        slot.append(card);
      }
      page.append(slot);
    });

    for (let i = slice.length; i < 2; i++) {
      const empty = document.createElement('div');
      empty.className = 'lw-slot empty';
      if (first + i === list.length && (allowMem || allowNote)) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lw-plus';
        const cross = document.createElement('span');
        cross.className = 'lw-cross';
        cross.textContent = '+';
        const label = document.createElement('span');
        label.textContent = allowMem ? 'add a memory' : 'drop a note';
        btn.append(cross, label);
        empty.append(btn);
      }
      page.append(empty);
    }

    if (list.length === 0 && spread === 0 && side === 1) {
      const line = document.createElement('div');
      line.className = 'lw-firstline';
      line.textContent = allowMem
        ? 'tap + add a memory to tape your first moment in here'
        : `no memories in ${owner.name.toLowerCase()}'s book yet`;
      page.append(line);
    }

    if (side === 1) {
      const aa = document.createElement('button');
      aa.type = 'button';
      aa.className = 'lw-aa';
      aa.title = 'Page style & options';
      aa.textContent = 'Aa';
      page.append(aa);
    }

    return page;
  }, []);

  const getPageEl = useCallback(
    (spread, side) => {
      const e = engRef.current;
      const key = `${spread}:${side}`;
      if (!e.built.has(key)) {
        const el = buildPageEl(spread, side);
        e.built.set(key, el);
        preRef.current?.append(el);
      }
      return e.built.get(key);
    },
    [buildPageEl]
  );

  const stashPage = (el) => {
    if (el && preRef.current) preRef.current.append(el);
  };

  const tidyPages = useCallback(() => {
    const e = engRef.current;
    const keep = new Set();
    const maxS = spreadCount();
    for (let s = e.spread - 1; s <= e.spread + 1; s++) {
      if (s < 0 || s >= maxS) continue;
      for (const side of [0, 1]) {
        keep.add(`${s}:${side}`);
        getPageEl(s, side);
      }
    }
    for (const [k, el] of e.built) {
      if (!keep.has(k)) {
        el.remove();
        e.built.delete(k);
      }
    }
    flatRef.current?.classList.toggle('marked', e.spread === latestSpread());
    syncNavInfo();
  }, [getPageEl, syncNavInfo]);

  const showSpread = useCallback(
    (spread) => {
      const e = engRef.current;
      e.spread = Math.max(0, Math.min(spread, spreadCount() - 1));
      const slotEls = [slotLRef.current, slotRRef.current];
      for (const side of [0, 1]) {
        if (!slotEls[side]) continue;
        const old = slotEls[side].firstElementChild;
        const el = getPageEl(e.spread, side);
        if (old !== el) {
          slotEls[side].replaceChildren(el);
          stashPage(old);
        }
      }
      tidyPages();
    },
    [getPageEl, tidyPages]
  );

  const rebuildPages = useCallback(
    (jumpToLatest = false) => {
      const e = engRef.current;
      if (!e.meta) return;
      for (const el of e.built.values()) el.remove();
      e.built.clear();
      slotLRef.current?.replaceChildren();
      slotRRef.current?.replaceChildren();
      const target = jumpToLatest ? latestSpread() : Math.min(e.spread, spreadCount() - 1);
      showSpread(target);
      if (jumpToLatest) {
        e.pan = pageForSpread(target);
        e.panAim = e.pan;
      }
      drawBook();
    },
    [showSpread, drawBook]
  );

  // ── Exact Little Wins turn.js engine ─────────────────────────────────────
  const getTurnMetrics = useCallback(() => {
    const g = geometry();
    const O = engRef.current.meta.open;
    const px = (b) => ({ x: b.x * g.W, y: b.y * g.H, w: b.w * g.W, h: b.h * g.H });
    const R = px(O.rightPage);
    const L = px(O.leftPage);
    return { W: g.W, H: g.H, L, R, sx: R.x, y0: R.y, w: R.w, h: R.h, oL: g.oL, oT: g.oT, u: g.W / 100 };
  }, [geometry]);

  const boxPaper = (el, b, side, m) => {
    el.style.left = `${b.x}px`;
    el.style.top = `${b.y}px`;
    el.style.width = `${b.w}px`;
    el.style.height = `${b.h}px`;
    el.style.backgroundSize = `${m.W}px ${m.H}px`;
    el.style.backgroundPosition = `${-b.x}px ${-b.y}px`;
    el.classList.toggle('right', side === 1);
    el.classList.toggle('left', side === 0);
  };

  const renderTurn = useCallback(() => {
    const T = engRef.current.T;
    if (!T || !flatRef.current) return;
    const { m, dir, C, P } = T;
    const c = { x: m.sx + dir * C.u, y: m.y0 + C.v };
    const p = { x: m.sx + dir * P.u, y: m.y0 + P.v };
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    const d = Math.hypot(dx, dy);
    const folded = d > 0.75;
    const prog = clamp((m.w - P.u) / (2 * m.w));
    const NONE = 'polygon(0 0, 0 0, 0 0)';
    if (T.rib) flatRef.current.style.setProperty('--tm', (T.rib === 'leave' ? 1 - prog : prog).toFixed(3));
    if (T.rib && !folded && tRibRef.current) tRibRef.current.style.clipPath = T.rib === 'leave' ? 'none' : NONE;
    if (tCastRef.current) tCastRef.current.style.display = folded ? '' : 'none';
    if (tDropRef.current) tDropRef.current.style.display = folded ? '' : 'none';
    if (tCurlRef.current) tCurlRef.current.style.display = folded ? '' : 'none';
    if (!folded) {
      if (tCurRef.current) tCurRef.current.style.clipPath = 'none';
      return;
    }

    const n = { x: dx / d, y: dy / d };
    const M = { x: (c.x + p.x) / 2, y: (c.y + p.y) / 2 };
    const poly = pagePoly(m, dir);
    const still = clipPoly(poly, n, M, 1);
    const over = clipPoly(poly, n, M, -1);
    const mn = M.x * n.x + M.y * n.y;
    const reflect = (q) => {
      const k = 2 * (q[0] * n.x + q[1] * n.y - mn);
      return [q[0] - k * n.x, q[1] - k * n.y];
    };
    const landed = over.map(reflect);

    if (tCurRef.current) tCurRef.current.style.clipPath = polyCss(still);
    if (tCastRef.current) tCastRef.current.style.clipPath = polyCss(over);
    if (tFlapRef.current) {
      tFlapRef.current.style.clipPath = polyCss(over.map((q) => [2 * m.sx - q[0], q[1]]));
      const a = 1 - 2 * n.x * n.x;
      const b = 2 * n.x * n.y;
      const ev = 1 - 2 * n.y * n.y;
      tFlapRef.current.style.transform = `matrix(${-a},${b},${-b},${ev},${a * 2 * m.sx + 2 * mn * n.x},${-b * 2 * m.sx + 2 * mn * n.y})`;
    }
    if (tCurlRef.current) tCurlRef.current.style.clipPath = polyCss(landed);
    if (T.rib && tRibRef.current) {
      tRibRef.current.style.clipPath = T.rib === 'leave' ? polyCss(still) : polyCss(landed);
      if (T.rib === 'arrive') {
        const tt = clamp((prog - 0.86) / 0.14);
        tRibRef.current.style.opacity = (tt * tt * (3 - 2 * tt)).toFixed(3);
      }
    }

    const k = clamp(d / (0.16 * m.w)) * clamp((1 - prog) / 0.1);
    let depth = 1;
    for (const q of landed) depth = Math.max(depth, (q[0] - M.x) * n.x + (q[1] - M.y) * n.y);
    const ang = Math.atan2(n.y, n.x);
    const tall = 2 * (m.w + m.h);
    const strip = (el, width, rot) => {
      if (!el) return;
      el.style.left = `${M.x}px`;
      el.style.top = `${M.y - tall / 2}px`;
      el.style.width = `${width}px`;
      el.style.height = `${tall}px`;
      el.style.transform = `rotate(${rot}rad)`;
    };
    strip(tCurlGRef.current, depth, ang);
    strip(tCastGRef.current, Math.min(0.42 * m.w, 0.32 * d + 0.03 * m.w), ang + Math.PI);
    if (tCurlRef.current) tCurlRef.current.style.opacity = String(k);
    if (tCastRef.current) tCastRef.current.style.opacity = String(k);
    const u = m.u;
    const air = k * (0.55 + 0.45 * Math.sin(Math.PI * prog));
    if (tDropRef.current) {
      tDropRef.current.style.filter = `drop-shadow(${(n.x * 0.7 * u * air).toFixed(2)}px ${((0.35 + n.y * 0.3) * u * air).toFixed(2)}px ${((0.3 + 2.3 * air) * u).toFixed(2)}px rgba(40,28,14,${(0.42 * air).toFixed(3)}))`;
    }
  }, []);

  const constrainTurn = (T) => {
    const { C, P, V, m } = T;
    for (const [av, r] of [[0, Math.hypot(C.u, C.v)], [m.h, Math.hypot(C.u, m.h - C.v)]]) {
      const du = P.u;
      const dv = P.v - av;
      const len = Math.hypot(du, dv);
      if (len <= r) continue;
      const nu = du / len;
      const nv = dv / len;
      P.u = nu * r;
      P.v = av + nv * r;
      const out = V.u * nu + V.v * nv;
      if (out > 0) {
        V.u -= 1.15 * out * nu;
        V.v -= 1.15 * out * nv;
      }
    }
  };

  const endTurn = useCallback(
    (over) => {
      const e = engRef.current;
      const T = e.T;
      if (!T) return;
      const { side, next } = T;
      const slotEls = [slotLRef.current, slotRRef.current];
      if (over) {
        const old = slotEls[1 - side]?.firstElementChild;
        slotEls[1 - side]?.replaceChildren(T.flapEl);
        stashPage(old);
        stashPage(T.curEl);
        e.spread = next;
      } else {
        slotEls[side]?.replaceChildren(T.curEl);
        stashPage(T.underEl);
        stashPage(T.flapEl);
      }
      turnRef.current?.classList.remove('on');
      flatRef.current?.classList.remove('turning-r', 'turning-l');
      if (flatRef.current) {
        delete flatRef.current.dataset.rib;
        flatRef.current.style.removeProperty('--tm');
      }
      if (tRibRef.current) {
        tRibRef.current.style.display = '';
        tRibRef.current.style.opacity = '';
      }
      e.T = null;
      tidyPages();
      if (e.queue.length) {
        const d = e.queue.shift();
        flip(d);
        if (e.T && e.queue.length) e.T.boost = 4;
        return;
      }
      while (e.idle.length && !e.T) e.idle.shift()();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tidyPages]
  );

  const tickTurn = useCallback(
    (now) => {
      const e = engRef.current;
      const T = e.T;
      if (!T || !e.mounted) return;
      const dt = Math.min(0.033, Math.max(0, (now - T.last) / 1000));
      T.last = now;
      const free = T.mode === 'free';
      const k = free ? 105 * T.boost : 620;
      const z = free ? 0.82 : 0.86;
      const c = 2 * z * Math.sqrt(k);
      const n = Math.max(1, Math.ceil(dt / 0.004));
      const h = dt / n;
      const mid = T.gy > T.m.h / 2 ? -1 : 1;
      for (let i = 0; i < n; i++) {
        let tu = T.target.u;
        let tv = T.target.v;
        if (free) {
          const prog = clamp((T.m.w - T.P.u) / (2 * T.m.w));
          tu = T.over ? -T.m.w : T.m.w;
          tv = T.gy + mid * Math.sin(Math.PI * prog) * T.rise;
        }
        T.V.u += (k * (tu - T.P.u) - c * T.V.u) * h;
        T.V.v += (k * (tv - T.P.v) - c * T.V.v) * h;
        T.P.u += T.V.u * h;
        T.P.v += T.V.v * h;
        constrainTurn(T);
      }
      if (free) {
        const fu = T.over ? -T.m.w : T.m.w;
        if (Math.hypot(T.P.u - fu, T.P.v - T.gy) < 1 && Math.hypot(T.V.u, T.V.v) < 25) {
          endTurn(T.over);
          return;
        }
      }
      renderTurn();
      e.rafId = requestAnimationFrame(tickTurn);
    },
    [endTurn, renderTurn]
  );

  const startTurn = useCallback(
    (dir, gy, mode, to) => {
      const e = engRef.current;
      if (e.T || e.state !== 'open' || !e.meta) return null;
      const next = to ?? e.spread + dir;
      if (next < 0 || next >= spreadCount()) return null;
      const m = getTurnMetrics();
      const side = dir > 0 ? 1 : 0;
      const slotEls = [slotLRef.current, slotRRef.current];
      const curEl = slotEls[side]?.firstElementChild;
      if (!curEl || !tCurPaperRef.current || !tFlapPaperRef.current) return null;

      const T = {
        dir, side, next, m, gy, mode,
        C: { u: m.w, v: gy },
        P: { u: m.w, v: gy },
        V: { u: 0, v: 0 },
        target: { u: m.w, v: gy },
        rise: 0.05 * m.h,
        boost: 1,
        over: false,
        samples: [],
        wv: 0,
        last: performance.now(),
        curEl,
        underEl: getPageEl(next, side),
        flapEl: getPageEl(next, 1 - side),
      };
      e.T = T;
      boxPaper(tCurPaperRef.current, side ? m.R : m.L, side, m);
      tCurPaperRef.current.replaceChildren(T.curEl);
      slotEls[side]?.replaceChildren(T.underEl);
      boxPaper(tFlapPaperRef.current, side ? m.L : m.R, 1 - side, m);
      tFlapPaperRef.current.replaceChildren(T.flapEl);
      turnRef.current?.classList.add('on');
      flatRef.current?.classList.add(`turning-${side ? 'r' : 'l'}`);

      T.rib = e.spread === latestSpread() ? 'leave' : next === latestSpread() ? 'arrive' : null;
      if (tRibRef.current) {
        tRibRef.current.style.display = T.rib ? 'block' : '';
        tRibRef.current.style.opacity = '';
      }
      if (T.rib && tRibGRef.current && flatRef.current) {
        const leave = T.rib === 'leave';
        const mine = leave ? side : 1 - side;
        tRibGRef.current.className = `lw-t-rib-g ${mine ? 'right' : 'left'}`;
        tRibRef.current.style.zIndex = leave ? '1' : '4';
        flatRef.current.dataset.rib = mine ? 'l' : 'r';
      }
      renderTurn();
      e.rafId = requestAnimationFrame(tickTurn);
      return T;
    },
    [getTurnMetrics, getPageEl, renderTurn, tickTurn]
  );

  const releaseTurn = (vu = 0, vv = 0) => {
    const e = engRef.current;
    const T = e.T;
    if (!T) return;
    const cap = 9 * T.m.w;
    const sp = Math.hypot(vu, vv);
    if (sp > cap) {
      vu *= cap / sp;
      vv *= cap / sp;
    }
    T.mode = 'free';
    T.rise = 0.05 * T.m.h;
    T.over = T.P.u + vu * 0.16 < 0;
    if (sp > 0) {
      T.V.u = vu;
      T.V.v = vv;
    }
    if (e.queue.length) T.boost = 4;
  };

  const putDown = useCallback(() => {
    const e = engRef.current;
    if (!e.T) return;
    if (e.T.mode === 'peel') {
      e.T.mode = 'free';
      e.T.over = false;
      e.T.boost = 4;
      e.peelBlocked = true;
    } else if (e.T.mode !== 'free') {
      releaseTurn();
      e.T.boost = 4;
    } else {
      e.T.boost = 4;
    }
  }, []);

  const whenIdle = useCallback(
    (fn) => {
      const e = engRef.current;
      if (!e.T) return fn();
      e.idle.push(fn);
      if (e.T.mode === 'peel') putDown();
    },
    [putDown]
  );

  const settled = useCallback(
    () =>
      new Promise((done) => {
        const e = engRef.current;
        if (!e.T) return done();
        e.queue.length = 0;
        e.idle.push(done);
        putDown();
      }),
    [putDown]
  );

  const flip = useCallback(
    (dir) => {
      const e = engRef.current;
      if (e.state !== 'open') return;
      liveRef.current.setShowLook(false);
      if (e.T && e.T.mode === 'peel') {
        if (e.T.dir !== dir) {
          if (e.queue.length < 3) e.queue.push(dir);
          putDown();
          return;
        }
        e.T.mode = 'free';
        e.T.over = true;
        e.T.V.u = -2.2 * e.T.m.w;
        e.T.rise = 0.2 * e.T.m.h;
        return;
      }
      if (e.T) {
        if (e.T.mode === 'free' && e.queue.length < 3) {
          e.queue.push(dir);
          e.T.boost = 4;
        }
        return;
      }
      const T = startTurn(dir, getTurnMetrics().h, 'free');
      if (!T) return;
      T.over = true;
      T.V.u = -2.2 * T.m.w;
      T.rise = 0.2 * T.m.h;
    },
    [startTurn, getTurnMetrics, putDown]
  );

  const flipTo = useCallback(
    (spread) =>
      new Promise((done) =>
        whenIdle(() => {
          const e = engRef.current;
          if (spread === e.spread || e.state !== 'open') return done();
          const T = startTurn(spread > e.spread ? 1 : -1, getTurnMetrics().h, 'free', spread);
          if (!T) return done();
          T.over = true;
          T.V.u = -2.2 * T.m.w;
          T.rise = 0.2 * T.m.h;
          e.idle.push(done);
        })
      ),
    [whenIdle, startTurn, getTurnMetrics]
  );

  const panTo = useCallback(
    (v, ms = 420) => {
      const e = engRef.current;
      const from = e.pan;
      const id = ++e.panRun;
      e.panAim = v;
      if (!isPhone() || from === v) {
        e.pan = v;
        return Promise.resolve();
      }
      return tween(ms, (k) => {
        if (id === e.panRun && e.mounted) {
          e.pan = lerp(from, v, easeInOutCubic(k));
          drawBook();
        }
      });
    },
    [drawBook]
  );

  const closeBook = useCallback(async () => {
    const e = engRef.current;
    if (e.state !== 'open' || !e.meta) {
      liveRef.current.onBack?.();
      return;
    }
    liveRef.current.setShowLook(false);
    await settled();
    e.hoverStart = 0;
    e.state = 'moving';

    // Quietly bring the shelf card into view while the dark desk still hides the page behind it
    const targetEl = liveRef.current.getShelfTarget?.();
    if (targetEl) {
      const r0 = targetEl.getBoundingClientRect();
      if (r0.top < 0 || r0.bottom > window.innerHeight) {
        try {
          targetEl.scrollIntoView({ behavior: 'instant', block: 'center' });
        } catch {
          targetEl.scrollIntoView({ block: 'center' });
        }
      }
    }

    // Phase 1: Swing the cover shut straight-on to the flat front cover (f: 1 -> 0, keeping p = 1)
    // No isometric tilt snap — flat cover.webp matches the shelf card identically!
    const g = geometry();
    const C = e.meta.cover;
    const flat = flatRef.current;
    const leaf = leafRef.current;
    await tween(500, (k) => {
      if (!e.mounted || !flat || !leaf) return;
      const f = 1 - sineInOut(k);
      flat.style.transform = `translate(${g.slide0 * (1 - f)}px, 0px)`;
      leaf.style.transform = `rotateY(${-180 * f}deg)`;
      leaf.style.setProperty('--shade', (1 - Math.sin(Math.PI * f) * 0.3).toFixed(3));
      if (tailShutRef.current) tailShutRef.current.style.opacity = String(1 - clamp(f / 0.22));
      flat.style.setProperty('--tail', String(clamp((f - 0.5) / 0.4)));
      if (topbarRef.current) topbarRef.current.style.opacity = String(1 - clamp(k / 0.55));
      if (bottomNavRef.current) bottomNavRef.current.style.opacity = String(1 - clamp(k / 0.55));
    });

    // Phase 2: Glide & scale the exact flat cover.webp pixel-for-pixel into that roommate's shelf slot
    if (targetEl && flat && e.mounted) {
      const tr = targetEl.getBoundingClientRect();
      const closedCenterX = g.oL + g.slide0 + g.dx + (C.closed.x + C.closed.w / 2) * g.W;
      const closedCenterY = g.oT + (C.closed.y + C.closed.h / 2) * g.H;
      const closedW = C.closed.w * g.W;
      const closedH = C.closed.h * g.H;
      const originX = g.dx + (C.closed.x + C.closed.w / 2) * g.W;
      const originY = (C.closed.y + C.closed.h / 2) * g.H;
      const targetScale = clamp(Math.min(tr.width / closedW, tr.height / closedH), 0.14, 1.2);
      const dx = tr.left + tr.width / 2 - closedCenterX;
      const dy = tr.top + tr.height / 2 - closedCenterY;
      // Cover image area only — keep the cover crisp while fading desk behind it
      flat.style.transformOrigin = `${originX}px ${originY}px`;
      await tween(420, (k) => {
        if (!e.mounted) return;
        const ev = easeInOutCubic(k);
        flat.style.transform = `translate(${g.slide0 + dx * ev}px, ${dy * ev}px) scale(${lerp(1, targetScale, ev)})`;
        flat.style.opacity = String(1 - clamp((k - 0.78) / 0.22));
        if (deskBgRef.current) deskBgRef.current.style.opacity = String(1 - ev);
        if (dimRef.current) dimRef.current.style.opacity = String(0.5 * (1 - ev));
      });
    } else if (e.mounted) {
      await tween(260, (k) => {
        if (deskRef.current) deskRef.current.style.opacity = String(1 - k);
      });
    }

    if (e.mounted) liveRef.current.onBack?.();
  }, [settled, geometry]);

  const stepPage = useCallback(
    (dir) => {
      const e = engRef.current;
      if (e.state !== 'open' || zoomRef.current || liveRef.current.externalModalOpen || liveRef.current.showWriteNote) return;
      liveRef.current.setShowLook(false);
      if (!isPhone()) {
        flip(dir);
        return;
      }
      const at = (e.panAim ?? e.pan) >= 0.5 ? 1 : 0;
      if (dir > 0) {
        if (!at) panTo(1);
        else if (e.spread + 1 < spreadCount()) {
          flip(1);
          panTo(0, 620);
        }
      } else if (at) {
        panTo(0);
      } else if (e.spread > 0) {
        flip(-1);
        panTo(1, 620);
      } else {
        closeBook();
      }
    },
    [flip, panTo, closeBook]
  );

  const goLatest = useCallback(() => {
    liveRef.current.setShowLook(false);
    whenIdle(() => {
      const target = latestSpread();
      flipTo(target);
      panTo(pageForSpread(target), 620);
    });
  }, [whenIdle, flipTo, panTo]);

  // ── Exact Little Wins zoom.js fly-from-slot overlay ──────────────────────
  const poseZoom = (q) => {
    const z = zoomRef.current;
    if (!z || !zCardRef.current || !zDimRef.current || !zNoteRef.current) return;
    zCardRef.current.style.transform = `translate(${(z.from.x - z.to.x) * q}px, ${(z.from.y - z.to.y) * q}px) scale(${lerp(1, z.k, q)}) rotate(${z.tilt * q}deg)`;
    const shown = clamp(1 - q);
    zDimRef.current.style.opacity = String(0.62 * shown);
    zNoteRef.current.style.opacity = String(shown);
    if (!z.isPhoto) zCardRef.current.style.opacity = String(clamp((1 - q) / 0.25));
  };

  const openZoom = useCallback(
    (entryId) => {
      if (zoomRef.current || liveRef.current.externalModalOpen || liveRef.current.showWriteNote) return;
      whenIdle(() => {
        const { entries: list, currentUser: user, isAdminUser: admin, isBookOwner: owner } = liveRef.current;
        const entry = list.find((it) => it.id === entryId);
        if (!entry) return;
        const slot = [slotLRef.current, slotRRef.current]
          .map((s) => s?.querySelector(`.lw-slot[data-id="${CSS.escape(entryId)}"]`))
          .find(Boolean);
        if (!slot) return;

        const isPeerNote = entry._entryType === 'peerNote';
        const isPhoto = entry._entryType === 'memory' && entry.type === 'photo' && !!entry.photoUrl;
        const srcEl = slot.querySelector(isPhoto ? '.lw-print' : '.lw-note-card, .lw-written');
        if (!srcEl) return;

        const isAuthor = user?.nickname === entry.authorNickname;
        const canEdit = isPeerNote ? isAuthor || admin : isAuthor || owner || admin;
        const canDelete = isPeerNote ? owner || admin : isAuthor || owner || admin;

        const r = srcEl.getBoundingClientRect();
        const sw = Math.max(1, srcEl.offsetWidth);
        const sh = Math.max(1, srcEl.offsetHeight);

        let W;
        let H;
        let s;
        if (isPhoto) {
          const pic = srcEl.querySelector('img');
          const nw = pic?.naturalWidth || sw;
          const nh = pic?.naturalHeight || sh;
          const k = Math.min((window.innerWidth * 0.86) / nw, (window.innerHeight * 0.72) / nh, 1.6);
          const renderedW = Math.max(1, pic?.offsetWidth || sw);
          s = (nw * k) / renderedW;
          W = sw * s;
          H = sh * s;
        } else {
          W = Math.min(window.innerWidth * 0.86, 560);
          H = Math.min(window.innerHeight * 0.62, 420);
          s = W / sw;
        }

        const to = { x: window.innerWidth / 2, y: window.innerHeight / 2 - (isPhoto ? 44 : 0) };
        const tilt = parseFloat(srcEl.style.getPropertyValue('--tilt')) || 0;
        const cs = isPhoto ? getComputedStyle(srcEl) : null;
        const padStr = isPhoto
          ? `${parseFloat(cs.paddingTop) * s}px ${parseFloat(cs.paddingRight) * s}px ${parseFloat(cs.paddingBottom) * s}px ${parseFloat(cs.paddingLeft) * s}px`
          : '';

        zoomRef.current = {
          entry,
          srcEl,
          isPhoto,
          from: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
          to,
          k: 1 / s,
          tilt,
          W,
          H,
          padStr,
          closing: false,
          started: false,
        };

        const initText = isPhoto ? entry.caption || '' : entry.text || '';
        const initDate = toYmd(getEntryDate(entry));

        setZoomState({
          entry,
          isPhoto,
          isPeerNote,
          canEdit,
          canDelete,
          text: initText,
          initialText: initText,
          date: initDate,
          initialDate: initDate,
          confirmDel: false,
        });
      });
    },
    [whenIdle]
  );

  useEffect(() => {
    const z = zoomRef.current;
    if (!zoomState || !z || z.started) return;
    z.started = true;
    if (zCardRef.current && zNoteRef.current) {
      Object.assign(zCardRef.current.style, {
        width: `${z.W}px`,
        height: `${z.H}px`,
        left: `${z.to.x - z.W / 2}px`,
        top: `${z.to.y - z.H / 2}px`,
        padding: z.isPhoto ? z.padStr : '',
        opacity: '1',
      });
      Object.assign(zNoteRef.current.style, {
        top: `${z.to.y + z.H / 2 + 14}px`,
        width: `${Math.max(260, Math.min(z.W, 560))}px`,
      });
    }
    z.srcEl.style.visibility = 'hidden';
    poseZoom(1);
    tween(420, (k) => {
      if (zoomRef.current === z && !z.closing) poseZoom(1 - easeOutBack(k));
    });
    if (zoomState.canEdit) {
      setTimeout(() => zFieldRef.current?.focus({ preventScroll: true }), 60);
    }
  }, [zoomState]);

  const closeZoom = useCallback(async (saveChanges) => {
    const z = zoomRef.current;
    if (!z || z.closing) return;
    z.closing = true;
    const current = zoomStateRef.current;

    let savePromise = null;
    if (saveChanges && current && current.canEdit) {
      const cleaned = current.text.trim();
      const textChanged = cleaned !== current.initialText;
      const dateChanged = !current.isPeerNote && current.date && current.date !== current.initialDate;
      if (current.isPeerNote) {
        if (textChanged && cleaned) savePromise = liveRef.current.onSaveNote?.(current.entry.id, cleaned);
      } else if (textChanged || dateChanged) {
        const updates = {};
        if (current.isPhoto) {
          if (textChanged) updates.caption = cleaned;
        } else if (textChanged && cleaned) {
          updates.text = cleaned;
        }
        if (dateChanged) updates.takenAt = current.date;
        if (Object.keys(updates).length > 0) savePromise = liveRef.current.onSaveMemory?.(current.entry.id, updates);
      }
    }

    zFieldRef.current?.blur();
    zDateRef.current?.blur();
    await tween(320, (k) => poseZoom(easeInOutCubic(k)));
    z.srcEl.style.visibility = '';
    zoomRef.current = null;
    setZoomState(null);
    if (savePromise) await savePromise;
  }, []);

  const tearZoomEntry = useCallback(async () => {
    const z = zoomRef.current;
    const current = zoomStateRef.current;
    if (!z || !current || z.closing) return;
    z.closing = true;
    await tween(360, (k) => {
      const ev = k * k;
      if (zCardRef.current) {
        zCardRef.current.style.transform = `translate(${-30 * ev}px, ${window.innerHeight * 0.5 * ev}px) rotate(${-14 * ev}deg)`;
        zCardRef.current.style.opacity = String(1 - ev);
      }
      if (zDimRef.current) zDimRef.current.style.opacity = String(0.62 * (1 - k));
      if (zNoteRef.current) zNoteRef.current.style.opacity = String(1 - k);
    });
    zoomRef.current = null;
    setZoomState(null);
    if (current.isPeerNote) {
      await liveRef.current.onDeleteNote?.(current.entry.id);
    } else {
      await liveRef.current.onDeleteMemory?.(current.entry.id, true);
    }
  }, []);

  // ── Load exact Little Wins 20-frame art, draw shut book, then lift & swing open! ──
  useEffect(() => {
    const e = engRef.current;
    e.mounted = true;
    setLoadingArt(true);
    setArtError('');

    let cancelled = false;
    async function boot() {
      const base = `/book-art/${artColor}`;
      try {
        const meta = await fetch(`${base}.json`).then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        });
        const frameJobs = [
          loadImg(`${base}-open.webp`),
          loadImg(`${base}-cover.webp`),
          loadImg(`${base}-open-plain.webp`),
        ];
        for (let i = 0; i < FRAMES; i++) {
          frameJobs.push(loadImg(`${base}-lift-${String(i).padStart(2, '0')}.webp`));
        }
        const [, , , ...frames] = await Promise.all(frameJobs);
        if (cancelled || !e.mounted || !deskRef.current || !framesBoxRef.current || !stampRef.current) return;

        e.meta = meta;
        e.frames = frames;
        e.shown = -1;
        framesBoxRef.current.replaceChildren(...frames);
        stampRef.current.className = `lw-stamp ${artColor}`;
        if (stampFlatRef.current) stampFlatRef.current.className = `lw-stamp ${artColor}`;
        updateStampText();

        const ds = deskRef.current.style;
        ds.setProperty('--open', `url("${base}-open.webp")`);
        ds.setProperty('--cover', `url("${base}-cover.webp")`);
        ds.setProperty('--plain', `url("${base}-open-plain.webp")`);

        const O = meta.open;
        const C = meta.cover;
        const pc = (v) => `${(v * 100).toFixed(3)}%`;
        ds.setProperty('--gx', pc(O.leftPage.x + O.leftPage.w));
        ds.setProperty('--gx-r', pc(1 - (O.leftPage.x + O.leftPage.w)));
        ds.setProperty('--bb', pc(O.book.y + O.book.h));
        ds.setProperty('--bb-r', pc(1 - (O.book.y + O.book.h)));
        ds.setProperty('--pb', pc(O.leftPage.y + O.leftPage.h));
        ds.setProperty('--pb-r', pc(1 - (O.leftPage.y + O.leftPage.h)));
        ds.setProperty('--cb', pc(C.closed.y + C.closed.h));
        ds.setProperty('--cb-r', pc(1 - (C.closed.y + C.closed.h)));

        placePages();
        const target = latestSpread();
        e.pan = pageForSpread(target);
        e.panAim = e.pan;
        showSpread(target);
        restGeometry();
        e.t = 0;
        e.state = 'shut';
        drawBook();
        setLoadingArt(false);

        // Exact 1000ms lift + slide + swing-open animation from Little Wins book.js
        await new Promise((r) => setTimeout(r, 60));
        if (cancelled || !e.mounted) return;
        e.state = 'moving';
        bookRef.current?.classList.add('busy');
        await tween(1000, (k) => {
          if (!e.mounted || cancelled) return;
          e.t = k;
          drawBook();
        });
        if (cancelled || !e.mounted) return;
        e.t = 1;
        e.state = 'open';
        drawBook();
      } catch (err) {
        if (!cancelled && e.mounted) {
          console.error('Failed to load book art:', err);
          setArtError('Could not load memory book art. Refresh and try again.');
          setLoadingArt(false);
        }
      }
    }

    boot();

    const onResize = () => {
      if (e.state !== 'moving') {
        restGeometry();
        drawBook();
      }
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      cancelled = true;
      e.mounted = false;
      cancelAnimationFrame(e.rafId);
      window.removeEventListener('resize', onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roommate.id, artColor]);

  // Rebuild pages when entries or font update
  useEffect(() => {
    whenIdle(() => rebuildPages(false));
  }, [sortedEntries, bookFontCss, whenIdle, rebuildPages]);

  // ── Pointer, Corner-Peel, Keyboard & Trackpad Wheel Events ───────────────
  useEffect(() => {
    const flat = flatRef.current;
    const desk = deskRef.current;
    if (!flat || !desk) return;
    const e = engRef.current;

    const modalBusy = () =>
      !!zoomRef.current || !!liveRef.current.externalModalOpen || !!liveRef.current.showWriteNote;

    const local = (ev, m) => ({ x: ev.clientX - m.oL, y: ev.clientY - m.oT });
    const cornerOf = (m, side) => ({ x: m.sx + (side ? m.w : -m.w), y: m.y0 + m.h });
    const inPage = (q, m) => Math.abs(q.x - m.sx) <= m.w && q.y >= m.y0 && q.y <= m.y0 + m.h;

    const grab = (ev, m) => {
      if (!e.T) return;
      const q = local(ev, m);
      e.T.mode = 'hand';
      e.T.boost = 1;
      e.T.grab = {
        x: ev.clientX,
        y: ev.clientY,
        P0: { ...e.T.P },
        gain: m.w / Math.max(Math.abs(q.x - m.sx), 0.4 * m.w),
      };
      e.T.target = { ...e.T.P };
      e.T.samples = [];
    };

    const hoverCorner = (ev) => {
      if (!e.meta) return;
      const m = getTurnMetrics();
      const q = local(ev, m);
      const zone = 0.06 * m.W;
      const near = [0, 1].map((side) => {
        const c = cornerOf(m, side);
        return Math.hypot(q.x - c.x, q.y - c.y);
      });
      if (e.peelBlocked && near[0] > zone * 1.3 && near[1] > zone * 1.3) e.peelBlocked = false;
      if (e.T && e.T.mode === 'peel') {
        if (near[e.T.side] > zone * 1.25 || !inPage(q, m)) {
          e.T.mode = 'free';
          e.T.over = false;
          return;
        }
        e.T.target.u = Math.min(m.w - 1, e.T.dir * (q.x - m.sx));
        e.T.target.v = Math.min(m.h - 1, q.y - m.y0);
        return;
      }
      if (e.T || e.peelBlocked || ev.buttons) return;
      for (const side of [1, 0]) {
        if (near[side] < zone && inPage(q, m)) {
          const T = startTurn(side ? 1 : -1, m.h, 'peel');
          if (T) {
            T.target.u = Math.min(m.w - 1, T.dir * (q.x - m.sx));
            T.target.v = Math.min(m.h - 1, q.y - m.y0);
          }
          return;
        }
      }
    };

    const handlePress = (target, clientX) => {
      if (target.closest?.('.lw-aa')) {
        liveRef.current.setShowLook((s) => !s);
        return;
      }
      if (target.closest?.('.lw-plus')) {
        liveRef.current.setShowLook(false);
        if (liveRef.current.canAddMemory) liveRef.current.onAddMemory?.();
        else if (liveRef.current.canWriteNote) liveRef.current.setShowWriteNote(true);
        return;
      }
      if (liveRef.current.showLook && !target.closest?.('.lw-look')) {
        liveRef.current.setShowLook(false);
        return;
      }
      const slot = target.closest?.('.lw-slot[data-id]');
      if (slot && target.closest?.('.lw-print, .lw-cap, .lw-written, .lw-note-card')) {
        openZoom(slot.dataset.id);
        return;
      }
      if (isPhone()) {
        if (clientX > window.innerWidth * 0.86) stepPage(1);
        else if (clientX < window.innerWidth * 0.14) stepPage(-1);
      }
    };

    const onPointerDown = (ev) => {
      if (e.state !== 'open' || ev.button !== 0 || modalBusy() || !e.meta) return;
      if (ev.target.closest?.('.lw-look, .lw-tail-hit, .lw-topbar, .lw-bottom-nav')) return;
      const m = getTurnMetrics();
      const q = local(ev, m);
      if (!inPage(q, m) && !e.T) return;
      e.press = {
        x: ev.clientX,
        y: ev.clientY,
        side: q.x >= m.sx ? 1 : 0,
        q,
        target: ev.target,
        drag: false,
        corner: !!e.T && e.T.mode === 'peel',
      };
      try { flat.setPointerCapture(ev.pointerId); } catch { /* noop */ }
      if (e.T && (e.T.mode === 'free' || e.T.mode === 'wheel') && !isPhone()) {
        e.queue.length = 0;
        grab(ev, m);
        e.press.drag = true;
      }
    };

    const onPointerMove = (ev) => {
      if (e.state !== 'open' || !e.meta) return;
      if (!e.press) {
        if (!modalBusy() && !isPhone()) hoverCorner(ev);
        return;
      }
      if (!e.press.drag) {
        if (isPhone()) return;
        if (Math.hypot(ev.clientX - e.press.x, ev.clientY - e.press.y) < 6) return;
        const m = getTurnMetrics();
        if (e.T && e.T.mode === 'peel') {
          grab({ clientX: e.press.x, clientY: e.press.y }, m);
        } else if (!e.T) {
          const v = e.press.q.y - m.y0;
          const gy = v > 0.72 * m.h ? m.h : v < 0.2 * m.h ? 0 : v;
          if (!startTurn(e.press.side ? 1 : -1, gy, 'hand')) {
            e.press = null;
            return;
          }
          grab({ clientX: e.press.x, clientY: e.press.y }, m);
        } else return;
        e.press.drag = true;
      }
      if (!e.T || e.T.mode !== 'hand') return;
      const g = e.T.grab;
      e.T.target.u = g.P0.u + e.T.dir * (ev.clientX - g.x) * g.gain;
      e.T.target.v = g.P0.v + (ev.clientY - g.y);
      const now = performance.now();
      e.T.samples.push({ t: now, u: e.T.target.u, v: e.T.target.v });
      while (e.T.samples.length > 2 && now - e.T.samples[0].t > 80) e.T.samples.shift();
    };

    const onPointerUp = (ev) => {
      if (!e.press || !e.meta) return;
      const p = e.press;
      e.press = null;
      if (p.drag) {
        if (!e.T || e.T.mode !== 'hand') return;
        const s = e.T.samples;
        const now = performance.now();
        let vu = 0;
        let vv = 0;
        if (s.length >= 2 && now - s[s.length - 1].t < 60) {
          const a = s[0];
          const b = s[s.length - 1];
          const dt = (b.t - a.t) / 1000;
          if (dt > 0.008) {
            vu = (b.u - a.u) / dt;
            vv = (b.v - a.v) / dt;
          }
        }
        releaseTurn(vu, vv);
        return;
      }
      if (ev.type !== 'pointerup') return;
      const m = getTurnMetrics();
      const c = cornerOf(m, p.side);
      if (isPhone()) {
        const dx = ev.clientX - p.x;
        const dy = ev.clientY - p.y;
        if (Math.abs(dx) > 30 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
          stepPage(dx < 0 ? 1 : -1);
          return;
        }
        if (Math.hypot(dx, dy) > 10) return;
        if (Math.hypot(p.q.x - c.x, p.q.y - c.y) < 0.06 * m.W) {
          stepPage(p.side ? 1 : -1);
          return;
        }
        handlePress(p.target, ev.clientX);
        return;
      }
      if (p.corner || Math.hypot(p.q.x - c.x, p.q.y - c.y) < 0.06 * m.W) {
        flip(p.side ? 1 : -1);
        return;
      }
      handlePress(p.target, ev.clientX);
    };

    const onPointerLeave = () => {
      if (e.T && e.T.mode === 'peel') {
        e.T.mode = 'free';
        e.T.over = false;
      }
    };

    const onKeyDown = (ev) => {
      if (zoomRef.current) {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          closeZoom(false);
        }
        return;
      }
      if (liveRef.current.externalModalOpen || liveRef.current.showWriteNote) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        if (liveRef.current.showLook) liveRef.current.setShowLook(false);
        else closeBook();
        return;
      }
      if (e.state !== 'open' || ev.target.closest?.('input, textarea, [contenteditable]')) return;
      if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        stepPage(1);
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        stepPage(-1);
      }
    };

    const onWheel = (ev) => {
      if (e.state !== 'open' || modalBusy() || !e.meta) return;
      if (Math.abs(ev.deltaX) <= Math.abs(ev.deltaY) || !ev.deltaX) return;
      ev.preventDefault();
      const now = performance.now();
      if (now < e.wheelIgnoreUntil) {
        e.wheelIgnoreUntil = now + 160;
        return;
      }
      if (isPhone()) {
        if (Math.abs(ev.deltaX) > 12) {
          e.wheelIgnoreUntil = now + 600;
          stepPage(ev.deltaX > 0 ? 1 : -1);
        }
        return;
      }
      const dx = clamp(ev.deltaX, -90, 90);
      if (!e.T) {
        if (!startTurn(dx > 0 ? 1 : -1, getTurnMetrics().h, 'wheel')) return;
        e.T.wt = now;
      } else if (e.T.mode === 'peel') {
        e.T.mode = 'wheel';
        e.T.target = { ...e.T.P };
        e.T.wt = now;
        e.T.wv = 0;
      }
      if (e.T.mode !== 'wheel') return;
      const move = -e.T.dir * dx * 2.2;
      e.T.target.u = clamp(e.T.target.u + move, -e.T.m.w, e.T.m.w);
      const dt = Math.max(0.004, (now - e.T.wt) / 1000);
      e.T.wv = 0.6 * e.T.wv + 0.4 * (move / dt);
      e.T.wt = now;
      clearTimeout(e.wheelQuiet);
      e.wheelQuiet = setTimeout(() => {
        if (!e.T || e.T.mode !== 'wheel') return;
        releaseTurn(e.T.wv, 0);
        e.wheelIgnoreUntil = performance.now() + 160;
      }, 90);
    };

    const clearOfBook = (x, y) => {
      if (!e.meta) return false;
      const b = geometry().book;
      const pad = isPhone() ? 2 : b.w * 0.05;
      return x < b.x - pad || x > b.x + b.w + pad || y < b.y - pad || y > b.y + b.h + pad;
    };

    const onDeskDown = (ev) => {
      e.deskDown =
        e.state === 'open' && !modalBusy() && ev.button === 0 && clearOfBook(ev.clientX, ev.clientY)
          ? { x: ev.clientX, y: ev.clientY, t: performance.now() }
          : null;
    };

    const onDeskClick = (ev) => {
      const d = e.deskDown;
      e.deskDown = null;
      if (e.state !== 'open' || modalBusy() || !d || e.T) return;
      if (ev.target.closest?.('.lw-topbar, .lw-bottom-nav, .lw-look')) return;
      if (Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 6 || performance.now() - d.t > 700) return;
      if (clearOfBook(ev.clientX, ev.clientY)) closeBook();
    };

    flat.addEventListener('pointerdown', onPointerDown);
    flat.addEventListener('pointermove', onPointerMove);
    flat.addEventListener('pointerup', onPointerUp);
    flat.addEventListener('pointercancel', onPointerUp);
    flat.addEventListener('pointerleave', onPointerLeave);
    flat.addEventListener('wheel', onWheel, { passive: false });
    desk.addEventListener('pointerdown', onDeskDown, true);
    desk.addEventListener('click', onDeskClick);
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      flat.removeEventListener('pointerdown', onPointerDown);
      flat.removeEventListener('pointermove', onPointerMove);
      flat.removeEventListener('pointerup', onPointerUp);
      flat.removeEventListener('pointercancel', onPointerUp);
      flat.removeEventListener('pointerleave', onPointerLeave);
      flat.removeEventListener('wheel', onWheel);
      desk.removeEventListener('pointerdown', onDeskDown, true);
      desk.removeEventListener('click', onDeskClick);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [getTurnMetrics, startTurn, flip, stepPage, openZoom, closeZoom, closeBook, geometry]);

  const pickRule = (rule) => {
    setPaperRule(rule);
    localStorage.setItem('clockkit_paper_rule', rule);
  };

  const pickFont = async (fontId) => {
    if (!isAdminUser || !onChangeBookFont) return;
    setSavingFont(true);
    try {
      await onChangeBookFont(fontId);
    } finally {
      setSavingFont(false);
    }
  };

  return (
    <div ref={deskRef} className="lw-desk is-shut" style={{ '--hand': bookFontCss, '--lw-peer-accent': accent }}>
      <div ref={deskBgRef} className="lw-desk-bg" />
      <div ref={dimRef} className="lw-dim" />

      <div ref={topbarRef} className="lw-topbar">
        <button type="button" className="lw-back-btn" onClick={closeBook}>
          <span className="material-symbols-outlined" style={{ fontSize: '0.95rem' }}>arrow_back</span>
          close book
        </button>
        <Link to={`/profile/${roommate.id}`} className="lw-title-link">
          {roommate.name.toLowerCase()}&apos;s book
        </Link>
      </div>

      {loadingArt && (
        <div className="lw-loading-msg">opening {roommate.name.toLowerCase()}&apos;s memory book…</div>
      )}
      {artError && (
        <div className="lw-loading-msg">{artError}</div>
      )}

      {/* Exact rendered 20-frame shut book */}
      <div ref={bookRef} className="lw-book" role="button" tabIndex={0} aria-label={`Open ${roommate.name}'s memory book`}>
        <div ref={liftRef} className="lw-lift">
          <div ref={framesBoxRef} style={{ position: 'absolute', inset: 0 }} />
          <div ref={stampRef} className={`lw-stamp ${artColor}`} style={{ visibility: loadingArt ? 'hidden' : 'visible' }} />
        </div>
      </div>

      {/* Exact Little Wins flat open book + swinging cover + turn.js fold engine */}
      <div ref={flatRef} className="lw-flat" data-rule={paperRule}>
        <div className="lw-base">
          <div ref={slotRRef} className="lw-pslot right" />
        </div>
        <div className="lw-tail-plain" />
        <div className="lw-tail-open" />
        <div
          className="lw-tail-hit"
          role="button"
          aria-label="Turn to the latest page"
          title="latest page"
          onClick={(ev) => {
            ev.stopPropagation();
            goLatest();
          }}
        />
        <div className="lw-rib-r" />
        <div ref={tailShutRef} className="lw-tail-shut" />

        <div ref={leafRef} className="lw-leaf">
          <div className="lw-front">
            <div ref={stampFlatRef} className={`lw-stamp ${artColor}`} />
          </div>
          <div className="lw-back">
            <div ref={slotLRef} className="lw-pslot left" />
          </div>
        </div>

        <div ref={preRef} className="lw-pre" />

        <div ref={turnRef} className="lw-turn">
          <div ref={tCurRef} className="lw-t-cur">
            <div ref={tCurPaperRef} className="lw-paper" />
          </div>
          <div ref={tRibRef} className="lw-t-rib">
            <div ref={tRibGRef} className="lw-t-rib-g" />
          </div>
          <div ref={tCastRef} className="lw-t-cast">
            <div ref={tCastGRef} className="lw-t-cast-g" />
          </div>
          <div ref={tDropRef} className="lw-t-drop">
            <div ref={tFlapRef} className="lw-t-flap">
              <div ref={tFlapPaperRef} className="lw-paper" />
            </div>
          </div>
          <div ref={tCurlRef} className="lw-t-curl">
            <div ref={tCurlGRef} className="lw-t-curl-g" />
          </div>
        </div>

        {showLook && (() => {
          const R = engRef.current.meta?.open?.rightPage;
          const lookPos = R
            ? {
                right: `${((1 - R.x - R.w) * 100 + 1.6).toFixed(2)}%`,
                top: `${(R.y * 100 + 7).toFixed(2)}%`,
              }
            : { right: '17.1%', top: '13.8%' };
          return (
          <div ref={lookRef} className="lw-look" style={lookPos}>
            <div className="lw-lrow">
              <span className="lw-llabel">pages</span>
              <div className="lw-lvals">
                {PAPER_RULES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`lw-lopt${paperRule === r ? ' on' : ''}`}
                    onClick={() => pickRule(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {isAdminUser && (
              <div className="lw-lrow sect">
                <span className="lw-llabel">writing</span>
                <div className="lw-lvals lw-font-scroll">
                  {BOOK_FONT_OPTIONS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      disabled={savingFont}
                      className={`lw-lopt${bookFont === f.id ? ' on' : ''}`}
                      style={{ fontFamily: f.css }}
                      onClick={() => pickFont(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="lw-lrow sect">
              <span className="lw-llabel">memories</span>
              <div className="lw-lvals">
                {canAddMemory && (
                  <button
                    type="button"
                    className="lw-lopt on"
                    onClick={() => {
                      setShowLook(false);
                      onAddMemory?.();
                    }}
                  >
                    add a memory…
                  </button>
                )}
                {canWriteNote && (
                  <button
                    type="button"
                    className="lw-lopt on"
                    onClick={() => {
                      setShowLook(false);
                      setShowWriteNote(true);
                    }}
                  >
                    drop a note…
                  </button>
                )}
                <button type="button" className="lw-lopt" onClick={goLatest}>
                  latest page
                </button>
              </div>
            </div>
          </div>
          );
        })()}
      </div>

      {/* Subtle bottom page turn controls */}
      {!loadingArt && !artError && (
        <div ref={bottomNavRef} className="lw-bottom-nav">
          <button
            type="button"
            disabled={!isPhone() && navInfo.spread <= 0}
            onClick={() => stepPage(-1)}
          >
            ← prev
          </button>
          <span>{navInfo.spread + 1} / {Math.max(navInfo.spread + 1, navInfo.total)}</span>
          <button type="button" onClick={() => stepPage(1)}>
            next →
          </button>
        </div>
      )}

      {/* Exact Little Wins zoom.js look-closer overlay */}
      {zoomState && (() => {
        const noteTpl = !zoomState.isPhoto ? getNoteTemplate(zoomState.entry.template) : null;
        const photoFrame = zoomState.isPhoto ? getPhotoFrame(zoomState.entry.frame) : null;
        return (
        <div className="lw-zoom">
          <div ref={zDimRef} className="lw-z-dim" onClick={() => closeZoom(true)} />
          <div
            ref={zCardRef}
            className={`lw-z-card${zoomState.isPhoto ? ` lw-frame-${photoFrame.id}` : ` is-text lw-tpl-${noteTpl.id}`}`}
            style={
              !zoomState.isPhoto && noteTpl
                ? getNoteTemplateInlineStyle(noteTpl, true)
                : photoFrame?.clipPath
                  ? { clipPath: photoFrame.clipPath }
                  : undefined
            }
          >
            {zoomState.isPhoto && photoFrame?.sprockets && (
              <>
                <div className="lw-sprockets left">
                  {[0, 1, 2, 3, 4].map((k) => <div key={k} className="lw-sprocket-hole" />)}
                </div>
                <div className="lw-sprockets right">
                  {[0, 1, 2, 3, 4].map((k) => <div key={k} className="lw-sprocket-hole" />)}
                </div>
              </>
            )}
            {zoomState.isPhoto && photoFrame?.taped && (
              <>
                <div className="lw-corner-tape tl" />
                <div className="lw-corner-tape br" />
              </>
            )}
            {!zoomState.isPhoto && noteTpl?.washiStrips && (
              <>
                <div className="lw-note-washi top" style={{ backgroundColor: `${noteTpl.border}88` }} />
                <div className="lw-note-washi bottom" style={{ backgroundColor: `${noteTpl.border}88` }} />
              </>
            )}
            {!zoomState.isPhoto && noteTpl?.pinColor && (
              <div className="lw-note-pin" style={{ background: noteTpl.pinColor }} />
            )}
            {zoomState.isPhoto && (
              <img
                src={optimizeCloudinaryUrl(zoomState.entry.photoUrl, 1600)}
                alt={zoomState.text}
                draggable={false}
              />
            )}
            {!zoomState.isPhoto && (
              zoomState.canEdit ? (
                <textarea
                  ref={zFieldRef}
                  className="lw-z-field"
                  maxLength={zoomState.isPeerNote ? 2000 : 5000}
                  value={zoomState.text}
                  onChange={(ev) => setZoomState((s) => (s ? { ...s, text: ev.target.value } : s))}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter' && !ev.shiftKey) {
                      ev.preventDefault();
                      closeZoom(true);
                    }
                  }}
                />
              ) : (
                <p className="lw-z-readonly-text">{zoomState.text}</p>
              )
            )}
          </div>

          <div ref={zNoteRef} className="lw-z-note">
            {zoomState.isPhoto && (
              zoomState.canEdit ? (
                <textarea
                  ref={zFieldRef}
                  className="lw-z-field"
                  rows={2}
                  maxLength={300}
                  placeholder="add a note"
                  value={zoomState.text}
                  onChange={(ev) => setZoomState((s) => (s ? { ...s, text: ev.target.value } : s))}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter' && !ev.shiftKey) {
                      ev.preventDefault();
                      closeZoom(true);
                    }
                  }}
                />
              ) : zoomState.text ? (
                <p className="lw-z-readonly-text">{zoomState.text}</p>
              ) : null
            )}

            <div className="lw-z-bar">
              <div>
                {!zoomState.isPeerNote && zoomState.canEdit ? (
                  <input
                    ref={zDateRef}
                    type="date"
                    className="lw-z-date"
                    value={zoomState.date}
                    max={toYmd(new Date())}
                    onChange={(ev) => setZoomState((s) => (s ? { ...s, date: ev.target.value } : s))}
                    onKeyDown={(ev) => {
                      if (ev.key === 'Enter') {
                        ev.preventDefault();
                        closeZoom(true);
                      }
                    }}
                  />
                ) : (
                  <span>
                    {zoomState.isPeerNote ? `from ${zoomState.entry.author} · ` : ''}
                    {formatShortDate(getEntryDate(zoomState.entry))}
                  </span>
                )}
              </div>

              <div className="lw-z-bar-actions">
                {zoomState.canEdit && zoomState.text.length > 200 && (
                  <span>{zoomState.text.length} / {zoomState.isPhoto ? 300 : zoomState.isPeerNote ? 2000 : 5000}</span>
                )}
                {zoomState.canEdit && (
                  <button type="button" onClick={() => closeZoom(true)}>
                    save changes
                  </button>
                )}
                {zoomState.isPhoto && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadOriginalPhoto(
                        zoomState.entry.photoUrl,
                        `clockkit-${zoomState.date || zoomState.entry.id}.jpg`
                      )
                    }
                  >
                    download
                  </button>
                )}
                {zoomState.canDelete && !zoomState.confirmDel && (
                  <button
                    type="button"
                    onClick={() => setZoomState((s) => (s ? { ...s, confirmDel: true } : s))}
                  >
                    tear it out
                  </button>
                )}
                {zoomState.canDelete && zoomState.confirmDel && (
                  <span className="lw-z-sure">
                    remove this {zoomState.isPeerNote ? 'note' : 'memory'}?
                    <button type="button" onClick={tearZoomEntry}>yes</button>
                    <button type="button" onClick={() => setZoomState((s) => (s ? { ...s, confirmDel: false } : s))}>no</button>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      <AnimatePresence>
        {showWriteNote && (
          <WriteNoteModal
            roommate={roommate}
            accent={accent}
            onAccent={ink}
            bookFontCss={bookFontCss}
            onClose={() => setShowWriteNote(false)}
            onSubmit={onAddNote}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
