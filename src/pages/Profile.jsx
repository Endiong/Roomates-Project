import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { roommates, roommateThemes } from '../data/roommates';
import { useAuth } from '../context/AuthContext';
import {
  setProfile,
  getProfileOverrides,
  getMemories,
  updateMemory,
  deleteMemory,
  addProfileNote,
  getProfileNotes,
  updateProfileNote,
  deleteProfileNote,
  getMoods,
  setMood,
  deleteMood,
  getSiteConfig,
  setBookFont,
} from '../firebase/db';
import { uploadPhoto, optimizeCloudinaryUrl } from '../firebase/storage';
import { TEXT_TEMPLATES } from '../data/templates';
import { EMOJI_OPTIONS, MOOD_MIN, MOOD_MAX, formatRelativeTime } from '../data/moods';
import ProfileEditModal from '../components/ProfileEditModal';
import ChangePinModal from '../components/ChangePinModal';
import AddMemoryModal from '../components/AddMemoryModal';
import { BookCoverCard, MemoryBookReader } from '../components/MemoryBook';

const fadeUp = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.4 } } };
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } };

const BG_PATTERNS = [
  { id: 'dots', label: 'Dots', icon: '⬤', fn: (c) => `radial-gradient(${c}26 1.5px, transparent 1.5px)`, size: '24px 24px' },
  { id: 'stars', label: 'Stars', icon: '✦', fn: (c) => `url("data:image/svg+xml,%3Csvg width='22' height='22' xmlns='http://www.w3.org/2000/svg'%3E%3Ctext y='16' font-size='13' opacity='0.14' fill='${encodeURIComponent(c)}'%3E✦%3C/text%3E%3C/svg%3E")`, size: '22px 22px' },
  { id: 'hearts', label: 'Hearts', icon: '♥', fn: (c) => `url("data:image/svg+xml,%3Csvg width='24' height='24' xmlns='http://www.w3.org/2000/svg'%3E%3Ctext y='17' font-size='12' opacity='0.14' fill='${encodeURIComponent(c)}'%3E♥%3C/text%3E%3C/svg%3E")`, size: '24px 24px' },
  { id: 'sparkles', label: 'Sparkles', icon: '✨', fn: (c) => `url("data:image/svg+xml,%3Csvg width='26' height='26' xmlns='http://www.w3.org/2000/svg'%3E%3Ctext y='18' font-size='13' opacity='0.13' fill='${encodeURIComponent(c)}'%3E✨%3C/text%3E%3C/svg%3E")`, size: '26px 26px' },
  { id: 'cross', label: 'Cross', icon: '✕', fn: (c) => `url("data:image/svg+xml,%3Csvg width='22' height='22' xmlns='http://www.w3.org/2000/svg'%3E%3Cline x1='5' y1='5' x2='15' y2='15' stroke='${encodeURIComponent(c)}' stroke-width='1.2' opacity='0.14'/%3E%3Cline x1='15' y1='5' x2='5' y2='15' stroke='${encodeURIComponent(c)}' stroke-width='1.2' opacity='0.14'/%3E%3C/svg%3E")`, size: '22px 22px' },
  { id: 'dash', label: 'Dashes', icon: '—', fn: (c) => `url("data:image/svg+xml,%3Csvg width='22' height='22' xmlns='http://www.w3.org/2000/svg'%3E%3Cline x1='4' y1='11' x2='16' y2='11' stroke='${encodeURIComponent(c)}' stroke-width='1.2' opacity='0.14'/%3E%3C/svg%3E")`, size: '22px 22px' },
  { id: 'diamond', label: 'Diamonds', icon: '◇', fn: (c) => `url("data:image/svg+xml,%3Csvg width='24' height='24' xmlns='http://www.w3.org/2000/svg'%3E%3Cpolygon points='12,4 19,12 12,20 5,12' stroke='${encodeURIComponent(c)}' stroke-width='1.2' fill='none' opacity='0.14'/%3E%3C/svg%3E")`, size: '24px 24px' },
  { id: 'moon', label: 'Moons', icon: '☽', fn: (c) => `url("data:image/svg+xml,%3Csvg width='24' height='24' xmlns='http://www.w3.org/2000/svg'%3E%3Ctext y='17' font-size='13' opacity='0.14' fill='${encodeURIComponent(c)}'%3E☽%3C/text%3E%3C/svg%3E")`, size: '24px 24px' },
];

function getPatternStyle(patId, color) {
  return (BG_PATTERNS.find((p) => p.id === patId) || BG_PATTERNS[0]).fn(color);
}
function getPatternSize(patId) {
  return (BG_PATTERNS.find((p) => p.id === patId) || BG_PATTERNS[0]).size;
}

