/**
 * ============================================================================
 * YOUTUBE X — PERSISTENT STORAGE & GAMIFICATION STORE (js/storage.js)
 * ============================================================================
 * Manages:
 *   - LocalStorage state hydration & safe writes
 *   - IndexedDB storage for local Creator Studio video files
 *   - Gamification XP, User Levels, Badges & Learning Streaks
 * ============================================================================
 */

window.YTX_STORAGE = (() => {
  'use strict';

  const STORAGE_KEY = 'ytx_beyond_watching_v1';
  const IDB_NAME = 'ytx_media_db';
  const IDB_STORE = 'studio_videos';

  const BADGE_DEFS = [
    { id: 'first-lesson', title: 'First Milestone', desc: 'Completed your first Learning Hub lesson', icon: 'award' },
    { id: 'quiz-ace', title: 'Quiz Ace', desc: 'Scored 100% on a video or course quiz', icon: 'check-circle-2' },
    { id: 'note-taker', title: 'Active Scholar', desc: 'Saved 3+ timestamped smart notes', icon: 'notebook-pen' },
    { id: 'focus-sprint', title: 'Deep Focus', desc: 'Completed a Pomodoro Focus sprint', icon: 'target' },
    { id: 'creator-local', title: 'Local Creator', desc: 'Published a local video in Creator Studio', icon: 'clapperboard' }
  ];

  function createDefaultState() {
    const today = new Date().toISOString().slice(0, 10);
    return {
      theme: 'midnight-oled',
      sidebarCollapsed: false,
      gridDensity: 'comfortable', // 'comfortable' | 'compact'
      profile: {
        username: 'Alex Rivera',
        avatarText: 'AR',
        preferredCategories: ['Science & Space', 'Programming & Education', 'Cinematic Films'],
        notificationsEnabled: true
      },
      history: [
        { videoId: 'ytx-nasa-iss', watchedAt: Date.now() - 3600000, progressSec: 42 },
        { videoId: 'ytx-blender-bbb', watchedAt: Date.now() - 7200000, progressSec: 120 }
      ],
      watchLater: ['ytx-nasa-jwst', 'ytx-wiki-italy'],
      likedVideos: ['ytx-nasa-iss'],
      dislikedVideos: [],
      subscriptions: ['ch-nasa', 'ch-blender', 'ch-mit'],
      notInterested: [],
      playlists: [
        { id: 'pl-space', name: 'Deep Space Cinema', videoIds: ['ytx-nasa-iss', 'ytx-nasa-jwst', 'ytx-nasa-smbh'] },
        { id: 'pl-study', name: 'CS & Math Revision', videoIds: ['ytx-wiki-fourier', 'ytx-prog-1'] }
      ],
      collections: [
        { id: 'col-inspo', name: 'Visual Inspiration', videoIds: ['ytx-wiki-italy', 'ytx-wiki-aurora', 'ytx-blender-sintel'] }
      ],
      queue: ['ytx-nasa-jwst', 'ytx-wiki-fourier', 'ytx-blender-sintel'],
      autoplay: true,
      notes: {
        'ytx-nasa-iss': [
          { id: 'n-init-1', timeSec: 18, color: '#38bdf8', text: 'Orbital sunrise illuminates thin atmospheric limb layer.', updatedAt: Date.now() - 1800000 }
        ],
        'ytx-wiki-fourier': [
          { id: 'n-init-2', timeSec: 45, color: '#ff1f3d', text: 'Rotating phasors sum complex exponentials to trace closed curves.', updatedAt: Date.now() - 1200000 }
        ]
      },
      bookmarks: [
        { id: 'bm-1', videoId: 'ytx-nasa-iss', videoTitle: 'Earth Views from the International Space Station', timeSec: 25, label: 'Orbital Horizon Pass', savedAt: Date.now() - 3000000 },
        { id: 'bm-2', videoId: 'ytx-blender-bbb', videoTitle: 'Big Buck Bunny (Blender Open Movie)', timeSec: 94, label: 'Meadow Lighting Scene', savedAt: Date.now() - 2000000 }
      ],
      comments: {},
      shortLikes: ['sh-01'],
      shortSaved: [],
      shortComments: {},
      searchHistory: ['NASA Webb', 'Fourier Series', 'Blender Open Movie'],
      notifications: [
        { id: 'nf-1', title: 'NASA Media: Earth Views from ISS ready in HD', videoId: 'ytx-nasa-iss', time: '2h ago', read: false },
        { id: 'nf-2', title: 'Blender Studio: Sintel Open Movie featured today', videoId: 'ytx-blender-sintel', time: '6h ago', read: false },
        { id: 'nf-3', title: 'Learning Hub: Maintain your 3-day study streak!', videoId: 'ytx-wiki-fourier', time: '1d ago', read: false }
      ],
      focus: {
        active: false,
        mode: 'focus',
        focusMinutes: 25,
        breakMinutes: 5,
        remainingSec: 25 * 60,
        running: false,
        sessionsCompleted: 1,
        goals: [
          { id: 'fg-1', text: 'Watch Complex Fourier Series visualization', done: true },
          { id: 'fg-2', text: 'Complete 1 Learning Hub quiz', done: false }
        ]
      },
      learning: {
        completedLessons: ['l-sci-1'],
        quizScores: {},
        streakDays: 3,
        lastActiveDate: today,
        dailyGoalLessons: 2,
        xp: 140,
        badges: ['first-lesson']
      },
      wellbeing: {
        dailyGoalMinutes: 60,
        includeDemoBaseline: true,
        breakIntervalMinutes: 25,
        liveTotalSeconds: 0,
        liveEducationalSeconds: 0,
        liveEntertainmentSeconds: 0,
        liveCompletedIds: [],
        liveCategorySeconds: {},
        liveWeeklySeconds: [0, 0, 0, 0, 0, 0, 0],
        lastBreakPromptAtSec: 0
      },
      studioMeta: []
    };
  }

  function loadState() {
    const base = createDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      return {
        ...base,
        ...parsed,
        profile: { ...base.profile, ...(parsed.profile || {}) },
        focus: { ...base.focus, ...(parsed.focus || {}) },
        learning: { ...base.learning, ...(parsed.learning || {}) },
        wellbeing: { ...base.wellbeing, ...(parsed.wellbeing || {}) }
      };
    } catch {
      return base;
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }

  function resetAllState() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    if ('indexedDB' in window) {
      try { indexedDB.deleteDatabase(IDB_NAME); } catch {}
    }
    const fresh = createDefaultState();
    saveState(fresh);
    return fresh;
  }

  function awardXP(state, amount, badgeId = '') {
    state.learning.xp = (state.learning.xp || 0) + amount;
    const unlockedNew = [];
    if (badgeId && !state.learning.badges.includes(badgeId)) {
      state.learning.badges.push(badgeId);
      const def = BADGE_DEFS.find((b) => b.id === badgeId);
      if (def) unlockedNew.push(def);
    }
    saveState(state);
    return unlockedNew;
  }

  function getLevelInfo(xp) {
    const level = Math.floor((xp || 0) / 150) + 1;
    const currentInLevel = (xp || 0) % 150;
    const pct = Math.round((currentInLevel / 150) * 100);
    return { level, currentInLevel, needed: 150, pct };
  }

  /* IndexedDB Helpers for Local Creator Studio Videos */
  function openDb() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('IndexedDB is not supported in this browser.'));
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveVideoBlob(id, blob) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getVideoBlob(id) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function deleteVideoBlob(id) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function estimateStorage() {
    if (navigator.storage && navigator.storage.estimate) {
      try {
        const est = await navigator.storage.estimate();
        return {
          usageMB: Math.round((est.usage || 0) / (1024 * 1024)),
          quotaMB: Math.round((est.quota || 0) / (1024 * 1024))
        };
      } catch {}
    }
    return null;
  }

  return {
    BADGE_DEFS,
    createDefaultState,
    loadState,
    saveState,
    resetAllState,
    awardXP,
    getLevelInfo,
    saveVideoBlob,
    getVideoBlob,
    deleteVideoBlob,
    estimateStorage
  };
})();
