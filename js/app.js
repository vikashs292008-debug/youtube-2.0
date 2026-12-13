/**
 * ============================================================================
 * YOUTUBE X — MAIN APPLICATION CONTROLLER & ROUTER (js/app.js)
 * ============================================================================
 * Orchestrates:
 *   - Theme switching (4 CSS-variable themes)
 *   - Sidebar, Mobile Drawer, Command Palette (Ctrl+K / Cmd+K)
 *   - Debounced Search, Voice Search, Notifications & Profile Menu
 *   - Home Cinema Hero + Muted Preview + Grid Density + Hover Previews
 *   - Library Pages (History, Watch Later, Liked, Playlists & Collections)
 *   - Watch View, Comments & Replies, Floating Mini Player handoff
 *   - GSAP & Three.js lightweight progressive animations
 * ============================================================================
 */

(() => {
  'use strict';

  const STORAGE = window.YTX_STORAGE;
  const DATA = window.YTX_DATA;
  const PLAYER = window.YTX_PLAYER;
  const FEATURES = window.YTX_FEATURES;

  let state = STORAGE.loadState();

  const runtime = {
    route: 'home',
    watchVideoId: 'ytx-nasa-iss',
    watchTab: 'assistant',
    homeCategory: 'All',
    selectedMood: 'curious',
    dualIds: { a: 'ytx-nasa-iss', b: 'ytx-wiki-fourier' },
    searchQuery: '',
    searchCategory: 'All',
    searchDuration: 'any',
    searchSort: 'relevance',
    activeHoverVideo: null,
    cleanupView: null,
    heroThreeCleanup: null,
    pomodoroTimer: null,
    objectUrls: []
  };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toast(msg, type = 'info') {
    const root = $('#toast-container');
    if (!root) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  /* --------------------------------------------------------------------------
   * Data Accessors (Verified Catalog + Local Studio Uploads)
   * -------------------------------------------------------------------------- */
  function getAllVideos({ includePrivateStudio = false } = {}) {
    const studioList = (state.studioMeta || [])
      .filter((s) => includePrivateStudio || s.visibility !== 'private')
      .map((s) => ({
        id: s.id,
        title: s.title,
        channelId: 'ch-creator',
        category: s.category,
        isEducational: ['Programming & Education', 'Science & Space', 'Technology'].includes(s.category),
        isTrending: false,
        durationSec: s.durationSec || 60,
        durationText: s.durationText || PLAYER.formatTime(s.durationSec || 60),
        resolutionLabel: 'Local File',
        viewsText: 'Local studio upload',
        viewsNum: 1,
        uploadDateText: 'Stored in IndexedDB',
        uploadDaysAgo: 0,
        thumbnail: s.thumbnailDataUrl || 'assets/thumbnails/nasa_apollo11.jpg',
        videoUrl: '',
        sourceType: 'indexeddb-local',
        attribution: `Local upload by ${state.profile.username}`,
        tags: s.tags || [s.category.toLowerCase()],
        description: s.description || 'Local video stored in browser IndexedDB.',
        chapters: [{ time: 0, label: 'Start' }],
        transcript: [],
        assistant: {
          summary: s.description || s.title,
          keyPoints: ['Stored locally in IndexedDB with zero remote server upload.'],
          terms: [],
          qaPairs: [],
          quiz: [],
          flashcards: []
        },
        isStudioUpload: true
      }));
    return [...studioList, ...DATA.VIDEOS];
  }

  function getVisibleVideos() {
    return getAllVideos().filter((v) => {
      if (state.notInterested.includes(v.id)) return false;
      if (state.focus.active && !v.isEducational) return false;
      return true;
    });
  }

  function getVideoById(id) {
    return getAllVideos({ includePrivateStudio: true }).find((v) => v.id === id) || null;
  }

  function getChannel(cid) {
    if (cid === 'ch-creator') {
      return {
        id: 'ch-creator',
        name: state.profile.username,
        avatar: 'assets/avatars/ch_creator.svg',
        subscribersText: 'Local Studio',
        verified: true
      };
    }
    return DATA.CHANNELS[cid] || DATA.CHANNELS['ch-nasa'];
  }

  function findFirstLocalVideo() {
    return DATA.VIDEOS.find((v) => v.isLocalOffline) || DATA.VIDEOS[0];
  }

  /* --------------------------------------------------------------------------
   * Theme, Density, Focus Mode & Pomodoro Helpers
   * -------------------------------------------------------------------------- */
  const THEMES = [
    { id: 'midnight-oled', name: 'Midnight OLED', dot: '#030305' },
    { id: 'classic-light', name: 'Classic Light', dot: '#f5f6fa' },
    { id: 'cinematic-crimson', name: 'Cinematic Crimson', dot: '#ff2e4c' },
    { id: 'arctic-blue', name: 'Arctic Blue', dot: '#38bdf8' }
  ];

  function applyTheme(themeId) {
    const valid = THEMES.some((t) => t.id === themeId) ? themeId : 'midnight-oled';
    state.theme = valid;
    document.documentElement.setAttribute('data-theme', valid);
    STORAGE.saveState(state);
  }

  function applyGridDensity(density) {
    state.gridDensity = density === 'compact' ? 'compact' : 'comfortable';
    document.body.classList.toggle('grid-compact', state.gridDensity === 'compact');
    STORAGE.saveState(state);
  }

  function applySidebarState() {
    if (window.innerWidth > 1024) {
      document.body.classList.toggle('sidebar-collapsed', !!state.sidebarCollapsed);
      document.body.classList.remove('mobile-sidebar-open');
      $('#sidebar-backdrop')?.classList.add('hidden');
    }
  }

  function toggleSidebar() {
    if (window.innerWidth <= 1024) {
      const opening = !document.body.classList.contains('mobile-sidebar-open');
      document.body.classList.toggle('mobile-sidebar-open', opening);
      $('#sidebar-backdrop')?.classList.toggle('hidden', !opening);
    } else {
      state.sidebarCollapsed = !state.sidebarCollapsed;
      STORAGE.saveState(state);
      applySidebarState();
    }
  }

  function updatePomodoroUI() {
    const txt = PLAYER.formatTime(state.focus.remainingSec);
    if ($('#focus-bar-timer')) $('#focus-bar-timer').textContent = txt;
    if ($('#focus-bar-toggle')) $('#focus-bar-toggle').textContent = state.focus.running ? 'Pause' : 'Start';
    if ($('#focus-main-timer')) $('#focus-main-timer').textContent = txt;
  }

  function togglePomodoro(force) {
    const next = typeof force === 'boolean' ? force : !state.focus.running;
    state.focus.running = next;
    clearInterval(runtime.pomodoroTimer);
    runtime.pomodoroTimer = null;
    if (next) {
      runtime.pomodoroTimer = setInterval(() => {
        if (state.focus.remainingSec > 0) {
          state.focus.remainingSec -= 1;
          updatePomodoroUI();
          STORAGE.saveState(state);
        } else {
          togglePomodoro(false);
          if (state.focus.mode === 'focus') {
            state.focus.sessionsCompleted += 1;
            state.focus.mode = 'break';
            state.focus.remainingSec = state.focus.breakMinutes * 60;
            grantXP(50, 'focus-sprint', 'Focus Sprint completed! (+50 XP)');
          } else {
            state.focus.mode = 'focus';
            state.focus.remainingSec = state.focus.focusMinutes * 60;
            toast('Break complete — ready for next sprint!', 'info');
          }
          STORAGE.saveState(state);
          updatePomodoroUI();
          if (runtime.route === 'focus') navigate('focus');
        }
      }, 1000);
    }
    STORAGE.saveState(state);
    updatePomodoroUI();
  }

  function toggleFocusMode(force) {
    state.focus.active = typeof force === 'boolean' ? force : !state.focus.active;
    if (!state.focus.active && state.focus.running) togglePomodoro(false);
    STORAGE.saveState(state);
    document.body.classList.toggle('focus-mode-active', state.focus.active);
    $('#focus-banner')?.classList.toggle('hidden', !state.focus.active);
    $('#focus-quick-btn')?.classList.toggle('active', state.focus.active);
    $('#focus-quick-btn')?.setAttribute('aria-pressed', String(state.focus.active));
    toast(state.focus.active ? 'Focus Mode ON — distractions hidden' : 'Focus Mode OFF', 'info');
    if (['home', 'watch', 'explore', 'trending', 'focus'].includes(runtime.route)) {
      navigate(runtime.route);
    }
  }

  function grantXP(amount, badgeId, label) {
    const unlocked = STORAGE.awardXP(state, amount, badgeId);
    if (label) toast(label, 'success');
    unlocked.forEach((b) => toast(`Achievement Unlocked: ${b.title}!`, 'success'));
  }

  function saveProgress(videoId, sec) {
    const existing = state.history.find((h) => h.videoId === videoId);
    if (existing) existing.progressSec = Math.floor(sec);
    else state.history.unshift({ videoId, watchedAt: Date.now(), progressSec: Math.floor(sec) });
    STORAGE.saveState(state);
  }

  function markVideoCompleted(videoId) {
    if (!state.wellbeing.liveCompletedIds.includes(videoId)) {
      state.wellbeing.liveCompletedIds.push(videoId);
      STORAGE.saveState(state);
    }
  }

  function recordPlaybackSeconds(video, dtSec) {
    const wb = state.wellbeing;
    wb._acc = (wb._acc || 0) + dtSec;
    if (wb._acc >= 1) {
      const whole = Math.floor(wb._acc);
      wb._acc -= whole;
      wb.liveTotalSeconds += whole;
      if (video.isEducational) wb.liveEducationalSeconds += whole;
      else wb.liveEntertainmentSeconds += whole;
      wb.liveCategorySeconds[video.category] = (wb.liveCategorySeconds[video.category] || 0) + whole;
      const dayIdx = (new Date().getDay() + 6) % 7;
      wb.liveWeeklySeconds[dayIdx] = (wb.liveWeeklySeconds[dayIdx] || 0) + whole;

      const breakSec = (wb.breakIntervalMinutes || 25) * 60;
      if (wb.liveTotalSeconds - (wb.lastBreakPromptAtSec || 0) >= breakSec) {
        wb.lastBreakPromptAtSec = wb.liveTotalSeconds;
        toast('Wellbeing Reminder: Take a quick eye & stretch break!', 'warning');
      }
      STORAGE.saveState(state);
    }
  }

  /* --------------------------------------------------------------------------
   * Modals, Card Context Menu & Command Palette (Ctrl+K / Cmd+K)
   * -------------------------------------------------------------------------- */
  function openModal(html) {
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal-box">${html}</div>`;
    root.classList.remove('hidden');
    refreshIcons();
    $('#modal-close-btn', root)?.addEventListener('click', closeModal);
  }

  function closeModal() {
    const root = $('#modal-root');
    if (root) {
      root.classList.add('hidden');
      root.innerHTML = '';
    }
  }

  function openCommandPalette() {
    const root = $('#cmd-palette-root');
    if (!root) return;
    const cmds = [
      { label: 'Go to Home', icon: 'home', run: () => navigate('home') },
      { label: 'Mood-Based Discovery', icon: 'sparkles', run: () => navigate('mood') },
      { label: 'Dual Watch Comparison', icon: 'columns-2', run: () => navigate('dual-watch') },
      { label: 'Learning Hub & Quizzes', icon: 'graduation-cap', run: () => navigate('learning') },
      { label: 'Saved Video Moments', icon: 'bookmark', run: () => navigate('moments') },
      { label: 'Digital Wellbeing Analytics', icon: 'activity', run: () => navigate('wellbeing') },
      { label: 'Creator Studio (Local Upload)', icon: 'clapperboard', run: () => navigate('studio') },
      { label: state.focus.active ? 'Exit Focus Mode' : 'Activate Focus Mode', icon: 'target', run: () => toggleFocusMode() },
      ...THEMES.map((t) => ({ label: `Theme: ${t.name}`, icon: 'palette', run: () => applyTheme(t.id) })),
      { label: 'Settings & Profile', icon: 'settings', run: () => navigate('settings') }
    ];

    root.innerHTML = `
      <div class="cmd-palette-box">
        <div style="display:flex;align-items:center;gap:.6rem;padding-bottom:.75rem;border-bottom:1px solid var(--border-subtle)">
          <i data-lucide="terminal" style="color:var(--accent)"></i>
          <input id="cmd-inp" type="text" placeholder="Type a command, theme, or video title..." style="flex:1;background:transparent;border:none;outline:none;font-size:.95rem" />
          <button id="cmd-close" class="kbd-hint" type="button">Esc</button>
        </div>
        <div id="cmd-list" style="margin-top:.65rem;max-height:360px;overflow-y:auto"></div>
      </div>
    `;
    root.classList.remove('hidden');
    refreshIcons();

    const inp = $('#cmd-inp', root);
    const list = $('#cmd-list', root);
    const closeCmd = () => { root.classList.add('hidden'); root.innerHTML = ''; };
    $('#cmd-close', root).addEventListener('click', closeCmd);

    const draw = (q = '') => {
      const ql = q.trim().toLowerCase();
      const matchedCmds = cmds.filter((c) => !ql || c.label.toLowerCase().includes(ql));
      const matchedVids = ql ? getVisibleVideos().filter((v) => v.title.toLowerCase().includes(ql) || v.category.toLowerCase().includes(ql)).slice(0, 5) : [];

      list.innerHTML = [
        ...matchedCmds.map((c, idx) => `<button class="menu-action cmd-exec" data-idx="${idx}" type="button"><i data-lucide="${c.icon}"></i><span>${escapeHtml(c.label)}</span></button>`),
        ...matchedVids.map((v) => `<button class="menu-action cmd-vid" data-vid="${escapeHtml(v.id)}" type="button"><i data-lucide="play"></i><span>Watch: ${escapeHtml(v.title)}</span></button>`)
      ].join('') || `<p style="padding:.75rem;color:var(--text-muted);font-size:.86rem">No matching commands or videos.</p>`;

      refreshIcons();
      $$('.cmd-exec', list).forEach((b) => b.addEventListener('click', () => { closeCmd(); matchedCmds[Number(b.dataset.idx)].run(); }));
      $$('.cmd-vid', list).forEach((b) => b.addEventListener('click', () => { closeCmd(); openWatch(b.dataset.vid); }));
    };

    draw();
    inp.focus();
    inp.addEventListener('input', (e) => draw(e.target.value));
  }

  /* --------------------------------------------------------------------------
   * Video Card Renderer (Lazy Thumbnails + Single Hover Preview + Context Menu)
   * -------------------------------------------------------------------------- */
  function renderVideoCard(video) {
    const ch = getChannel(video.channelId);
    const hist = state.history.find((h) => h.videoId === video.id);
    const pct = hist && video.durationSec ? Math.min(100, Math.round((hist.progressSec / video.durationSec) * 100)) : 0;
    const saved = state.watchLater.includes(video.id);

    return `
      <article class="video-card" data-vid="${escapeHtml(video.id)}">
        <div class="thumb-wrap open-watch-card" data-vid="${escapeHtml(video.id)}" tabindex="0" role="button" aria-label="Play ${escapeHtml(video.title)}">
          <img src="${escapeHtml(video.thumbnail)}" alt="${escapeHtml(video.title)}" loading="lazy" />
          <span class="card-center-play" aria-hidden="true"><i data-lucide="play"></i></span>
          <span class="source-badge">${escapeHtml(video.resolutionLabel || 'HD')}</span>
          <div class="card-quick-rail">
            <button class="card-quick-btn quick-wl-btn" data-vid="${escapeHtml(video.id)}" type="button" title="${saved ? 'Saved in Watch Later' : 'Watch Later'}" aria-label="Watch Later">
              <i data-lucide="${saved ? 'check' : 'clock'}"></i>
            </button>
            <button class="card-quick-btn quick-q-btn" data-vid="${escapeHtml(video.id)}" type="button" title="Add to Queue" aria-label="Add to Queue">
              <i data-lucide="list-plus"></i>
            </button>
          </div>
          <span class="duration-badge">${escapeHtml(video.durationText)}</span>
          ${pct > 2 ? `<div class="card-progress-bar"><div class="card-progress-fill" style="width:${pct}%"></div></div>` : ''}
        </div>
        <div class="card-body">
          <img class="card-avatar" src="${escapeHtml(ch.avatar)}" alt="${escapeHtml(ch.name)}" loading="lazy" />
          <div class="card-meta">
            <h3 class="card-title open-watch-card" data-vid="${escapeHtml(video.id)}">${escapeHtml(video.title)}</h3>
            <p class="card-sub">${escapeHtml(ch.name)}${ch.verified ? ' ✓' : ''}</p>
            <p class="card-sub">${escapeHtml(video.viewsText)} • ${escapeHtml(video.uploadDateText)}</p>
          </div>
          <button class="card-menu-btn" data-menu-vid="${escapeHtml(video.id)}" type="button" aria-label="Video actions">
            <i data-lucide="more-vertical"></i>
          </button>
        </div>
      </article>
    `;
  }

  function stopActiveHoverPreview() {
    if (runtime.activeHoverVideo) {
      runtime.activeHoverVideo.pause();
      runtime.activeHoverVideo.remove();
      runtime.activeHoverVideo = null;
    }
  }

  function bindCards(root = document) {
    $$('.open-watch-card', root).forEach((el) => {
      el.addEventListener('click', () => openWatch(el.dataset.vid));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openWatch(el.dataset.vid); }
      });
    });

    // Single muted hover preview on desktop pointer devices (skip embeds/local-idb)
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      $$('.thumb-wrap', root).forEach((wrap) => {
        let hoverTimer = null;
        wrap.addEventListener('mouseenter', () => {
          const v = getVideoById(wrap.dataset.vid);
          if (!v || !v.videoUrl || v.sourceType === 'youtube-embed') return;
          hoverTimer = setTimeout(() => {
            stopActiveHoverPreview();
            const vid = document.createElement('video');
            vid.className = 'card-preview-video';
            vid.muted = true;
            vid.playsInline = true;
            vid.loop = true;
            vid.preload = 'none';
            vid.src = v.videoUrl;
            wrap.appendChild(vid);
            runtime.activeHoverVideo = vid;
            vid.play().catch(() => {});
          }, 380);
        });
        wrap.addEventListener('mouseleave', () => {
          clearTimeout(hoverTimer);
          stopActiveHoverPreview();
        });
      });
    }

    $$('.quick-wl-btn', root).forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleWatchLater(b.dataset.vid);
    }));
    $$('.quick-q-btn', root).forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      addToQueue(b.dataset.vid);
    }));

    $$('.card-menu-btn', root).forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openCardMenu(btn.dataset.menuVid, btn);
      });
    });
  }

  function openCardMenu(videoId, anchor) {
    const menu = $('#card-menu-root');
    const saved = state.watchLater.includes(videoId);
    menu.innerHTML = `
      <button class="menu-action" data-a="wl" type="button"><i data-lucide="clock"></i> ${saved ? 'Remove Watch Later' : 'Watch Later'}</button>
      <button class="menu-action" data-a="pl" type="button"><i data-lucide="list-plus"></i> Add to Playlist / Collection</button>
      <button class="menu-action" data-a="q" type="button"><i data-lucide="list-end"></i> Add to Queue</button>
      <button class="menu-action" data-a="sh" type="button"><i data-lucide="share-2"></i> Share</button>
      <button class="menu-action" data-a="ni" type="button" style="color:var(--accent)"><i data-lucide="eye-off"></i> Not Interested</button>
    `;
    const r = anchor.getBoundingClientRect();
    menu.style.top = `${Math.min(window.innerHeight - 230, r.bottom + 4)}px`;
    menu.style.left = `${Math.max(12, Math.min(window.innerWidth - 225, r.right - 215))}px`;
    menu.classList.remove('hidden');
    refreshIcons();

    $$('.menu-action', menu).forEach((b) => b.addEventListener('click', () => {
      const act = b.dataset.a;
      menu.classList.add('hidden');
      if (act === 'wl') toggleWatchLater(videoId);
      if (act === 'pl') openPlaylistModal(videoId);
      if (act === 'q') addToQueue(videoId);
      if (act === 'sh') shareVideo(videoId);
      if (act === 'ni') {
        if (!state.notInterested.includes(videoId)) state.notInterested.push(videoId);
        STORAGE.saveState(state);
        toast('Video hidden from recommendations', 'info');
        navigate(runtime.route);
      }
    }));
  }

  function toggleWatchLater(videoId) {
    if (state.watchLater.includes(videoId)) {
      state.watchLater = state.watchLater.filter((x) => x !== videoId);
      toast('Removed from Watch Later', 'info');
    } else {
      state.watchLater.unshift(videoId);
      toast('Saved to Watch Later', 'success');
    }
    STORAGE.saveState(state);
    if (['watch-later', 'watch', 'home'].includes(runtime.route)) navigate(runtime.route);
  }

  function addToQueue(videoId) {
    if (!state.queue.includes(videoId)) {
      state.queue.push(videoId);
      STORAGE.saveState(state);
      toast('Added to Watch Queue', 'success');
    } else {
      toast('Already in Watch Queue', 'info');
    }
    if (runtime.route === 'watch') navigate('watch');
  }

  function toggleSubscription(cid) {
    if (state.subscriptions.includes(cid)) {
      state.subscriptions = state.subscriptions.filter((x) => x !== cid);
      toast('Unsubscribed', 'info');
    } else {
      state.subscriptions.push(cid);
      toast('Subscribed!', 'success');
    }
    STORAGE.saveState(state);
  }

  function shareVideo(videoId) {
    const v = getVideoById(videoId);
    const link = `${window.location.href.split('#')[0]}#watch=${videoId}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem">
        <h3>Share Video</h3>
        <button id="modal-close-btn" class="icon-btn" type="button"><i data-lucide="x"></i></button>
      </div>
      <p style="font-size:.86rem;color:var(--text-secondary);margin-bottom:.75rem">${escapeHtml(v?.title || '')}</p>
      <div class="field"><label>Direct Link</label><input id="sh-url" type="text" readonly value="${escapeHtml(link)}" /></div>
      <button id="sh-copy-btn" class="btn-primary" type="button">Copy Link</button>
    `);
    $('#sh-copy-btn')?.addEventListener('click', () => {
      $('#sh-url')?.select();
      navigator.clipboard?.writeText(link).catch(() => {});
      toast('Copied to clipboard', 'success');
      closeModal();
    });
  }

  function openPlaylistModal(videoId) {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.8rem">
        <h3>Save to Playlist or Collection</h3>
        <button id="modal-close-btn" class="icon-btn" type="button"><i data-lucide="x"></i></button>
      </div>
      <strong style="font-size:.8rem;color:var(--text-muted)">PLAYLISTS</strong>
      <div style="display:flex;flex-direction:column;gap:.4rem;margin:.4rem 0 .85rem">
        ${state.playlists.map((pl) => `
          <label style="display:flex;align-items:center;justify-content:space-between;padding:.55rem .75rem;border-radius:10px;background:var(--bg-elevated);cursor:pointer">
            <span><input type="checkbox" class="pl-pick" data-type="playlists" data-id="${escapeHtml(pl.id)}" ${pl.videoIds.includes(videoId) ? 'checked' : ''} /> ${escapeHtml(pl.name)}</span>
            <small style="color:var(--text-muted)">${pl.videoIds.length}</small>
          </label>
        `).join('')}
      </div>
      <strong style="font-size:.8rem;color:var(--text-muted)">COLLECTIONS</strong>
      <div style="display:flex;flex-direction:column;gap:.4rem;margin:.4rem 0 .9rem">
        ${state.collections.map((col) => `
          <label style="display:flex;align-items:center;justify-content:space-between;padding:.55rem .75rem;border-radius:10px;background:var(--bg-elevated);cursor:pointer">
            <span><input type="checkbox" class="pl-pick" data-type="collections" data-id="${escapeHtml(col.id)}" ${col.videoIds.includes(videoId) ? 'checked' : ''} /> ${escapeHtml(col.name)}</span>
            <small style="color:var(--text-muted)">${col.videoIds.length}</small>
          </label>
        `).join('')}
      </div>
      <form id="new-pl-quick" style="display:flex;gap:.45rem">
        <input id="new-pl-inp" type="text" placeholder="New playlist name..." required style="flex:1;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:8px;padding:.45rem .7rem" />
        <button class="btn-primary" type="submit">Create</button>
      </form>
    `);
    $$('.pl-pick', $('#modal-root')).forEach((chk) => {
      chk.addEventListener('change', () => {
        const list = state[chk.dataset.type].find((x) => x.id === chk.dataset.id);
        if (!list) return;
        if (chk.checked && !list.videoIds.includes(videoId)) list.videoIds.push(videoId);
        if (!chk.checked) list.videoIds = list.videoIds.filter((id) => id !== videoId);
        STORAGE.saveState(state);
        toast(`Updated "${list.name}"`, 'success');
      });
    });
    $('#new-pl-quick')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#new-pl-inp').value.trim();
      if (!name) return;
      state.playlists.push({ id: `pl-${Date.now()}`, name, videoIds: [videoId] });
      STORAGE.saveState(state);
      openPlaylistModal(videoId);
    });
  }

  /* --------------------------------------------------------------------------
   * Router & Views
   * -------------------------------------------------------------------------- */
  function navigate(route) {
    if (state.focus.active && route === 'shorts') {
      toast('Shorts are hidden in Focus Mode.', 'info');
      route = 'focus';
    }
    stopActiveHoverPreview();
    if (runtime.cleanupView) {
      runtime.cleanupView();
      runtime.cleanupView = null;
    }
    if (runtime.heroThreeCleanup) {
      runtime.heroThreeCleanup();
      runtime.heroThreeCleanup = null;
    }
    if (route !== 'watch' && PLAYER.hasPendingMini()) {
      PLAYER.showMiniPlayer(appApi);
    }

    runtime.route = route;
    document.body.classList.remove('mobile-sidebar-open');
    $('#sidebar-backdrop')?.classList.add('hidden');
    $('#card-menu-root')?.classList.add('hidden');

    $$('.nav-item, .mobile-nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.route === route));

    const container = $('#view-container');
    if (!container) return;

    switch (route) {
      case 'home': renderHome(container); break;
      case 'explore': renderExplore(container); break;
      case 'trending': renderTrending(container); break;
      case 'mood': FEATURES.renderMoodView(container, state, appApi); break;
      case 'shorts': runtime.cleanupView = FEATURES.renderShortsView(container, state, appApi); break;
      case 'subscriptions': renderSubscriptions(container); break;
      case 'history': renderLibrary(container, 'history'); break;
      case 'watch-later': renderLibrary(container, 'watch-later'); break;
      case 'liked': renderLibrary(container, 'liked'); break;
      case 'playlists': renderPlaylists(container); break;
      case 'moments': FEATURES.renderSavedMomentsView(container, state, appApi); break;
      case 'dual-watch': FEATURES.renderDualWatchView(container, state, appApi); break;
      case 'focus': FEATURES.renderFocusView(container, state, appApi); break;
      case 'learning': FEATURES.renderLearningView(container, state, appApi); break;
      case 'wellbeing': FEATURES.renderWellbeingView(container, state, appApi); break;
      case 'studio': FEATURES.renderStudioView(container, state, appApi); break;
      case 'settings': renderSettings(container); break;
      case 'search': renderSearch(container); break;
      case 'watch': renderWatch(container); break;
      default: renderHome(container);
    }

    refreshIcons();
    if (window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.gsap.fromTo(container, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.24, ease: 'power2.out' });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openWatch(videoId) {
    const v = getVideoById(videoId);
    if (!v) { toast('Video not found', 'warning'); return; }
    runtime.watchVideoId = videoId;
    navigate('watch');
  }

  /* Home View (Multi-Slide Cinematic Hero + Beyond Watching Bento Dock) */
  function renderHome(container) {
    const all = getVisibleVideos();
    const filtered = runtime.homeCategory === 'All' ? all : all.filter((v) => v.category === runtime.homeCategory);
    const heroSlides = [
      filtered.find((v) => v.id === 'ytx-nasa-iss'),
      filtered.find((v) => v.id === 'ytx-blender-sintel'),
      filtered.find((v) => v.id === 'ytx-wiki-italy'),
      filtered.find((v) => v.id === 'ytx-nasa-mars')
    ].filter(Boolean);
    const activeSlides = heroSlides.length ? heroSlides : filtered.slice(0, 4);
    const slideIdx = runtime.heroSlideIndex ? runtime.heroSlideIndex % Math.max(1, activeSlides.length) : 0;
    const hero = activeSlides[slideIdx] || filtered[0] || DATA.VIDEOS[0];
    const lvl = STORAGE.getLevelInfo(state.learning.xp);

    const continueList = state.history.map((h) => getVideoById(h.videoId)).filter((v) => v && !state.notInterested.includes(v.id)).slice(0, 4);
    const trending = filtered.filter((v) => v.isTrending).slice(0, 4);
    const preferred = state.profile.preferredCategories || [];
    const recommended = [...filtered].sort((a, b) => (preferred.includes(b.category) ? 1 : 0) - (preferred.includes(a.category) ? 1 : 0)).slice(0, 8);
    const byCat = (cat) => all.filter((v) => v.category === cat).slice(0, 4);
    const recent = [...filtered].sort((a, b) => a.uploadDaysAgo - b.uploadDaysAgo).slice(0, 4);

    container.innerHTML = `
      <div class="toolbar-row">
        <div class="category-strip" role="tablist">
          ${DATA.CATEGORIES.map((c) => `<button class="chip ${runtime.homeCategory === c ? 'active' : ''}" data-cat="${escapeHtml(c)}" type="button">${escapeHtml(c)}</button>`).join('')}
        </div>
        <button id="density-toggle-btn" class="btn-secondary" type="button" style="height:34px;font-size:.78rem;flex-shrink:0">
          <i data-lucide="layout-grid"></i> <span class="hide-sm">${state.gridDensity === 'compact' ? 'Compact' : 'Comfortable'}</span>
        </button>
      </div>

      ${hero ? `
        <section class="hero-cinema" aria-label="Featured Video Carousel">
          <img class="hero-poster-bg" src="${escapeHtml(hero.thumbnail)}" alt="${escapeHtml(hero.title)}" />
          <video id="hero-preview-video" class="hero-video-bg" muted autoplay loop playsinline preload="metadata" poster="${escapeHtml(hero.thumbnail)}" src="${escapeHtml(hero.videoUrl)}"></video>
          <canvas id="hero-three" class="hero-three-canvas" aria-hidden="true"></canvas>
          <div class="hero-gradient"></div>
          <button id="hero-preview-btn" class="hero-preview-toggle" type="button">
            <i data-lucide="pause" style="width:14px;height:14px"></i> Pause Preview
          </button>
          <div class="hero-content">
            <span class="hero-eyebrow"><i data-lucide="sparkles"></i> Spotlight ${slideIdx + 1}/${activeSlides.length} • ${escapeHtml(hero.category)} • ${escapeHtml(hero.resolutionLabel || 'HD')}</span>
            <h1 class="hero-title">${escapeHtml(hero.title)}</h1>
            <p class="hero-desc">${escapeHtml(hero.description)}</p>
            <div class="hero-actions">
              <button class="btn-primary open-watch-card" data-vid="${escapeHtml(hero.id)}" type="button"><i data-lucide="play"></i> Play Now</button>
              <button class="btn-secondary hero-wl-btn" data-vid="${escapeHtml(hero.id)}" type="button" style="background:rgba(255,255,255,0.14);color:#fff;border-color:rgba(255,255,255,0.22)">
                <i data-lucide="clock"></i> ${state.watchLater.includes(hero.id) ? 'Saved' : 'Watch Later'}
              </button>
              <button class="btn-secondary hero-q-btn" data-vid="${escapeHtml(hero.id)}" type="button" style="background:rgba(255,255,255,0.1);color:#fff;border-color:rgba(255,255,255,0.18)">
                <i data-lucide="list-plus"></i> + Queue
              </button>
            </div>
          </div>
          ${activeSlides.length > 1 ? `
            <div class="hero-controls-dock">
              <button id="hero-prev-slide" class="icon-btn" type="button" aria-label="Previous featured" style="width:28px;height:28px;color:#fff"><i data-lucide="chevron-left"></i></button>
              ${activeSlides.map((_, i) => `<button class="hero-dot ${i === slideIdx ? 'active' : ''}" data-sidx="${i}" type="button" aria-label="Slide ${i + 1}"></button>`).join('')}
              <button id="hero-next-slide" class="icon-btn" type="button" aria-label="Next featured" style="width:28px;height:28px;color:#fff"><i data-lucide="chevron-right"></i></button>
            </div>
          ` : ''}
        </section>
      ` : ''}

      <!-- Beyond Watching Bento Intelligence Dock -->
      <section class="bento-dock" aria-label="Beyond Watching Quick Dock">
        <div class="bento-tile">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong style="font-size:.86rem;display:flex;align-items:center;gap:.4rem"><i data-lucide="sparkles" style="width:15px;height:15px;color:var(--accent)"></i> Instant Mood Lens</strong>
            <button id="bento-surprise-btn" type="button" style="font-size:.76rem;color:var(--accent);font-weight:700">Surprise Me →</button>
          </div>
          <div class="mini-mood-strip">
            ${DATA.MOODS.map((m) => `<button class="mini-mood-pill bento-mood-pick ${runtime.selectedMood === m.id ? 'active' : ''}" data-mid="${m.id}" type="button">${escapeHtml(m.label)}</button>`).join('')}
          </div>
        </div>

        <button class="bento-tile" id="bento-learn-tile" type="button" style="text-align:left">
          <div style="display:flex;justify-content:space-between;align-items:center;width:100%">
            <strong style="font-size:.86rem;display:flex;align-items:center;gap:.4rem"><i data-lucide="graduation-cap" style="width:15px;height:15px;color:var(--accent)"></i> Scholar Level ${lvl.level}</strong>
            <span style="font-size:.75rem;color:var(--success);font-weight:700">${state.learning.streakDays}d streak</span>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${lvl.pct}%"></div></div>
          <small style="color:var(--text-secondary)">${state.learning.xp} XP • ${state.learning.completedLessons.length} lessons completed</small>
        </button>

        <div class="bento-tile">
          <strong style="font-size:.86rem;display:flex;align-items:center;gap:.4rem"><i data-lucide="zap" style="width:15px;height:15px;color:var(--accent)"></i> Power Modes</strong>
          <div style="display:flex;gap:.4rem;flex-wrap:wrap">
            <button class="mini-mood-pill bento-go" data-r="dual-watch" type="button">Dual Watch</button>
            <button class="mini-mood-pill bento-go" data-r="focus" type="button">Focus Pomodoro</button>
            <button class="mini-mood-pill bento-go" data-r="wellbeing" type="button">Wellbeing</button>
            <button class="mini-mood-pill" id="bento-cmd-btn" type="button">Ctrl+K</button>
          </div>
        </div>
      </section>

      ${continueList.length ? renderSection('Continue Watching', 'play-circle', continueList) : ''}
      ${trending.length && !state.focus.active ? renderSection('Trending Now', 'flame', trending) : ''}
      ${renderSection(`Recommended For ${state.profile.username}`, 'sparkles', recommended)}
      ${byCat('Technology').length ? renderSection('Popular Technology Videos', 'cpu', byCat('Technology')) : ''}
      ${!state.focus.active && byCat('Cinematic Films').length ? renderSection('Cinematic Films (Open Movies)', 'film', byCat('Cinematic Films')) : ''}
      ${!state.focus.active && byCat('Gaming').length ? renderSection('Gaming', 'gamepad-2', byCat('Gaming')) : ''}
      ${byCat('Travel & Nature').length ? renderSection('Travel & Nature', 'mountain', byCat('Travel & Nature')) : ''}
      ${byCat('Programming & Education').length ? renderSection('Programming & Education', 'code-2', byCat('Programming & Education')) : ''}
      ${byCat('Science & Space').length ? renderSection('Science & Space', 'orbit', byCat('Science & Space')) : ''}
      ${!state.focus.active && byCat('Music & Entertainment').length ? renderSection('Music & Entertainment', 'music', byCat('Music & Entertainment')) : ''}
      ${renderSection('Recently Added', 'clock', recent)}

      <section class="section-block">
        <div class="section-header">
          <h2 class="section-title"><i data-lucide="users"></i> Recommended Creators</h2>
        </div>
        <div class="dashboard-grid">
          ${Object.values(DATA.CHANNELS).slice(0, 6).map((ch) => {
            const subbed = state.subscriptions.includes(ch.id);
            return `
              <div class="stat-card" style="flex-direction:row;align-items:center;justify-content:space-between;gap:.75rem">
                <div style="display:flex;align-items:center;gap:.65rem;min-width:0">
                  <img src="${escapeHtml(ch.avatar)}" alt="${escapeHtml(ch.name)}" style="width:42px;height:42px;border-radius:50%" />
                  <div style="min-width:0">
                    <div style="font-weight:700;font-size:.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(ch.name)}</div>
                    <small style="color:var(--text-muted)">${escapeHtml(ch.subscribersText)}</small>
                  </div>
                </div>
                <button class="btn-secondary sub-creator-btn ${subbed ? 'active' : ''}" data-cid="${escapeHtml(ch.id)}" type="button" style="height:32px;padding:0 .75rem;font-size:.78rem">${subbed ? 'Subscribed' : 'Subscribe'}</button>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    `;

    // Hero muted preview pause control
    const hv = $('#hero-preview-video', container);
    const hpBtn = $('#hero-preview-btn', container);
    hv?.addEventListener('error', () => hv.classList.add('hidden'));
    hpBtn?.addEventListener('click', () => {
      if (!hv) return;
      if (hv.paused) {
        hv.play().catch(() => {});
        hpBtn.innerHTML = `<i data-lucide="pause" style="width:14px;height:14px"></i> Pause Preview`;
      } else {
        hv.pause();
        hpBtn.innerHTML = `<i data-lucide="play" style="width:14px;height:14px"></i> Play Preview`;
      }
      refreshIcons();
    });

    // Optional lightweight Three.js particles on Hero
    if (window.THREE && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      try {
        const canvas = $('#hero-three', container);
        const THREE = window.THREE;
        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(60, canvas.clientWidth / Math.max(1, canvas.clientHeight), 0.1, 100);
        cam.position.z = 10;
        const ren = new THREE.WebGLRenderer({ canvas, alpha: true });
        ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        ren.setSize(canvas.clientWidth, canvas.clientHeight, false);
        const pts = new Float32Array(70 * 3);
        for (let i = 0; i < pts.length; i++) pts[i] = (Math.random() - 0.5) * 18;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
        const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, transparent: true, opacity: 0.55 });
        const mesh = new THREE.Points(geo, mat);
        scene.add(mesh);
        let raf = 0;
        const tick = () => { mesh.rotation.y += 0.0012; ren.render(scene, cam); raf = requestAnimationFrame(tick); };
        tick();
        runtime.heroThreeCleanup = () => { cancelAnimationFrame(raf); geo.dispose(); mat.dispose(); ren.dispose(); };
      } catch {}
    }

    $$('.chip', container).forEach((c) => c.addEventListener('click', () => { runtime.homeCategory = c.dataset.cat; renderHome(container); refreshIcons(); }));
    $('#density-toggle-btn', container)?.addEventListener('click', () => {
      applyGridDensity(state.gridDensity === 'compact' ? 'comfortable' : 'compact');
      renderHome(container);
      refreshIcons();
    });
    $('.hero-wl-btn', container)?.addEventListener('click', (e) => toggleWatchLater(e.currentTarget.dataset.vid));
    $('.hero-q-btn', container)?.addEventListener('click', (e) => addToQueue(e.currentTarget.dataset.vid));
    $('#hero-prev-slide', container)?.addEventListener('click', () => {
      runtime.heroSlideIndex = ((runtime.heroSlideIndex || 0) + activeSlides.length - 1) % activeSlides.length;
      renderHome(container);
      refreshIcons();
    });
    $('#hero-next-slide', container)?.addEventListener('click', () => {
      runtime.heroSlideIndex = ((runtime.heroSlideIndex || 0) + 1) % activeSlides.length;
      renderHome(container);
      refreshIcons();
    });
    $$('.hero-dot', container).forEach((d) => d.addEventListener('click', () => {
      runtime.heroSlideIndex = Number(d.dataset.sidx);
      renderHome(container);
      refreshIcons();
    }));

    $$('.bento-mood-pick', container).forEach((b) => b.addEventListener('click', () => {
      runtime.selectedMood = b.dataset.mid;
      navigate('mood');
    }));
    $('#bento-surprise-btn', container)?.addEventListener('click', () => {
      const pool = getVisibleVideos();
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick) openWatch(pick.id);
    });
    $('#bento-learn-tile', container)?.addEventListener('click', () => navigate('learning'));
    $$('.bento-go', container).forEach((b) => b.addEventListener('click', () => navigate(b.dataset.r)));
    $('#bento-cmd-btn', container)?.addEventListener('click', openCommandPalette);

    $$('.sub-creator-btn', container).forEach((b) => b.addEventListener('click', () => { toggleSubscription(b.dataset.cid); renderHome(container); refreshIcons(); }));
    bindCards(container);
  }

  function renderSection(title, icon, videos) {
    if (!videos.length) return '';
    return `
      <section class="section-block">
        <div class="section-header"><h2 class="section-title"><i data-lucide="${icon}"></i> ${escapeHtml(title)}</h2></div>
        <div class="video-grid">${videos.map(renderVideoCard).join('')}</div>
      </section>
    `;
  }

  /* Watch View */
  async function renderWatch(container) {
    const video = getVideoById(runtime.watchVideoId) || DATA.VIDEOS[0];
    const ch = getChannel(video.channelId);
    const liked = state.likedVideos.includes(video.id);
    const disliked = state.dislikedVideos.includes(video.id);
    const subbed = state.subscriptions.includes(ch.id);
    const saved = state.watchLater.includes(video.id);

    const existingHist = state.history.find((h) => h.videoId === video.id);
    state.history = [{ videoId: video.id, watchedAt: Date.now(), progressSec: existingHist ? existingHist.progressSec : 0 }, ...state.history.filter((h) => h.videoId !== video.id)].slice(0, 40);
    STORAGE.saveState(state);

    container.innerHTML = `
      <div id="watch-layout" class="watch-layout">
        <div class="watch-primary">
          <div id="player-mount"></div>
          <h1 class="watch-title">${escapeHtml(video.title)}</h1>

          <div class="watch-actions-bar">
            <div style="display:flex;align-items:center;gap:.75rem">
              <img src="${escapeHtml(ch.avatar)}" alt="${escapeHtml(ch.name)}" style="width:44px;height:44px;border-radius:50%" />
              <div>
                <div style="font-weight:700">${escapeHtml(ch.name)}${ch.verified ? ' ✓' : ''}</div>
                <div style="font-size:.78rem;color:var(--text-muted)">${escapeHtml(ch.subscribersText)}</div>
              </div>
              <button id="w-sub" class="btn-primary ${subbed ? 'btn-secondary active' : ''}" type="button" style="margin-left:.45rem">${subbed ? 'Subscribed' : 'Subscribe'}</button>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:.45rem">
              <button id="w-like" class="btn-secondary ${liked ? 'active' : ''}" type="button"><i data-lucide="thumbs-up"></i> Like</button>
              <button id="w-dislike" class="btn-secondary ${disliked ? 'active' : ''}" type="button"><i data-lucide="thumbs-down"></i></button>
              <button id="w-wl" class="btn-secondary ${saved ? 'active' : ''}" type="button"><i data-lucide="clock"></i> ${saved ? 'Saved' : 'Watch Later'}</button>
              <button id="w-pl" class="btn-secondary" type="button"><i data-lucide="list-plus"></i> Playlist</button>
              <button id="w-q" class="btn-secondary" type="button"><i data-lucide="list-end"></i> + Queue</button>
              <button id="w-bm" class="btn-secondary" type="button"><i data-lucide="bookmark"></i> Bookmark</button>
              <button id="w-dual" class="btn-secondary" type="button"><i data-lucide="columns-2"></i> Dual</button>
              <button id="w-share" class="btn-secondary" type="button"><i data-lucide="share-2"></i> Share</button>
            </div>
          </div>

          <div class="description-box">
            <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:.5rem;font-size:.84rem">
              <strong>${escapeHtml(video.viewsText)} • ${escapeHtml(video.uploadDateText)} • ${escapeHtml(video.attribution)}</strong>
              <span style="color:var(--text-muted)">Space/K Play • J/L ±10s • M Mute • T Theater • C Cinema • F Fullscreen</span>
            </div>
            <p id="w-desc" class="description-text clamped">${escapeHtml(video.description)}</p>
            <button id="w-desc-btn" type="button" style="color:var(--accent);font-size:.82rem;font-weight:600;margin-top:.35rem">Show more</button>
          </div>

          <section class="comments-section" data-hide-in-focus="true" style="margin-top:1.35rem">
            <h3 id="w-comments-title">Comments (Demo &amp; Local)</h3>
            <form id="w-comment-form" style="display:flex;gap:.55rem;margin:.8rem 0 1rem">
              <input id="w-comment-inp" type="text" placeholder="Add a local comment..." required style="flex:1;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:999px;padding:.5rem .9rem" />
              <button class="btn-primary" type="submit">Comment</button>
            </form>
            <div id="w-comments-list"></div>
          </section>
        </div>

        <aside class="watch-secondary">
          <div class="side-panel-card">
            <div class="panel-tabs">
              <button class="panel-tab ${runtime.watchTab === 'assistant' ? 'active' : ''}" data-tab="assistant" type="button">Assistant</button>
              <button class="panel-tab ${runtime.watchTab === 'notes' ? 'active' : ''}" data-tab="notes" type="button">Notes</button>
              <button class="panel-tab ${runtime.watchTab === 'bookmarks' ? 'active' : ''}" data-tab="bookmarks" type="button">Moments</button>
              <button class="panel-tab ${runtime.watchTab === 'queue' ? 'active' : ''}" data-tab="queue" type="button">Queue</button>
              <button class="panel-tab ${runtime.watchTab === 'related' ? 'active' : ''}" data-tab="related" type="button">Related</button>
            </div>
            <div id="watch-side-body" class="panel-body"></div>
          </div>
        </aside>
      </div>
    `;

    const playerApi = await PLAYER.mountPlayer($('#player-mount', container), video, state, appApi);
    runtime.cleanupView = playerApi.cleanup;

    $('#w-sub', container).addEventListener('click', () => { toggleSubscription(ch.id); renderWatch(container); });
    $('#w-like', container).addEventListener('click', () => {
      state.dislikedVideos = state.dislikedVideos.filter((x) => x !== video.id);
      if (state.likedVideos.includes(video.id)) state.likedVideos = state.likedVideos.filter((x) => x !== video.id);
      else state.likedVideos.unshift(video.id);
      STORAGE.saveState(state);
      renderWatch(container);
    });
    $('#w-dislike', container).addEventListener('click', () => {
      state.likedVideos = state.likedVideos.filter((x) => x !== video.id);
      if (state.dislikedVideos.includes(video.id)) state.dislikedVideos = state.dislikedVideos.filter((x) => x !== video.id);
      else state.dislikedVideos.push(video.id);
      STORAGE.saveState(state);
      renderWatch(container);
    });
    $('#w-wl', container).addEventListener('click', () => toggleWatchLater(video.id));
    $('#w-pl', container).addEventListener('click', () => openPlaylistModal(video.id));
    $('#w-q', container).addEventListener('click', () => addToQueue(video.id));
    $('#w-share', container).addEventListener('click', () => shareVideo(video.id));
    $('#w-dual', container).addEventListener('click', () => { runtime.dualIds.a = video.id; navigate('dual-watch'); });
    $('#w-bm', container).addEventListener('click', () => {
      const sec = Math.floor(playerApi.getCurrentTime());
      state.bookmarks.unshift({ id: `bm-${Date.now()}`, videoId: video.id, videoTitle: video.title, timeSec: sec, label: `Moment at ${PLAYER.formatTime(sec)}`, savedAt: Date.now() });
      STORAGE.saveState(state);
      toast(`Bookmarked ${PLAYER.formatTime(sec)}`, 'success');
      if (runtime.watchTab === 'bookmarks') FEATURES.renderWatchSidePanel($('#watch-side-body'), 'bookmarks', video, state, playerApi, appApi);
    });
    $('#w-desc-btn', container).addEventListener('click', (e) => {
      const cl = $('#w-desc', container).classList.toggle('clamped');
      e.currentTarget.textContent = cl ? 'Show more' : 'Show less';
    });

    // Comments & Replies
    const drawComments = () => {
      if (!state.comments[video.id]) state.comments[video.id] = JSON.parse(JSON.stringify(video.defaultComments || []));
      const list = state.comments[video.id];
      $('#w-comments-title').textContent = `Comments (${list.length}) — Demo & Local`;
      $('#w-comments-list').innerHTML = list.map((c) => `
        <div style="padding:.7rem 0;border-bottom:1px solid var(--border-subtle)">
          <div style="display:flex;justify-content:space-between;font-size:.84rem">
            <strong>${escapeHtml(c.author)}</strong>
            <small style="color:var(--text-muted)">${escapeHtml(c.time)}</small>
          </div>
          <p style="font-size:.88rem;color:var(--text-secondary);margin:.25rem 0">${escapeHtml(c.text)}</p>
          <div style="display:flex;gap:.75rem;font-size:.76rem">
            <button class="cm-like" data-cid="${escapeHtml(c.id)}" type="button" style="color:${c.likedByMe ? 'var(--accent)' : 'var(--text-muted)'}">♥ ${c.likes || 0}</button>
            <button class="cm-rep-btn" data-cid="${escapeHtml(c.id)}" type="button" style="color:var(--text-muted)">Reply</button>
          </div>
          <div id="rep-box-${escapeHtml(c.id)}" class="hidden" style="display:flex;gap:.4rem;margin-top:.45rem">
            <input type="text" placeholder="Write a reply..." style="flex:1;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:999px;padding:.35rem .7rem;font-size:.82rem" />
            <button class="btn-primary cm-rep-send" data-cid="${escapeHtml(c.id)}" type="button" style="height:28px;font-size:.76rem">Send</button>
          </div>
          ${(c.replies || []).map((r) => `<div style="margin:.45rem 0 0 1.4rem;padding-left:.75rem;border-left:2px solid var(--border-subtle);font-size:.82rem"><strong>${escapeHtml(r.author)}:</strong> ${escapeHtml(r.text)}</div>`).join('')}
        </div>
      `).join('') || `<p style="color:var(--text-muted);font-size:.86rem">No comments yet.</p>`;

      $$('.cm-like').forEach((b) => b.addEventListener('click', () => {
        const c = list.find((x) => x.id === b.dataset.cid);
        if (!c) return;
        c.likedByMe = !c.likedByMe;
        c.likes = Math.max(0, (c.likes || 0) + (c.likedByMe ? 1 : -1));
        STORAGE.saveState(state);
        drawComments();
      }));
      $$('.cm-rep-btn').forEach((b) => b.addEventListener('click', () => $(`#rep-box-${b.dataset.cid}`)?.classList.toggle('hidden')));
      $$('.cm-rep-send').forEach((b) => b.addEventListener('click', () => {
        const inp = $(`#rep-box-${b.dataset.cid} input`);
        const txt = inp?.value.trim();
        if (!txt) return;
        const c = list.find((x) => x.id === b.dataset.cid);
        c.replies = c.replies || [];
        c.replies.push({ author: state.profile.username, text: txt });
        STORAGE.saveState(state);
        drawComments();
      }));
    };
    drawComments();
    $('#w-comment-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('#w-comment-inp');
      const txt = inp.value.trim();
      if (!txt) return;
      state.comments[video.id].unshift({ id: `c-${Date.now()}`, author: state.profile.username, text: txt, likes: 0, time: 'Just now', replies: [] });
      inp.value = '';
      STORAGE.saveState(state);
      drawComments();
    });

    const sideBody = $('#watch-side-body', container);
    $$('.panel-tab', container).forEach((t) => t.addEventListener('click', () => {
      runtime.watchTab = t.dataset.tab;
      $$('.panel-tab', container).forEach((x) => x.classList.toggle('active', x === t));
      FEATURES.renderWatchSidePanel(sideBody, runtime.watchTab, video, state, playerApi, appApi);
    }));
    FEATURES.renderWatchSidePanel(sideBody, runtime.watchTab, video, state, playerApi, appApi);
  }

  /* Explore, Trending, Subscriptions, Library, Playlists, Search & Settings */
  function renderExplore(container) {
    const vids = getVisibleVideos();
    container.innerHTML = `
      <div class="section-header"><h1 class="section-title"><i data-lucide="compass"></i> Explore Categories</h1></div>
      <div class="dashboard-grid">
        ${DATA.CATEGORIES.filter((c) => c !== 'All').map((cat) => `
          <button class="stat-card ex-cat" data-cat="${escapeHtml(cat)}" type="button" style="text-align:left">
            <span style="font-size:.74rem;font-weight:700;color:var(--accent)">CATEGORY</span>
            <strong style="font-size:1.05rem">${escapeHtml(cat)}</strong>
            <span class="stat-label">${vids.filter((v) => v.category === cat).length} videos</span>
          </button>
        `).join('')}
      </div>
      <div class="video-grid">${vids.map(renderVideoCard).join('')}</div>
    `;
    $$('.ex-cat', container).forEach((b) => b.addEventListener('click', () => { runtime.homeCategory = b.dataset.cat; navigate('home'); }));
    bindCards(container);
  }

  function renderTrending(container) {
    const sorted = [...getVisibleVideos()].sort((a, b) => b.viewsNum - a.viewsNum);
    container.innerHTML = `<div class="section-header"><h1 class="section-title"><i data-lucide="flame"></i> Trending Now</h1></div><div class="video-grid">${sorted.map(renderVideoCard).join('')}</div>`;
    bindCards(container);
  }

  function renderSubscriptions(container) {
    const subs = getVisibleVideos().filter((v) => state.subscriptions.includes(v.channelId));
    container.innerHTML = `
      <div class="section-header"><h1 class="section-title"><i data-lucide="users"></i> Subscriptions (${state.subscriptions.length} channels)</h1></div>
      ${subs.length ? `<div class="video-grid">${subs.map(renderVideoCard).join('')}</div>` : `<div class="empty-state"><i data-lucide="users"></i><p>No subscribed channels yet.</p></div>`}
    `;
    bindCards(container);
  }

  function renderLibrary(container, kind) {
    let title = 'Watch History';
    let list = [];
    if (kind === 'history') list = state.history.map((h) => getVideoById(h.videoId)).filter(Boolean);
    else if (kind === 'watch-later') { title = 'Watch Later'; list = state.watchLater.map(getVideoById).filter(Boolean); }
    else { title = 'Liked Videos'; list = state.likedVideos.map(getVideoById).filter(Boolean); }

    container.innerHTML = `
      <div class="section-header">
        <h1 class="section-title">${title} (${list.length})</h1>
        <div style="display:flex;gap:.5rem">
          ${list.length ? `<button id="lib-play-all" class="btn-primary" type="button">Queue All</button>` : ''}
          ${kind === 'history' && list.length ? `<button id="lib-clear-hist" class="btn-secondary" type="button">Clear History</button>` : ''}
        </div>
      </div>
      ${list.length ? `<div class="video-grid">${list.map(renderVideoCard).join('')}</div>` : `<div class="empty-state"><p style="color:var(--text-secondary)">Nothing here yet.</p></div>`}
    `;
    $('#lib-play-all', container)?.addEventListener('click', () => { state.queue = list.map((v) => v.id); STORAGE.saveState(state); openWatch(list[0].id); });
    $('#lib-clear-hist', container)?.addEventListener('click', () => { state.history = []; STORAGE.saveState(state); renderLibrary(container, 'history'); refreshIcons(); });
    bindCards(container);
  }

  function renderPlaylists(container) {
    container.innerHTML = `
      <div class="section-header">
        <h1 class="section-title"><i data-lucide="list-video"></i> Playlists &amp; Collections</h1>
        <form id="pl-create-form" style="display:flex;gap:.45rem;flex-wrap:wrap">
          <input id="pl-new-inp" type="text" placeholder="New playlist name..." required style="background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:999px;padding:.45rem .85rem" />
          <select id="pl-new-kind" style="background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:999px;padding:.45rem .75rem">
            <option value="playlists">Playlist</option>
            <option value="collections">Collection</option>
          </select>
          <button class="btn-primary" type="submit">Create</button>
        </form>
      </div>
      ${['playlists', 'collections'].map((kind) => state[kind].map((pl) => {
        const items = pl.videoIds.map(getVideoById).filter(Boolean);
        return `
          <div class="panel-card">
            <div class="section-header" style="margin-bottom:.7rem">
              <div>
                <span style="font-size:.72rem;font-weight:700;color:var(--accent);text-transform:uppercase">${kind === 'playlists' ? 'Playlist' : 'Collection'}</span>
                <h3>${escapeHtml(pl.name)} (${items.length})</h3>
              </div>
              <div style="display:flex;gap:.45rem">
                ${items.length ? `<button class="btn-primary pl-run" data-kind="${kind}" data-id="${escapeHtml(pl.id)}" type="button">Play</button>` : ''}
                <button class="btn-secondary pl-ren" data-kind="${kind}" data-id="${escapeHtml(pl.id)}" type="button">Rename</button>
                <button class="btn-secondary pl-del" data-kind="${kind}" data-id="${escapeHtml(pl.id)}" type="button" style="color:var(--accent)">Delete</button>
              </div>
            </div>
            ${items.length ? `<div class="video-grid">${items.map(renderVideoCard).join('')}</div>` : `<p style="color:var(--text-muted);font-size:.85rem">Empty — add videos from any card's three-dot menu.</p>`}
          </div>
        `;
      }).join('')).join('')}
    `;
    $('#pl-create-form', container)?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#pl-new-inp', container).value.trim();
      const kind = $('#pl-new-kind', container).value;
      if (!name) return;
      state[kind].push({ id: `${kind}-${Date.now()}`, name, videoIds: [] });
      STORAGE.saveState(state);
      renderPlaylists(container);
      refreshIcons();
    });
    $$('.pl-run', container).forEach((b) => b.addEventListener('click', () => {
      const pl = state[b.dataset.kind].find((x) => x.id === b.dataset.id);
      if (pl && pl.videoIds.length) { state.queue = [...pl.videoIds]; STORAGE.saveState(state); openWatch(pl.videoIds[0]); }
    }));
    $$('.pl-ren', container).forEach((b) => b.addEventListener('click', () => {
      const pl = state[b.dataset.kind].find((x) => x.id === b.dataset.id);
      if (!pl) return;
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem"><h3>Rename</h3><button id="modal-close-btn" class="icon-btn" type="button"><i data-lucide="x"></i></button></div>
        <form id="ren-pl-form" style="display:flex;gap:.5rem"><input id="ren-pl-inp" type="text" value="${escapeHtml(pl.name)}" required style="flex:1;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:8px;padding:.5rem" /><button class="btn-primary" type="submit">Save</button></form>
      `);
      $('#ren-pl-form')?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        pl.name = $('#ren-pl-inp').value.trim();
        STORAGE.saveState(state);
        closeModal();
        renderPlaylists(container);
        refreshIcons();
      });
    }));
    $$('.pl-del', container).forEach((b) => b.addEventListener('click', () => {
      state[b.dataset.kind] = state[b.dataset.kind].filter((x) => x.id !== b.dataset.id);
      STORAGE.saveState(state);
      renderPlaylists(container);
      refreshIcons();
    }));
    bindCards(container);
  }

  function renderSearch(container) {
    const q = runtime.searchQuery.trim().toLowerCase();
    let results = getVisibleVideos().filter((v) => {
      const ch = getChannel(v.channelId);
      const tm = !q || v.title.toLowerCase().includes(q) || v.category.toLowerCase().includes(q) || ch.name.toLowerCase().includes(q) || v.tags.some((t) => t.toLowerCase().includes(q));
      const cm = runtime.searchCategory === 'All' || v.category === runtime.searchCategory;
      const dm = runtime.searchDuration === 'any' ||
        (runtime.searchDuration === 'short' && v.durationSec < 120) ||
        (runtime.searchDuration === 'medium' && v.durationSec >= 120 && v.durationSec <= 420) ||
        (runtime.searchDuration === 'long' && v.durationSec > 420);
      return tm && cm && dm;
    });
    if (runtime.searchSort === 'popular') results = [...results].sort((a, b) => b.viewsNum - a.viewsNum);
    if (runtime.searchSort === 'newest') results = [...results].sort((a, b) => a.uploadDaysAgo - b.uploadDaysAgo);

    container.innerHTML = `
      <div class="section-header">
        <h1 class="section-title"><i data-lucide="search"></i> ${q ? `Results for "${escapeHtml(runtime.searchQuery)}"` : 'Browse All'} (${results.length})</h1>
        <div style="display:flex;gap:.45rem;flex-wrap:wrap">
          <select id="sr-cat" style="background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:999px;padding:.4rem .8rem;font-size:.82rem">
            ${DATA.CATEGORIES.map((c) => `<option value="${escapeHtml(c)}" ${runtime.searchCategory === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
          </select>
          <select id="sr-dur" style="background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:999px;padding:.4rem .8rem;font-size:.82rem">
            <option value="any" ${runtime.searchDuration === 'any' ? 'selected' : ''}>Any duration</option>
            <option value="short" ${runtime.searchDuration === 'short' ? 'selected' : ''}>Under 2 min</option>
            <option value="medium" ${runtime.searchDuration === 'medium' ? 'selected' : ''}>2–7 min</option>
            <option value="long" ${runtime.searchDuration === 'long' ? 'selected' : ''}>Over 7 min</option>
          </select>
          <select id="sr-sort" style="background:var(--bg-elevated);border:1px solid var(--border-subtle);border-radius:999px;padding:.4rem .8rem;font-size:.82rem">
            <option value="relevance" ${runtime.searchSort === 'relevance' ? 'selected' : ''}>Relevance</option>
            <option value="popular" ${runtime.searchSort === 'popular' ? 'selected' : ''}>Most Popular</option>
            <option value="newest" ${runtime.searchSort === 'newest' ? 'selected' : ''}>Upload Date</option>
          </select>
        </div>
      </div>
      ${results.length ? `<div class="video-grid">${results.map(renderVideoCard).join('')}</div>` : `<div class="empty-state"><p>No matching videos found.</p></div>`}
    `;
    $('#sr-cat', container).addEventListener('change', (e) => { runtime.searchCategory = e.target.value; renderSearch(container); refreshIcons(); });
    $('#sr-dur', container).addEventListener('change', (e) => { runtime.searchDuration = e.target.value; renderSearch(container); refreshIcons(); });
    $('#sr-sort', container).addEventListener('change', (e) => { runtime.searchSort = e.target.value; renderSearch(container); refreshIcons(); });
    bindCards(container);
  }

  function renderSettings(container) {
    container.innerHTML = `
      <div class="section-header"><h1 class="section-title"><i data-lucide="settings"></i> Profile, Themes &amp; Settings</h1></div>
      <div class="panel-card">
        <form id="settings-form">
          <div class="form-grid">
            <div class="field"><label>Username</label><input id="set-name" type="text" value="${escapeHtml(state.profile.username)}" required /></div>
            <div class="field"><label>Avatar Initials</label><input id="set-init" type="text" maxlength="2" value="${escapeHtml(state.profile.avatarText)}" required /></div>
            <div class="field"><label>Theme</label>
              <select id="set-theme">${THEMES.map((t) => `<option value="${t.id}" ${state.theme === t.id ? 'selected' : ''}>${t.name}</option>`).join('')}</select>
            </div>
          </div>
          <div class="field">
            <label>Preferred Categories</label>
            <div style="display:flex;flex-wrap:wrap;gap:.45rem;margin-top:.25rem">
              ${DATA.CATEGORIES.filter((c) => c !== 'All').map((c) => `
                <label style="display:inline-flex;align-items:center;gap:.35rem;padding:.38rem .7rem;border-radius:999px;background:var(--bg-elevated);font-size:.82rem;cursor:pointer">
                  <input type="checkbox" class="set-cat-chk" value="${escapeHtml(c)}" ${(state.profile.preferredCategories || []).includes(c) ? 'checked' : ''} /> ${escapeHtml(c)}
                </label>
              `).join('')}
            </div>
          </div>
          <button class="btn-primary" type="submit">Save Preferences</button>
        </form>
      </div>
      <div class="panel-card" style="border-color:rgba(255,31,61,0.35)">
        <h3 style="color:var(--accent);margin-bottom:.4rem">Reset Application Data</h3>
        <p style="font-size:.85rem;color:var(--text-secondary);margin-bottom:.75rem">Restores defaults and clears LocalStorage &amp; IndexedDB studio uploads.</p>
        <button id="set-reset-btn" class="btn-secondary" type="button" style="color:var(--accent)">Reset All Local Data</button>
      </div>
    `;
    $('#settings-form', container).addEventListener('submit', (e) => {
      e.preventDefault();
      state.profile.username = $('#set-name', container).value.trim() || 'Alex Rivera';
      state.profile.avatarText = ($('#set-init', container).value.trim() || 'AR').toUpperCase();
      state.profile.preferredCategories = $$('.set-cat-chk:checked', container).map((c) => c.value);
      applyTheme($('#set-theme', container).value);
      $('#profile-btn').textContent = state.profile.avatarText;
      STORAGE.saveState(state);
      toast('Settings saved!', 'success');
    });
    $('#set-reset-btn', container).addEventListener('click', () => {
      state = STORAGE.resetAllState();
      applyTheme(state.theme);
      applyGridDensity(state.gridDensity);
      $('#profile-btn').textContent = state.profile.avatarText;
      navigate('home');
      toast('Application reset to defaults', 'info');
    });
  }

  /* Global Header Dropdowns, Search & Bootstrap */
  const appApi = {
    navigate,
    openWatch,
    openModal,
    closeModal,
    toast,
    grantXP,
    saveProgress,
    markVideoCompleted,
    recordPlaybackSeconds,
    toggleSubscription,
    toggleFocusMode,
    togglePomodoro,
    renderVideoCard,
    bindCards,
    getAllVideos,
    getVisibleVideos,
    getVideoById,
    findFirstLocalVideo,
    getSelectedMood: () => runtime.selectedMood,
    setSelectedMood: (m) => { runtime.selectedMood = m; },
    getDualIds: () => runtime.dualIds,
    setDualId: (pane, id) => { runtime.dualIds[pane] = id; },
    trackObjectUrl: (u) => runtime.objectUrls.push(u)
  };

  function init() {
    applyTheme(state.theme);
    applyGridDensity(state.gridDensity);
    applySidebarState();
    $('#profile-btn').textContent = state.profile.avatarText;
    if (state.focus.active) {
      document.body.classList.add('focus-mode-active');
      $('#focus-banner')?.classList.remove('hidden');
      $('#focus-quick-btn')?.classList.add('active');
    }
    if (state.focus.running) togglePomodoro(true);
    updatePomodoroUI();

    $$('.nav-item, .mobile-nav-btn').forEach((b) => b.addEventListener('click', () => navigate(b.dataset.route)));
    $('#brand-logo').addEventListener('click', (e) => { e.preventDefault(); runtime.homeCategory = 'All'; navigate('home'); });
    $('#sidebar-toggle-btn').addEventListener('click', toggleSidebar);
    $('#sidebar-backdrop').addEventListener('click', () => { document.body.classList.remove('mobile-sidebar-open'); $('#sidebar-backdrop').classList.add('hidden'); });
    $('#upload-nav-btn').addEventListener('click', () => navigate('studio'));
    $('#focus-quick-btn').addEventListener('click', () => toggleFocusMode());
    $('#focus-exit-btn').addEventListener('click', () => toggleFocusMode(false));
    $('#focus-bar-open').addEventListener('click', () => navigate('focus'));
    $('#focus-bar-toggle').addEventListener('click', () => togglePomodoro());
    $('#cmd-palette-trigger').addEventListener('click', openCommandPalette);

    // Theme Picker Dropdown
    $('#theme-menu-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      $('#notif-panel').classList.add('hidden');
      $('#profile-panel').classList.add('hidden');
      const p = $('#theme-panel');
      p.innerHTML = THEMES.map((t) => `
        <button class="menu-action pick-theme-btn" data-tid="${t.id}" type="button">
          <span style="width:14px;height:14px;border-radius:50%;background:${t.dot};border:1px solid var(--border-strong)"></span>
          <span>${t.name}</span>
          ${state.theme === t.id ? '<strong style="margin-left:auto;color:var(--accent)">✓</strong>' : ''}
        </button>
      `).join('');
      p.classList.toggle('hidden');
      $$('.pick-theme-btn', p).forEach((b) => b.addEventListener('click', () => {
        applyTheme(b.dataset.tid);
        p.classList.add('hidden');
        toast(`Theme: ${THEMES.find((x) => x.id === b.dataset.tid).name}`, 'info');
      }));
    });

    // Notifications Dropdown
    const unreadCount = () => state.notifications.filter((n) => !n.read).length;
    const syncBadge = () => { const c = unreadCount(); $('#notif-badge').textContent = String(c); $('#notif-badge').classList.toggle('hidden', c === 0); };
    syncBadge();
    $('#notif-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      $('#theme-panel').classList.add('hidden');
      $('#profile-panel').classList.add('hidden');
      const p = $('#notif-panel');
      p.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:.7rem .95rem;border-bottom:1px solid var(--border-subtle)">
          <strong>Notifications</strong>
          <button id="nf-clear" type="button" style="font-size:.76rem;color:var(--accent);font-weight:600">Mark read</button>
        </div>
        ${state.notifications.map((n) => `
          <button class="suggestion-item nf-go" data-nid="${n.id}" data-vid="${n.videoId}" type="button" style="border-radius:0;padding:.7rem .95rem;border-bottom:1px solid var(--border-subtle);opacity:${n.read ? .6 : 1}">
            <span><strong style="display:block;font-size:.83rem">${escapeHtml(n.title)}</strong><small style="color:var(--text-muted)">${escapeHtml(n.time)}</small></span>
          </button>
        `).join('')}
      `;
      p.classList.toggle('hidden');
      $('#nf-clear', p)?.addEventListener('click', () => { state.notifications.forEach((n) => { n.read = true; }); STORAGE.saveState(state); syncBadge(); p.classList.add('hidden'); });
      $$('.nf-go', p).forEach((b) => b.addEventListener('click', () => {
        const t = state.notifications.find((n) => n.id === b.dataset.nid);
        if (t) t.read = true;
        STORAGE.saveState(state);
        syncBadge();
        p.classList.add('hidden');
        openWatch(b.dataset.vid);
      }));
    });

    // Profile Dropdown
    $('#profile-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      $('#theme-panel').classList.add('hidden');
      $('#notif-panel').classList.add('hidden');
      const p = $('#profile-panel');
      p.innerHTML = `
        <div style="padding:.6rem .75rem;border-bottom:1px solid var(--border-subtle);margin-bottom:.3rem">
          <strong>${escapeHtml(state.profile.username)}</strong>
          <div style="font-size:.75rem;color:var(--text-muted)">Level ${STORAGE.getLevelInfo(state.learning.xp).level} • ${state.learning.xp} XP</div>
        </div>
        <button class="menu-action prof-go" data-r="learning" type="button"><i data-lucide="graduation-cap"></i> Learning Hub</button>
        <button class="menu-action prof-go" data-r="wellbeing" type="button"><i data-lucide="activity"></i> Digital Wellbeing</button>
        <button class="menu-action prof-go" data-r="moments" type="button"><i data-lucide="bookmark"></i> Saved Moments</button>
        <button class="menu-action prof-go" data-r="studio" type="button"><i data-lucide="clapperboard"></i> Creator Studio</button>
        <button class="menu-action prof-go" data-r="settings" type="button"><i data-lucide="settings"></i> Settings</button>
      `;
      p.classList.toggle('hidden');
      refreshIcons();
      $$('.prof-go', p).forEach((b) => b.addEventListener('click', () => { p.classList.add('hidden'); navigate(b.dataset.r); }));
    });

    // Debounced Search + Suggestions + Voice Search
    const sInp = $('#search-input');
    const sBox = $('#search-suggestions');
    let searchTimer = null;
    const drawSuggestions = () => {
      const q = sInp.value.trim().toLowerCase();
      if (!q) {
        if (!state.searchHistory.length) { sBox.classList.add('hidden'); return; }
        sBox.innerHTML = `
          <div style="display:flex;justify-content:space-between;padding:.35rem .6rem;font-size:.74rem;color:var(--text-muted)">
            <span>Recent searches</span>
            <button id="sh-clear-all" type="button" style="color:var(--accent)">Clear</button>
          </div>
          ${state.searchHistory.map((h) => `<button class="suggestion-item sh-pick" data-q="${escapeHtml(h)}" type="button"><span>${escapeHtml(h)}</span></button>`).join('')}
        `;
      } else {
        const hits = getVisibleVideos().filter((v) => v.title.toLowerCase().includes(q) || v.category.toLowerCase().includes(q) || v.tags.some((t) => t.toLowerCase().includes(q))).slice(0, 6);
        sBox.innerHTML = hits.map((v) => `<button class="suggestion-item sh-vid" data-vid="${escapeHtml(v.id)}" type="button"><span>${escapeHtml(v.title)}</span><small style="color:var(--text-muted)">${escapeHtml(v.category)}</small></button>`).join('') || `<div style="padding:.7rem;font-size:.84rem;color:var(--text-muted)">Press Enter to search filters</div>`;
      }
      sBox.classList.remove('hidden');
      $('#sh-clear-all', sBox)?.addEventListener('click', (e) => { e.stopPropagation(); state.searchHistory = []; STORAGE.saveState(state); sBox.classList.add('hidden'); });
      $$('.sh-pick', sBox).forEach((b) => b.addEventListener('click', () => { sInp.value = b.dataset.q; runSearch(b.dataset.q); }));
      $$('.sh-vid', sBox).forEach((b) => b.addEventListener('click', () => { sBox.classList.add('hidden'); openWatch(b.dataset.vid); }));
    };
    const runSearch = (val) => {
      const q = (val || '').trim();
      runtime.searchQuery = q;
      if (q) { state.searchHistory = [q, ...state.searchHistory.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8); STORAGE.saveState(state); }
      sBox.classList.add('hidden');
      navigate('search');
    };
    sInp.addEventListener('focus', drawSuggestions);
    sInp.addEventListener('input', () => {
      $('#search-clear-btn').classList.toggle('hidden', !sInp.value);
      clearTimeout(searchTimer);
      searchTimer = setTimeout(drawSuggestions, 160);
    });
    $('#search-clear-btn').addEventListener('click', () => { sInp.value = ''; $('#search-clear-btn').classList.add('hidden'); drawSuggestions(); });
    $('#search-form').addEventListener('submit', (e) => { e.preventDefault(); runSearch(sInp.value); });

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    $('#voice-search-btn').addEventListener('click', () => {
      if (!SpeechRec) { toast('Voice search not supported in this browser.', 'warning'); return; }
      const r = new SpeechRec();
      r.lang = 'en-US';
      $('#voice-search-btn').classList.add('listening');
      r.onresult = (ev) => { const t = ev.results?.[0]?.[0]?.transcript || ''; sInp.value = t; runSearch(t); };
      r.onend = () => $('#voice-search-btn').classList.remove('listening');
      try { r.start(); } catch { $('#voice-search-btn').classList.remove('listening'); }
    });

    // Global Outside Click & Keyboard Shortcuts (Ctrl+K / Cmd+K)
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#search-form')) sBox.classList.add('hidden');
      if (!e.target.closest('#theme-menu-btn') && !e.target.closest('#theme-panel')) $('#theme-panel').classList.add('hidden');
      if (!e.target.closest('#notif-btn') && !e.target.closest('#notif-panel')) $('#notif-panel').classList.add('hidden');
      if (!e.target.closest('#profile-btn') && !e.target.closest('#profile-panel')) $('#profile-panel').classList.add('hidden');
      if (!e.target.closest('#card-menu-root') && !e.target.closest('.card-menu-btn')) $('#card-menu-root').classList.add('hidden');
      if (e.target === $('#modal-root')) closeModal();
      if (e.target === $('#cmd-palette-root')) { $('#cmd-palette-root').classList.add('hidden'); $('#cmd-palette-root').innerHTML = ''; }
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openCommandPalette();
      } else if (e.key === 'Escape') {
        closeModal();
        $('#cmd-palette-root').classList.add('hidden');
        $('#cmd-palette-root').innerHTML = '';
        sBox.classList.add('hidden');
        $('#theme-panel').classList.add('hidden');
        $('#notif-panel').classList.add('hidden');
        $('#profile-panel').classList.add('hidden');
        $('#card-menu-root').classList.add('hidden');
      }
    });

    window.addEventListener('resize', applySidebarState);

    if (window.location.hash.startsWith('#watch=')) {
      const id = window.location.hash.replace('#watch=', '').trim();
      if (getVideoById(id)) { openWatch(id); return; }
    }
    navigate('home');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
