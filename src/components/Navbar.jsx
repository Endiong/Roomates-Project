import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import ChangePinModal from './ChangePinModal';
import SettingsModal from './SettingsModal';


export default function Navbar() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showChangePin, setShowChangePin] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { currentUser, logout, isAdmin } = useAuth();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => { setOpen(false); }, [location]);

  const links = [
    { to: '/memories', label: 'Memories', icon: 'photo_library' },
    { to: '/roommates', label: 'Roomies', icon: 'group' },
    ...(!isAdmin() ? [{ to: '/games', label: 'Games', icon: 'sports_esports' }] : []),
    ...(isAdmin() ? [{ to: '/admin', label: 'Admin', icon: 'admin_panel_settings' }] : []),
  ];

  const isActive = (path) => location.pathname.startsWith(path);

  return (
    <>
      <header style={{
        position: 'sticky',
        top: 0,
        zIndex: 100,
        width: '100%',
        transition: 'all 0.3s ease',
        background: scrolled
          ? 'rgba(255, 255, 255, 0.5)'
          : 'rgba(255, 255, 255, 0.25)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        boxShadow: scrolled
          ? 'inset 0 0 0 1px rgba(255,255,255,0.7), 0 4px 20px rgba(0,0,0,0.08)'
          : 'inset 0 0 0 1px rgba(255,255,255,0.4), 0 2px 8px rgba(0,0,0,0.04)',
        borderBottom: '1px solid rgba(189,187,146,0.25)',
      }}>
        <div style={{
          maxWidth: '80rem',
          margin: '0 auto',
          padding: '0 1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: '3rem',
        }}>

          {/* Brand */}
          <Link to={currentUser ? '/memories' : '/login'} style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
            <span style={{
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontSize: '1.3rem',
              fontWeight: 900,
              color: 'var(--primary)',
              lineHeight: 1,
              letterSpacing: '-0.05em',
            }}>
              Clockk It!
            </span>
            <motion.span
              animate={{ scale: [1, 1.25, 1] }}
              transition={{ repeat: Infinity, duration: 2.5, ease: 'easeInOut' }}
              className="material-symbols-outlined"
              style={{ fontSize: '0.7rem', color: 'var(--tertiary)', fontVariationSettings: "'FILL' 1", marginBottom: '0.4rem' }}
            >
              favorite
            </motion.span>
          </Link>

          {/* Desktop Nav — hidden while signed out */}
          {currentUser && (
            <nav style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }} className="desktop-navbar">
            {links.map(link => (
              <Link
                key={link.to}
                to={link.to}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.35rem 0.8rem',
                  borderRadius: 'var(--radius-full)',
                  fontFamily: 'var(--font-headline)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  textDecoration: 'none',
                  transition: 'all 0.2s ease',
                  background: isActive(link.to)
                    ? 'var(--primary-container)'
                    : 'transparent',
                  color: isActive(link.to)
                    ? 'var(--on-primary-container)'
                    : 'var(--on-surface-variant)',
                }}
                onMouseEnter={e => {
                  if (!isActive(link.to)) {
                    e.currentTarget.style.background = 'rgba(129,90,91,0.08)';
                    e.currentTarget.style.color = 'var(--primary)';
                  }
                }}
                onMouseLeave={e => {
                  if (!isActive(link.to)) {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = 'var(--on-surface-variant)';
                  }
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '0.95rem' }}>{link.icon}</span>
                {link.label}
              </Link>
            ))}
            </nav>
          )}

          {/* Right Side */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            {currentUser && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                {/* User chip */}
                <Link
                  to={`/profile/${currentUser.roommateId}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.3rem 0.75rem 0.3rem 0.3rem',
                    borderRadius: 'var(--radius-full)',
                    background: 'var(--surface-container)',
                    textDecoration: 'none',
                    border: '1px solid rgba(189,187,146,0.4)',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
                  onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
                >
                  <div style={{
                    width: '1.5rem',
                    height: '1.5rem',
                    borderRadius: '50%',
                    background: 'var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontFamily: 'var(--font-headline)',
                    fontWeight: 800,
                    fontSize: '0.7rem',
                  }}>
                    {currentUser.nickname?.charAt(0).toUpperCase()}
                  </div>
                  <span style={{
                    fontFamily: 'var(--font-headline)',
                    fontWeight: 600,
                    fontSize: '0.78rem',
                    color: 'var(--on-surface)',
                  }} className="user-nickname-label">{currentUser.nickname}</span>
                </Link>
                <button
                  onClick={() => setShowSettings(true)}
                  title="Settings"
                  aria-label="Settings"
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--on-surface-variant)',
                    padding: '0.3rem',
                    borderRadius: '50%',
                    display: 'flex',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.color = 'var(--primary)'; e.currentTarget.style.background = 'var(--surface-container)'; }}
                  onMouseLeave={e => { e.currentTarget.style.color = 'var(--on-surface-variant)'; e.currentTarget.style.background = 'none'; }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>settings</span>
                </button>
                <button
                  onClick={logout}
                  title="Sign out"
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--on-surface-variant)',
                    padding: '0.3rem',
                    borderRadius: '50%',
                    display: 'flex',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.color = 'var(--primary)'; e.currentTarget.style.background = 'var(--surface-container)'; }}
                  onMouseLeave={e => { e.currentTarget.style.color = 'var(--on-surface-variant)'; e.currentTarget.style.background = 'none'; }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>logout</span>
                </button>
              </div>
            )}

            {/* Hamburger — hidden while signed out */}
            {currentUser && (
              <button
                onClick={() => setOpen(o => !o)}
                className="hamburger-btn"
                aria-label="Menu"
                style={{
                  display: 'none',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--primary)',
                  padding: '0.3rem',
                  borderRadius: 'var(--radius)',
                }}
              >
                <span className="material-symbols-outlined">{open ? 'close' : 'menu'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {currentUser && open && (
        <div style={{
          position: 'fixed',
          top: '3rem',
          left: 0,
          right: 0,
          background: 'var(--surface-bright)',
          boxShadow: '0 16px 40px rgba(57,57,27,0.1)',
          zIndex: 99,
          borderBottom: '1px solid rgba(189,187,146,0.2)',
          borderTop: '1px solid rgba(189,187,146,0.1)',
        }}>
          <nav style={{ padding: '0.75rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
            {links.map(link => (
              <Link
                key={link.to}
                to={link.to}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  padding: '0.65rem 0.875rem',
                  borderRadius: 'var(--radius)',
                  fontFamily: 'var(--font-headline)',
                  fontWeight: 600,
                  fontSize: '0.95rem',
                  textDecoration: 'none',
                  color: isActive(link.to) ? 'var(--primary)' : 'var(--on-surface)',
                  background: isActive(link.to) ? 'var(--primary-container)' : 'transparent',
                }}
              >
                <span className="material-symbols-outlined">{link.icon}</span>
                {link.label}
              </Link>
            ))}
            <div style={{ borderTop: '1px solid rgba(189,187,146,0.3)', marginTop: '0.5rem', paddingTop: '0.5rem' }}>
              {currentUser ? (
                <>
                  <button
                    onClick={() => { setOpen(false); setShowSettings(true); }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.65rem',
                      padding: '0.65rem 0.875rem', width: '100%',
                      background: 'none', border: 'none', cursor: 'pointer',
                      fontFamily: 'var(--font-headline)', fontWeight: 600, fontSize: '0.95rem',
                      color: 'var(--on-surface-variant)', borderRadius: 'var(--radius)',
                    }}
                  >
                    <span className="material-symbols-outlined">settings</span>
                    Settings
                  </button>
                  <button
                    onClick={logout}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.65rem',
                      padding: '0.65rem 0.875rem', width: '100%',
                      background: 'none', border: 'none', cursor: 'pointer',
                      fontFamily: 'var(--font-headline)', fontWeight: 600, fontSize: '0.95rem',
                      color: 'var(--on-surface-variant)', borderRadius: 'var(--radius)',
                    }}
                  >
                    <span className="material-symbols-outlined">logout</span>
                    Sign Out ({currentUser.nickname})
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.65rem',
                    padding: '0.65rem 0.875rem',
                    fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.95rem',
                    color: 'var(--primary)', textDecoration: 'none',
                  }}
                >
                  <span className="material-symbols-outlined">lock</span>
                  Sign In
                </Link>
              )}
            </div>
          </nav>
        </div>
      )}

      <AnimatePresence>
        {currentUser && showSettings && (
          <SettingsModal
            user={currentUser}
            onClose={() => setShowSettings(false)}
            onOpenChangePin={() => {
              setShowSettings(false);
              setShowChangePin(true);
            }}
          />
        )}
        {currentUser && showChangePin && (
          <ChangePinModal
            nickname={currentUser.nickname}
            onClose={() => setShowChangePin(false)}
          />
        )}
      </AnimatePresence>

      <style>{`
        @media (max-width: 768px) {
          .desktop-navbar { display: none !important; }
          .hamburger-btn { display: flex !important; }
          .user-nickname-label { display: none; }
        }
      `}</style>
    </>
  );
}
