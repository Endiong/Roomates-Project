import { useState } from 'react';
import { motion } from 'framer-motion';
import { updateOwnPin } from '../firebase/auth';

function PinField({ label, value, onChange, show, onToggleShow, placeholder }) {
  return (
    <div>
      <label
        style={{
          display: 'block',
          fontFamily: 'var(--font-label)',
          fontWeight: 700,
          fontSize: '0.7rem',
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          color: 'var(--on-surface-variant)',
          marginBottom: '0.35rem',
        }}
      >
        {label}
      </label>
      <div style={{ position: 'relative' }}>
        <span
          className="material-symbols-outlined"
          style={{
            position: 'absolute',
            left: '0.75rem',
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--on-surface-variant)',
            fontSize: '1.05rem',
          }}
        >
          pin
        </span>
        <input
          type={show ? 'text' : 'password'}
          inputMode="numeric"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 8))}
          placeholder={placeholder}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '0.62rem 2.5rem 0.62rem 2.25rem',
            borderRadius: 'var(--radius)',
            border: '1.5px solid rgba(189,187,146,0.5)',
            background: 'var(--surface-container-low)',
            fontFamily: 'var(--font-body)',
            fontSize: '1.15rem',
            color: 'var(--on-surface)',
            letterSpacing: '0.22em',
            outline: 'none',
          }}
        />
        <button
          type="button"
          onClick={onToggleShow}
          aria-label={show ? 'Hide PIN' : 'Show PIN'}
          style={{
            position: 'absolute',
            right: '0.7rem',
            top: '50%',
            transform: 'translateY(-50%)',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'var(--on-surface-variant)',
            display: 'flex',
            padding: 0,
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>
            {show ? 'visibility_off' : 'visibility'}
          </span>
        </button>
      </div>
    </div>
  );
}

export default function ChangePinModal({ onClose, nickname }) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (currentPin.length < 4) {
      setError('Enter your current PIN (4–8 digits).');
      return;
    }
    if (newPin.length < 4) {
      setError('Your new PIN must be 4–8 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setError('New PIN and confirmation do not match.');
      return;
    }
    if (currentPin === newPin) {
      setError('Choose a new PIN different from your current one.');
      return;
    }

    setSaving(true);
    try {
      await updateOwnPin(currentPin, newPin);
      setDone(true);
      setTimeout(onClose, 1500);
    } catch (err) {
      setError(err.message || 'Could not update your PIN. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(12,16,28,0.58)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
    >
      <motion.div
        initial={{ scale: 0.92, y: 18 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.94, opacity: 0 }}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '24rem',
          background: 'var(--surface-container-lowest)',
          borderRadius: '1rem',
          padding: '1.75rem',
          boxShadow: '0 24px 60px rgba(0,0,0,0.32)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: '-0.65rem',
            left: '50%',
            transform: 'translateX(-50%) rotate(-1.5deg)',
            width: '6rem',
            height: '1.3rem',
            background: 'rgba(185,238,219,0.75)',
            pointerEvents: 'none',
          }}
        />

        {done ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '1.5rem 0', gap: '0.75rem', textAlign: 'center' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '3.5rem', color: 'var(--secondary)' }}>
              check_circle
            </span>
            <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.25rem', color: 'var(--primary)', margin: 0 }}>
              PIN Updated!
            </h3>
            <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.88rem', color: 'var(--on-surface-variant)', margin: 0 }}>
              Use your new PIN next time you sign in.
            </p>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.2rem', color: 'var(--primary)', margin: 0 }}>
                  Change My PIN
                </h3>
                {nickname && (
                  <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.75rem', color: 'var(--on-surface-variant)', margin: '0.15rem 0 0' }}>
                    Account: <strong>{nickname}</strong>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                aria-label="Close"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--on-surface-variant)', display: 'flex', padding: 0 }}
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <PinField
                label="Current PIN"
                value={currentPin}
                onChange={setCurrentPin}
                show={showCurrent}
                onToggleShow={() => setShowCurrent((s) => !s)}
                placeholder="••••"
              />
              <PinField
                label="New PIN (4–8 digits)"
                value={newPin}
                onChange={setNewPin}
                show={showNew}
                onToggleShow={() => setShowNew((s) => !s)}
                placeholder="••••••"
              />
              <PinField
                label="Confirm New PIN"
                value={confirmPin}
                onChange={setConfirmPin}
                show={showConfirm}
                onToggleShow={() => setShowConfirm((s) => !s)}
                placeholder="••••••"
              />

              {error && (
                <div
                  style={{
                    padding: '0.55rem 0.85rem',
                    background: 'rgba(226,209,188,0.5)',
                    borderRadius: 'var(--radius)',
                    borderLeft: '3px solid var(--primary)',
                    fontFamily: 'var(--font-body)',
                    fontSize: '0.84rem',
                    color: 'var(--error)',
                  }}
                >
                  {error}
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.35rem' }}>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={saving}
                  style={{
                    flex: 1,
                    padding: '0.7rem',
                    borderRadius: 'var(--radius-full)',
                    border: '1.5px solid rgba(189,187,146,0.45)',
                    background: 'transparent',
                    fontFamily: 'var(--font-headline)',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    color: 'var(--on-surface-variant)',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    flex: 1.3,
                    padding: '0.7rem',
                    borderRadius: 'var(--radius-full)',
                    border: 'none',
                    background: saving ? 'var(--outline-variant)' : 'var(--primary)',
                    color: 'white',
                    fontFamily: 'var(--font-headline)',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    cursor: saving ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                  }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>
                    save
                  </span>
                  {saving ? 'Updating...' : 'Save PIN'}
                </button>
              </div>
            </form>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}
