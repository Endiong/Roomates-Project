import { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { TEXT_TEMPLATES } from '../data/templates';
import { optimizeCloudinaryUrl } from '../firebase/storage';
import {
  getReadableTextColor,
  getOnAccentColor,
  darkenHex,
  getEntryDate,
  formatShortDate,
  formatMonthYear,
  toYmd,
} from '../utils/colorAndDate';

const TAPE_COLORS = ['#d9bd85', '#8fbcae'];
const TILTS = [-1.2, 1.0, 1.4, -0.9];
const TORN_TAPE_CLIP =
  'polygon(0 8%, 3% 0, 6% 10%, 9% 2%, 12% 9%, 100% 0, 98% 22%, 100% 40%, 97% 58%, 100% 78%, 98% 100%, 10% 100%, 7% 92%, 4% 100%, 2% 90%, 0 100%, 2% 70%, 0 48%, 2% 28%)';

const PAPER_RULES = {
  dots: {
    label: 'Dots',
    bg: 'radial-gradient(circle, rgba(96,82,66,0.34) 1px, transparent 1.3px)',
    size: '18px 18px',
  },
  lines: {
    label: 'Lines',
    bg: 'linear-gradient(to bottom, transparent calc(100% - 1px), rgba(96,82,66,0.28) calc(100% - 1px))',
    size: '100% 24px',
  },
  grid: {
    label: 'Grid',
    bg: 'linear-gradient(to bottom, transparent calc(100% - 1px), rgba(96,82,66,0.2) calc(100% - 1px)), linear-gradient(to right, transparent calc(100% - 1px), rgba(96,82,66,0.2) calc(100% - 1px))',
    size: '18px 18px',
  },
  plain: {
    label: 'Plain',
    bg: 'none',
    size: 'auto',
  },
};

function formatDayLabel(date) {
  if (!date || isNaN(date.getTime()) || date.getTime() === 0) return '';
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }).toLowerCase();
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

// ── Tactile Pocket-Diary Book Cover (Little Wins–style) ─────────────────────
export function BookCoverCard({ roommate, color, entryCount, onOpen }) {
  const coverBg = color || '#815a5b';
  const coverDark = darkenHex(coverBg, 0.74);
  const strapColor = darkenHex(coverBg, 0.68);
  const ink = getOnAccentColor(coverBg);
  const stampColor = ink === '#ffffff' ? 'rgba(255,255,255,0.88)' : 'rgba(52,30,12,0.82)';
  const stampShadow = ink === '#ffffff' ? '0 -1px 1px rgba(0,0,0,0.42), 0 1px 0 rgba(255,255,255,0.1)' : '0 1px 0 rgba(255,255,255,0.35)';
  const muted = ink === '#ffffff' ? 'rgba(255,255,255,0.72)' : 'rgba(52,30,12,0.62)';

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileHover={{ y: -6, rotate: -1 }}
      whileTap={{ scale: 0.98 }}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: '3 / 4.05',
        border: 'none',
        padding: 0,
        background: 'transparent',
        cursor: 'pointer',
        textAlign: 'left',
      }}
      aria-label={`Open ${roommate.name}'s Memory Book`}
    >
      {/* Red bookmark ribbon poking out bottom (Little Wins signature) */}
      <div
        style={{
          position: 'absolute',
          bottom: '-14px',
          left: '28%',
          width: '13px',
          height: '26px',
          background: 'linear-gradient(90deg, #7d201c 0%, #a5312b 45%, #8b2520 100%)',
          transform: 'rotate(-8deg)',
          clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)',
          boxShadow: '0 4px 8px rgba(0,0,0,0.28)',
          zIndex: 0,
        }}
      />

      {/* Hardcover body */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          height: '100%',
          borderRadius: '3px 16px 16px 3px',
          background: `linear-gradient(108deg, ${coverDark} 0%, ${coverDark} 6.5%, ${coverBg} 10.5%, ${coverBg} 100%)`,
          boxShadow: '0 16px 32px -10px rgba(40,30,18,0.42), inset -2px 0 8px rgba(0,0,0,0.14), inset 0 1px 0 rgba(255,255,255,0.16)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '1.35rem 2.1rem 1.35rem 1.6rem',
          overflow: 'hidden',
        }}
      >
        {/* Pebbled leather grain */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: 'radial-gradient(rgba(0,0,0,0.12) 0.7px, transparent 0.7px), radial-gradient(rgba(255,255,255,0.06) 0.7px, transparent 0.7px)',
            backgroundSize: '4px 4px',
            backgroundPosition: '0 0, 2px 2px',
            pointerEvents: 'none',
          }}
        />
        {/* Hinge groove along spine */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: '9.5%',
            width: '3px',
            background: 'linear-gradient(90deg, rgba(0,0,0,0.24), rgba(255,255,255,0.12))',
          }}
        />
        {/* Vertical elastic closure band */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            right: '11%',
            width: '12px',
            background: strapColor,
            boxShadow: 'inset 1px 0 2px rgba(255,255,255,0.16), -2px 0 6px rgba(0,0,0,0.24), 1px 0 3px rgba(0,0,0,0.14)',
          }}
        />

        {/* Top subtle icon */}
        <div style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
          <span className="material-symbols-outlined" style={{ fontSize: '1.2rem', color: muted, fontVariationSettings: "'FILL' 1" }}>
            {roommate.icon || 'menu_book'}
          </span>
        </div>

        {/* Center debossed notebook stamp (Little Wins style) */}
        <div style={{ position: 'relative', zIndex: 2, textAlign: 'center', paddingRight: '0.35rem' }}>
          <p
            style={{
              fontFamily: "'Nanum Pen Script', cursive",
              fontSize: 'clamp(1.75rem, 3.6vw, 2.3rem)',
              lineHeight: 1.0,
              color: stampColor,
              textShadow: stampShadow,
              margin: 0,
              letterSpacing: '0.01em',
            }}
          >
            {roommate.name.toLowerCase()}
          </p>
          <p
            style={{
              fontFamily: "'Nanum Pen Script', cursive",
              fontSize: '1.1rem',
              color: muted,
              margin: '0.25rem 0 0',
            }}
          >
            {entryCount} {entryCount === 1 ? 'memory' : 'memories'}
          </p>
        </div>

        {/* Bottom tiny imprint */}
        <p
          style={{
            position: 'relative',
            zIndex: 2,
            textAlign: 'center',
            paddingRight: '0.35rem',
            fontFamily: 'var(--font-label)',
            fontSize: '0.66rem',
            fontWeight: 700,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: muted,
            margin: 0,
          }}
        >
          Clockk It · Room 3
        </p>
      </div>
    </motion.button>
  );
}

