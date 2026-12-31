import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  shouldSkipDeleteConfirm,
  resetAllDialogs,
  getSavedBookRule,
  resetBookRule,
} from '../utils/dialogPrefs';

export default function SettingsModal({ user, onClose, onOpenChangePin }) {
  const [skipDelete, setSkipDelete] = useState(() => shouldSkipDeleteConfirm());
  const [bookRule, setBookRule] = useState(() => getSavedBookRule());
  const [notice, setNotice] = useState('');

  const isAdmin = user?.role === 'admin';

  function handleResetDialogs() {
    resetAllDialogs();
    setSkipDelete(false);
    setNotice('All confirmation dialogs have been restored.');
    setTimeout(() => setNotice(''), 3000);
  }

  function handleResetBookRule() {
    resetBookRule();
    setBookRule('dots');
    setNotice('Memory Book page ruling reset to dots.');
    setTimeout(() => setNotice(''), 3000);
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9998,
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
          maxWidth: '26rem',
          background: 'var(--surface-container-lowest)',
          borderRadius: '1rem',
          padding: '1.75rem',
          boxShadow: '0 24px 60px rgba(0,0,0,0.32)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="material-symbols-outlined" style={{ color: 'var(--primary)', fontSize: '1.35rem' }}>
              settings
            </span>
            <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.2rem', color: 'var(--primary)', margin: 0 }}>
              Settings
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--on-surface-variant)', display: 'flex', padding: 0 }}
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Account / PIN */}
        <div style={{ padding: '0.9rem 1rem', borderRadius: '0.75rem', background: 'var(--surface-container)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div>
            <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.92rem', color: 'var(--on-surface)', margin: 0 }}>
              Password / PIN
            </p>
            <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.76rem', color: 'var(--on-surface-variant)', margin: '0.15rem 0 0' }}>
              Signed in as <strong>{user?.nickname}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenChangePin}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.48rem 0.95rem',
              borderRadius: '999px',
              border: 'none',
              background: 'var(--primary)',
              color: 'white',
              fontFamily: 'var(--font-headline)',
              fontWeight: 700,
              fontSize: '0.8rem',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '0.95rem' }}>lock_reset</span>
            Change PIN
          </button>
        </div>

        {/* Reset confirmation dialogs */}
        <div style={{ padding: '0.9rem 1rem', borderRadius: '0.75rem', background: 'var(--surface-container)', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
            <div>
              <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.92rem', color: 'var(--on-surface)', margin: 0 }}>
                Confirmation Dialogs
              </p>
              <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.76rem', color: 'var(--on-surface-variant)', margin: '0.15rem 0 0' }}>
                {isAdmin
                  ? (skipDelete ? 'Delete confirmations are currently skipped.' : 'Delete confirmations are active.')
                  : 'Restore any dismissed prompts on this device.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetDialogs}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                padding: '0.45rem 0.85rem',
                borderRadius: '999px',
                border: '1.5px solid rgba(189,187,146,0.55)',
                background: 'var(--background)',
                color: 'var(--on-surface)',
                fontFamily: 'var(--font-headline)',
                fontWeight: 700,
                fontSize: '0.78rem',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '0.95rem' }}>refresh</span>
              Reset
            </button>
          </div>
        </div>

        {/* Book ruling preference */}
        <div style={{ padding: '0.9rem 1rem', borderRadius: '0.75rem', background: 'var(--surface-container)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div>
            <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.92rem', color: 'var(--on-surface)', margin: 0 }}>
              Book Page Style
            </p>
            <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.76rem', color: 'var(--on-surface-variant)', margin: '0.15rem 0 0' }}>
              Currently: <strong>{bookRule}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetBookRule}
            style={{
              padding: '0.45rem 0.85rem',
              borderRadius: '999px',
              border: '1.5px solid rgba(189,187,146,0.55)',
              background: 'var(--background)',
              color: 'var(--on-surface)',
              fontFamily: 'var(--font-headline)',
              fontWeight: 700,
              fontSize: '0.78rem',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            Reset to dots
          </button>
        </div>

        {notice && (
          <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.8rem', fontWeight: 700, color: '#3c6d5e', margin: 0, textAlign: 'center' }}>
            {notice}
          </p>
        )}
      </motion.div>
    </motion.div>
  );
}
