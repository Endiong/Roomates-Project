import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { addMemory } from '../firebase/db';
import { uploadPhoto } from '../firebase/storage';
import { TEXT_TEMPLATES, PHOTO_FRAMES } from '../data/templates';
import { toYmd } from '../utils/colorAndDate';

// ── Mini template preview card ─────────────────────────────────────
function TemplatePreviewCard({ tpl, selected, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={tpl.label}
      style={{
        flex: '1 1 calc(50% - 0.3rem)',
        minWidth: '120px',
        padding: 0,
        background: 'none',
        border: `2px solid ${selected ? tpl.border : 'rgba(189,187,146,0.2)'}`,
        borderRadius: '0.6rem',
        cursor: 'pointer',
        overflow: 'hidden',
        outline: selected ? `2.5px solid ${tpl.accent}` : 'none',
        outlineOffset: '2px',
        transition: 'all 0.2s',
        transform: selected ? 'scale(1.03)' : 'scale(1)',
      }}
    >
      <div style={{
        background: tpl.bg,
        ...(tpl.extraStyle || {}),
        padding: '0.6rem 0.6rem 0.5rem',
        position: 'relative',
        clipPath: tpl.clipPath,
      }}>
        {tpl.washiStrips && (
          <>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '4px', background: 'rgba(120,90,126,0.5)', backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 8px, rgba(255,255,255,0.3) 8px, rgba(255,255,255,0.3) 10px)' }} />
            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '4px', background: 'rgba(120,90,126,0.5)', backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 8px, rgba(255,255,255,0.3) 8px, rgba(255,255,255,0.3) 10px)' }} />
          </>
        )}
        <div style={{ position: 'absolute', top: '-4px', left: '50%', transform: 'translateX(-50%)', width: '6px', height: '6px', borderRadius: '50%', background: tpl.pinColor, boxShadow: '0 1px 3px rgba(0,0,0,0.25)' }} />
        <p style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: '0.65rem', color: 'var(--on-surface)', lineHeight: 1.3, minHeight: '2rem', margin: 0 }}>
          Sample note...
        </p>
      </div>
      <div style={{ padding: '0.3rem 0.5rem', background: selected ? `${tpl.accent}18` : 'transparent', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
        <span className="material-symbols-outlined" style={{ fontSize: '0.75rem', color: tpl.accent }}>
          {selected ? 'check_circle' : tpl.icon}
        </span>
        <span style={{ fontFamily: 'var(--font-label)', fontWeight: 700, fontSize: '0.65rem', color: selected ? tpl.accent : 'var(--on-surface-variant)' }}>
          {tpl.label}
        </span>
      </div>
    </button>
  );
}