// ── Bookshelf Grid ──────────────────────────────────────────────────────────
export function MemoryBookShelf({ roommates, themes, profileOverrides, countsByRoommate, onOpenBook }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(158px, 1fr))',
        gap: '2.1rem 1.5rem',
        padding: '0.75rem 0 1.75rem',
        maxWidth: '58rem',
      }}
    >
      {roommates.map((r) => {
        const color = profileOverrides?.[r.id]?.themeColor || themes[r.id]?.accentColor || '#815a5b';
        return (
          <BookCoverCard
            key={r.id}
            roommate={r}
            color={color}
            entryCount={countsByRoommate[r.id] || 0}
            onOpen={() => onOpenBook(r.id)}
          />
        );
      })}
    </div>
  );
}

// ── Single Book Slot (compact taped print, paper note, or "+ add" slot) ────
function BookEntrySlot({ entry, index, isNextSlot, canAddMemory, canWriteNote, accentText, onOpen, onAddMemory, onWriteNote }) {
  if (!entry) {
    if (isNextSlot && (canAddMemory || canWriteNote)) {
      return (
        <div style={{ flex: '1 1 0', display: 'flex', flexDirection: 'column', justifyContent: 'center', paddingTop: '0.75rem' }}>
          <button
            type="button"
            onClick={canAddMemory ? onAddMemory : onWriteNote}
            style={{
              width: '100%',
              maxWidth: '14rem',
              height: '6.2rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.55rem',
              border: '2px dashed rgba(29,36,64,0.32)',
              borderRadius: '6px',
              background: 'rgba(255,255,255,0.22)',
              color: 'rgba(29,36,64,0.68)',
              fontFamily: "'Nanum Pen Script', cursive",
              fontSize: '1.45rem',
              transform: 'rotate(-0.8deg)',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <span style={{ fontSize: '1.7rem', color: '#9c2f28', lineHeight: 1 }}>+</span>
            <span>{canAddMemory ? 'add a memory' : 'drop a note'}</span>
          </button>
        </div>
      );
    }
    return <div style={{ flex: '1 1 0', minHeight: '9.5rem' }} />;
  }

  const isPeerNote = entry._entryType === 'peerNote';
  const isPhoto = entry._entryType === 'memory' && entry.type === 'photo' && entry.photoUrl;
  const dateObj = getEntryDate(entry);
  const dateLabel = formatDayLabel(dateObj);
  const tilt = TILTS[index % TILTS.length];
  const tpl = TEXT_TEMPLATES.find((t) => t.id === entry.template) || TEXT_TEMPLATES[0];

  if (isPhoto) {
    // Compact Little Wins–style print frame: keeps even tall/long images neat inside the page slot
    return (
      <div style={{ flex: '1 1 0', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', paddingTop: '1.1rem', minWidth: 0 }}>
        <button
          type="button"
          onClick={() => onOpen(entry)}
          style={{
            background: 'transparent',
            border: 'none',
            padding: 0,
            cursor: 'zoom-in',
            textAlign: 'left',
            maxWidth: '100%',
            width: '100%',
          }}
        >
          <div
            style={{
              position: 'relative',
              display: 'inline-block',
              maxWidth: '100%',
              background: '#ffffff',
              padding: '0.36rem',
              boxShadow: '0 4px 14px rgba(45,32,18,0.28), 0 0 0 1px rgba(0,0,0,0.05)',
              transform: `rotate(${tilt}deg)`,
              transition: 'transform 0.18s',
            }}
          >
            {/* Torn pastel masking tape */}
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: '-10px',
                transform: `translateX(-50%) rotate(${index % 2 === 0 ? -2 : 1.5}deg)`,
                width: '4.4rem',
                height: '1.25rem',
                background: TAPE_COLORS[index % 2],
                opacity: 0.92,
                boxShadow: '0 1px 2px rgba(0,0,0,0.14)',
                clipPath: TORN_TAPE_CLIP,
                zIndex: 2,
              }}
            />
            <div
              style={{
                maxWidth: '100%',
                width: 'clamp(10rem, 23vw, 17rem)',
                height: 'clamp(7.5rem, 15vw, 10.5rem)',
                overflow: 'hidden',
                background: '#f2f0ea',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img
                src={optimizeCloudinaryUrl(entry.photoUrl, 700)}
                alt={entry.caption || 'Memory photo'}
                loading="lazy"
                decoding="async"
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', background: '#f2f0ea' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'baseline', marginTop: '0.55rem', maxWidth: '100%' }}>
            <span style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.2rem', color: '#9c2f28', whiteSpace: 'nowrap', flexShrink: 0 }}>
              {dateLabel}
            </span>
            <span
              style={{
                fontFamily: "'Nanum Pen Script', cursive",
                fontSize: '1.25rem',
                color: entry.caption ? '#1d2440' : 'rgba(29,36,64,0.42)',
                overflow: 'hidden',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                lineHeight: 1.15,
              }}
            >
              {entry.caption || '+ note'}
            </span>
          </div>
        </button>
      </div>
    );
  }

  // Text memory or peer note written straight onto the page (Little Wins .slot.text style)
  return (
    <div style={{ flex: '1 1 0', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', paddingTop: '1rem', minWidth: 0 }}>
      <button
        type="button"
        onClick={() => onOpen(entry)}
        style={{
          background: isPeerNote ? tpl.bg : 'transparent',
          border: isPeerNote ? `1px solid ${tpl.border}55` : 'none',
          borderRadius: isPeerNote ? '4px' : 0,
          boxShadow: isPeerNote ? '0 3px 10px rgba(45,32,18,0.12)' : 'none',
          padding: isPeerNote ? '0.65rem 0.85rem' : '0.1rem 0',
          transform: isPeerNote ? `rotate(${tilt * 0.7}deg)` : 'none',
          cursor: 'pointer',
          textAlign: 'left',
          width: '100%',
          maxWidth: '100%',
        }}
      >
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline', flexWrap: 'wrap', marginBottom: '0.2rem' }}>
          <span style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.2rem', color: '#9c2f28', whiteSpace: 'nowrap' }}>
            {dateLabel}
          </span>
          {isPeerNote && (
            <span style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.1rem', color: accentText }}>
              — from {entry.author}
            </span>
          )}
        </div>
        {entry.caption && !isPeerNote && (
          <p style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.2rem', fontWeight: 700, color: '#9c2f28', margin: '0 0 0.1rem', lineHeight: 1.1 }}>
            {entry.caption}
          </p>
        )}
        <p
          style={{
            fontFamily: "'Nanum Pen Script', cursive",
            fontSize: '1.48rem',
            color: '#1d2440',
            lineHeight: 1.24,
            display: '-webkit-box',
            WebkitLineClamp: 5,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            whiteSpace: 'pre-wrap',
            margin: 0,
          }}
        >
          {entry.text}
        </p>
      </button>
    </div>
  );
}

// ── Zoom / Download / Edit Modal (enlarges full uncropped photo!) ───────────
function BookEntryModal({ entry, bookOwnerId, currentUser, isAdminUser, accent, accentText, onAccent, onClose, onSaveMemory, onDeleteMemory, onSaveNote, onDeleteNote }) {
  const isPeerNote = entry._entryType === 'peerNote';
  const isPhoto = entry._entryType === 'memory' && entry.type === 'photo' && entry.photoUrl;
  const isMemoryOwner = entry._entryType === 'memory' && currentUser?.nickname?.toLowerCase() === entry.authorNickname?.toLowerCase();
  const isNoteAuthor = isPeerNote && currentUser?.nickname?.toLowerCase() === entry.authorNickname?.toLowerCase();
  const isBookOwner = currentUser?.roommateId === bookOwnerId;

  const canEditMemory = !isPeerNote && (isMemoryOwner || isAdminUser);
  const canDeleteMemory = !isPeerNote && (isMemoryOwner || isAdminUser);
  const canEditNote = isPeerNote && (isNoteAuthor || isAdminUser);
  const canDeleteNote = isPeerNote && (isBookOwner || isAdminUser);

  const [caption, setCaption] = useState(entry.caption || '');
  const [text, setText] = useState(entry.text || '');
  const [takenAt, setTakenAt] = useState(() => toYmd(getEntryDate(entry)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSave() {
    setError('');
    setSaving(true);
    try {
      if (isPeerNote) {
        if (!text.trim()) { setError('Note text cannot be empty.'); setSaving(false); return; }
        await onSaveNote(entry.id, text.trim());
      } else {
        const updates = { caption: caption.trim(), takenAt };
        if (!isPhoto) {
          if (!text.trim()) { setError('Text note cannot be empty.'); setSaving(false); return; }
          updates.text = text.trim();
        }
        await onSaveMemory(entry.id, updates);
      }
      onClose();
    } catch (err) {
      console.error(err);
      setError('Could not save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    const label = isPeerNote ? 'this note' : 'this memory';
    if (!confirm(`Tear out ${label} permanently?`)) return;
    if (isPeerNote) await onDeleteNote(entry.id);
    else await onDeleteMemory(entry.id);
    onClose();
  }

  const tpl = TEXT_TEMPLATES.find((t) => t.id === entry.template) || TEXT_TEMPLATES[0];

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed', inset: 0, zIndex: 400,
        background: 'rgba(5,7,12,0.74)', backdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem',
      }}
    >
      <motion.div
        initial={{ scale: 0.9, y: 18 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 12 }}
        style={{
          width: '100%', maxWidth: isPhoto ? '38rem' : '30rem', maxHeight: '94vh', overflowY: 'auto',
          background: isPhoto ? 'transparent' : (isPeerNote ? tpl.bg : '#f4ecd8'),
          borderRadius: '0.65rem', padding: isPhoto ? '0' : '1.4rem',
          boxShadow: isPhoto ? 'none' : '0 24px 64px rgba(0,0,0,0.45)',
        }}
      >
        {isPhoto && (
          <div style={{ background: '#ffffff', padding: '0.65rem', borderRadius: '3px', boxShadow: '0 20px 60px rgba(0,0,0,0.55)', marginBottom: '0.9rem', position: 'relative' }}>
            <img
              src={entry.photoUrl}
              alt={entry.caption || 'Memory'}
              style={{ width: '100%', maxHeight: '62vh', objectFit: 'contain', display: 'block', background: '#f2f0ea' }}
            />
            <button
              type="button"
              onClick={onClose}
              style={{ position: 'absolute', top: '0.9rem', right: '0.9rem', background: 'rgba(0,0,0,0.55)', color: '#fff', border: 'none', borderRadius: '50%', width: '2.1rem', height: '2.1rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              aria-label="Close"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>close</span>
            </button>
          </div>
        )}

        <div style={{ color: isPhoto ? '#f3ecd9' : '#1d2440' }}>
          {!isPhoto && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
              <span style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.25rem', color: '#9c2f28' }}>
                {isPeerNote ? `Note from ${entry.author}` : `By ${entry.author}`} · {formatShortDate(getEntryDate(entry))}
              </span>
              <button type="button" onClick={onClose} style={{ background: 'rgba(0,0,0,0.07)', border: 'none', borderRadius: '50%', width: '2rem', height: '2rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>close</span>
              </button>
            </div>
          )}

          {isPhoto ? (
            canEditMemory ? (
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                rows={2}
                maxLength={300}
                placeholder="add a note"
                style={{
                  width: '100%', boxSizing: 'border-box', background: 'transparent',
                  border: 'none', borderBottom: '1px dashed rgba(243,236,217,0.45)',
                  fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.55rem',
                  color: '#f3ecd9', textAlign: 'center', outline: 'none', resize: 'none',
                }}
              />
            ) : (
              entry.caption && (
                <p style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.65rem', color: '#f3ecd9', textAlign: 'center', margin: '0 0 0.4rem' }}>
                  {entry.caption}
                </p>
              )
            )
          ) : (canEditMemory || canEditNote) ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {canEditMemory && (
                <input
                  type="text" value={caption} onChange={(e) => setCaption(e.target.value)}
                  maxLength={300} placeholder="Title (optional)"
                  style={{ width: '100%', boxSizing: 'border-box', padding: '0.5rem 0.7rem', borderRadius: '0.4rem', border: '1px solid rgba(29,36,64,0.2)', background: 'rgba(255,255,255,0.75)', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.92rem' }}
                />
              )}
              <textarea
                value={text} onChange={(e) => setText(e.target.value)}
                rows={5} maxLength={isPeerNote ? 2000 : 5000}
                style={{ width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.65)', border: '1px dashed rgba(29,36,64,0.25)', borderRadius: '0.4rem', padding: '0.6rem 0.75rem', fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.5rem', color: '#1d2440', resize: 'vertical' }}
              />
            </div>
          ) : (
            <div>
              {entry.caption && !isPeerNote && (
                <h4 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.05rem', color: accentText, marginBottom: '0.35rem' }}>
                  {entry.caption}
                </h4>
              )}
              <p style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.6rem', color: '#1d2440', lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>
                {entry.text}
              </p>
            </div>
          )}

          {error && <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.82rem', color: '#ff8a80', marginTop: '0.45rem' }}>{error}</p>}

          {/* Bottom Little Wins–style bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.65rem', marginTop: '0.85rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              {canEditMemory ? (
                <input
                  type="date"
                  value={takenAt}
                  max={toYmd(new Date())}
                  onChange={(e) => setTakenAt(e.target.value)}
                  style={{
                    background: isPhoto ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.75)',
                    color: isPhoto ? '#f3ecd9' : '#1d2440',
                    border: isPhoto ? '1px solid rgba(243,236,217,0.3)' : '1px solid rgba(29,36,64,0.2)',
                    borderRadius: '0.4rem', padding: '0.3rem 0.5rem',
                    fontFamily: 'var(--font-label)', fontSize: '0.8rem',
                    colorScheme: isPhoto ? 'dark' : 'light',
                  }}
                />
              ) : (
                <span style={{ fontFamily: 'var(--font-label)', fontSize: '0.8rem', opacity: 0.85 }}>
                  {formatShortDate(getEntryDate(entry))}
                </span>
              )}

              {(canEditMemory || canEditNote) && (
                <button
                  type="button" disabled={saving} onClick={handleSave}
                  style={{
                    padding: '0.42rem 1rem', borderRadius: '999px', border: 'none',
                    background: accent, color: onAccent,
                    fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer',
                  }}
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              )}

              {isPhoto && (
                <button
                  type="button"
                  onClick={() => downloadOriginalPhoto(entry.photoUrl, `clockkit-${toYmd(getEntryDate(entry)) || entry.id}.jpg`)}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                    padding: '0.42rem 0.9rem', borderRadius: '999px',
                    border: '1px solid rgba(243,236,217,0.45)', background: 'rgba(255,255,255,0.12)',
                    color: '#f3ecd9', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer',
                  }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>download</span>
                  Download
                </button>
              )}
            </div>

            {(canDeleteMemory || canDeleteNote) && (
              <button
                type="button"
                onClick={handleDelete}
                style={{
                  background: 'none', border: 'none', padding: '0.2rem 0.3rem',
                  color: isPhoto ? '#f3ecd9' : '#9c2f28',
                  textDecoration: 'underline', textDecorationColor: '#9c2f28', textUnderlineOffset: '3px',
                  fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.25rem', cursor: 'pointer',
                }}
              >
                tear it out
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Write Note Modal (drop a note directly into a roommate's book) ─────────
function WriteNoteModal({ roommate, accent, onAccent, onClose, onSubmit }) {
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
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(5,7,12,0.64)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
    >
      <motion.div
        initial={{ scale: 0.92, y: 18 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.94, y: 10 }}
        style={{ width: '100%', maxWidth: '28rem', background: '#f4ecd8', borderRadius: '0.5rem', padding: '1.4rem', boxShadow: '0 24px 64px rgba(0,0,0,0.4)' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <h3 style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.85rem', color: '#9c2f28', margin: 0 }}>
            Write in {roommate.name}&apos;s book
          </h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
          {TEXT_TEMPLATES.map((t) => (
            <button
              key={t.id} type="button" onClick={() => setTemplate(t.id)}
              style={{
                padding: '0.28rem 0.65rem', borderRadius: '999px',
                border: `1.5px solid ${template === t.id ? t.border : 'rgba(29,36,64,0.2)'}`,
                background: template === t.id ? t.bg : 'transparent',
                color: template === t.id ? t.accent : '#1d2440',
                fontFamily: 'var(--font-label)', fontWeight: 700, fontSize: '0.74rem', cursor: 'pointer',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <textarea
          value={text} onChange={(e) => setText(e.target.value)}
          rows={4} maxLength={2000}
          placeholder={`Leave a memory or note for ${roommate.name}...`}
          style={{ width: '100%', boxSizing: 'border-box', padding: '0.7rem', borderRadius: '0.4rem', border: '1px dashed rgba(29,36,64,0.35)', background: 'rgba(255,255,255,0.65)', fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.45rem', color: '#1d2440', resize: 'vertical', marginBottom: '0.75rem' }}
        />

        <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.76rem', color: 'rgba(29,36,64,0.68)', marginBottom: '0.85rem' }}>
          Appears in date order inside {roommate.name}&apos;s book. You can edit typos later, and only {roommate.name} or admin can tear it out.
        </p>

        <button
          type="button" disabled={!text.trim() || saving} onClick={handleSend}
          style={{
            width: '100%', padding: '0.7rem', border: 'none', borderRadius: '999px',
            background: text.trim() ? accent : 'rgba(29,36,64,0.2)',
            color: text.trim() ? onAccent : 'rgba(29,36,64,0.45)',
            fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.92rem', cursor: text.trim() ? 'pointer' : 'not-allowed',
          }}
        >
          {saving ? 'Writing...' : 'Paste into book'}
        </button>
      </motion.div>
    </motion.div>
  );
}

// ── Open Book Reader (exact Little Wins structure + responsive 1/2 pages) ──
export function MemoryBookReader({
  roommate,
  bookColor,
  entries,
  currentUser,
  isAdminUser,
  onBack,
  onAddMemory,
  onAddNote,
  onSaveMemory,
  onDeleteMemory,
  onSaveNote,
  onDeleteNote,
}) {
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth <= 768 : false));
  const [activeEntry, setActiveEntry] = useState(null);
  const [showWriteNote, setShowWriteNote] = useState(false);
  const [showRuleMenu, setShowRuleMenu] = useState(false);
  const [paperRule, setPaperRule] = useState(() => localStorage.getItem('clockkit_paper_rule') || 'dots');
  const touchStartX = useRef(null);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  function pickRule(rule) {
    setPaperRule(rule);
    localStorage.setItem('clockkit_paper_rule', rule);
    setShowRuleMenu(false);
  }

  const accent = bookColor || '#815a5b';
  const accentDark = darkenHex(accent, 0.72);
  const accentText = getReadableTextColor(accent);
  const onAccent = getOnAccentColor(accent);
  const ruleStyle = PAPER_RULES[paperRule] || PAPER_RULES.dots;

  const isBookOwner = currentUser?.roommateId === roommate.id;
  const canAddMemory = isBookOwner || isAdminUser;
  const canWriteNote = currentUser && !isBookOwner;

  const perView = isMobile ? 2 : 4;
  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => getEntryDate(a).getTime() - getEntryDate(b).getTime()),
    [entries]
  );

  // Include 1 trailing slot for the clickable "+ add a memory" box right inside the book
  const totalSlots = sortedEntries.length + (canAddMemory || canWriteNote ? 1 : 0);
  const pageCount = Math.max(1, Math.ceil(totalSlots / perView));
  const [pageIdx, setPageIdx] = useState(() => Math.max(0, Math.ceil(totalSlots / perView) - 1));

  useEffect(() => {
    setPageIdx(Math.max(0, Math.ceil(totalSlots / perView) - 1));
  }, [roommate.id, perView, totalSlots]);

  const safePageIdx = Math.min(Math.max(0, pageIdx), pageCount - 1);
  const start = safePageIdx * perView;
  const nextFreeIdx = sortedEntries.length;

  const getSlotProps = (offset) => {
    const globalIdx = start + offset;
    return {
      entry: sortedEntries[globalIdx] || null,
      index: offset,
      isNextSlot: globalIdx === nextFreeIdx,
    };
  };

  const leadDate = sortedEntries[start] ? getEntryDate(sortedEntries[start]) : null;
  const monthLabel = leadDate ? formatMonthYear(leadDate).toLowerCase() : 'new book';

  function goPrev() { setPageIdx((p) => Math.max(0, p - 1)); }
  function goNext() { setPageIdx((p) => Math.min(pageCount - 1, p + 1)); }
  function goLatest() { setPageIdx(pageCount - 1); }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {/* Clean top toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onBack}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
              padding: '0.45rem 0.9rem', borderRadius: '999px',
              border: '1.5px solid rgba(189,187,146,0.5)', background: '#fffdf8',
              fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.82rem',
              color: 'var(--on-surface)', cursor: 'pointer',
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>arrow_back</span>
            Shelf
          </button>
          <Link to={`/profile/${roommate.id}`} style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.65rem', color: accentText, textDecoration: 'none', lineHeight: 1 }}>
            {roommate.name}&apos;s book
          </Link>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {canWriteNote && (
            <button
              type="button" onClick={() => setShowWriteNote(true)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                padding: '0.45rem 0.95rem', borderRadius: '999px',
                border: `1.5px solid ${accent}`, background: '#ffffff',
                fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.82rem',
                color: accentText, cursor: 'pointer',
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>edit_note</span>
              Drop a Note
            </button>
          )}
        </div>
      </div>

      {/* Physical Hardcover Open Diary (Little Wins proportions, ribbon, paper ruling, page edges) */}
      <div
        onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchStartX.current;
          touchStartX.current = null;
          if (dx > 50) goPrev();
          if (dx < -50) goNext();
        }}
        style={{
          position: 'relative',
          background: `linear-gradient(180deg, ${accent} 0%, ${accentDark} 100%)`,
          padding: isMobile ? '0.55rem 0.55rem 0.95rem' : '0.8rem 1rem 1.15rem',
          borderRadius: '18px',
          boxShadow: '0 26px 64px -14px rgba(40,30,18,0.48), inset 0 1px 0 rgba(255,255,255,0.22)',
          marginBottom: '1rem',
        }}
      >
        {/* Hanging red ribbon bookmark tail — click to jump to latest page! */}
        <button
          type="button"
          onClick={goLatest}
          title="Jump to latest page"
          aria-label="Jump to latest page"
          style={{
            position: 'absolute',
            left: '50%',
            bottom: '-22px',
            transform: 'translateX(-50%) rotate(5deg)',
            width: '16px',
            height: '38px',
            border: 'none',
            padding: 0,
            background: 'linear-gradient(90deg, #7d201c 0%, #a5312b 45%, #8b2520 100%)',
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)',
            boxShadow: '0 5px 10px rgba(0,0,0,0.28)',
            cursor: 'pointer',
            zIndex: 12,
          }}
        />

        {/* Thick stacked page edge illusion */}
        <div
          style={{
            position: 'relative',
            background: '#e5dac2',
            padding: isMobile ? '0 3px 5px' : '0 6px 6px',
            borderRadius: '10px',
            boxShadow: 'inset 0 -3px 0 #d5c7a8',
          }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={`${roommate.id}-${isMobile ? 'm' : 'd'}-${safePageIdx}`}
              initial={{ opacity: 0.45, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0.45, x: -16 }}
              transition={{ duration: 0.22 }}
              style={{
                position: 'relative',
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
                backgroundColor: '#f7f0df',
                backgroundImage: ruleStyle.bg,
                backgroundSize: ruleStyle.size,
                borderRadius: '10px',
                overflow: 'hidden',
                minHeight: isMobile ? '28rem' : '31rem',
              }}
            >
              {/* Center spine shadow + red gutter ribbon on desktop */}
              {!isMobile && (
                <>
                  <div
                    style={{
                      position: 'absolute', top: 0, bottom: 0, left: '50%', width: '40px', transform: 'translateX(-50%)',
                      background: 'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(57,57,27,0.14) 45%, rgba(57,57,27,0.24) 50%, rgba(57,57,27,0.12) 56%, rgba(0,0,0,0) 100%)',
                      pointerEvents: 'none', zIndex: 4,
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute', top: 0, bottom: 0, left: '50%', width: '9px', transform: 'translateX(-50%)',
                      background: 'linear-gradient(90deg, #7d201c 0%, #b13630 50%, #7d201c 100%)',
                      opacity: safePageIdx === pageCount - 1 ? 0.94 : 0.22,
                      boxShadow: '0 0 6px rgba(0,0,0,0.22)',
                      pointerEvents: 'none', zIndex: 5,
                    }}
                  />
                </>
              )}

              {/* Aa paper ruling menu button (top-right inside page, Little Wins style) */}
              <button
                type="button"
                onClick={() => setShowRuleMenu((s) => !s)}
                title="Page paper style"
                style={{
                  position: 'absolute', top: '0.65rem', right: '1rem', zIndex: 8,
                  background: 'none', border: 'none', padding: '0.15rem 0.35rem',
                  fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.3rem',
                  color: 'rgba(29,36,64,0.52)', cursor: 'pointer',
                }}
              >
                Aa
              </button>
              {showRuleMenu && (
                <div
                  style={{
                    position: 'absolute', top: '2.45rem', right: '0.9rem', zIndex: 15,
                    background: '#f7f0dd', borderRadius: '4px', padding: '0.55rem 0.75rem',
                    boxShadow: '0 8px 24px rgba(45,32,18,0.3)', border: '1px solid rgba(29,36,64,0.1)',
                    display: 'flex', gap: '0.45rem',
                  }}
                >
                  {Object.entries(PAPER_RULES).map(([k, info]) => (
                    <button
                      key={k} type="button" onClick={() => pickRule(k)}
                      style={{
                        background: 'none', border: 'none', padding: '0.15rem 0.25rem',
                        fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.2rem',
                        color: paperRule === k ? '#9c2f28' : 'rgba(29,36,64,0.65)',
                        textDecoration: paperRule === k ? 'underline' : 'none',
                        cursor: 'pointer',
                      }}
                    >
                      {info.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Left page (or single page on mobile) */}
              <div style={{ padding: isMobile ? '1.1rem 1rem 1.8rem' : '1.45rem 2.2rem 2rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', position: 'relative' }}>
                <div style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: 'clamp(2rem, 4vw, 2.55rem)', lineHeight: 1, color: '#9c2f28', marginBottom: '0.35rem' }}>
                  {monthLabel}
                </div>
                <BookEntrySlot {...getSlotProps(0)} canAddMemory={canAddMemory} canWriteNote={canWriteNote} accentText={accentText} onOpen={setActiveEntry} onAddMemory={onAddMemory} onWriteNote={() => setShowWriteNote(true)} />
                <BookEntrySlot {...getSlotProps(1)} canAddMemory={canAddMemory} canWriteNote={canWriteNote} accentText={accentText} onOpen={setActiveEntry} onAddMemory={onAddMemory} onWriteNote={() => setShowWriteNote(true)} />

                {/* Bottom-left subtle page curl */}
                {safePageIdx > 0 && (
                  <button
                    type="button" onClick={goPrev} aria-label="Previous page"
                    style={{
                      position: 'absolute', bottom: 0, left: 0, width: '28px', height: '28px', border: 'none', cursor: 'pointer',
                      borderTopRightRadius: '10px',
                      background: 'linear-gradient(225deg, #e9dfc6 0, #fbf6e8 28%, #cfc3a6 52%, rgba(60,44,24,0.22) 52%, transparent 100%)',
                    }}
                  />
                )}
              </div>

              {/* Right page (desktop only) */}
              {!isMobile && (
                <div style={{ padding: '1.45rem 2.2rem 2rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', position: 'relative' }}>
                  <div style={{ height: 'clamp(2rem, 4vw, 2.55rem)', marginBottom: '0.35rem' }} />
                  <BookEntrySlot {...getSlotProps(2)} canAddMemory={canAddMemory} canWriteNote={canWriteNote} accentText={accentText} onOpen={setActiveEntry} onAddMemory={onAddMemory} onWriteNote={() => setShowWriteNote(true)} />
                  <BookEntrySlot {...getSlotProps(3)} canAddMemory={canAddMemory} canWriteNote={canWriteNote} accentText={accentText} onOpen={setActiveEntry} onAddMemory={onAddMemory} onWriteNote={() => setShowWriteNote(true)} />

                  {/* Bottom-right subtle page curl */}
                  {safePageIdx < pageCount - 1 && (
                    <button
                      type="button" onClick={goNext} aria-label="Next page"
                      style={{
                        position: 'absolute', bottom: 0, right: 0, width: '28px', height: '28px', border: 'none', cursor: 'pointer',
                        borderTopLeftRadius: '10px',
                        background: 'linear-gradient(135deg, #e9dfc6 0, #fbf6e8 28%, #cfc3a6 52%, rgba(60,44,24,0.22) 52%, transparent 100%)',
                      }}
                    />
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom page-turn buttons */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', paddingTop: '0.4rem' }}>
        <button
          type="button" disabled={safePageIdx <= 0} onClick={goPrev}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
            padding: '0.5rem 1.05rem', borderRadius: '999px',
            border: '1.5px solid rgba(189,187,146,0.5)',
            background: safePageIdx <= 0 ? 'transparent' : '#fffdf8',
            color: safePageIdx <= 0 ? 'var(--outline-variant)' : 'var(--on-surface)',
            fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.84rem',
            cursor: safePageIdx <= 0 ? 'not-allowed' : 'pointer',
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '1.05rem' }}>arrow_back</span>
          Prev
        </button>

        <span style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.3rem', color: 'var(--on-surface-variant)' }}>
          {isMobile ? `page ${safePageIdx + 1} of ${pageCount}` : `spread ${safePageIdx + 1} of ${pageCount}`}
        </span>

        <button
          type="button" disabled={safePageIdx >= pageCount - 1} onClick={goNext}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
            padding: '0.5rem 1.05rem', borderRadius: '999px',
            border: '1.5px solid rgba(189,187,146,0.5)',
            background: safePageIdx >= pageCount - 1 ? 'transparent' : '#fffdf8',
            color: safePageIdx >= pageCount - 1 ? 'var(--outline-variant)' : 'var(--on-surface)',
            fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.84rem',
            cursor: safePageIdx >= pageCount - 1 ? 'not-allowed' : 'pointer',
          }}
        >
          Next
          <span className="material-symbols-outlined" style={{ fontSize: '1.05rem' }}>arrow_forward</span>
        </button>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {activeEntry && (
          <BookEntryModal
            entry={activeEntry}
            bookOwnerId={roommate.id}
            currentUser={currentUser}
            isAdminUser={isAdminUser}
            accent={accent}
            accentText={accentText}
            onAccent={onAccent}
            onClose={() => setActiveEntry(null)}
            onSaveMemory={onSaveMemory}
            onDeleteMemory={onDeleteMemory}
            onSaveNote={onSaveNote}
            onDeleteNote={onDeleteNote}
          />
        )}
        {showWriteNote && (
          <WriteNoteModal
            roommate={roommate}
            accent={accent}
            onAccent={onAccent}
            onClose={() => setShowWriteNote(false)}
            onSubmit={onAddNote}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