function parseHex(hex) {
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function rgbLuminance(r, g, b) {
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}
function hexLuminance(hex) {
  const rgb = parseHex(hex);
  return rgb ? rgbLuminance(rgb[0], rgb[1], rgb[2]) : 0.2;
}
function getReadableTextColor(hex) {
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
function getOnAccentColor(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return '#ffffff';
  return rgbLuminance(rgb[0], rgb[1], rgb[2]) > 0.35 ? '#1f1f14' : '#ffffff';
}

function MeterBar({ title, value, label, color, textColor }) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
        <span style={{ fontFamily: 'var(--font-label)', fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--on-surface-variant)' }}>
          {title}
        </span>
        <span style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '0.96rem', color: textColor || color }}>
          {value}%
        </span>
      </div>
      <div style={{ height: '8px', background: 'rgba(189,187,146,0.28)', borderRadius: '999px', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${value}%`, background: color, borderRadius: '999px', transition: 'width 0.9s ease' }} />
      </div>
      <span style={{ fontFamily: 'var(--font-handwritten)', fontSize: '1.15rem', color: 'var(--on-surface-variant)', marginTop: '0.3rem', display: 'block' }}>
        {label}
      </span>
    </div>
  );
}

function TraitChip({ label, accent, textColor }) {
  return (
    <span style={{
      padding: '0.32rem 0.8rem',
      borderRadius: 'var(--radius-full)',
      background: `${accent}1e`,
      border: `1px solid ${accent}48`,
      color: textColor || accent,
      fontFamily: 'var(--font-label)',
      fontWeight: 700,
      fontSize: '0.8rem',
      display: 'inline-flex',
      alignItems: 'center',
    }}>
      {label}
    </span>
  );
}

const cardBase = {
  background: 'rgba(255,255,255,0.88)',
  borderRadius: '1rem',
  padding: '1.35rem',
  border: '1px solid rgba(189,187,146,0.32)',
  boxShadow: '0 6px 20px -6px rgba(57,57,27,0.09)',
};

export default function Profile() {
  const { id } = useParams();
  const { currentUser, isOwner, isAdmin } = useAuth();
  const roommate = roommates.find((r) => r.id === id);
  const baseTheme = roommateThemes[id] || roommateThemes.divine;

  const isPageOwner = isOwner(id);
  const adminUser = isAdmin();
  const canAddMemory = isPageOwner && !adminUser;
  const canDropNote = !!currentUser && !isPageOwner && !adminUser;

  const [editMode, setEditMode] = useState(false);
  const [showChangePin, setShowChangePin] = useState(false);
  const [showPatterns, setShowPatterns] = useState(false);
  const [showBookReader, setShowBookReader] = useState(false);
  const [bookLanded, setBookLanded] = useState(false);
  const [showAddMemory, setShowAddMemory] = useState(false);
  const [addMemKey, setAddMemKey] = useState(0);
  const bookCoverRef = useRef(null);

  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth <= 768 : false));
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [profileImg, setProfileImg] = useState(roommate?.avatar);

  // Profile fields
  const [customNote, setCustomNote] = useState('');
  const [customQuote, setCustomQuote] = useState('');
  const [customRoomVibe, setCustomRoomVibe] = useState('');
  const [redFlags, setRedFlags] = useState(null);
  const [greenFlags, setGreenFlags] = useState(null);
  const [todoList, setTodoList] = useState(null);
  const [personalityChips, setPersonalityChips] = useState(null);
  const [customMbti, setCustomMbti] = useState('');
  const [customLoveLanguage, setCustomLoveLanguage] = useState('');
  const [customFavoriteFood, setCustomFavoriteFood] = useState('');
  const [customFiveYearDream, setCustomFiveYearDream] = useState('');
  const [customFavSong, setCustomFavSong] = useState('');
  const [customSpotifyLink, setCustomSpotifyLink] = useState('');
  const [loadingOverrides, setLoadingOverrides] = useState(true);

  // Theme customization
  const [themeColor, setThemeColor] = useState(null);
  const [colorSaving, setColorSaving] = useState(false);
  const [bgPattern, setBgPattern] = useState(null);
  const [colorWarning, setColorWarning] = useState(false);

  // Live Mood state
  const [userMood, setUserMood] = useState(null);
  const [showMoodEditor, setShowMoodEditor] = useState(false);
  const [moodEmoji, setMoodEmoji] = useState('✨');
  const [moodText, setMoodText] = useState('');
  const [savingMood, setSavingMood] = useState(false);

  // Memory Book data
  const [memories, setMemories] = useState([]);
  const [bookFont, setBookFontState] = useState('Mansalva');

  // Peer Notes
  const [peerNotes, setPeerNotes] = useState([]);
  const [noteInput, setNoteInput] = useState('');
  const [noteTemplate, setNoteTemplate] = useState('sticky');
  const [sendingNote, setSendingNote] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [savingNoteEdit, setSavingNoteEdit] = useState(false);
  const [confirmDeleteNoteId, setConfirmDeleteNoteId] = useState(null);

  const theme = themeColor
    ? {
        ...baseTheme,
        accentColor: themeColor,
        dotColor: `${themeColor}66`,
        patternStyle: `radial-gradient(${themeColor}66 1.5px, transparent 1.5px)`,
        washibg: `${themeColor}bb`,
        accentContainer: `${themeColor}33`,
      }
    : baseTheme;

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  async function refreshMemoriesAndNotes() {
    if (!currentUser) return;
    try {
      const [allMems, notes] = await Promise.all([
        getMemories(adminUser),
        getProfileNotes(id),
      ]);
      const filtered = allMems.filter(
        (m) => (m.authorNickname || '').toLowerCase() === id && (adminUser || m.visible !== false)
      );
      setMemories(filtered);
      setPeerNotes(notes);
    } catch (err) {
      console.error('Failed to refresh book data:', err);
    }
  }

  useEffect(() => {
    setProfileImg(roommate?.avatar);
    setCustomNote(roommate?.finalNote || '');
    setCustomQuote(roommate?.quote || '');
    setCustomRoomVibe('');
    setRedFlags(null);
    setGreenFlags(null);
    setTodoList(null);
    setPersonalityChips(null);
    setCustomMbti('');
    setCustomLoveLanguage('');
    setCustomFavoriteFood('');
    setCustomFiveYearDream('');
    setCustomFavSong('');
    setCustomSpotifyLink('');
    setThemeColor(null);
    setBgPattern(null);
    setShowBookReader(false);
    setShowMoodEditor(false);
    setShowPatterns(false);
    window.scrollTo(0, 0);

    if (!currentUser) {
      setPeerNotes([]);
      setMemories([]);
      setUserMood(null);
      setLoadingOverrides(false);
      return;
    }

    setLoadingOverrides(true);
    Promise.all([
      getProfileOverrides(id).catch(() => null),
      getProfileNotes(id).catch(() => []),
      getMemories(adminUser).catch(() => []),
      getMoods().catch(() => []),
      getSiteConfig().catch(() => ({})),
    ])
      .then(([data, notes, allMems, moodsList, siteCfg]) => {
        if (data) {
          if (data.themeColor) setThemeColor(data.themeColor);
          if (data.bgPattern) setBgPattern(data.bgPattern);
          if (data.avatar) setProfileImg(data.avatar);
          if (data.finalNote) setCustomNote(data.finalNote);
          if (data.quote) setCustomQuote(data.quote);
          if (data.roomVibe) setCustomRoomVibe(data.roomVibe);
          if (data.redFlags) setRedFlags(data.redFlags);
          if (data.greenFlags) setGreenFlags(data.greenFlags);
          if (data.todoList) setTodoList(data.todoList);
          if (data.personalityChips) setPersonalityChips(data.personalityChips);
          if (data.mbti) setCustomMbti(data.mbti);
          if (data.loveLanguage) setCustomLoveLanguage(data.loveLanguage);
          if (data.favoriteFood) setCustomFavoriteFood(data.favoriteFood);
          if (data.fiveYearDream) setCustomFiveYearDream(data.fiveYearDream);
          if (data.favSong) setCustomFavSong(data.favSong);
          if (data.spotifyLink) setCustomSpotifyLink(data.spotifyLink);
        }
        setPeerNotes(notes);
        setMemories(
          allMems.filter(
            (m) => (m.authorNickname || '').toLowerCase() === id && (adminUser || m.visible !== false)
          )
        );
        const match = moodsList.find((m) => (m.nickname || m.id || '').toLowerCase() === id);
        setUserMood(match || null);
        if (match) {
          setMoodEmoji(match.emoji || '✨');
          setMoodText(match.text || '');
        }
        setBookFontState(siteCfg?.bookFont || 'Mansalva');
      })
      .finally(() => setLoadingOverrides(false));
  }, [id, roommate, currentUser, adminUser]);

  const bookEntries = useMemo(() => {
    const memEntries = memories.map((m) => ({ ...m, _entryType: 'memory' }));
    const noteEntries = peerNotes.map((n) => ({ ...n, _entryType: 'peerNote' }));
    return [...memEntries, ...noteEntries];
  }, [memories, peerNotes]);

  if (!roommate) {
    return (
      <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '1rem' }}>
        <span className="material-symbols-outlined" style={{ fontSize: '4rem', color: 'var(--outline-variant)' }}>sentiment_dissatisfied</span>
        <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '1.25rem', color: 'var(--on-surface-variant)' }}>
          Roommate not found!
        </p>
        <Link to="/roommates" style={{ color: 'var(--primary)', fontFamily: 'var(--font-headline)', fontWeight: 600 }}>
          ← Back to Roomies
        </Link>
      </div>
    );
  }

  if (loadingOverrides) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: baseTheme.dotBg }}>
        <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '1.2rem', color: 'var(--on-surface-variant)' }}>
          Opening Space...
        </p>
      </div>
    );
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    setUploadingPhoto(true);
    const prevImg = profileImg;
    setProfileImg(URL.createObjectURL(file));
    try {
      const url = await uploadPhoto(file);
      setProfileImg(url);
      await setProfile(id, { avatar: url });
    } catch (err) {
      console.error('Upload failed:', err);
      setProfileImg(prevImg);
      setPhotoError('Could not upload photo. Please try again.');
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function saveThemeColor(color) {
    if (hexLuminance(color) > 0.5) {
      setColorWarning(true);
      setTimeout(() => setColorWarning(false), 4000);
    } else {
      setColorWarning(false);
    }
    setThemeColor(color);
    setColorSaving(true);
    try {
      await setProfile(id, { themeColor: color });
    } catch (err) {
      console.error('Color save failed:', err);
    } finally {
      setColorSaving(false);
    }
  }

  async function saveBgPattern(patId) {
    setBgPattern(patId);
    try {
      await setProfile(id, { bgPattern: patId });
    } catch (err) {
      console.error('Pattern save failed:', err);
    }
  }

  async function handleSaveMood() {
    if (!canAddMemory || moodText.trim().length < MOOD_MIN) return;
    setSavingMood(true);
    try {
      const payload = {
        emoji: moodEmoji,
        text: moodText.trim(),
        displayName: currentUser.displayNickname || currentUser.nickname,
      };
      await setMood(currentUser.nickname, payload);
      const fresh = await getMoods();
      setUserMood(fresh.find((m) => (m.nickname || m.id || '').toLowerCase() === id) || null);
      setShowMoodEditor(false);
    } catch (err) {
      console.error('Failed to save mood:', err);
    } finally {
      setSavingMood(false);
    }
  }

  async function handleClearMood() {
    if (!canAddMemory) return;
    try {
      await deleteMood(currentUser.nickname);
      setUserMood(null);
      setMoodText('');
      setShowMoodEditor(false);
    } catch (err) {
      console.error('Failed to clear mood:', err);
    }
  }

  async function handleSaveMemory(memoryId, updates) {
    await updateMemory(memoryId, updates);
    setMemories((prev) => prev.map((m) => (m.id === memoryId ? { ...m, ...updates } : m)));
  }

  async function handleDeleteMemory(memoryId) {
    await deleteMemory(memoryId);
    setMemories((prev) => prev.filter((m) => m.id !== memoryId));
  }

  async function handleAddBookNote(text, template) {
    await addProfileNote(id, {
      author: currentUser.displayNickname || currentUser.nickname,
      authorNickname: currentUser.nickname,
      text,
      template,
    });
    const updated = await getProfileNotes(id);
    setPeerNotes(updated);
  }

  async function handleSaveBookNote(noteId, text) {
    await updateProfileNote(noteId, text);
    setPeerNotes((prev) => prev.map((n) => (n.id === noteId ? { ...n, text } : n)));
  }

  async function handleDeleteBookNote(noteId) {
    await deleteProfileNote(noteId);
    setPeerNotes((prev) => prev.filter((n) => n.id !== noteId));
  }

  async function handleChangeBookFont(fontId) {
    await setBookFont(fontId);
    setBookFontState(fontId);
  }

  function closeBook() {
    setShowBookReader(false);
    setBookLanded(true);
    setTimeout(() => setBookLanded(false), 650);
  }

  const accent = theme.accentColor;
  const accentText = getReadableTextColor(accent);
  const onAccent = getOnAccentColor(accent);
  const handCss = { fontFamily: theme.handwrittenFont };
  const resolvedPattern = getPatternStyle(bgPattern || 'dots', accent);
  const resolvedPatternSize = getPatternSize(bgPattern || 'dots');
  const bookButtonLabel = isPageOwner ? 'Open My Memory Book' : `Open ${roommate.name}'s Memory Book`;
  const bookTitleLabel = isPageOwner ? 'My Memory Book' : `${roommate.name}'s Memory Book`;

  const actionPillStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.38rem',
    padding: '0.52rem 1.05rem',
    background: 'white',
    border: `1.5px solid ${accent}48`,
    borderRadius: 'var(--radius-full)',
    fontFamily: 'var(--font-headline)',
    fontWeight: 700,
    fontSize: '0.82rem',
    cursor: 'pointer',
    boxShadow: '0 2px 10px rgba(0,0,0,0.07)',
    color: accentText,
  };

  return (
    <div style={{
      background: theme.dotBg,
      backgroundImage: resolvedPattern,
      backgroundSize: resolvedPatternSize,
      minHeight: '100vh',
      overflowX: 'hidden',
    }}>
      <div style={{ maxWidth: '72rem', margin: '0 auto', padding: isMobile ? '1.5rem 1rem 4rem' : '2.75rem 1.5rem 5rem' }}>

        {/* ─── MODALS ─── */}
        {editMode && isPageOwner && (
          <ProfileEditModal
            roommate={roommate}
            profileImg={profileImg}
            uploadingPhoto={uploadingPhoto}
            onUploadPhoto={handlePhotoUpload}
            currentData={{
              finalNote: customNote,
              quote: customQuote,
              roomVibe: customRoomVibe,
              themeColor,
              redFlags,
              greenFlags,
              todoList,
              personalityChips,
              mbti: customMbti,
              loveLanguage: customLoveLanguage,
              favoriteFood: customFavoriteFood,
              fiveYearDream: customFiveYearDream,
              favSong: customFavSong,
              spotifyLink: customSpotifyLink,
            }}
            onClose={() => setEditMode(false)}
            onSave={async (data) => {
              await setProfile(id, data);
              if (data.finalNote !== undefined) setCustomNote(data.finalNote);
              if (data.quote !== undefined) setCustomQuote(data.quote);
              if (data.roomVibe !== undefined) setCustomRoomVibe(data.roomVibe);
              if (data.redFlags !== undefined) setRedFlags(data.redFlags);
              if (data.greenFlags !== undefined) setGreenFlags(data.greenFlags);
              if (data.todoList !== undefined) setTodoList(data.todoList);
              if (data.personalityChips !== undefined) setPersonalityChips(data.personalityChips);
              if (data.mbti !== undefined) setCustomMbti(data.mbti);
              if (data.loveLanguage !== undefined) setCustomLoveLanguage(data.loveLanguage);
              if (data.favoriteFood !== undefined) setCustomFavoriteFood(data.favoriteFood);
              if (data.fiveYearDream !== undefined) setCustomFiveYearDream(data.fiveYearDream);
              if (data.favSong !== undefined) setCustomFavSong(data.favSong);
              if (data.spotifyLink !== undefined) setCustomSpotifyLink(data.spotifyLink);
              setEditMode(false);
            }}
          />
        )}

        <AnimatePresence>
          {showChangePin && isPageOwner && (
            <ChangePinModal
              nickname={currentUser?.nickname}
              onClose={() => setShowChangePin(false)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showAddMemory && canAddMemory && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ position: 'fixed', inset: 0, zIndex: 460, background: 'rgba(12,16,28,0.68)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
              onClick={(e) => { if (e.target === e.currentTarget) setShowAddMemory(false); }}
            >
              <motion.div
                initial={{ scale: 0.92, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.94, opacity: 0 }}
                style={{ background: 'var(--surface-container-lowest)', borderRadius: '1rem', padding: '1.75rem', width: '100%', maxWidth: '30rem', maxHeight: '92vh', overflowY: 'auto', boxShadow: '0 24px 60px rgba(57,57,27,0.3)', position: 'relative' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.15rem' }}>
                  <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.2rem', color: 'var(--primary)', margin: 0 }}>
                    Add a Memory
                  </h3>
                  <button type="button" onClick={() => setShowAddMemory(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--on-surface-variant)' }}>
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </div>
                <AddMemoryModal
                  key={addMemKey}
                  onClose={() => setShowAddMemory(false)}
                  onAdded={refreshMemoriesAndNotes}
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ─── HERO HEADER + SINGLE CLEAN ACTION BAR ─── */}
        <motion.header
          initial="hidden"
          animate="show"
          variants={stagger}
          style={{ textAlign: 'center', marginBottom: isMobile ? '1.75rem' : '2.25rem' }}
        >
          <motion.h1
            variants={fadeUp}
            style={{
              fontFamily: 'var(--font-headline)',
              fontWeight: 900,
              fontSize: isMobile ? 'clamp(2rem, 10vw, 2.8rem)' : 'clamp(2.5rem, 5.5vw, 4rem)',
              letterSpacing: '-0.04em',
              color: accentText,
              lineHeight: 1.05,
              marginBottom: '0.45rem',
            }}
          >
            {roommate.name}&apos;s Space
          </motion.h1>
          <motion.p
            variants={fadeUp}
            style={{ ...handCss, fontSize: isMobile ? '1.35rem' : '1.55rem', color: 'var(--on-surface-variant)', margin: '0 auto 1.25rem' }}
          >
            {roommate.subtitle}
          </motion.p>

          {/* Unified Action Bar */}
          <motion.div
            variants={fadeUp}
            style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', justifyContent: 'center', alignItems: 'center' }}
          >
            <button
              type="button"
              onClick={() => setShowBookReader(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.42rem',
                padding: '0.58rem 1.3rem',
                background: accent,
                color: onAccent,
                border: 'none',
                borderRadius: 'var(--radius-full)',
                fontFamily: 'var(--font-headline)',
                fontWeight: 800,
                fontSize: '0.86rem',
                cursor: 'pointer',
                boxShadow: `0 4px 14px ${accent}44`,
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '1.05rem', fontVariationSettings: "'FILL' 1" }}>menu_book</span>
              {bookButtonLabel}
            </button>

            {isPageOwner && (
              <>
                <button type="button" onClick={() => setEditMode(true)} style={actionPillStyle}>
                  <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>edit</span>
                  Edit My Page
                </button>

                <label title="Change your theme colour" style={{ ...actionPillStyle, position: 'relative', overflow: 'hidden' }}>
                  <span style={{ width: '0.85rem', height: '0.85rem', borderRadius: '50%', background: accent, border: '1.5px solid rgba(0,0,0,0.18)', flexShrink: 0 }} />
                  {colorSaving ? 'Saving...' : 'My Colour'}
                  <input
                    type="color"
                    defaultValue={accent}
                    onChange={(e) => saveThemeColor(e.target.value)}
                    style={{ position: 'absolute', opacity: 0, width: '100%', height: '100%', top: 0, left: 0, cursor: 'pointer' }}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setShowPatterns((v) => !v)}
                  style={{ ...actionPillStyle, background: showPatterns ? `${accent}18` : 'white' }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>grid_on</span>
                  Pattern
                </button>

                <button type="button" onClick={() => setShowChangePin(true)} style={actionPillStyle}>
                  <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>lock_reset</span>
                  Change PIN
                </button>
              </>
            )}
          </motion.div>

          {/* Collapsible Background Pattern Picker */}
          <AnimatePresence>
            {isPageOwner && showPatterns && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                style={{ overflow: 'hidden', marginTop: '0.85rem' }}
              >
                <div style={{ display: 'inline-flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'center', padding: '0.6rem 0.9rem', background: 'rgba(255,255,255,0.88)', borderRadius: '999px', border: '1px solid rgba(189,187,146,0.4)' }}>
                  {BG_PATTERNS.map((pat) => (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => saveBgPattern(pat.id)}
                      title={pat.label}
                      style={{
                        width: '2rem',
                        height: '2rem',
                        borderRadius: '50%',
                        border: `2px solid ${(bgPattern || 'dots') === pat.id ? accent : 'rgba(189,187,146,0.45)'}`,
                        background: (bgPattern || 'dots') === pat.id ? `${accent}22` : 'white',
                        cursor: 'pointer',
                        fontSize: '0.82rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: accentText,
                      }}
                    >
                      {pat.icon}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {colorWarning && (
            <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.8rem', color: '#8a5a14', fontWeight: 600, marginTop: '0.65rem' }}>
              That colour is light — text was darkened automatically so everything stays easy to read!
            </p>
          )}
        </motion.header>

        {/* ─── TOP HUB: PHOTO + MOOD (LEFT) | MEMORY BOOK + ABOUT (RIGHT) ─── */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr' : 'minmax(275px, 325px) minmax(0, 1fr)',
          gap: '1.35rem',
          alignItems: 'start',
          marginBottom: '1.35rem',
        }}>
          {/* LEFT: Photo + Live Mood */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            {/* Profile Polaroid */}
            <div style={{
              background: 'white',
              padding: '0.85rem 0.85rem 1.25rem',
              borderRadius: '0.9rem',
              boxShadow: '0 14px 36px -10px rgba(57,57,27,0.16)',
              border: '1px solid rgba(189,187,146,0.28)',
              position: 'relative',
            }}>
              <div style={{ position: 'relative', aspectRatio: '1', overflow: 'hidden', borderRadius: '0.55rem', background: 'var(--surface-variant)' }}>
                {profileImg ? (
                  <img
                    src={optimizeCloudinaryUrl(profileImg, 800)}
                    alt={roommate.name}
                    decoding="async"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                ) : (
                  <div style={{ width: '100%', height: '100%', background: accent, opacity: 0.8 }} />
                )}

                {isPageOwner && (
                  <label style={{
                    position: 'absolute',
                    right: '0.6rem',
                    bottom: '0.6rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.32rem',
                    padding: '0.42rem 0.8rem',
                    borderRadius: '999px',
                    background: 'rgba(20,20,16,0.76)',
                    backdropFilter: 'blur(6px)',
                    color: 'white',
                    fontFamily: 'var(--font-headline)',
                    fontWeight: 700,
                    fontSize: '0.76rem',
                    cursor: uploadingPhoto ? 'wait' : 'pointer',
                    boxShadow: '0 4px 14px rgba(0,0,0,0.25)',
                  }}>
                    <span className="material-symbols-outlined" style={{ fontSize: '0.95rem' }}>add_a_photo</span>
                    {uploadingPhoto ? 'Uploading...' : 'Change Photo'}
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} disabled={uploadingPhoto} style={{ display: 'none' }} />
                  </label>
                )}
              </div>

              <div style={{ textAlign: 'center', marginTop: '0.85rem' }}>
                <p style={{ ...handCss, fontSize: '1.65rem', color: 'var(--on-surface)', margin: 0, lineHeight: 1.1 }}>
                  {roommate.polaroidCaption}
                </p>
                <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.72rem', letterSpacing: '0.09em', textTransform: 'uppercase', color: 'var(--on-surface-variant)', margin: '0.2rem 0 0' }}>
                  {roommate.tagline}
                </p>
                {photoError && (
                  <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.76rem', color: '#be2d06', margin: '0.45rem 0 0' }}>
                    {photoError}
                  </p>
                )}
              </div>
            </div>

            {/* Live Mood Card */}
            <div style={cardBase}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.7rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '1.15rem', color: accentText, fontVariationSettings: "'FILL' 1" }}>mood</span>
                  <h2 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '0.95rem', color: accentText, margin: 0 }}>
                    Current Mood
                  </h2>
                </div>
                {canAddMemory && (
                  <button
                    type="button"
                    onClick={() => setShowMoodEditor((v) => !v)}
                    style={{
                      padding: '0.28rem 0.72rem',
                      borderRadius: '999px',
                      border: `1.5px solid ${accent}44`,
                      background: showMoodEditor ? `${accent}18` : 'transparent',
                      fontFamily: 'var(--font-label)',
                      fontWeight: 700,
                      fontSize: '0.72rem',
                      color: accentText,
                      cursor: 'pointer',
                    }}
                  >
                    {showMoodEditor ? 'Cancel' : userMood ? 'Edit mood' : 'Update my mood'}
                  </button>
                )}
              </div>

              {userMood ? (
                <div style={{ background: `${accent}12`, borderRadius: '0.75rem', padding: '0.75rem 0.9rem', borderLeft: `3px solid ${accent}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.4rem', lineHeight: 1 }}>{userMood.emoji}</span>
                    <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.9rem', fontWeight: 600, color: 'var(--on-surface)', margin: 0, lineHeight: 1.35 }}>
                      {userMood.text}
                    </p>
                  </div>
                  {userMood.updatedAt && (
                    <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.7rem', color: 'var(--on-surface-variant)', margin: '0.3rem 0 0' }}>
                      Updated {formatRelativeTime(userMood.updatedAt)}
                    </p>
                  )}
                </div>
              ) : (
                <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.84rem', fontStyle: 'italic', color: 'var(--on-surface-variant)', margin: 0 }}>
                  {canAddMemory ? 'Share how you are feeling right now!' : `No mood update from ${roommate.name} yet.`}
                </p>
              )}

              <AnimatePresence>
                {showMoodEditor && canAddMemory && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    style={{ overflow: 'hidden', marginTop: '0.85rem' }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', paddingTop: '0.75rem', borderTop: '1px dashed rgba(189,187,146,0.45)' }}>
                      <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                        {EMOJI_OPTIONS.map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => setMoodEmoji(em)}
                            style={{
                              fontSize: '1.15rem',
                              padding: '0.2rem 0.36rem',
                              borderRadius: '0.45rem',
                              border: 'none',
                              cursor: 'pointer',
                              background: moodEmoji === em ? `${accent}26` : 'transparent',
                            }}
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                      <div style={{ position: 'relative' }}>
                        <input
                          type="text"
                          value={moodText}
                          onChange={(e) => setMoodText(e.target.value.slice(0, MOOD_MAX))}
                          placeholder={`How's the vibe? (${MOOD_MIN}–${MOOD_MAX} chars)`}
                          style={{
                            width: '100%',
                            boxSizing: 'border-box',
                            padding: '0.55rem 2.8rem 0.55rem 0.75rem',
                            borderRadius: '0.55rem',
                            border: '1.5px solid rgba(189,187,146,0.5)',
                            background: 'var(--background)',
                            fontFamily: 'var(--font-body)',
                            fontSize: '0.86rem',
                            color: 'var(--on-surface)',
                            outline: 'none',
                          }}
                        />
                        <span style={{ position: 'absolute', right: '0.55rem', top: '50%', transform: 'translateY(-50%)', fontFamily: 'var(--font-label)', fontSize: '0.65rem', color: 'var(--outline)' }}>
                          {moodText.length}/{MOOD_MAX}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '0.45rem' }}>
                        <button
                          type="button"
                          onClick={handleSaveMood}
                          disabled={savingMood || moodText.trim().length < MOOD_MIN}
                          style={{
                            flex: 1,
                            padding: '0.5rem',
                            borderRadius: '999px',
                            border: 'none',
                            background: moodText.trim().length >= MOOD_MIN ? accent : 'rgba(189,187,146,0.35)',
                            color: moodText.trim().length >= MOOD_MIN ? onAccent : 'var(--outline)',
                            fontFamily: 'var(--font-headline)',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            cursor: moodText.trim().length >= MOOD_MIN ? 'pointer' : 'not-allowed',
                          }}
                        >
                          {savingMood ? 'Saving...' : `${moodEmoji} Post Mood`}
                        </button>
                        {userMood && (
                          <button
                            type="button"
                            onClick={handleClearMood}
                            style={{
                              padding: '0.5rem 0.85rem',
                              borderRadius: '999px',
                              border: '1.5px solid rgba(190,45,6,0.28)',
                              background: 'transparent',
                              color: '#be2d06',
                              fontFamily: 'var(--font-headline)',
                              fontWeight: 700,
                              fontSize: '0.78rem',
                              cursor: 'pointer',
                            }}
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* RIGHT: Memory Book Showcase + Unified About Card */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', minWidth: 0 }}>
            {/* Memory Book Card (interactive cover opens reader right here!) */}
            <div style={{
              ...cardBase,
              display: 'flex',
              flexDirection: isMobile ? 'column' : 'row',
              alignItems: 'center',
              gap: isMobile ? '1.1rem' : '1.6rem',
              borderLeft: `5px solid ${accent}`,
            }}>
              <div style={{ width: isMobile ? '118px' : '132px', flexShrink: 0 }}>
                <BookCoverCard
                  roommate={roommate}
                  color={accent}
                  entryCount={bookEntries.length}
                  onOpen={() => setShowBookReader(true)}
                  cardRef={(el) => { bookCoverRef.current = el; }}
                  highlight={bookLanded}
                />
              </div>

              <div style={{ flex: 1, minWidth: 0, textAlign: isMobile ? 'center' : 'left' }}>
                <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.12em', color: accentText, margin: '0 0 0.25rem' }}>
                  Memory Book
                </p>
                <h2 style={{ fontFamily: 'var(--font-headline)', fontWeight: 900, fontSize: isMobile ? '1.35rem' : '1.6rem', color: 'var(--on-surface)', margin: '0 0 0.45rem', letterSpacing: '-0.03em' }}>
                  {bookTitleLabel}
                </h2>
                <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.9rem', color: 'var(--on-surface-variant)', lineHeight: 1.5, margin: '0 0 1rem' }}>
                  {isPageOwner
                    ? 'Tap the book to flip through your photos, notes, and messages from the girlies. Anything you add here also appears on the Room Wall.'
                    : `Tap the book to flip through ${roommate.name}'s memories and leave a note right inside.`}
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', justifyContent: isMobile ? 'center' : 'flex-start' }}>
                  <button
                    type="button"
                    onClick={() => setShowBookReader(true)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      padding: '0.58rem 1.2rem',
                      borderRadius: '999px',
                      border: 'none',
                      background: accent,
                      color: onAccent,
                      fontFamily: 'var(--font-headline)',
                      fontWeight: 700,
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                    }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '1rem', fontVariationSettings: "'FILL' 1" }}>menu_book</span>
                    {bookButtonLabel}
                  </button>

                  {canAddMemory && (
                    <button
                      type="button"
                      onClick={() => { setAddMemKey((k) => k + 1); setShowAddMemory(true); }}
                      style={actionPillStyle}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>add_a_photo</span>
                      Add a Memory
                    </button>
                  )}

                  {canDropNote && (
                    <button
                      type="button"
                      onClick={() => document.getElementById('profile-notes')?.scrollIntoView({ behavior: 'smooth' })}
                      style={actionPillStyle}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>edit_note</span>
                      Drop a Note
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Unified About & Personality Card (zero duplicated MBTI / Room Vibe) */}
            <div style={cardBase}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '1rem' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '1.15rem', color: accentText }}>fingerprint</span>
                <h2 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '0.96rem', textTransform: 'uppercase', letterSpacing: '0.09em', color: accentText, margin: 0 }}>
                  About {roommate.name}
                </h2>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: '0.85rem 1.5rem' }}>
                {[
                  { label: 'Nickname', value: roommate.nickname, icon: 'person' },
                  { label: 'Level & Dept', value: [roommate.level, roommate.department].filter(Boolean).join(' · ') || 'TBD', icon: 'home' },
                  { label: 'Room Vibe', value: customRoomVibe || roommate.roomVibe || 'TBD', icon: 'auto_awesome' },
                  { label: 'MBTI', value: customMbti || roommate.mbti || 'TBD', icon: 'psychology' },
                  { label: 'Birthday', value: roommate.birthday || 'TBD ✦', icon: 'calendar_today' },
                  { label: 'Love Language', value: customLoveLanguage || roommate.loveLanguage || 'TBD ✦', icon: 'favorite' },
                  { label: 'Favourite Food', value: customFavoriteFood || roommate.favoriteFood || roommate.comfortFood || 'TBD ✦', icon: roommate.comfortFoodIcon || 'restaurant' },
                  { label: '5-Year Dream', value: customFiveYearDream || roommate.fiveYearDream || 'Coming soon...', icon: 'star' },
                ].map((item) => (
                  <div key={item.label} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', paddingBottom: '0.55rem', borderBottom: '1px solid rgba(189,187,146,0.22)' }}>
                    <div style={{ width: '2rem', height: '2rem', borderRadius: '50%', background: `${accent}1c`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: '0.1rem' }}>
                      <span className="material-symbols-outlined" style={{ fontSize: '1rem', color: accentText, fontVariationSettings: "'FILL' 1" }}>{item.icon}</span>
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--on-surface-variant)', margin: 0 }}>
                        {item.label}
                      </p>
                      <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.94rem', color: 'var(--on-surface)', margin: '0.1rem 0 0', lineHeight: 1.3 }}>
                        {item.value}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Personality Stickers */}
              <div style={{ marginTop: '1.1rem' }}>
                <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.09em', color: 'var(--on-surface-variant)', margin: '0 0 0.55rem' }}>
                  Personality Stickers
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                  {(personalityChips || roommate.personalityChips)?.map((chip) => (
                    <TraitChip key={chip} label={chip} accent={accent} textColor={accentText} />
                  ))}
                  {roommate.traits?.map((t) => (
                    <TraitChip key={t} label={t} accent="#6a4a7a" textColor="#5a3f60" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ─── CLEAN 2-COLUMN DETAILS GRID (NO "Her Spot" CARD) ─── */}
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: '1.25rem' }}>
          {/* First Impression vs Now */}
          <div style={cardBase}>
            <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.05rem', color: accentText, margin: '0 0 0.9rem' }}>
              First Impression vs. Now
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '0.85rem' }}>
              <div style={{ padding: '0.9rem', background: 'rgba(244,240,232,0.75)', borderRadius: '0.65rem' }}>
                <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--on-surface-variant)', margin: '0 0 0.35rem' }}>
                  They Thought
                </p>
                <p style={{ ...handCss, fontSize: '1.35rem', color: 'var(--on-surface)', lineHeight: 1.35, margin: 0 }}>{roommate.firstImpression}</p>
              </div>
              <div style={{ padding: '0.9rem', background: `${accent}16`, borderRadius: '0.65rem', borderLeft: `3px solid ${accent}` }}>
                <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: accentText, margin: '0 0 0.35rem' }}>
                  Reality
                </p>
                <p style={{ ...handCss, fontSize: '1.35rem', color: accentText, fontWeight: 700, lineHeight: 1.35, margin: 0 }}>{roommate.reality}</p>
              </div>
            </div>
          </div>

          {/* Known For + Quote */}
          <div style={{ ...cardBase, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem' }}>
            <div>
              <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '0.92rem', textTransform: 'uppercase', letterSpacing: '0.09em', color: accentText, margin: '0 0 0.5rem' }}>
                Known for...
              </h3>
              <p style={{ ...handCss, fontSize: '1.45rem', color: 'var(--on-surface)', lineHeight: 1.4, margin: 0 }}>{roommate.knownFor}</p>
            </div>
            <div style={{ padding: '0.85rem 1rem', borderRadius: '0.65rem', background: `${accent}10`, borderLeft: `3px solid ${accent}` }}>
              <p style={{ ...handCss, fontSize: '1.35rem', color: 'var(--on-surface)', lineHeight: 1.45, margin: 0 }}>
                {customQuote || roommate.quote}
              </p>
              <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.82rem', color: accentText, margin: '0.35rem 0 0', textAlign: 'right' }}>
                — {roommate.name}
              </p>
            </div>
          </div>

          {/* Red Flags */}
          <div style={{ ...cardBase, background: '#ffebee', border: '1px solid rgba(198,40,40,0.16)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.75rem' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '1.15rem', color: '#c62828', fontVariationSettings: "'FILL' 1" }}>flag</span>
              <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1rem', color: '#b71c1c', margin: 0 }}>Red Flags</h3>
            </div>
            {(redFlags || roommate.redFlags)?.map((f, i) => (
              <p key={i} style={{ ...handCss, fontSize: '1.35rem', color: '#8e1616', margin: '0 0 0.5rem', lineHeight: 1.35 }}>• {f}</p>
            ))}
          </div>

          {/* Green Flags */}
          <div style={{ ...cardBase, background: '#e8f5e9', border: '1px solid rgba(46,125,50,0.16)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.75rem' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '1.15rem', color: '#2e7d32', fontVariationSettings: "'FILL' 1" }}>flag</span>
              <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1rem', color: '#1b5e20', margin: 0 }}>Green Flags</h3>
            </div>
            {(greenFlags || roommate.greenFlags)?.map((f, i) => (
              <p key={i} style={{ ...handCss, fontSize: '1.35rem', color: '#184c1b', margin: '0 0 0.5rem', lineHeight: 1.35 }}>• {f}</p>
            ))}
          </div>

          {/* Messiness + Chaos */}
          <div style={{ ...cardBase, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <MeterBar title="Messiness Level" value={roommate.messiness} label={roommate.messinessLabel} color={accent} textColor={accentText} />
            <MeterBar title="Chaos Level" value={roommate.chaosLevel} label={roommate.chaosLabel} color="#6a4a7a" textColor="#5a3f60" />
          </div>

          {/* Quick Stats */}
          <div style={cardBase}>
            <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '0.92rem', textTransform: 'uppercase', letterSpacing: '0.09em', color: accentText, margin: '0 0 0.85rem' }}>
              Quick Stats
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              {roommate.stats?.map((stat) => (
                <div key={stat.label} style={{ textAlign: 'center', padding: '0.85rem', background: `${accent}12`, borderRadius: '0.65rem' }}>
                  <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 900, fontSize: '1.6rem', color: accentText, lineHeight: 1.05, margin: 0 }}>{stat.value}</p>
                  <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.74rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--on-surface-variant)', margin: '0.28rem 0 0' }}>{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* To-Do List */}
          <div style={{ ...cardBase, background: 'rgba(252,249,212,0.9)', border: '1px dashed rgba(189,187,146,0.75)' }}>
            <h3 style={{ ...handCss, fontSize: '1.5rem', color: accentText, margin: '0 0 0.7rem', fontWeight: 700 }}>
              {roommate.name}&apos;s To-Do:
            </h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {(todoList || roommate.todoList)?.map((item, i) => (
                <li key={i} style={{ ...handCss, fontSize: '1.28rem', color: 'var(--on-surface)', display: 'flex', alignItems: 'flex-start', gap: '0.45rem', lineHeight: 1.3 }}>
                  <span style={{ color: accentText, flexShrink: 0 }}>◻</span> {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Music / Vibe */}
          <div style={{ ...cardBase, background: `${theme.accentContainer}3b` }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1rem', color: accentText, margin: 0 }}>
                {roommate.name}&apos;s Vibe
              </h3>
              <span className="material-symbols-outlined" style={{ fontSize: '1.25rem', color: accentText, fontVariationSettings: "'FILL' 1" }}>music_note</span>
            </div>
            {(customFavSong || roommate.favSong) && (
              <div style={{ background: 'rgba(255,255,255,0.9)', padding: '0.7rem 0.85rem', borderRadius: '0.55rem', marginBottom: '0.55rem', borderLeft: `3px solid ${accent}` }}>
                <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: accentText, margin: '0 0 0.15rem' }}>Now Playing</p>
                <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.92rem', color: 'var(--on-surface)', margin: 0 }}>{customFavSong || roommate.favSong}</p>
                {(customSpotifyLink || roommate.spotifyLink) && (
                  <a href={customSpotifyLink || roommate.spotifyLink} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: '0.25rem', fontFamily: 'var(--font-label)', fontSize: '0.78rem', fontWeight: 700, color: '#16803c', textDecoration: 'underline' }}>
                    Listen →
                  </a>
                )}
              </div>
            )}
            {roommate.playlist?.map((p, i) => (
              <div key={i} style={{ background: 'rgba(255,255,255,0.82)', padding: '0.62rem 0.8rem', borderRadius: '0.55rem', marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{ width: '1.85rem', height: '1.85rem', borderRadius: '0.35rem', background: accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '0.78rem', color: onAccent }}>
                  {String(i + 1).padStart(2, '0')}
                </div>
                <div>
                  <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.9rem', color: 'var(--on-surface)', margin: 0 }}>{p.title}</p>
                  <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.75rem', color: 'var(--on-surface-variant)', margin: 0 }}>{p.vibe}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Personal Timeline (full width) */}
          <div style={{ ...cardBase, gridColumn: '1 / -1' }}>
            <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.05rem', color: accentText, margin: '0 0 1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '1.15rem' }}>history</span>
              {roommate.name}&apos;s Timeline
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0, 1fr))', gap: '0.85rem' }}>
              {roommate.timeline?.map((item, i) => (
                <div key={i} style={{ padding: '0.85rem', borderRadius: '0.7rem', background: item.active ? `${accent}14` : 'rgba(244,240,232,0.55)', border: `1px solid ${item.active ? `${accent}44` : 'rgba(189,187,146,0.28)'}`, display: 'flex', gap: '0.65rem', alignItems: 'flex-start' }}>
                  <div style={{ width: '1.9rem', height: '1.9rem', borderRadius: '50%', background: item.active ? accent : 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: `1.5px solid ${accent}66` }}>
                    <span className="material-symbols-outlined" style={{ fontSize: '0.95rem', color: item.active ? onAccent : accentText }}>{item.icon}</span>
                  </div>
                  <div>
                    <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', color: accentText, letterSpacing: '0.07em', margin: 0 }}>{item.date}</p>
                    <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.9rem', color: 'var(--on-surface)', margin: '0.2rem 0 0', lineHeight: 1.4 }}>{item.event}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ─── FINAL NOTES, LOVE LETTER & FIRST IMPRESSIONS ─── */}
        <div style={{ maxWidth: '52rem', margin: '1.5rem auto 0', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={cardBase}>
            <h3 style={{ ...handCss, fontSize: '1.95rem', color: accentText, margin: '0 0 0.65rem' }}>Final Notes...</h3>
            <p style={{ ...handCss, fontSize: '1.45rem', color: 'var(--on-surface)', lineHeight: 1.6, margin: 0 }}>
              {customNote || roommate.finalNote}
            </p>
          </div>

          {roommate.loveLetter && (
            <div style={{ ...cardBase, background: 'rgba(226,209,188,0.2)', border: `1.5px dashed ${accent}44`, textAlign: 'center' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '1.4rem', color: accentText, fontVariationSettings: "'FILL' 1" }}>favorite</span>
              <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 900, fontSize: '1.05rem', color: accentText, margin: '0.35rem 0 0.75rem' }}>
                A Love Letter to the Room
              </h3>
              <p style={{ ...handCss, fontSize: '1.4rem', color: 'var(--on-surface)', lineHeight: 1.6, margin: 0 }}>
                {roommate.loveLetter}
              </p>
              <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.88rem', color: accentText, margin: '0.75rem 0 0', textAlign: 'right' }}>
                — {roommate.name}
              </p>
            </div>
          )}

          {(roommate.firstImpressions?.length > 0 || roommate.myFirstImpressionOf) && (
            <div style={{ ...cardBase, border: `1.5px dashed ${accent}40` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.75rem' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '1.15rem', color: accentText, fontVariationSettings: "'FILL' 1" }}>visibility</span>
                <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '0.98rem', color: accentText, margin: 0 }}>My First Impressions</h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                {(roommate.firstImpressions || [roommate.myFirstImpressionOf]).map((imp, i) => imp && (
                  <div key={i}>
                    <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--on-surface-variant)', margin: '0 0 0.25rem' }}>
                      On {imp.personName}...
                    </p>
                    <p style={{ ...handCss, fontSize: '1.3rem', color: 'var(--on-surface)', lineHeight: 1.45, margin: 0 }}>
                      {imp.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─── NOTES FROM THE GIRLIES ─── */}
          <section id="profile-notes" style={cardBase}>
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.3rem' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '1.2rem', color: accentText, fontVariationSettings: "'FILL' 1" }}>sticky_note_2</span>
                <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.15rem', color: accentText, margin: 0 }}>
                  Notes from the Girlies
                </h3>
              </div>
              <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.84rem', color: 'var(--on-surface-variant)', margin: 0 }}>
                Notes dropped here also show up inside {bookTitleLabel}.
              </p>
            </div>

            {canDropNote && (
              <div style={{ marginBottom: '1.5rem' }}>
                <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--on-surface-variant)', marginBottom: '0.45rem' }}>
                  Choose note style:
                </p>
                <div style={{ display: 'flex', gap: '0.38rem', marginBottom: '0.7rem', flexWrap: 'wrap' }}>
                  {TEXT_TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setNoteTemplate(t.id)}
                      style={{
                        padding: '0.28rem 0.72rem',
                        borderRadius: 'var(--radius-full)',
                        border: `1.5px solid ${noteTemplate === t.id ? t.border : 'rgba(189,187,146,0.38)'}`,
                        background: noteTemplate === t.id ? t.bg : 'transparent',
                        fontFamily: 'var(--font-label)',
                        fontWeight: 700,
                        fontSize: '0.72rem',
                        cursor: 'pointer',
                        color: noteTemplate === t.id ? t.accent : 'var(--on-surface-variant)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.28rem',
                      }}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '0.84rem' }}>{t.icon}</span>
                      {t.label}
                    </button>
                  ))}
                </div>
                {(() => {
                  const tpl = TEXT_TEMPLATES.find((t) => t.id === noteTemplate) || TEXT_TEMPLATES[0];
                  return (
                    <div style={{
                      background: tpl.bg,
                      border: `2px solid ${tpl.border}44`,
                      borderRadius: tpl.clipPath ? 0 : '0.5rem',
                      clipPath: tpl.clipPath,
                      padding: '1rem 1rem 0.85rem',
                      position: 'relative',
                      ...(tpl.extraStyle || {}),
                      marginBottom: '0.7rem',
                    }}>
                      {tpl.washiStrips && (
                        <>
                          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '5px', background: `${tpl.border}80`, backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 8px, rgba(255,255,255,0.3) 8px, rgba(255,255,255,0.3) 10px)' }} />
                          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '5px', background: `${tpl.border}80`, backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 8px, rgba(255,255,255,0.3) 8px, rgba(255,255,255,0.3) 10px)' }} />
                        </>
                      )}
                      <textarea
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder={`Write something for ${roommate.name}...`}
                        rows={3}
                        style={{ width: '100%', boxSizing: 'border-box', background: 'transparent', border: 'none', fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.2rem', color: 'var(--on-surface)', resize: 'none', outline: 'none' }}
                      />
                    </div>
                  );
                })()}
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    disabled={!noteInput.trim() || sendingNote}
                    onClick={async () => {
                      if (!noteInput.trim()) return;
                      setSendingNote(true);
                      try {
                        await handleAddBookNote(noteInput.trim(), noteTemplate);
                        setNoteInput('');
                        setNoteTemplate('sticky');
                      } catch (e) {
                        console.error(e);
                      }
                      setSendingNote(false);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.58rem 1.25rem',
                      background: noteInput.trim() ? accent : 'rgba(189,187,146,0.3)',
                      color: noteInput.trim() ? onAccent : 'var(--outline)',
                      border: 'none',
                      borderRadius: 'var(--radius-full)',
                      fontFamily: 'var(--font-headline)',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      cursor: noteInput.trim() ? 'pointer' : 'not-allowed',
                    }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>send</span>
                    {sendingNote ? 'Sending...' : 'Drop the note'}
                  </button>
                </div>
              </div>
            )}

            {peerNotes.length === 0 ? (
              <p style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.25rem', color: 'var(--outline)', textAlign: 'center', margin: '1rem 0' }}>
                No notes yet... be the first!
              </p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: '0.9rem' }}>
                {peerNotes.map((note) => {
                  const tpl = TEXT_TEMPLATES.find((t) => t.id === note.template) || TEXT_TEMPLATES[0];
                  const isNoteAuthor = currentUser?.nickname?.toLowerCase() === note.authorNickname?.toLowerCase();
                  const canDeleteNote = isPageOwner || adminUser;
                  return (
                    <div
                      key={note.id}
                      style={{
                        background: tpl.bg,
                        borderRadius: tpl.clipPath ? 0 : '0.45rem',
                        clipPath: tpl.clipPath,
                        padding: '1rem 1rem 0.9rem',
                        boxShadow: tpl.extraStyle?.boxShadow || '0 4px 12px rgba(57,57,27,0.08)',
                        position: 'relative',
                        ...(tpl.extraStyle || {}),
                      }}
                    >
                      {tpl.washiStrips && (
                        <>
                          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '5px', background: `${tpl.border}80`, backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 8px, rgba(255,255,255,0.3) 8px, rgba(255,255,255,0.3) 10px)' }} />
                          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '5px', background: `${tpl.border}80`, backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 8px, rgba(255,255,255,0.3) 8px, rgba(255,255,255,0.3) 10px)' }} />
                        </>
                      )}
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.45rem', borderBottom: `1px solid ${tpl.border}33`, paddingBottom: '0.35rem' }}>
                        <div>
                          <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.07em', color: tpl.accent, margin: 0 }}>
                            {note.author}
                          </p>
                          {note.createdAt?.toDate && (
                            <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.68rem', color: 'var(--on-surface-variant)', opacity: 0.78, margin: '0.08rem 0 0' }}>
                              {note.createdAt.toDate().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                            </p>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: '0.2rem', flexShrink: 0, alignItems: 'center' }}>
                          {isNoteAuthor && (
                            <button
                              type="button"
                              title="Edit note"
                              onClick={() => { setEditingNoteId(note.id); setEditingNoteText(note.text); }}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', opacity: 0.7, padding: '0.15rem', display: 'flex' }}
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: '0.95rem', color: tpl.accent }}>edit</span>
                            </button>
                          )}
                          {canDeleteNote && (
                            confirmDeleteNoteId === note.id ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontFamily: 'var(--font-label)', fontSize: '0.7rem', fontWeight: 700 }}>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await handleDeleteBookNote(note.id);
                                    setConfirmDeleteNoteId(null);
                                  }}
                                  style={{ background: '#be2d06', color: 'white', border: 'none', borderRadius: '999px', padding: '0.12rem 0.45rem', cursor: 'pointer', fontSize: '0.68rem', fontWeight: 700 }}
                                >
                                  yes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteNoteId(null)}
                                  style={{ background: 'rgba(0,0,0,0.08)', color: 'var(--on-surface)', border: 'none', borderRadius: '999px', padding: '0.12rem 0.45rem', cursor: 'pointer', fontSize: '0.68rem', fontWeight: 700 }}
                                >
                                  no
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                title="Tear out note"
                                onClick={() => setConfirmDeleteNoteId(note.id)}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', opacity: 0.6, padding: '0.15rem', display: 'flex' }}
                              >
                                <span className="material-symbols-outlined" style={{ fontSize: '0.95rem', color: '#be2d06' }}>close</span>
                              </button>
                            )
                          )}
                        </div>
                      </div>

                      {editingNoteId === note.id ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                          <textarea
                            value={editingNoteText}
                            onChange={(e) => setEditingNoteText(e.target.value)}
                            rows={3}
                            maxLength={2000}
                            style={{ width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.88)', border: `1px solid ${tpl.border}`, borderRadius: '0.35rem', padding: '0.4rem', fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.2rem', color: 'var(--on-surface)', resize: 'vertical' }}
                          />
                          <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                            <button type="button" onClick={() => setEditingNoteId(null)} style={{ padding: '0.22rem 0.6rem', borderRadius: '999px', border: '1px solid rgba(0,0,0,0.2)', background: 'transparent', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                            <button
                              type="button"
                              disabled={savingNoteEdit || !editingNoteText.trim()}
                              onClick={async () => {
                                setSavingNoteEdit(true);
                                try {
                                  await handleSaveBookNote(note.id, editingNoteText.trim());
                                  setEditingNoteId(null);
                                } catch (e) {
                                  console.error(e);
                                }
                                setSavingNoteEdit(false);
                              }}
                              style={{ padding: '0.22rem 0.7rem', borderRadius: '999px', border: 'none', background: tpl.accent, color: 'white', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                            >
                              {savingNoteEdit ? 'Saving...' : 'Save'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.2rem', color: 'var(--on-surface)', lineHeight: 1.48, maxHeight: '170px', overflowY: 'auto', whiteSpace: 'pre-wrap', margin: 0 }}>
                          {note.text}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* ─── BACK BUTTON ─── */}
        <div style={{ textAlign: 'center', marginTop: '2rem' }}>
          <Link
            to="/roommates"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.6rem 1.45rem',
              background: 'var(--surface-container)',
              border: '1px solid rgba(189,187,146,0.35)',
              borderRadius: 'var(--radius-full)',
              fontFamily: 'var(--font-headline)',
              fontWeight: 600,
              fontSize: '0.86rem',
              color: 'var(--on-surface-variant)',
              textDecoration: 'none',
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>arrow_back</span>
            Back to Roomies
          </Link>
        </div>
      </div>

      {/* ─── IN-PLACE LITTLE WINS MEMORY BOOK READER ─── */}
      {showBookReader && (
        <MemoryBookReader
          roommate={roommate}
          bookColor={accent}
          bookFont={bookFont}
          onChangeBookFont={handleChangeBookFont}
          entries={bookEntries}
          currentUser={currentUser}
          isAdminUser={adminUser}
          externalModalOpen={showAddMemory}
          getShelfTarget={() => bookCoverRef.current || null}
          onBack={closeBook}
          onAddMemory={() => { setAddMemKey((k) => k + 1); setShowAddMemory(true); }}
          onAddNote={handleAddBookNote}
          onSaveMemory={handleSaveMemory}
          onDeleteMemory={handleDeleteMemory}
          onSaveNote={handleSaveBookNote}
          onDeleteNote={handleDeleteBookNote}
        />
      )}
    </div>
  );
}
