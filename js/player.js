/**
 * ============================================================================
 * YOUTUBE X — ADVANCED HTML5 VIDEO PLAYER & MINI PLAYER (js/player.js)
 * ============================================================================
 * Features:
 *   - Custom HTML5 controls (play/pause, buffered/played seek, volume, speed)
 *   - Chapter tick markers + hover seek preview tooltip
 *   - A–B segment looping
 *   - WebVTT Captions via HTML5 TextTrack API (when transcript exists)
 *   - Theater Mode, Ambient Cinema Mode, Picture-in-Picture, Double-Click Fullscreen
 *   - Auto-hiding controls during playback + Mobile touch support
 *   - Real-time Digital Wellbeing playback seconds tracking
 *   - Floating Mini Player preserving playback position across navigation
 *   - Graceful offline/network error state offering available local videos
 * ============================================================================
 */

window.YTX_PLAYER = (() => {
  'use strict';

  const STORAGE = window.YTX_STORAGE;

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildWebVttUrl(video) {
    const lines = video.transcript || [];
    if (!lines.length) return '';
    const toVttTime = (sec) => {
      const s = Math.max(0, Number(sec) || 0);
      const hh = String(Math.floor(s / 3600)).padStart(2, '0');
      const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
      const ss = String(Math.floor(s % 60)).padStart(2, '0');
      return `${hh}:${mm}:${ss}.000`;
    };
    let vtt = 'WEBVTT\n\n';
    lines.forEach((entry, idx) => {
      const start = toVttTime(entry.time);
      const nextTime = lines[idx + 1] ? lines[idx + 1].time : Math.max(entry.time + 8, video.durationSec || entry.time + 8);
      vtt += `${idx + 1}\n${start} --> ${toVttTime(nextTime)}\n${entry.text}\n\n`;
    });
    return URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' }));
  }

  const miniState = {
    videoId: null,
    srcUrl: '',
    currentTime: 0,
    wasPlaying: false,
    title: ''
  };

  function closeMiniPlayer() {
    const box = document.getElementById('mini-player');
    const vid = document.getElementById('mini-video');
    if (vid) {
      vid.pause();
      vid.removeAttribute('src');
      vid.load();
    }
    if (box) box.classList.add('hidden');
    miniState.videoId = null;
    miniState.wasPlaying = false;
  }

  function showMiniPlayer(appApi) {
    if (!miniState.videoId || !miniState.srcUrl) return;
    const box = document.getElementById('mini-player');
    const vid = document.getElementById('mini-video');
    const titleEl = document.getElementById('mini-title');
    const playBtn = document.getElementById('mini-play-btn');
    const muteBtn = document.getElementById('mini-mute-btn');
    if (!box || !vid) return;

    titleEl.textContent = miniState.title;
    vid.src = miniState.srcUrl;
    vid.currentTime = miniState.currentTime || 0;
    box.classList.remove('hidden');

    if (miniState.wasPlaying) {
      vid.play().catch(() => {});
    }

    const syncButtons = () => {
      if (playBtn) playBtn.innerHTML = `<i data-lucide="${vid.paused ? 'play' : 'pause'}"></i>`;
      if (muteBtn) muteBtn.innerHTML = `<i data-lucide="${vid.muted ? 'volume-x' : 'volume-2'}"></i>`;
      if (window.lucide) window.lucide.createIcons();
    };
    syncButtons();

    playBtn.onclick = () => {
      if (vid.paused) vid.play().catch(() => {});
      else vid.pause();
      syncButtons();
    };
    muteBtn.onclick = () => {
      vid.muted = !vid.muted;
      syncButtons();
    };
    document.getElementById('mini-expand-btn').onclick = () => {
      const targetId = miniState.videoId;
      const resumeSec = vid.currentTime;
      appApi.saveProgress(targetId, resumeSec);
      closeMiniPlayer();
      appApi.openWatch(targetId);
    };
    document.getElementById('mini-close-btn').onclick = closeMiniPlayer;
  }

  async function mountPlayer(container, video, state, appApi) {
    closeMiniPlayer();
    const historyEntry = state.history.find((h) => h.videoId === video.id);
    const resumeAt = historyEntry ? historyEntry.progressSec : 0;
    const hasQualityVariants = Array.isArray(video.qualitySources) && video.qualitySources.length > 1;
    const hasTranscript = Array.isArray(video.transcript) && video.transcript.length > 0;

    // Official YouTube Embed mode (respects official API limitations without fake custom controls)
    if (video.sourceType === 'youtube-embed') {
      container.innerHTML = `
        <div class="player-ambient-wrap">
          <div class="player-shell">
            <iframe
              src="https://www.youtube-nocookie.com/embed/${escapeHtml(video.youtubeId)}?rel=0"
              title="${escapeHtml(video.title)}"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowfullscreen>
            </iframe>
          </div>
        </div>
        <p style="font-size:.78rem;color:var(--text-muted);margin-top:.45rem">
          Official YouTube Embedded Player — playback controls are managed directly by YouTube's player API.
        </p>
      `;
      return {
        seekTo: () => {},
        getCurrentTime: () => 0,
        cleanup: () => {}
      };
    }

    const chaptersHtml = (video.chapters || []).map((ch) => {
      const pct = video.durationSec ? Math.min(98, Math.max(1, (ch.time / video.durationSec) * 100)) : 0;
      return `<span class="chapter-marker-dot" style="left:${pct}%" title="${escapeHtml(ch.label)}"></span>`;
    }).join('');

    container.innerHTML = `
      <div class="player-ambient-wrap">
        <div id="player-shell" class="player-shell">
          <video id="ytx-video" playsinline preload="metadata" poster="${escapeHtml(video.thumbnail)}" crossorigin="anonymous"></video>

          <div id="player-error-overlay" class="player-error-overlay hidden">
            <i data-lucide="wifi-off" style="width:36px;height:36px;color:var(--accent)"></i>
            <h3>Unable to Stream Remote Media</h3>
            <p style="font-size:.86rem;color:var(--text-secondary);max-width:42ch">
              This remote source could not be loaded (network offline or host unavailable). Switch to a verified local offline video for instant playback.
            </p>
            <div style="display:flex;gap:.5rem;flex-wrap:wrap;justify-content:center">
              <button id="play-offline-fallback-btn" class="btn-primary" type="button">Play Available Local Video</button>
              <button id="retry-video-btn" class="btn-secondary" type="button">Retry Source</button>
            </div>
          </div>

          <div id="player-controls" class="player-controls">
            <div id="timeline-wrap" class="timeline-wrap">
              <div class="timeline-track">
                <div id="tl-buffered" class="timeline-buffered" style="width:0%"></div>
                <div id="tl-played" class="timeline-played" style="width:0%"></div>
                <div id="tl-ab-loop" class="timeline-ab-loop hidden"></div>
                ${chaptersHtml}
              </div>
              <input id="seek-slider" class="seek-input-overlay" type="range" min="0" max="${Math.max(1, video.durationSec || 60)}" step="0.2" value="${resumeAt}" aria-label="Seek video position" />
              <div id="seek-preview-tip" class="seek-preview-tooltip hidden">00:00</div>
            </div>

            <div class="controls-row">
              <div class="controls-left">
                <button id="ctrl-play" class="ctrl-btn" type="button" aria-label="Play or pause"><i data-lucide="play"></i></button>
                <button id="ctrl-rew" class="ctrl-btn" type="button" aria-label="Rewind 10 seconds"><i data-lucide="rotate-ccw"></i></button>
                <button id="ctrl-fwd" class="ctrl-btn" type="button" aria-label="Forward 10 seconds"><i data-lucide="rotate-cw"></i></button>
                <button id="ctrl-mute" class="ctrl-btn" type="button" aria-label="Mute or unmute"><i data-lucide="volume-2"></i></button>
                <input id="ctrl-volume" class="volume-slider" type="range" min="0" max="1" step="0.05" value="0.85" aria-label="Volume" />
                <span id="ctrl-time" class="time-readout tabular-nums" style="font-size:.76rem;padding:0 .35rem">${formatTime(resumeAt)} / ${escapeHtml(video.durationText)}</span>
              </div>

              <div class="controls-right">
                <button id="ctrl-ab-a" class="ctrl-pill" type="button" title="Set Loop Start A">A</button>
                <button id="ctrl-ab-b" class="ctrl-pill" type="button" title="Set Loop End B">B</button>
                <button id="ctrl-ab-clear" class="ctrl-pill hidden" type="button" title="Clear A-B Loop">Clear</button>
                ${hasTranscript ? `<button id="ctrl-cc" class="ctrl-pill" type="button" title="Toggle Captions">CC</button>` : ''}
                ${hasQualityVariants ? `
                  <select id="ctrl-quality" class="speed-select" aria-label="Video quality">
                    ${video.qualitySources.map((q) => `<option value="${escapeHtml(q.url)}">${escapeHtml(q.label)}</option>`).join('')}
                  </select>
                ` : `<span class="ctrl-pill" title="Native source resolution">${escapeHtml(video.resolutionLabel || 'HD')}</span>`}
                <select id="ctrl-speed" class="speed-select" aria-label="Playback speed">
                  <option value="0.5">0.5x</option>
                  <option value="0.75">0.75x</option>
                  <option value="1" selected>1x</option>
                  <option value="1.25">1.25x</option>
                  <option value="1.5">1.5x</option>
                  <option value="2">2x</option>
                </select>
                <label style="display:inline-flex;align-items:center;gap:3px;font-size:.72rem;cursor:pointer;margin:0 4px">
                  <input id="ctrl-autoplay" type="checkbox" ${state.autoplay ? 'checked' : ''} /> Auto
                </label>
                <button id="ctrl-snap" class="ctrl-btn" type="button" title="Capture Frame Snapshot (.png)" aria-label="Capture snapshot"><i data-lucide="camera"></i></button>
                <button id="ctrl-mini" class="ctrl-btn" type="button" title="Floating Mini Player" aria-label="Mini player"><i data-lucide="picture-in-picture"></i></button>
                <button id="ctrl-pip" class="ctrl-btn" type="button" title="Picture-in-Picture" aria-label="Picture in Picture"><i data-lucide="picture-in-picture-2"></i></button>
                <button id="ctrl-theater" class="ctrl-btn" type="button" title="Theater Mode (T)" aria-label="Theater mode"><i data-lucide="rectangle-horizontal"></i></button>
                <button id="ctrl-cinema" class="ctrl-btn" type="button" title="Ambient Cinema Mode (C)" aria-label="Cinema mode"><i data-lucide="tv"></i></button>
                <button id="ctrl-fullscreen" class="ctrl-btn" type="button" title="Fullscreen (F)" aria-label="Fullscreen"><i data-lucide="maximize"></i></button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    const shell = document.getElementById('player-shell');
    const videoEl = document.getElementById('ytx-video');
    const errOverlay = document.getElementById('player-error-overlay');
    const seekSlider = document.getElementById('seek-slider');
    const playedBar = document.getElementById('tl-played');
    const bufferedBar = document.getElementById('tl-buffered');
    const abBar = document.getElementById('tl-ab-loop');
    const previewTip = document.getElementById('seek-preview-tip');
    const playBtn = document.getElementById('ctrl-play');
    const muteBtn = document.getElementById('ctrl-mute');
    const volSlider = document.getElementById('ctrl-volume');
    const timeReadout = document.getElementById('ctrl-time');

    let loopA = null;
    let loopB = null;
    let hideControlsTimer = null;
    let lastSavedSec = -1;
    let lastTickTs = performance.now();
    let vttUrl = '';
    let trackEl = null;
    let activeSrcUrl = '';
    let blobUrl = '';

    // Attach real WebVTT captions track when transcript exists
    if (hasTranscript) {
      vttUrl = buildWebVttUrl(video);
      trackEl = document.createElement('track');
      trackEl.kind = 'subtitles';
      trackEl.label = 'English';
      trackEl.srclang = 'en';
      trackEl.src = vttUrl;
      videoEl.appendChild(trackEl);
      trackEl.track.mode = 'hidden';
    }

    // Load video URL (IndexedDB Blob for local Studio upload OR catalog URL)
    if (video.isStudioUpload) {
      try {
        const blob = await STORAGE.getVideoBlob(video.id);
        if (blob) {
          blobUrl = URL.createObjectURL(blob);
          activeSrcUrl = blobUrl;
          videoEl.src = blobUrl;
        } else {
          errOverlay.classList.remove('hidden');
        }
      } catch {
        errOverlay.classList.remove('hidden');
      }
    } else {
      activeSrcUrl = video.videoUrl;
      videoEl.src = activeSrcUrl;
    }

    videoEl.volume = 0.85;

    function updateTimelineUI() {
      const dur = Number.isFinite(videoEl.duration) && videoEl.duration > 0 ? videoEl.duration : (video.durationSec || 1);
      const cur = videoEl.currentTime || 0;
      seekSlider.max = String(dur);
      seekSlider.value = String(cur);
      playedBar.style.width = `${Math.min(100, (cur / dur) * 100)}%`;
      timeReadout.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
      if (videoEl.buffered && videoEl.buffered.length > 0) {
        const bufEnd = videoEl.buffered.end(videoEl.buffered.length - 1);
        bufferedBar.style.width = `${Math.min(100, (bufEnd / dur) * 100)}%`;
      }
      if (loopA !== null && loopB !== null && loopB > loopA) {
        abBar.classList.remove('hidden');
        abBar.style.left = `${(loopA / dur) * 100}%`;
        abBar.style.width = `${((loopB - loopA) / dur) * 100}%`;
      } else {
        abBar.classList.add('hidden');
      }
    }

    function scheduleAutoHide() {
      shell.classList.remove('controls-hidden');
      clearTimeout(hideControlsTimer);
      if (!videoEl.paused) {
        hideControlsTimer = setTimeout(() => {
          shell.classList.add('controls-hidden');
        }, 2600);
      }
    }

    shell.addEventListener('mousemove', scheduleAutoHide);
    shell.addEventListener('touchstart', scheduleAutoHide, { passive: true });

    videoEl.addEventListener('loadedmetadata', () => {
      errOverlay.classList.add('hidden');
      if (resumeAt > 0 && videoEl.duration && resumeAt < videoEl.duration - 2) {
        videoEl.currentTime = resumeAt;
      }
      updateTimelineUI();
    });

    videoEl.addEventListener('timeupdate', () => {
      const now = performance.now();
      const dt = (now - lastTickTs) / 1000;
      lastTickTs = now;

      if (!videoEl.paused && !videoEl.ended && dt > 0 && dt < 2.5) {
        appApi.recordPlaybackSeconds(video, dt);
      }

      if (loopA !== null && loopB !== null && loopB > loopA && videoEl.currentTime >= loopB) {
        videoEl.currentTime = loopA;
      }

      updateTimelineUI();

      const rounded = Math.floor(videoEl.currentTime);
      if (Math.abs(rounded - lastSavedSec) >= 3) {
        lastSavedSec = rounded;
        appApi.saveProgress(video.id, rounded);
      }

      // Broadcast time for live transcript sync
      window.dispatchEvent(new CustomEvent('ytx:timeupdate', { detail: { videoId: video.id, time: videoEl.currentTime } }));

      // Live Ambilight Frame Color Sampling (safe CORS-guarded fallback)
      if (!videoEl.paused && videoEl.videoWidth > 0 && (!videoEl._lastAmbi || now - videoEl._lastAmbi > 600)) {
        videoEl._lastAmbi = now;
        try {
          if (!videoEl._ambiCanvas) {
            videoEl._ambiCanvas = document.createElement('canvas');
            videoEl._ambiCanvas.width = 8;
            videoEl._ambiCanvas.height = 5;
          }
          const actx = videoEl._ambiCanvas.getContext('2d', { willReadFrequently: true });
          actx.drawImage(videoEl, 0, 0, 8, 5);
          const px = actx.getImageData(0, 0, 8, 5).data;
          let r = 0, g = 0, b = 0, count = px.length / 4;
          for (let i = 0; i < px.length; i += 4) { r += px[i]; g += px[i + 1]; b += px[i + 2]; }
          document.documentElement.style.setProperty('--dynamic-ambient', `rgba(${Math.round(r / count)}, ${Math.round(g / count)}, ${Math.round(b / count)}, 0.42)`);
        } catch {
          // Cross-origin stream without CORS headers: keep tasteful static theme glow
        }
      }
    });

    videoEl.addEventListener('play', () => {
      lastTickTs = performance.now();
      playBtn.innerHTML = `<i data-lucide="pause"></i>`;
      if (window.lucide) window.lucide.createIcons();
      scheduleAutoHide();
    });

    videoEl.addEventListener('pause', () => {
      playBtn.innerHTML = `<i data-lucide="play"></i>`;
      if (window.lucide) window.lucide.createIcons();
      shell.classList.remove('controls-hidden');
    });

    videoEl.addEventListener('ended', () => {
      appApi.markVideoCompleted(video.id);
      if (state.autoplay && state.queue.length) {
        const nextId = state.queue.shift();
        STORAGE.saveState(state);
        if (nextId && nextId !== video.id) {
          appApi.toast('Autoplaying next queued video...', 'info');
          appApi.openWatch(nextId);
        }
      }
    });

    videoEl.addEventListener('error', () => {
      errOverlay.classList.remove('hidden');
    });

    document.getElementById('play-offline-fallback-btn')?.addEventListener('click', () => {
      const localVid = appApi.findFirstLocalVideo();
      if (localVid) appApi.openWatch(localVid.id);
    });

    document.getElementById('retry-video-btn')?.addEventListener('click', () => {
      errOverlay.classList.add('hidden');
      videoEl.load();
    });

    // Seek & Hover Preview Tooltip
    seekSlider.addEventListener('input', (e) => {
      videoEl.currentTime = Number(e.target.value);
      updateTimelineUI();
    });

    seekSlider.addEventListener('mousemove', (e) => {
      const rect = seekSlider.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const dur = Number.isFinite(videoEl.duration) && videoEl.duration > 0 ? videoEl.duration : (video.durationSec || 60);
      const sec = ratio * dur;
      const chap = [...(video.chapters || [])].reverse().find((c) => sec >= c.time);
      previewTip.textContent = chap ? `${formatTime(sec)} • ${chap.label}` : formatTime(sec);
      previewTip.style.left = `${ratio * 100}%`;
      previewTip.classList.remove('hidden');
    });

    seekSlider.addEventListener('mouseleave', () => previewTip.classList.add('hidden'));

    const togglePlay = () => {
      if (videoEl.paused) videoEl.play().catch(() => {});
      else videoEl.pause();
    };

    playBtn.addEventListener('click', togglePlay);
    videoEl.addEventListener('click', togglePlay);
    videoEl.addEventListener('dblclick', () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else shell.requestFullscreen?.().catch(() => {});
    });

    document.getElementById('ctrl-rew').addEventListener('click', () => {
      videoEl.currentTime = Math.max(0, videoEl.currentTime - 10);
    });
    document.getElementById('ctrl-fwd').addEventListener('click', () => {
      videoEl.currentTime = Math.min(videoEl.duration || 9999, videoEl.currentTime + 10);
    });

    muteBtn.addEventListener('click', () => {
      videoEl.muted = !videoEl.muted;
      muteBtn.innerHTML = `<i data-lucide="${videoEl.muted ? 'volume-x' : 'volume-2'}"></i>`;
      if (window.lucide) window.lucide.createIcons();
    });

    volSlider.addEventListener('input', (e) => {
      videoEl.volume = Number(e.target.value);
      videoEl.muted = videoEl.volume === 0;
      muteBtn.innerHTML = `<i data-lucide="${videoEl.muted ? 'volume-x' : 'volume-2'}"></i>`;
      if (window.lucide) window.lucide.createIcons();
    });

    document.getElementById('ctrl-speed').addEventListener('change', (e) => {
      videoEl.playbackRate = Number(e.target.value);
    });

    document.getElementById('ctrl-quality')?.addEventListener('change', (e) => {
      const t = videoEl.currentTime;
      const wasPlaying = !videoEl.paused;
      activeSrcUrl = e.target.value;
      videoEl.src = activeSrcUrl;
      videoEl.currentTime = t;
      if (wasPlaying) videoEl.play().catch(() => {});
    });

    document.getElementById('ctrl-autoplay').addEventListener('change', (e) => {
      state.autoplay = e.target.checked;
      STORAGE.saveState(state);
    });

    // A–B Segment Loop
    const btnA = document.getElementById('ctrl-ab-a');
    const btnB = document.getElementById('ctrl-ab-b');
    const btnClr = document.getElementById('ctrl-ab-clear');
    btnA.addEventListener('click', () => {
      loopA = videoEl.currentTime;
      btnA.classList.add('active');
      btnClr.classList.remove('hidden');
      updateTimelineUI();
      appApi.toast(`Loop Point A set at ${formatTime(loopA)}`, 'info');
    });
    btnB.addEventListener('click', () => {
      loopB = videoEl.currentTime;
      if (loopA === null || loopB <= loopA) {
        loopA = Math.max(0, loopB - 8);
        btnA.classList.add('active');
      }
      btnB.classList.add('active');
      btnClr.classList.remove('hidden');
      updateTimelineUI();
      appApi.toast(`Looping ${formatTime(loopA)} → ${formatTime(loopB)}`, 'success');
    });
    btnClr.addEventListener('click', () => {
      loopA = null;
      loopB = null;
      btnA.classList.remove('active');
      btnB.classList.remove('active');
      btnClr.classList.add('hidden');
      updateTimelineUI();
    });

    // Captions toggle
    document.getElementById('ctrl-cc')?.addEventListener('click', (e) => {
      if (!trackEl) return;
      const showing = trackEl.track.mode === 'showing';
      trackEl.track.mode = showing ? 'hidden' : 'showing';
      e.currentTarget.classList.toggle('active', !showing);
    });

    // Theater & Ambient Cinema Mode
    document.getElementById('ctrl-theater').addEventListener('click', () => {
      document.getElementById('watch-layout')?.classList.toggle('theater-mode');
    });

    const toggleCinemaMode = (force) => {
      const active = typeof force === 'boolean' ? force : !document.body.classList.contains('cinema-mode-active');
      document.body.classList.toggle('cinema-mode-active', active);
      document.getElementById('cinema-exit-bar')?.classList.toggle('hidden', !active);
    };
    document.getElementById('ctrl-cinema').addEventListener('click', () => toggleCinemaMode());
    document.getElementById('cinema-exit-btn').onclick = () => toggleCinemaMode(false);

    // Frame Snapshot (.png)
    document.getElementById('ctrl-snap')?.addEventListener('click', () => {
      try {
        const snapCanvas = document.createElement('canvas');
        snapCanvas.width = videoEl.videoWidth || 1280;
        snapCanvas.height = videoEl.videoHeight || 720;
        snapCanvas.getContext('2d').drawImage(videoEl, 0, 0, snapCanvas.width, snapCanvas.height);
        const url = snapCanvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = `${video.id}-${Math.floor(videoEl.currentTime)}s.png`;
        a.click();
        appApi.toast('Captured HD video frame snapshot!', 'success');
      } catch {
        appApi.toast('Snapshot blocked by remote host CORS policy (works on local videos).', 'warning');
      }
    });

    // Floating Mini Player trigger
    document.getElementById('ctrl-mini').addEventListener('click', () => {
      miniState.videoId = video.id;
      miniState.srcUrl = activeSrcUrl;
      miniState.currentTime = videoEl.currentTime;
      miniState.wasPlaying = !videoEl.paused;
      miniState.title = video.title;
      appApi.navigate('home');
      showMiniPlayer(appApi);
    });

    // Native Picture-in-Picture
    document.getElementById('ctrl-pip').addEventListener('click', async () => {
      if (!document.pictureInPictureEnabled) {
        appApi.toast('Picture-in-Picture is not supported in this browser.', 'warning');
        return;
      }
      try {
        if (document.pictureInPictureElement) await document.exitPictureInPicture();
        else await videoEl.requestPictureInPicture();
      } catch {
        appApi.toast('Start playback first to use Picture-in-Picture.', 'info');
      }
    });

    document.getElementById('ctrl-fullscreen').addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else shell.requestFullscreen?.().catch(() => {});
    });

    // Keyboard shortcuts
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag)) return;
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'k') { e.preventDefault(); togglePlay(); }
      else if (k === 'j' || e.key === 'ArrowLeft') { e.preventDefault(); videoEl.currentTime = Math.max(0, videoEl.currentTime - 10); }
      else if (k === 'l' || e.key === 'ArrowRight') { e.preventDefault(); videoEl.currentTime = Math.min(videoEl.duration || 9999, videoEl.currentTime + 10); }
      else if (k === 'm') { muteBtn.click(); }
      else if (k === 'f') { document.getElementById('ctrl-fullscreen').click(); }
      else if (k === 't') { document.getElementById('ctrl-theater').click(); }
      else if (k === 'c') { toggleCinemaMode(); }
      else if (e.key === 'Escape' && document.body.classList.contains('cinema-mode-active')) { toggleCinemaMode(false); }
    };
    document.addEventListener('keydown', onKeyDown);

    return {
      seekTo: (sec) => {
        videoEl.currentTime = Math.max(0, Math.min(sec, videoEl.duration || video.durationSec || 9999));
        updateTimelineUI();
      },
      getCurrentTime: () => videoEl.currentTime || 0,
      cleanup: () => {
        // Save mini-player handoff state if user navigates away while playing
        if (!videoEl.paused && activeSrcUrl && !video.isStudioUpload) {
          miniState.videoId = video.id;
          miniState.srcUrl = activeSrcUrl;
          miniState.currentTime = videoEl.currentTime;
          miniState.wasPlaying = true;
          miniState.title = video.title;
        }
        document.documentElement.style.removeProperty('--dynamic-ambient');
        clearTimeout(hideControlsTimer);
        document.removeEventListener('keydown', onKeyDown);
        toggleCinemaMode(false);
        videoEl.pause();
        videoEl.removeAttribute('src');
        if (vttUrl) URL.revokeObjectURL(vttUrl);
        if (blobUrl) URL.revokeObjectURL(blobUrl);
      }
    };
  }

  return {
    formatTime,
    mountPlayer,
    showMiniPlayer,
    closeMiniPlayer,
    hasPendingMini: () => Boolean(miniState.videoId && miniState.wasPlaying)
  };
})();
