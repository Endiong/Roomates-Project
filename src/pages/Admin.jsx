// Admin Dashboard — Clockk It!
// Full administrative control over memories, profiles, peer notes, users, and site banner.
// Only accessible when logged in with role = 'admin'.

import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { roommates, roommateThemes } from '../data/roommates';
import { optimizeCloudinaryUrl } from '../firebase/storage';
import { toYmd } from '../utils/colorAndDate';
import {
  shouldSkipDeleteConfirm,
  setSkipDeleteConfirm,
  resetAllDialogs,
  getSavedBookRule,
  resetBookRule,
} from '../utils/dialogPrefs';
import { BOOK_FONT_OPTIONS } from '../components/MemoryBook';
import ChangePinModal from '../components/ChangePinModal';
import {
  getAllMemoriesAdmin,
  getAllUsers,
  getAllProfileNotes,
  getAllProfiles,
  updateMemory,
  setMemoryVisible,
  deleteMemory,
  updateProfileNote,
  deleteProfileNote,
  setProfile,
  updateUserDoc,
  createUserDoc,
  setBanner,
  setBookFont,
  getSiteConfig,
} from '../firebase/db';

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35 } },
};

const TABS = ['Overview', 'Memories', 'Profiles', 'Profile Notes', 'Users', 'Banner', 'Settings'];
const BG_PATTERN_OPTIONS = ['dots', 'stars', 'hearts', 'sparkles', 'cross', 'dash', 'diamond', 'moon'];

const inputCss = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '0.6rem 0.75rem',
  borderRadius: '0.5rem',
  border: '1.5px solid rgba(189,187,146,0.45)',
  background: 'var(--background)',
  color: 'var(--on-surface)',
  fontFamily: 'var(--font-body)',
  fontSize: '0.9rem',
  outline: 'none',
};

const labelCss = {
  display: 'block',
  fontFamily: 'var(--font-label)',
  fontSize: '0.72rem',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.07em',
  color: 'var(--on-surface-variant)',
  marginBottom: '0.3rem',
};