// ── Mini frame preview card ────────────────────────────────────────
function FramePreviewCard({ fr, selected, onClick, preview }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={fr.label}
      style={{
        flex: '1 1 calc(50% - 0.3rem)',
        minWidth: '120px',
        padding: 0,
        background: 'none',
        border: `2px solid ${selected ? 'var(--primary)' : 'rgba(189,187,146,0.2)'}`,
        borderRadius: '0.6rem',
        cursor: 'pointer',
        overflow: 'hidden',
        outline: selected ? '2.5px solid var(--primary)' : 'none',
        outlineOffset: '2px',
        transition: 'all 0.2s',
        transform: selected ? 'scale(1.03)' : 'scale(1)',
      }}
    >
      <div style={{
        background: fr.sprockets ? '#1a1a1a' : 'var(--surface-container-low)',
        padding: '0.75rem',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '70px',
        position: 'relative',
      }}>
        {fr.sprockets && (
          <>
            <div style={{ position: 'absolute', left: '4px', top: 0, bottom: 0, width: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-around', gap: '2px' }}>
              {[...Array(4)].map((_, i) => <div key={i} style={{ width: '6px', height: '5px', background: '#f5e6c8', borderRadius: '1px' }} />)}
            </div>
            <div style={{ position: 'absolute', right: '4px', top: 0, bottom: 0, width: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'space-around' }}>
              {[...Array(4)].map((_, i) => <div key={i} style={{ width: '6px', height: '5px', background: '#f5e6c8', borderRadius: '1px' }} />)}
            </div>
          </>
        )}
        <div style={{
          width: '54px',
          height: fr.isShape ? '54px' : fr.id === 'polaroid' ? '54px' : '42px',
          background: fr.bg,
          borderRadius: fr.borderRadius || '2px',
          border: fr.border,
          boxShadow: fr.shadow,
          overflow: 'hidden',
          padding: fr.id === 'polaroid' ? '3px 3px 10px' : fr.id === 'filmstrip' ? '2px 5px' : '2px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          clipPath: fr.clipPath,
        }}>
          {fr.taped && (
            <>
              <div style={{ position: 'absolute', top: '-0.3rem', left: '-0.8rem', transform: 'rotate(-45deg)', width: '3rem', height: '0.9rem', background: 'rgba(235, 230, 215, 0.85)', boxShadow: '1px 1px 3px rgba(0,0,0,0.1)' }} />
              <div style={{ position: 'absolute', bottom: '-0.3rem', right: '-0.8rem', transform: 'rotate(-45deg)', width: '3rem', height: '0.9rem', background: 'rgba(235, 230, 215, 0.85)', boxShadow: '1px 1px 3px rgba(0,0,0,0.1)' }} />
            </>
          )}
          {preview
            ? <img src={preview} alt="" style={{ width: '100%', height: fr.id === 'polaroid' || fr.id === 'polaroid-dark' ? 'calc(100% - 10px)' : '100%', objectFit: 'cover', borderRadius: '1px' }} />
            : <span className="material-symbols-outlined" style={{ fontSize: '1.25rem', color: fr.bg === '#1a1a1a' || fr.bg === '#1c1c1c' ? '#f5e6c8' : 'var(--outline-variant)' }}>photo_camera</span>
          }
        </div>
      </div>
      <div style={{ padding: '0.3rem 0.5rem', background: selected ? 'var(--primary-container)' : 'transparent', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
        <span className="material-symbols-outlined" style={{ fontSize: '0.75rem', color: 'var(--primary)' }}>
          {selected ? 'check_circle' : 'photo_frame'}
        </span>
        <span style={{ fontFamily: 'var(--font-label)', fontWeight: 700, fontSize: '0.65rem', color: selected ? 'var(--primary)' : 'var(--on-surface-variant)' }}>
          {fr.label}
        </span>
      </div>
    </button>
  );
}

// ── Add Memory Modal ──────────────────────────────────────────────
export default function AddMemoryModal({ onClose, onAdded, targetAuthorNickname, targetAuthorName }) {
  const { currentUser } = useAuth();
  const effectiveNickname = targetAuthorNickname || currentUser.nickname;
  const effectiveAuthor = targetAuthorName || currentUser.displayNickname || currentUser.nickname;
  const [type, setType] = useState('photo');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [frame, setFrame] = useState('polaroid');
  const [template, setTemplate] = useState('sticky');
  const [caption, setCaption] = useState('');
  const [noteText, setNoteText] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  function pickFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function submit() {
    if (type === 'photo' && !file) { setError('Please choose a photo!'); return; }
    if (type === 'text' && !noteText.trim()) { setError('Please write something!'); return; }
    setError('');
    setSaving(true);
    const uploadDate = toYmd(new Date());
    try {
      if (type === 'photo') {
        const url = await uploadPhoto(file);
        await addMemory({
          type: 'photo',
          photoUrl: url,
          caption: caption.trim(),
          frame,
          author: effectiveAuthor,
          authorNickname: effectiveNickname,
          visible: true,
          takenAt: uploadDate,
          rotation: Math.floor(Math.random() * 7) - 3,
        });
      } else {
        await addMemory({
          type: 'text',
          text: noteText.trim(),
          caption: caption.trim(),
          template,
          author: effectiveAuthor,
          authorNickname: effectiveNickname,
          visible: true,
          takenAt: uploadDate,
          rotation: Math.floor(Math.random() * 7) - 3,
        });
      }
      setDone(true);
      onAdded?.();
      setTimeout(onClose, 1600);
    } catch (err) {
      console.error(err);
      setError('Something went wrong. Try again!');
    } finally {
      setSaving(false);
    }
  }

  const tpl = TEXT_TEMPLATES.find(t => t.id === template);

  if (done) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '16rem', gap: '1rem' }}>
      <motion.span className="material-symbols-outlined" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring' }} style={{ fontSize: '4rem', color: 'var(--secondary)' }}>check_circle</motion.span>
      <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.25rem', color: 'var(--primary)' }}>Memory saved!</p>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Type toggle */}
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        {['photo', 'text'].map(t => (
          <button key={t} type="button" onClick={() => setType(t)} style={{
            flex: 1, padding: '0.65rem', borderRadius: 'var(--radius)',
            border: `2px solid ${type === t ? 'var(--primary)' : 'rgba(189,187,146,0.3)'}`,
            background: type === t ? 'var(--primary-container)' : 'var(--surface-container)',
            fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer',
            color: type === t ? 'var(--on-primary-container)' : 'var(--on-surface-variant)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
            transition: 'all 0.2s',
          }}>
            <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>{t === 'photo' ? 'photo_camera' : 'edit_note'}</span>
            {t === 'photo' ? 'Photo' : 'Text Note'}
          </button>
        ))}
      </div>

      {/* ── PHOTO SECTION ── */}
      {type === 'photo' && (
        <div>
          <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--on-surface-variant)', marginBottom: '0.6rem' }}>
            Choose Frame Style
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.85rem' }}>
            {PHOTO_FRAMES.map(f => (
              <FramePreviewCard key={f.id} fr={f} selected={frame === f.id} onClick={() => setFrame(f.id)} preview={preview} />
            ))}
          </div>
          <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '2rem', background: 'var(--surface-container-low)', borderRadius: '0.5rem', border: '2px dashed rgba(189,187,146,0.5)', cursor: 'pointer', minHeight: '8rem' }}>
            {preview
              ? <img src={preview} alt="preview" style={{ maxHeight: '10rem', maxWidth: '100%', objectFit: 'contain', borderRadius: '0.35rem' }} />
              : <><span className="material-symbols-outlined" style={{ fontSize: '2.5rem', color: 'var(--primary)' }}>add_photo_alternate</span><span style={{ fontFamily: 'var(--font-label)', fontSize: '0.8rem', color: 'var(--on-surface-variant)' }}>Click to choose a photo</span></>
            }
            <input type="file" accept="image/*" onChange={pickFile} style={{ display: 'none' }} />
          </label>
        </div>
      )}

      {/* ── TEXT SECTION ── */}
      {type === 'text' && (
        <div>
          <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--on-surface-variant)', marginBottom: '0.6rem' }}>
            Choose Note Style
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.85rem' }}>
            {TEXT_TEMPLATES.map(t => (
              <TemplatePreviewCard key={t.id} tpl={t} selected={template === t.id} onClick={() => setTemplate(t.id)} />
            ))}
          </div>
          <div style={{
            background: tpl?.bg,
            border: `2px solid ${tpl?.border}44`,
            borderRadius: '0.5rem',
            padding: '1rem 1rem 0.75rem',
            position: 'relative',
            clipPath: tpl?.clipPath,
            ...(tpl?.extraStyle || {}),
          }}>
            {tpl?.washiStrips && (
              <>
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '5px', background: `${tpl.border}80`, backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 8px, rgba(255,255,255,0.3) 8px, rgba(255,255,255,0.3) 10px)' }} />
                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '5px', background: `${tpl.border}80`, backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 8px, rgba(255,255,255,0.3) 8px, rgba(255,255,255,0.3) 10px)' }} />
              </>
            )}
            <div style={{ position: 'absolute', top: '-6px', left: '50%', transform: 'translateX(-50%)', width: '9px', height: '9px', borderRadius: '50%', background: tpl?.pinColor, boxShadow: '0 2px 5px rgba(0,0,0,0.25)' }} />
            <textarea
              value={noteText}
              onChange={e => setNoteText(e.target.value)}
              placeholder="Write your memory here..."
              rows={4}
              style={{ width: '100%', boxSizing: 'border-box', background: 'transparent', border: 'none', fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.1rem', color: 'var(--on-surface)', resize: 'none', outline: 'none', paddingTop: tpl?.washiStrips ? '0.5rem' : 0 }}
            />
          </div>
        </div>
      )}

      {/* Caption (optional — can be added or edited later in the book!) */}
      <div>
        <label style={{ display: 'block', fontFamily: 'var(--font-label)', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--on-surface-variant)', marginBottom: '0.4rem' }}>
          Caption / Note (optional)
        </label>
        <input
          type="text" value={caption} onChange={e => setCaption(e.target.value)}
          placeholder="Add now or leave blank and write it later"
          style={{ width: '100%', boxSizing: 'border-box', padding: '0.6rem 0.75rem', borderRadius: '0.5rem', border: '1.5px solid rgba(189,187,146,0.4)', background: 'var(--surface-container-low)', fontFamily: 'var(--font-body)', fontSize: '0.95rem', color: 'var(--on-surface)', outline: 'none' }}
        />
      </div>

      {error && (
        <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.8rem', color: 'var(--error)', fontWeight: 600 }}>{error}</p>
      )}

      <button type="button" onClick={submit} disabled={saving} style={{
        padding: '0.85rem', background: saving ? 'var(--outline-variant)' : 'var(--primary)',
        color: 'white', border: 'none', borderRadius: 'var(--radius-full)', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '1rem',
        cursor: saving ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
        boxShadow: saving ? 'none' : '0 6px 18px rgba(129,90,91,0.3)',
        transition: 'all 0.2s',
      }}>
        <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>save</span>
        {saving ? 'Saving memory...' : 'Save to Memory Book'}
      </button>
    </div>
  );
}