export default function Admin() {
  const { currentUser, isAdmin } = useAuth();
  const navigate = useNavigate();
  const accent = '#815a5b';

  const [activeTab, setActiveTab] = useState('Overview');
  const [memories, setMemories] = useState([]);
  const [users, setUsers] = useState([]);
  const [profileNotes, setProfileNotes] = useState([]);
  const [profiles, setProfiles] = useState({});
  const [bannerText, setBannerText] = useState('');
  const [bannerInput, setBannerInput] = useState('');
  const [bookFont, setBookFontState] = useState('Mansalva');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  // Filters
  const [memFilter, setMemFilter] = useState('all');
  const [visFilter, setVisFilter] = useState('all');
  const [noteFilter, setNoteFilter] = useState('all');

  // Memory Edit Modal
  const [editMem, setEditMem] = useState(null);
  const [memForm, setMemForm] = useState({ caption: '', text: '', takenAt: '', authorNickname: '', visible: true });

  // Note Edit Modal
  const [editNote, setEditNote] = useState(null);
  const [noteEditText, setNoteEditText] = useState('');

  // Profile Editor
  const [selectedProfileId, setSelectedProfileId] = useState(roommates[0]?.id || 'divine');
  const [profileForm, setProfileForm] = useState({});

  // User Edit / Create / PIN Modal
  const [editUser, setEditUser] = useState(null);
  const [userForm, setUserForm] = useState({ displayNickname: '', role: 'user' });
  const [pinTarget, setPinTarget] = useState(null);
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUserForm, setNewUserForm] = useState({ nickname: '', displayNickname: '', role: 'user' });
  const [createdUserCmd, setCreatedUserCmd] = useState('');

  // Custom Delete Confirmation Modal (with "Don't ask again")
  const [deleteTarget, setDeleteTarget] = useState(null); // { kind: 'memory' | 'note', id, label }
  const [dontAskDelete, setDontAskDelete] = useState(false);
  const [skipDeletePref, setSkipDeletePref] = useState(() => shouldSkipDeleteConfirm());
  const [bookRulePref, setBookRulePref] = useState(() => getSavedBookRule());
  const [showChangePin, setShowChangePin] = useState(false);

  // Guard — redirect if not admin
  useEffect(() => {
    if (!currentUser) { navigate('/login'); return; }
    if (!isAdmin()) { navigate('/memories'); return; }
  }, [currentUser]);

  // Load all data
  useEffect(() => {
    if (!currentUser || !isAdmin()) return;
    async function load() {
      setLoading(true);
      try {
        const [mems, usrs, siteCfg, notes, profs] = await Promise.all([
          getAllMemoriesAdmin(),
          getAllUsers(),
          getSiteConfig(),
          getAllProfileNotes(),
          getAllProfiles(),
        ]);
        setMemories(mems);
        setUsers(usrs);
        setBannerText(siteCfg.banner || '');
        setBannerInput(siteCfg.banner || '');
        setBookFontState(siteCfg.bookFont || 'Mansalva');
        setProfileNotes(notes);
        setProfiles(profs);
      } catch (e) {
        showToast('Failed to load data: ' + e.message, 'error');
      }
      setLoading(false);
    }
    load();
  }, [currentUser]);

  // Sync profile form when switching roommate
  useEffect(() => {
    const base = roommates.find((r) => r.id === selectedProfileId);
    if (!base) return;
    const saved = profiles[selectedProfileId] || {};
    setProfileForm({
      roomVibe: saved.roomVibe ?? base.roomVibe ?? '',
      quote: saved.quote ?? base.quote ?? '',
      mbti: saved.mbti ?? base.mbti ?? '',
      loveLanguage: saved.loveLanguage ?? base.loveLanguage ?? '',
      favoriteFood: saved.favoriteFood ?? base.favoriteFood ?? '',
      fiveYearDream: saved.fiveYearDream ?? base.fiveYearDream ?? '',
      favSong: saved.favSong ?? base.favSong ?? '',
      spotifyLink: saved.spotifyLink ?? base.spotifyLink ?? '',
      themeColor: saved.themeColor || roommateThemes[selectedProfileId]?.accentColor || '#815a5b',
      bgPattern: saved.bgPattern || 'dots',
      personalityChips: (saved.personalityChips || base.personalityChips || []).join(', '),
      redFlags: (saved.redFlags || base.redFlags || []).join('\n'),
      greenFlags: (saved.greenFlags || base.greenFlags || []).join('\n'),
      todoList: (saved.todoList || base.todoList || []).join('\n'),
      finalNote: saved.finalNote ?? base.finalNote ?? '',
    });
  }, [selectedProfileId, profiles]);

  function showToast(msg, type = 'success') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }

  // ── Memory actions
  function openEditMemory(mem) {
    setEditMem(mem);
    setMemForm({
      caption: mem.caption || '',
      text: mem.text || '',
      takenAt: mem.takenAt || '',
      authorNickname: (mem.authorNickname || '').toLowerCase(),
      visible: mem.visible !== false,
    });
  }

  async function saveMemoryEdit() {
    if (!editMem) return;
    setSaving(true);
    try {
      const updates = {
        caption: memForm.caption.trim(),
        takenAt: memForm.takenAt,
        visible: memForm.visible,
      };
      if (editMem.type === 'text') {
        if (!memForm.text.trim()) {
          showToast('Text note cannot be empty.', 'error');
          setSaving(false);
          return;
        }
        updates.text = memForm.text.trim();
      }
      await updateMemory(editMem.id, updates);
      setMemories((prev) => prev.map((m) => (m.id === editMem.id ? { ...m, ...updates } : m)));
      setEditMem(null);
      showToast('Memory updated');
    } catch (e) {
      showToast('Failed to update memory: ' + e.message, 'error');
    }
    setSaving(false);
  }

  async function toggleVisible(mem) {
    const newVal = mem.visible === false;
    try {
      await setMemoryVisible(mem.id, newVal);
      setMemories((prev) => prev.map((m) => (m.id === mem.id ? { ...m, visible: newVal } : m)));
      showToast(newVal ? 'Memory is now visible' : 'Memory hidden from wall');
    } catch (e) {
      showToast('Failed: ' + e.message, 'error');
    }
  }

  async function executeDelete(target) {
    if (!target) return;
    try {
      if (target.kind === 'memory') {
        await deleteMemory(target.id);
        setMemories((prev) => prev.filter((m) => m.id !== target.id));
        showToast('Memory deleted permanently.', 'error');
      } else if (target.kind === 'note') {
        await deleteProfileNote(target.id);
        setProfileNotes((prev) => prev.filter((n) => n.id !== target.id));
        showToast('Note deleted.', 'error');
      }
    } catch (e) {
      showToast('Delete failed: ' + e.message, 'error');
    }
  }

  function handleDelete(mem) {
    const target = { kind: 'memory', id: mem.id, label: mem.caption || mem.text?.substring(0, 48) || 'this memory' };
    if (shouldSkipDeleteConfirm()) {
      executeDelete(target);
      return;
    }
    setDontAskDelete(false);
    setDeleteTarget(target);
  }

  // ── Profile Note actions
  async function saveNoteEdit() {
    if (!editNote || !noteEditText.trim()) return;
    setSaving(true);
    try {
      const cleaned = noteEditText.trim();
      await updateProfileNote(editNote.id, cleaned);
      setProfileNotes((prev) => prev.map((n) => (n.id === editNote.id ? { ...n, text: cleaned } : n)));
      setEditNote(null);
      showToast('Note updated');
    } catch (e) {
      showToast('Failed to update note: ' + e.message, 'error');
    }
    setSaving(false);
  }

  function handleDeleteNote(noteId) {
    const note = profileNotes.find((n) => n.id === noteId);
    const target = { kind: 'note', id: noteId, label: note?.text?.substring(0, 48) || 'this note' };
    if (shouldSkipDeleteConfirm()) {
      executeDelete(target);
      return;
    }
    setDontAskDelete(false);
    setDeleteTarget(target);
  }

  async function confirmDeleteAction() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    if (dontAskDelete) {
      setSkipDeleteConfirm(true);
      setSkipDeletePref(true);
    }
    setDeleteTarget(null);
    await executeDelete(target);
  }

  // ── Profile Editor actions
  async function saveProfileEdits() {
    setSaving(true);
    try {
      const payload = {
        roomVibe: profileForm.roomVibe || '',
        quote: profileForm.quote || '',
        mbti: profileForm.mbti || '',
        loveLanguage: profileForm.loveLanguage || '',
        favoriteFood: profileForm.favoriteFood || '',
        fiveYearDream: profileForm.fiveYearDream || '',
        favSong: profileForm.favSong || '',
        spotifyLink: (profileForm.spotifyLink || '').trim(),
        themeColor: profileForm.themeColor || '#815a5b',
        bgPattern: profileForm.bgPattern || 'dots',
        personalityChips: (profileForm.personalityChips || '').split(',').map((s) => s.trim()).filter(Boolean),
        redFlags: (profileForm.redFlags || '').split('\n').map((s) => s.trim()).filter(Boolean),
        greenFlags: (profileForm.greenFlags || '').split('\n').map((s) => s.trim()).filter(Boolean),
        todoList: (profileForm.todoList || '').split('\n').map((s) => s.trim()).filter(Boolean),
        finalNote: profileForm.finalNote || '',
      };
      await setProfile(selectedProfileId, payload);
      setProfiles((prev) => ({ ...prev, [selectedProfileId]: { ...(prev[selectedProfileId] || {}), ...payload } }));
      showToast(`Saved ${selectedProfileId}'s profile`);
    } catch (e) {
      showToast('Failed to save profile: ' + e.message, 'error');
    }
    setSaving(false);
  }

  // ── User actions
  async function saveUserEdit() {
    if (!editUser || !userForm.displayNickname.trim()) return;
    if (editUser.id === currentUser?.uid && userForm.role !== 'admin') {
      showToast('You cannot remove your own admin role.', 'error');
      return;
    }
    setSaving(true);
    try {
      const updates = { displayNickname: userForm.displayNickname.trim(), role: userForm.role };
      await updateUserDoc(editUser.id, updates);
      setUsers((prev) => prev.map((u) => (u.id === editUser.id ? { ...u, ...updates } : u)));
      setEditUser(null);
      showToast('Account updated');
    } catch (e) {
      showToast('Failed to update user: ' + e.message, 'error');
    }
    setSaving(false);
  }

  async function handleCreateUser() {
    const slug = newUserForm.nickname.toLowerCase().trim();
    const display = newUserForm.displayNickname.trim();
    if (!slug || !/^[a-z0-9_-]{1,40}$/.test(slug)) {
      showToast('Use lowercase letters, numbers, - or _ for nickname.', 'error');
      return;
    }
    if (!display) {
      showToast('Enter a display name.', 'error');
      return;
    }
    if (users.some((u) => u.id === slug || u.nickname === slug)) {
      showToast('That nickname already exists.', 'error');
      return;
    }
    setSaving(true);
    try {
      await createUserDoc(slug, { displayNickname: display, role: newUserForm.role });
      const fresh = await getAllUsers();
      setUsers(fresh);
      const safeDisplay = display.replace(/"/g, '\\"');
      setCreatedUserCmd(`node seed-users.mjs --add ${slug} "${safeDisplay}" ${newUserForm.role}`);
      showToast(`${display} added to Firestore!`);
    } catch (e) {
      showToast('Failed to add user: ' + e.message, 'error');
    }
    setSaving(false);
  }

  function handleResetAllDialogs() {
    resetAllDialogs();
    setSkipDeletePref(false);
    showToast('Confirmation dialogs restored');
  }

  function handleToggleSkipDelete() {
    const next = !skipDeletePref;
    setSkipDeleteConfirm(next);
    setSkipDeletePref(next);
    showToast(next ? 'Delete confirmation skipped on this device' : 'Delete confirmation turned back on');
  }

  // ── Banner actions
  async function saveBanner() {
    setSaving(true);
    await setBanner(bannerInput);
    setBannerText(bannerInput);
    setSaving(false);
    showToast('Banner saved');
  }

  async function clearBanner() {
    setSaving(true);
    await setBanner('');
    setBannerText('');
    setBannerInput('');
    setSaving(false);
    showToast('Banner cleared.');
  }

  async function handleSelectBookFont(fontId) {
    setSaving(true);
    try {
      await setBookFont(fontId);
      setBookFontState(fontId);
      showToast('Memory Book writing font updated');
    } catch (e) {
      showToast('Failed to update font: ' + e.message, 'error');
    }
    setSaving(false);
  }

  // ── Derived Stats & Filters
  const visibleMems = memories.filter((m) => m.visible !== false).length;
  const hiddenMems = memories.filter((m) => m.visible === false).length;
  const totalUsers = users.filter((u) => u.role !== 'admin').length;
  const allAuthors = [...new Set(memories.map((m) => m.authorNickname).filter(Boolean))];
  const filteredMemories = memories.filter((m) => {
    if (memFilter !== 'all' && m.authorNickname !== memFilter) return false;
    if (visFilter === 'visible' && m.visible === false) return false;
    if (visFilter === 'hidden' && m.visible !== false) return false;
    return true;
  });
  const filteredNotes = noteFilter === 'all' ? profileNotes : profileNotes.filter((n) => n.roommateId === noteFilter);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--background)', padding: '2rem 1rem 4rem' }}>
      <div style={{ maxWidth: '72rem', margin: '0 auto' }}>

        {/* Header */}
        <motion.div initial="hidden" animate="show" variants={fadeUp} style={{ marginBottom: '1.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
            <div style={{ width: '2.6rem', height: '2.6rem', borderRadius: '0.6rem', background: accent, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span className="material-symbols-outlined" style={{ color: 'white', fontSize: '1.35rem', fontVariationSettings: "'FILL' 1" }}>admin_panel_settings</span>
            </div>
            <div>
              <h1 style={{ fontFamily: 'var(--font-headline)', fontWeight: 900, fontSize: '1.8rem', letterSpacing: '-0.04em', color: 'var(--on-surface)', lineHeight: 1 }}>
                Admin Control Panel
              </h1>
              <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.75rem', color: 'var(--on-surface-variant)', marginTop: '0.2rem' }}>
                Logged in as <strong>{currentUser?.displayNickname}</strong> · Full edit access
              </p>
            </div>
          </div>
        </motion.div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '1.75rem', overflowX: 'auto', paddingBottom: '0.25rem' }}>
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '0.52rem 1.05rem',
                borderRadius: 'var(--radius-full)',
                border: activeTab === tab ? 'none' : '1.5px solid rgba(189,187,146,0.35)',
                background: activeTab === tab ? accent : 'transparent',
                color: activeTab === tab ? 'white' : 'var(--on-surface-variant)',
                fontFamily: 'var(--font-headline)',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {tab}
            </button>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--outline)', fontFamily: 'var(--font-handwritten)', fontSize: '1.5rem' }}>
            Loading...
          </div>
        ) : (
          <>
            {/* ── OVERVIEW TAB ── */}
            {activeTab === 'Overview' && (
              <motion.div initial="hidden" animate="show" variants={fadeUp}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem', marginBottom: '1.75rem' }}>
                  {[
                    { icon: 'photo_library', label: 'Total Memories', value: memories.length, color: '#815a5b' },
                    { icon: 'visibility', label: 'Visible', value: visibleMems, color: '#3c6d5e' },
                    { icon: 'visibility_off', label: 'Hidden', value: hiddenMems, color: '#be7d2d' },
                    { icon: 'sticky_note_2', label: 'Book Notes', value: profileNotes.length, color: '#6a4a7a' },
                    { icon: 'group', label: 'Roommates', value: totalUsers, color: '#2a6d7a' },
                  ].map((stat) => (
                    <div key={stat.label} style={{ background: 'var(--surface-container)', padding: '1.25rem', borderRadius: '0.75rem', border: '1px solid rgba(189,187,146,0.22)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.45rem' }}>
                        <span className="material-symbols-outlined" style={{ fontSize: '1.1rem', color: stat.color, fontVariationSettings: "'FILL' 1" }}>{stat.icon}</span>
                        <span style={{ fontFamily: 'var(--font-label)', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--on-surface-variant)' }}>{stat.label}</span>
                      </div>
                      <div style={{ fontFamily: 'var(--font-headline)', fontWeight: 900, fontSize: '2.35rem', color: stat.color, lineHeight: 1 }}>{stat.value}</div>
                    </div>
                  ))}
                </div>

                <div style={{ background: 'var(--surface-container)', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid rgba(189,187,146,0.22)' }}>
                  <h2 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.05rem', color: 'var(--on-surface)', marginBottom: '1rem' }}>Quick Actions</h2>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                    {[
                      { label: 'Edit Memories', tab: 'Memories', icon: 'photo_library' },
                      { label: 'Edit Profiles', tab: 'Profiles', icon: 'person' },
                      { label: 'Edit Notes', tab: 'Profile Notes', icon: 'sticky_note_2' },
                      { label: 'Manage Users', tab: 'Users', icon: 'group' },
                      { label: 'Banner & Font', tab: 'Banner', icon: 'campaign' },
                      { label: 'Settings', tab: 'Settings', icon: 'settings' },
                    ].map((a) => (
                      <button key={a.label} onClick={() => setActiveTab(a.tab)} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.6rem 1.1rem', background: 'var(--background)', border: '1.5px solid rgba(189,187,146,0.4)', borderRadius: 'var(--radius-full)', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.84rem', color: 'var(--on-surface)', cursor: 'pointer' }}>
                        <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>{a.icon}</span>
                        {a.label}
                      </button>
                    ))}
                    <Link to="/memories" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.6rem 1.1rem', background: accent, color: 'white', borderRadius: 'var(--radius-full)', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.84rem', textDecoration: 'none' }}>
                      <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>menu_book</span>
                      Open Books
                    </Link>
                  </div>
                </div>
              </motion.div>
            )}

            {/* ── MEMORIES TAB ── */}
            {activeTab === 'Memories' && (
              <motion.div initial="hidden" animate="show" variants={fadeUp}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.65rem' }}>
                  <h2 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.15rem', color: 'var(--on-surface)' }}>
                    All Memories ({filteredMemories.length}/{memories.length})
                  </h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <select value={memFilter} onChange={(e) => setMemFilter(e.target.value)} style={{ ...inputCss, width: 'auto', padding: '0.35rem 0.7rem', borderRadius: '999px', fontSize: '0.8rem' }}>
                      <option value="all">All authors</option>
                      {allAuthors.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                    <select value={visFilter} onChange={(e) => setVisFilter(e.target.value)} style={{ ...inputCss, width: 'auto', padding: '0.35rem 0.7rem', borderRadius: '999px', fontSize: '0.8rem' }}>
                      <option value="all">All statuses</option>
                      <option value="visible">Visible only</option>
                      <option value="hidden">Hidden only</option>
                    </select>
                  </div>
                </div>

                {filteredMemories.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--outline)', fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.45rem' }}>
                    No matching memories.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {filteredMemories.map((mem) => (
                      <div key={mem.id} style={{ background: 'var(--surface-container)', padding: '0.9rem 1rem', borderRadius: '0.75rem', border: '1px solid rgba(189,187,146,0.22)', display: 'flex', gap: '0.9rem', alignItems: 'center', opacity: mem.visible === false ? 0.6 : 1 }}>
                        <div style={{ width: '3.6rem', height: '3.6rem', borderRadius: '0.45rem', overflow: 'hidden', flexShrink: 0, background: '#f0ede0' }}>
                          {mem.photoUrl ? (
                            <img src={optimizeCloudinaryUrl(mem.photoUrl, 200)} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <span className="material-symbols-outlined" style={{ fontSize: '1.5rem', color: 'var(--outline)' }}>note</span>
                            </div>
                          )}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.92rem', color: 'var(--on-surface)', marginBottom: '0.15rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {mem.caption || mem.text?.substring(0, 60) || '(no caption)'}
                          </p>
                          <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.75rem', color: 'var(--on-surface-variant)' }}>
                            {mem.author || mem.authorNickname} · {mem.type} · {mem.takenAt || 'no date'}
                            {mem.visible === false && <span style={{ marginLeft: '0.5rem', color: '#be7d2d', fontWeight: 800 }}>HIDDEN</span>}
                          </p>
                        </div>
                        <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                          <button onClick={() => openEditMemory(mem)} title="Edit memory" style={{ width: '2.1rem', height: '2.1rem', borderRadius: '0.45rem', border: '1.5px solid rgba(189,187,146,0.4)', background: 'var(--background)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <span className="material-symbols-outlined" style={{ fontSize: '1rem', color: accent }}>edit</span>
                          </button>
                          <button onClick={() => toggleVisible(mem)} title={mem.visible === false ? 'Show' : 'Hide'} style={{ width: '2.1rem', height: '2.1rem', borderRadius: '0.45rem', border: '1.5px solid rgba(189,187,146,0.4)', background: 'var(--background)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <span className="material-symbols-outlined" style={{ fontSize: '1rem', color: mem.visible === false ? '#3c6d5e' : '#be7d2d' }}>
                              {mem.visible === false ? 'visibility' : 'visibility_off'}
                            </span>
                          </button>
                          <button onClick={() => handleDelete(mem)} title="Delete" style={{ width: '2.1rem', height: '2.1rem', borderRadius: '0.45rem', border: '1.5px solid rgba(190,45,6,0.28)', background: 'rgba(190,45,6,0.06)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <span className="material-symbols-outlined" style={{ fontSize: '1rem', color: '#be2d06' }}>delete</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* ── PROFILES TAB (FULL EDIT CONTROL) ── */}
            {activeTab === 'Profiles' && (
              <motion.div initial="hidden" animate="show" variants={fadeUp}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    {roommates.map((r) => {
                      const active = selectedProfileId === r.id;
                      return (
                        <button
                          key={r.id}
                          onClick={() => setSelectedProfileId(r.id)}
                          style={{
                            padding: '0.48rem 1rem',
                            borderRadius: '999px',
                            border: active ? 'none' : '1.5px solid rgba(189,187,146,0.45)',
                            background: active ? (profiles[r.id]?.themeColor || roommateThemes[r.id]?.accentColor || accent) : 'var(--surface-container)',
                            color: active ? 'white' : 'var(--on-surface)',
                            fontFamily: 'var(--font-headline)',
                            fontWeight: 700,
                            fontSize: '0.84rem',
                            cursor: 'pointer',
                          }}
                        >
                          {r.name}
                        </button>
                      );
                    })}
                  </div>
                  <Link to={`/profile/${selectedProfileId}`} style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.84rem', color: accent }}>
                    View live page →
                  </Link>
                </div>

                <div style={{ background: 'var(--surface-container)', padding: '1.5rem', borderRadius: '0.85rem', border: '1px solid rgba(189,187,146,0.25)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
                    <div>
                      <label style={labelCss}>Room Vibe</label>
                      <input type="text" value={profileForm.roomVibe || ''} onChange={(e) => setProfileForm({ ...profileForm, roomVibe: e.target.value })} style={inputCss} />
                    </div>
                    <div>
                      <label style={labelCss}>MBTI</label>
                      <input type="text" value={profileForm.mbti || ''} onChange={(e) => setProfileForm({ ...profileForm, mbti: e.target.value })} style={inputCss} />
                    </div>
                    <div>
                      <label style={labelCss}>Love Language</label>
                      <input type="text" value={profileForm.loveLanguage || ''} onChange={(e) => setProfileForm({ ...profileForm, loveLanguage: e.target.value })} style={inputCss} />
                    </div>
                    <div>
                      <label style={labelCss}>Favourite Food</label>
                      <input type="text" value={profileForm.favoriteFood || ''} onChange={(e) => setProfileForm({ ...profileForm, favoriteFood: e.target.value })} style={inputCss} />
                    </div>
                    <div>
                      <label style={labelCss}>Theme / Book Cover Color</label>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <input type="color" value={profileForm.themeColor || '#815a5b'} onChange={(e) => setProfileForm({ ...profileForm, themeColor: e.target.value })} style={{ width: '3rem', height: '2.4rem', border: 'none', background: 'none', cursor: 'pointer' }} />
                        <input type="text" value={profileForm.themeColor || ''} onChange={(e) => setProfileForm({ ...profileForm, themeColor: e.target.value })} style={inputCss} />
                      </div>
                    </div>
                    <div>
                      <label style={labelCss}>Background Pattern</label>
                      <select value={profileForm.bgPattern || 'dots'} onChange={(e) => setProfileForm({ ...profileForm, bgPattern: e.target.value })} style={inputCss}>
                        {BG_PATTERN_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label style={labelCss}>Signature Quote</label>
                    <input type="text" value={profileForm.quote || ''} onChange={(e) => setProfileForm({ ...profileForm, quote: e.target.value })} style={inputCss} />
                  </div>
                  <div>
                    <label style={labelCss}>5-Year Dream</label>
                    <input type="text" value={profileForm.fiveYearDream || ''} onChange={(e) => setProfileForm({ ...profileForm, fiveYearDream: e.target.value })} style={inputCss} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
                    <div>
                      <label style={labelCss}>Now Playing / Fav Song</label>
                      <input type="text" value={profileForm.favSong || ''} onChange={(e) => setProfileForm({ ...profileForm, favSong: e.target.value })} style={inputCss} />
                    </div>
                    <div>
                      <label style={labelCss}>Spotify / Apple Music Link</label>
                      <input type="url" value={profileForm.spotifyLink || ''} onChange={(e) => setProfileForm({ ...profileForm, spotifyLink: e.target.value })} style={inputCss} />
                    </div>
                  </div>
                  <div>
                    <label style={labelCss}>Personality Stickers (comma-separated)</label>
                    <input type="text" value={profileForm.personalityChips || ''} onChange={(e) => setProfileForm({ ...profileForm, personalityChips: e.target.value })} style={inputCss} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
                    <div>
                      <label style={labelCss}>Red Flags (one per line)</label>
                      <textarea rows={3} value={profileForm.redFlags || ''} onChange={(e) => setProfileForm({ ...profileForm, redFlags: e.target.value })} style={{ ...inputCss, resize: 'vertical' }} />
                    </div>
                    <div>
                      <label style={labelCss}>Green Flags (one per line)</label>
                      <textarea rows={3} value={profileForm.greenFlags || ''} onChange={(e) => setProfileForm({ ...profileForm, greenFlags: e.target.value })} style={{ ...inputCss, resize: 'vertical' }} />
                    </div>
                  </div>
                  <div>
                    <label style={labelCss}>To-Do List (one per line)</label>
                    <textarea rows={3} value={profileForm.todoList || ''} onChange={(e) => setProfileForm({ ...profileForm, todoList: e.target.value })} style={{ ...inputCss, resize: 'vertical' }} />
                  </div>
                  <div>
                    <label style={labelCss}>Final Note</label>
                    <textarea rows={3} value={profileForm.finalNote || ''} onChange={(e) => setProfileForm({ ...profileForm, finalNote: e.target.value })} style={{ ...inputCss, resize: 'vertical' }} />
                  </div>

                  <button
                    onClick={saveProfileEdits}
                    disabled={saving}
                    style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.7rem 1.5rem', borderRadius: '999px', border: 'none', background: accent, color: 'white', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer' }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '1.05rem' }}>save</span>
                    {saving ? 'Saving...' : `Save ${selectedProfileId}'s Profile`}
                  </button>
                </div>
              </motion.div>
            )}

            {/* ── PROFILE NOTES TAB ── */}
            {activeTab === 'Profile Notes' && (
              <motion.div initial="hidden" animate="show" variants={fadeUp}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h2 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.15rem', color: 'var(--on-surface)' }}>
                    Book Notes ({filteredNotes.length}/{profileNotes.length})
                  </h2>
                  <select value={noteFilter} onChange={(e) => setNoteFilter(e.target.value)} style={{ ...inputCss, width: 'auto', padding: '0.35rem 0.7rem', borderRadius: '999px', fontSize: '0.8rem' }}>
                    <option value="all">All books</option>
                    {roommates.map((r) => <option key={r.id} value={r.id}>{r.name}&apos;s book</option>)}
                  </select>
                </div>

                {filteredNotes.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--outline)', fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.45rem' }}>
                    No notes yet.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {filteredNotes.map((note) => (
                      <div key={note.id} style={{ background: 'var(--surface-container)', padding: '0.95rem 1.05rem', borderRadius: '0.7rem', border: '1px solid rgba(189,187,146,0.22)', display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.25rem', flexWrap: 'wrap' }}>
                            <span style={{ padding: '0.15rem 0.55rem', borderRadius: '999px', background: 'rgba(189,187,146,0.28)', fontFamily: 'var(--font-label)', fontSize: '0.72rem', fontWeight: 700, color: 'var(--on-surface)' }}>
                              {note.roommateId}&apos;s book
                            </span>
                            <span style={{ fontFamily: 'var(--font-label)', fontSize: '0.74rem', color: 'var(--on-surface-variant)' }}>
                              by {note.author}
                            </span>
                          </div>
                          <p style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: '1.25rem', color: 'var(--on-surface)', lineHeight: 1.4, whiteSpace: 'pre-wrap' }}>
                            {note.text}
                          </p>
                        </div>
                        <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                          <button onClick={() => { setEditNote(note); setNoteEditText(note.text || ''); }} title="Edit note" style={{ width: '2.1rem', height: '2.1rem', borderRadius: '0.45rem', border: '1.5px solid rgba(189,187,146,0.4)', background: 'var(--background)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <span className="material-symbols-outlined" style={{ fontSize: '1rem', color: accent }}>edit</span>
                          </button>
                          <button onClick={() => handleDeleteNote(note.id)} title="Delete note" style={{ width: '2.1rem', height: '2.1rem', borderRadius: '0.45rem', border: '1.5px solid rgba(190,45,6,0.28)', background: 'rgba(190,45,6,0.06)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <span className="material-symbols-outlined" style={{ fontSize: '1rem', color: '#be2d06' }}>delete</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* ── USERS TAB ── */}
            {activeTab === 'Users' && (
              <motion.div initial="hidden" animate="show" variants={fadeUp}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.65rem' }}>
                  <h2 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.15rem', color: 'var(--on-surface)', margin: 0 }}>
                    User Accounts ({users.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setNewUserForm({ nickname: '', displayNickname: '', role: 'user' });
                      setCreatedUserCmd('');
                      setShowAddUser(true);
                    }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.48rem 1rem', borderRadius: '999px', border: 'none', background: accent, color: 'white', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>person_add</span>
                    Add New User
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {users.map((user) => (
                    <div key={user.id} style={{ background: 'var(--surface-container)', padding: '1rem 1.25rem', borderRadius: '0.75rem', border: '1px solid rgba(189,187,146,0.22)', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <div style={{ flex: 1, minWidth: '180px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.95rem', color: 'var(--on-surface)' }}>
                            {user.displayNickname || user.nickname}
                          </p>
                          <span style={{ padding: '0.15rem 0.55rem', borderRadius: '999px', background: user.role === 'admin' ? accent : 'rgba(189,187,146,0.32)', color: user.role === 'admin' ? 'white' : 'var(--on-surface)', fontFamily: 'var(--font-label)', fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase' }}>
                            {user.role || 'user'}
                          </span>
                        </div>
                        <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.75rem', color: 'var(--on-surface-variant)' }}>
                          login: {user.nickname} · created: {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'unknown'}
                        </p>
                      </div>
                      <div style={{ display: 'flex', gap: '0.45rem' }}>
                        <button
                          onClick={() => { setEditUser(user); setUserForm({ displayNickname: user.displayNickname || user.nickname, role: user.role || 'user' }); }}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.45rem 0.85rem', border: '1.5px solid rgba(189,187,146,0.45)', borderRadius: '999px', background: 'var(--background)', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.78rem', color: 'var(--on-surface)', cursor: 'pointer' }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: '0.95rem' }}>edit</span>
                          Edit
                        </button>
                        <button
                          onClick={() => setPinTarget(user)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.45rem 0.85rem', border: '1.5px solid rgba(189,187,146,0.45)', borderRadius: '999px', background: 'var(--background)', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.78rem', color: 'var(--on-surface)', cursor: 'pointer' }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: '0.95rem' }}>lock_reset</span>
                          PIN
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* ── BANNER TAB ── */}
            {activeTab === 'Banner' && (
              <motion.div initial="hidden" animate="show" variants={fadeUp}>
                <h2 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.15rem', color: 'var(--on-surface)', marginBottom: '0.4rem' }}>
                  Site Banner
                </h2>
                <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.85rem', color: 'var(--on-surface-variant)', marginBottom: '1.25rem' }}>
                  Post a message visible to signed-in roommates at the top of the site. Leave blank to hide.
                </p>

                {bannerText && (
                  <div style={{ padding: '0.75rem 1rem', background: 'rgba(129,90,91,0.1)', border: '1.5px solid rgba(129,90,91,0.3)', borderRadius: '0.5rem', marginBottom: '1rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <span className="material-symbols-outlined" style={{ fontSize: '1rem', color: accent, fontVariationSettings: "'FILL' 1" }}>campaign</span>
                    <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.88rem', color: accent }}><strong>Live banner:</strong> {bannerText}</p>
                  </div>
                )}

                <textarea value={bannerInput} onChange={(e) => setBannerInput(e.target.value)} placeholder="Write an announcement..." rows={3} style={{ ...inputCss, resize: 'vertical', marginBottom: '1rem' }} />
                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  <button onClick={saveBanner} disabled={saving} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.65rem 1.25rem', background: accent, color: 'white', border: 'none', borderRadius: '999px', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer' }}>
                    <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>save</span>
                    {saving ? 'Saving...' : 'Save Banner'}
                  </button>
                  {bannerText && (
                    <button onClick={clearBanner} disabled={saving} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.65rem 1.25rem', background: 'transparent', color: '#be2d06', border: '1.5px solid rgba(190,45,6,0.28)', borderRadius: '999px', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer' }}>
                      <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>close</span>
                      Clear Banner
                    </button>
                  )}
                </div>

                {/* Book Writing Font (Admin-only global style) */}
                <div style={{ marginTop: '2.25rem', paddingTop: '1.75rem', borderTop: '1px solid rgba(189,187,146,0.35)' }}>
                  <h2 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.15rem', color: 'var(--on-surface)', marginBottom: '0.35rem' }}>
                    Memory Book Writing Font
                  </h2>
                  <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.85rem', color: 'var(--on-surface-variant)', marginBottom: '1.1rem' }}>
                    Admin-only control across every roommate&apos;s Memory Book. Custom font file uploads are disabled so the layout stays clean.
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: '0.75rem' }}>
                    {BOOK_FONT_OPTIONS.map((f) => {
                      const active = bookFont === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          disabled={saving}
                          onClick={() => handleSelectBookFont(f.id)}
                          style={{
                            textAlign: 'left',
                            padding: '0.9rem 1rem',
                            borderRadius: '0.75rem',
                            border: `2px solid ${active ? accent : 'rgba(189,187,146,0.38)'}`,
                            background: active ? `${accent}14` : 'var(--surface-container)',
                            cursor: saving ? 'not-allowed' : 'pointer',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                            <span style={{ fontFamily: 'var(--font-label)', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.07em', color: active ? accent : 'var(--on-surface-variant)' }}>
                              {f.label}
                            </span>
                            {active && (
                              <span className="material-symbols-outlined" style={{ fontSize: '1rem', color: accent, fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                            )}
                          </div>
                          <p style={{ fontFamily: f.css, fontSize: '1.35rem', color: 'var(--on-surface)', margin: 0, lineHeight: 1.25 }}>
                            add a memory
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}

            {/* ── SETTINGS TAB ── */}
            {activeTab === 'Settings' && (
              <motion.div
                initial="hidden"
                animate="show"
                variants={fadeUp}
                style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', width: '100%', maxWidth: '48rem', margin: '0 auto' }}
              >
                <div style={{ textAlign: 'center', marginBottom: '0.25rem' }}>
                  <h2 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.3rem', color: 'var(--on-surface)', margin: 0 }}>
                    Admin Settings
                  </h2>
                  <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.84rem', color: 'var(--on-surface-variant)', margin: '0.25rem 0 0' }}>
                    Manage your login PIN, confirmation prompts, and local Memory Book defaults.
                  </p>
                </div>

                {/* Account / PIN */}
                <div style={{ background: 'var(--surface-container)', padding: '1.35rem 1.5rem', borderRadius: '0.9rem', border: '1px solid rgba(189,187,146,0.28)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flex: '1 1 220px', minWidth: 0 }}>
                    <div style={{ width: '2.5rem', height: '2.5rem', borderRadius: '0.65rem', background: `${accent}18`, color: accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <span className="material-symbols-outlined" style={{ fontSize: '1.25rem' }}>lock_reset</span>
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.98rem', color: 'var(--on-surface)', margin: 0 }}>
                        Password / PIN
                      </p>
                      <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.8rem', color: 'var(--on-surface-variant)', margin: '0.2rem 0 0', lineHeight: 1.4 }}>
                        Update your <strong>{currentUser?.nickname}</strong> login PIN securely via Firebase Auth.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowChangePin(true)}
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', minWidth: '10rem', padding: '0.58rem 1.15rem', borderRadius: '999px', border: 'none', background: accent, color: 'white', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer', flexShrink: 0 }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>lock_reset</span>
                    Change My PIN
                  </button>
                </div>

                {/* Confirmation Dialogs */}
                <div style={{ background: 'var(--surface-container)', padding: '1.35rem 1.5rem', borderRadius: '0.9rem', border: '1px solid rgba(189,187,146,0.28)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flex: '1 1 220px', minWidth: 0 }}>
                      <div style={{ width: '2.5rem', height: '2.5rem', borderRadius: '0.65rem', background: skipDeletePref ? 'rgba(190,45,6,0.1)' : `${accent}18`, color: skipDeletePref ? '#be2d06' : accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <span className="material-symbols-outlined" style={{ fontSize: '1.25rem' }}>delete</span>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.98rem', color: 'var(--on-surface)', margin: 0 }}>
                          Delete Confirmation Dialog
                        </p>
                        <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.8rem', color: 'var(--on-surface-variant)', margin: '0.2rem 0 0', lineHeight: 1.4 }}>
                          {skipDeletePref
                            ? 'Skipped — clicking Delete removes memories and notes immediately on this device.'
                            : 'Active — asks to confirm before deleting memories or notes.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleSkipDelete}
                      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '10rem', padding: '0.54rem 1.1rem', borderRadius: '999px', border: `1.5px solid ${skipDeletePref ? accent : 'rgba(189,187,146,0.55)'}`, background: skipDeletePref ? `${accent}18` : 'var(--background)', color: skipDeletePref ? accent : 'var(--on-surface)', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', flexShrink: 0 }}
                    >
                      {skipDeletePref ? 'Ask Again' : 'Skip Prompt'}
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', paddingTop: '0.95rem', borderTop: '1px dashed rgba(189,187,146,0.45)' }}>
                    <span style={{ fontFamily: 'var(--font-label)', fontSize: '0.8rem', color: 'var(--on-surface-variant)', flex: '1 1 220px', lineHeight: 1.4 }}>
                      Restore every dismissed dialog and prompt on this device.
                    </span>
                    <button
                      type="button"
                      onClick={handleResetAllDialogs}
                      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', minWidth: '10rem', padding: '0.52rem 1.05rem', borderRadius: '999px', border: '1.5px solid rgba(189,187,146,0.55)', background: 'var(--background)', color: 'var(--on-surface)', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', flexShrink: 0 }}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '0.95rem' }}>refresh</span>
                      Reset All Dialogs
                    </button>
                  </div>
                </div>

                {/* Book Page Ruling */}
                <div style={{ background: 'var(--surface-container)', padding: '1.35rem 1.5rem', borderRadius: '0.9rem', border: '1px solid rgba(189,187,146,0.28)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flex: '1 1 220px', minWidth: 0 }}>
                    <div style={{ width: '2.5rem', height: '2.5rem', borderRadius: '0.65rem', background: `${accent}18`, color: accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <span className="material-symbols-outlined" style={{ fontSize: '1.25rem' }}>menu_book</span>
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <p style={{ fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.98rem', color: 'var(--on-surface)', margin: 0 }}>
                        Book Page Ruling
                      </p>
                      <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.8rem', color: 'var(--on-surface-variant)', margin: '0.2rem 0 0', lineHeight: 1.4 }}>
                        Saved on this device: <strong>{bookRulePref}</strong>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => { resetBookRule(); setBookRulePref('dots'); showToast('Book ruling reset to dots'); }}
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '10rem', padding: '0.52rem 1.05rem', borderRadius: '999px', border: '1.5px solid rgba(189,187,146,0.55)', background: 'var(--background)', color: 'var(--on-surface)', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', flexShrink: 0 }}
                  >
                    Reset to dots
                  </button>
                </div>
              </motion.div>
            )}
          </>
        )}
      </div>

      {/* ── MODALS ── */}
      <AnimatePresence>
        {editMem && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={(e) => { if (e.target === e.currentTarget) setEditMem(null); }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
            <motion.div initial={{ scale: 0.92 }} animate={{ scale: 1 }} exit={{ scale: 0.92 }} style={{ background: 'var(--surface-container)', padding: '1.75rem', borderRadius: '1rem', width: '100%', maxWidth: '28rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.15rem', margin: 0 }}>Edit Memory</h3>
              <div>
                <label style={labelCss}>Caption / Title (optional)</label>
                <input type="text" value={memForm.caption} onChange={(e) => setMemForm({ ...memForm, caption: e.target.value })} style={inputCss} />
              </div>
              {editMem.type === 'text' && (
                <div>
                  <label style={labelCss}>Note Text</label>
                  <textarea rows={4} value={memForm.text} onChange={(e) => setMemForm({ ...memForm, text: e.target.value })} style={{ ...inputCss, resize: 'vertical' }} />
                </div>
              )}
              <div>
                <label style={labelCss}>Date Taken</label>
                <input type="date" value={memForm.takenAt} max={toYmd(new Date())} onChange={(e) => setMemForm({ ...memForm, takenAt: e.target.value })} style={inputCss} />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'var(--font-label)', fontSize: '0.85rem' }}>
                <input type="checkbox" checked={memForm.visible} onChange={(e) => setMemForm({ ...memForm, visible: e.target.checked })} />
                Visible on books &amp; Room Wall
              </label>
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button onClick={() => setEditMem(null)} style={{ flex: 1, padding: '0.65rem', border: '1.5px solid rgba(189,187,146,0.4)', borderRadius: '999px', background: 'transparent', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                <button onClick={saveMemoryEdit} disabled={saving} style={{ flex: 1, padding: '0.65rem', border: 'none', borderRadius: '999px', background: accent, color: 'white', fontWeight: 700, cursor: 'pointer' }}>{saving ? 'Saving...' : 'Save'}</button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {editNote && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={(e) => { if (e.target === e.currentTarget) setEditNote(null); }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
            <motion.div initial={{ scale: 0.92 }} animate={{ scale: 1 }} exit={{ scale: 0.92 }} style={{ background: 'var(--surface-container)', padding: '1.75rem', borderRadius: '1rem', width: '100%', maxWidth: '28rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.15rem', margin: 0 }}>Edit Book Note</h3>
              <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.78rem', color: 'var(--on-surface-variant)', margin: 0 }}>
                By <strong>{editNote.author}</strong> in <strong>{editNote.roommateId}&apos;s book</strong>
              </p>
              <textarea rows={4} value={noteEditText} onChange={(e) => setNoteEditText(e.target.value)} style={{ ...inputCss, resize: 'vertical' }} />
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button onClick={() => setEditNote(null)} style={{ flex: 1, padding: '0.65rem', border: '1.5px solid rgba(189,187,146,0.4)', borderRadius: '999px', background: 'transparent', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                <button onClick={saveNoteEdit} disabled={saving || !noteEditText.trim()} style={{ flex: 1, padding: '0.65rem', border: 'none', borderRadius: '999px', background: accent, color: 'white', fontWeight: 700, cursor: 'pointer' }}>{saving ? 'Saving...' : 'Save Note'}</button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {editUser && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={(e) => { if (e.target === e.currentTarget) setEditUser(null); }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
            <motion.div initial={{ scale: 0.92 }} animate={{ scale: 1 }} exit={{ scale: 0.92 }} style={{ background: 'var(--surface-container)', padding: '1.75rem', borderRadius: '1rem', width: '100%', maxWidth: '24rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.15rem', margin: 0 }}>Edit Account ({editUser.nickname})</h3>
              <div>
                <label style={labelCss}>Display Name</label>
                <input type="text" value={userForm.displayNickname} onChange={(e) => setUserForm({ ...userForm, displayNickname: e.target.value })} style={inputCss} />
              </div>
              <div>
                <label style={labelCss}>Role</label>
                <select value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })} style={inputCss}>
                  <option value="user">user</option>
                  <option value="admin">admin</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button onClick={() => setEditUser(null)} style={{ flex: 1, padding: '0.65rem', border: '1.5px solid rgba(189,187,146,0.4)', borderRadius: '999px', background: 'transparent', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                <button onClick={saveUserEdit} disabled={saving} style={{ flex: 1, padding: '0.65rem', border: 'none', borderRadius: '999px', background: accent, color: 'white', fontWeight: 700, cursor: 'pointer' }}>{saving ? 'Saving...' : 'Save'}</button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {deleteTarget && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={(e) => { if (e.target === e.currentTarget) setDeleteTarget(null); }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.48)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
            <motion.div initial={{ scale: 0.92 }} animate={{ scale: 1 }} exit={{ scale: 0.92 }} style={{ background: 'var(--surface-container-lowest)', padding: '1.6rem', borderRadius: '1rem', width: '100%', maxWidth: '25rem', boxShadow: '0 24px 60px rgba(0,0,0,0.28)', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <span className="material-symbols-outlined" style={{ color: '#be2d06', fontSize: '1.4rem' }}>delete</span>
                <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.12rem', margin: 0, color: 'var(--on-surface)' }}>
                  Delete {deleteTarget.kind === 'memory' ? 'Memory' : 'Note'}?
                </h3>
              </div>
              <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.88rem', color: 'var(--on-surface-variant)', lineHeight: 1.45, margin: 0 }}>
                Are you sure you want to permanently remove <strong>&ldquo;{deleteTarget.label}&rdquo;</strong>?
              </p>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'var(--font-label)', fontSize: '0.82rem', color: 'var(--on-surface-variant)', cursor: 'pointer', userSelect: 'none' }}>
                <input
                  type="checkbox"
                  checked={dontAskDelete}
                  onChange={(e) => setDontAskDelete(e.target.checked)}
                />
                Don&apos;t ask me again on this device (reset anytime in Settings)
              </label>
              <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.25rem' }}>
                <button type="button" onClick={() => setDeleteTarget(null)} style={{ flex: 1, padding: '0.65rem', border: '1.5px solid rgba(189,187,146,0.45)', borderRadius: '999px', background: 'transparent', fontFamily: 'var(--font-headline)', fontWeight: 700, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="button" onClick={confirmDeleteAction} style={{ flex: 1.15, padding: '0.65rem', border: 'none', borderRadius: '999px', background: '#be2d06', color: 'white', fontFamily: 'var(--font-headline)', fontWeight: 700, cursor: 'pointer' }}>
                  Confirm Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {showAddUser && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={(e) => { if (e.target === e.currentTarget) setShowAddUser(false); }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.48)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
            <motion.div initial={{ scale: 0.92 }} animate={{ scale: 1 }} exit={{ scale: 0.92 }} style={{ background: 'var(--surface-container-lowest)', padding: '1.75rem', borderRadius: '1rem', width: '100%', maxWidth: '26rem', boxShadow: '0 24px 60px rgba(0,0,0,0.28)', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.15rem', margin: 0 }}>
                {createdUserCmd ? 'User Added to Firestore!' : 'Add New User'}
              </h3>
              {createdUserCmd ? (
                <>
                  <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.86rem', color: 'var(--on-surface-variant)', lineHeight: 1.5, margin: 0 }}>
                    The account record is saved in Firestore. To create their <strong>Firebase Auth login &amp; PIN</strong> (keeping your Admin session safe and on the free plan), run this command locally and enter their PIN when prompted:
                  </p>
                  <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', background: 'var(--surface-container)', padding: '0.65rem 0.75rem', borderRadius: '0.55rem' }}>
                    <code style={{ flex: 1, fontSize: '0.78rem', wordBreak: 'break-all', color: 'var(--on-surface)' }}>{createdUserCmd}</code>
                    <button
                      type="button"
                      title="Copy command"
                      onClick={() => { navigator.clipboard?.writeText(createdUserCmd); showToast('Command copied'); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: accent, display: 'flex', padding: '0.15rem' }}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>content_copy</span>
                    </button>
                  </div>
                  <button type="button" onClick={() => setShowAddUser(false)} style={{ width: '100%', padding: '0.68rem', border: 'none', borderRadius: '999px', background: accent, color: 'white', fontFamily: 'var(--font-headline)', fontWeight: 700, cursor: 'pointer' }}>
                    Done
                  </button>
                </>
              ) : (
                <>
                  <div>
                    <label style={labelCss}>Login Nickname (lowercase, no spaces)</label>
                    <input type="text" placeholder="e.g. grace" value={newUserForm.nickname} onChange={(e) => setNewUserForm({ ...newUserForm, nickname: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') })} style={inputCss} />
                  </div>
                  <div>
                    <label style={labelCss}>Display Name</label>
                    <input type="text" placeholder="e.g. Grace" value={newUserForm.displayNickname} onChange={(e) => setNewUserForm({ ...newUserForm, displayNickname: e.target.value })} style={inputCss} />
                  </div>
                  <div>
                    <label style={labelCss}>Role</label>
                    <select value={newUserForm.role} onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value })} style={inputCss}>
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </select>
                  </div>
                  <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.76rem', color: 'var(--on-surface-variant)', margin: 0, lineHeight: 1.45 }}>
                    Creates the user record in Firestore immediately and gives you a one-line command to set their hashed PIN in Firebase Auth.
                  </p>
                  <div style={{ display: 'flex', gap: '0.6rem' }}>
                    <button type="button" onClick={() => setShowAddUser(false)} style={{ flex: 1, padding: '0.65rem', border: '1.5px solid rgba(189,187,146,0.45)', borderRadius: '999px', background: 'transparent', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                    <button type="button" onClick={handleCreateUser} disabled={saving} style={{ flex: 1.2, padding: '0.65rem', border: 'none', borderRadius: '999px', background: accent, color: 'white', fontWeight: 700, cursor: 'pointer' }}>
                      {saving ? 'Adding...' : 'Add User'}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}

        {showChangePin && (
          <ChangePinModal
            nickname={currentUser?.nickname}
            onClose={() => setShowChangePin(false)}
          />
        )}

        {pinTarget && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={(e) => { if (e.target === e.currentTarget) setPinTarget(null); }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
            <motion.div initial={{ scale: 0.92 }} animate={{ scale: 1 }} exit={{ scale: 0.92 }} style={{ background: 'var(--surface-container)', padding: '2rem', borderRadius: '1rem', width: '100%', maxWidth: '26rem' }}>
              <h3 style={{ fontFamily: 'var(--font-headline)', fontWeight: 800, fontSize: '1.15rem', marginBottom: '0.5rem' }}>Reset PIN via Firebase Auth</h3>
              <p style={{ fontFamily: 'var(--font-label)', fontSize: '0.84rem', color: 'var(--on-surface-variant)', lineHeight: 1.5, marginBottom: '1rem' }}>
                For security, PINs are hashed inside <strong>Firebase Authentication</strong>. To reset <strong>{pinTarget.displayNickname}</strong>&apos;s PIN, run <code>node seed-users.mjs</code> locally and enter the new PIN when prompted (leave others blank to keep them unchanged).
              </p>
              <button onClick={() => setPinTarget(null)} style={{ width: '100%', padding: '0.65rem', border: 'none', borderRadius: '999px', background: accent, color: 'white', fontWeight: 700, cursor: 'pointer' }}>Got it</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} style={{ position: 'fixed', bottom: '1.5rem', left: '50%', transform: 'translateX(-50%)', padding: '0.75rem 1.5rem', background: toast.type === 'error' ? '#be2d06' : '#3c6d5e', color: 'white', borderRadius: '999px', fontFamily: 'var(--font-headline)', fontWeight: 700, fontSize: '0.86rem', boxShadow: '0 8px 24px rgba(0,0,0,0.2)', zIndex: 10000, whiteSpace: 'nowrap' }}>
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
