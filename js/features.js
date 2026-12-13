/**
 * ============================================================================
 * YOUTUBE X — SPECIALIZED FEATURE MODULES (js/features.js)
 * ============================================================================
 * Handles:
 *   - Watch Side Panel (Smart Assistant, Timestamped Notes, Bookmarks, Queue, Related)
 *   - Mood-Based Discovery + Surprise Me
 *   - Dual Watch Mode (Side-by-Side Comparison)
 *   - Saved Moments Page
 *   - Focus Mode (Customizable Pomodoro + Goals)
 *   - Learning Hub + Gamification (XP, Levels, Badges, Flashcards, Quizzes)
 *   - Digital Wellbeing Dashboard (Chart.js + SVG fallback)
 *   - Creator Studio (IndexedDB Upload + Homepage Card Preview)
 *   - Vertical Shorts Feed
 * ============================================================================
 */

window.YTX_FEATURES = (() => {
  'use strict';

  const STORAGE = window.YTX_STORAGE;
  const PLAYER = window.YTX_PLAYER;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* --------------------------------------------------------------------------
   * 1. Watch Side Panel (Assistant / Notes / Bookmarks / Queue / Related)
   * -------------------------------------------------------------------------- */
  function renderWatchSidePanel(body, tab, video, state, playerApi, appApi) {
    if (!body) return;

    if (tab === 'assistant') {
      const hasTranscript = (video.transcript || []).length > 0;
      body.innerHTML = `
        <span style="display:inline-flex;align-items:center;gap:.35rem;padding:.22rem .6rem;border-radius:999px;background:var(--focus-soft);color:var(--focus-accent);font-size:.72rem;font-weight:700;margin-bottom:.75rem">
          <i data-lucide="cpu" style="width:13px;height:13px"></i> Simulated Assistant (Curated Data &amp; Keyword Match)
        </span>

        <div style="margin-bottom:1rem">
          <h4 style="font-size:.78rem;text-transform:uppercase;color:var(--text-muted);margin-bottom:.35rem">Video Summary</h4>
          <p style="font-size:.86rem;color:var(--text-secondary)">${escapeHtml(video.assistant?.summary || video.description)}</p>
        </div>

        <div style="margin-bottom:1rem">
          <h4 style="font-size:.78rem;text-transform:uppercase;color:var(--text-muted);margin-bottom:.35rem">Key Points</h4>
          <ul style="margin:0;padding-left:1.1rem;font-size:.84rem;color:var(--text-secondary);display:flex;flex-direction:column;gap:.3rem">
            ${(video.assistant?.keyPoints || []).map((k) => `<li>${escapeHtml(k)}</li>`).join('')}
          </ul>
        </div>

        ${(video.assistant?.terms || []).length ? `
          <div style="margin-bottom:1rem">
            <h4 style="font-size:.78rem;text-transform:uppercase;color:var(--text-muted);margin-bottom:.4rem">Key Terminology</h4>
            <div style="display:flex;flex-direction:column;gap:.35rem">
              ${video.assistant.terms.map((t) => `
                <div style="padding:.5rem .65rem;border-radius:10px;background:var(--bg-elevated);font-size:.82rem">
                  <strong>${escapeHtml(t.term)}:</strong> <span style="color:var(--text-secondary)">${escapeHtml(t.def)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${(video.chapters || []).length ? `
          <div style="margin-bottom:1rem">
            <h4 style="font-size:.78rem;text-transform:uppercase;color:var(--text-muted);margin-bottom:.4rem">Chapters</h4>
            ${video.chapters.map((c) => `
              <button class="menu-action side-jump-btn" data-sec="${c.time}" type="button" style="background:var(--bg-elevated);margin-bottom:.35rem">
                <strong style="color:var(--accent)">${PLAYER.formatTime(c.time)}</strong>
                <span>${escapeHtml(c.label)}</span>
              </button>
            `).join('')}
          </div>
        ` : ''}

        <div style="margin-bottom:1rem">
          <h4 style="font-size:.78rem;text-transform:uppercase;color:var(--text-muted);margin-bottom:.4rem">Suggested Questions &amp; Transcript Search</h4>
          ${(video.assistant?.qaPairs || []).map((qa, i) => `
            <button class="menu-action side-qa-btn" data-idx="${i}" type="button" style="background:var(--bg-elevated);margin-bottom:.35rem;font-size:.82rem">
              ${escapeHtml(qa.q)}
            </button>
          `).join('')}

          <form id="side-transcript-form" style="display:flex;gap:.4rem;margin-top:.5rem">
            <input id="side-transcript-inp" type="text" placeholder="${hasTranscript ? 'Search transcript or ask topic...' : 'Search video summary...'}" style="flex:1;min-width:0;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:8px;padding:.45rem .65rem;font-size:.83rem" />
            <button class="btn-primary" type="submit" style="height:34px;padding:0 .75rem;font-size:.8rem">Find</button>
          </form>
          <div id="side-assistant-out" class="hidden" style="margin-top:.5rem;padding:.7rem;border-radius:10px;background:var(--bg-elevated);border:1px solid var(--border-strong);font-size:.84rem"></div>
        </div>

        ${hasTranscript ? `
          <div style="margin-bottom:1rem">
            <h4 style="font-size:.78rem;text-transform:uppercase;color:var(--text-muted);margin-bottom:.4rem">Interactive Live Transcript</h4>
            <div id="live-transcript-box" style="display:flex;flex-direction:column;gap:.25rem;max-height:175px;overflow-y:auto">
              ${video.transcript.map((line, ti) => `
                <button class="transcript-line-btn" data-tidx="${ti}" data-sec="${line.time}" type="button">
                  <strong style="color:var(--accent);flex-shrink:0">${PLAYER.formatTime(line.time)}</strong>
                  <span>${escapeHtml(line.text)}</span>
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${(video.assistant?.quiz || []).length ? `
          <div style="margin-bottom:1rem">
            <h4 style="font-size:.78rem;text-transform:uppercase;color:var(--text-muted);margin-bottom:.4rem">Quick Quiz (+30 XP)</h4>
            ${video.assistant.quiz.map((qz, qi) => `
              <div style="padding:.65rem;border-radius:12px;background:var(--bg-elevated);margin-bottom:.5rem">
                <p style="font-size:.84rem;font-weight:600;margin-bottom:.45rem">${qi + 1}. ${escapeHtml(qz.question)}</p>
                ${qz.options.map((opt, oi) => `
                  <button class="menu-action side-quiz-opt" data-qi="${qi}" data-oi="${oi}" type="button" style="background:var(--bg-surface);margin-bottom:.3rem;font-size:.82rem">${escapeHtml(opt)}</button>
                `).join('')}
                <div id="sq-fb-${qi}" style="font-size:.78rem;margin-top:.35rem"></div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${(video.assistant?.flashcards || []).length ? `
          <div>
            <h4 style="font-size:.78rem;text-transform:uppercase;color:var(--text-muted);margin-bottom:.4rem">Quick Revision Cards (Click to Flip)</h4>
            ${video.assistant.flashcards.map((fc, fi) => `
              <button class="flashcard side-flashcard" data-fi="${fi}" data-flipped="0" type="button" style="width:100%;min-height:76px;margin-bottom:.45rem;text-align:left;padding:.75rem">
                <small style="color:var(--accent);font-weight:700">CARD ${fi + 1}</small>
                <span class="fc-text" style="font-size:.84rem;font-weight:600">${escapeHtml(fc.front)}</span>
              </button>
            `).join('')}
          </div>
        ` : ''}
      `;

      body.querySelectorAll('.side-jump-btn').forEach((b) => b.addEventListener('click', () => playerApi.seekTo(Number(b.dataset.sec))));
      body.querySelectorAll('.transcript-line-btn').forEach((b) => b.addEventListener('click', () => playerApi.seekTo(Number(b.dataset.sec))));

      if (hasTranscript) {
        const onTimeSync = (ev) => {
          if (ev.detail?.videoId !== video.id) return;
          const t = ev.detail.time || 0;
          const lines = body.querySelectorAll('.transcript-line-btn');
          let activeIdx = 0;
          video.transcript.forEach((ln, i) => { if (t >= ln.time) activeIdx = i; });
          lines.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
        };
        window.addEventListener('ytx:timeupdate', onTimeSync);
      }
      body.querySelectorAll('.side-qa-btn').forEach((b) => {
        b.addEventListener('click', () => {
          const qa = video.assistant.qaPairs[Number(b.dataset.idx)];
          const out = body.querySelector('#side-assistant-out');
          out.innerHTML = `<strong>${escapeHtml(qa.q)}</strong><p style="margin-top:.25rem;color:var(--text-secondary)">${escapeHtml(qa.a)}</p>`;
          out.classList.remove('hidden');
        });
      });

      body.querySelector('#side-transcript-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = body.querySelector('#side-transcript-inp').value.trim().toLowerCase();
        if (!q) return;
        const words = q.split(/\s+/).filter((w) => w.length > 2);
        const tHit = (video.transcript || []).find((line) => words.some((w) => line.text.toLowerCase().includes(w)));
        const qaHit = (video.assistant?.qaPairs || []).find((qa) => words.some((w) => (qa.q + ' ' + qa.a).toLowerCase().includes(w)));
        const out = body.querySelector('#side-assistant-out');
        if (tHit) {
          out.innerHTML = `<strong>Transcript (${PLAYER.formatTime(tHit.time)}):</strong> <p style="margin-top:.25rem;color:var(--text-secondary)">${escapeHtml(tHit.text)}</p>`;
        } else if (qaHit) {
          out.innerHTML = `<strong>Topic Explanation:</strong> <p style="margin-top:.25rem;color:var(--text-secondary)">${escapeHtml(qaHit.a)}</p>`;
        } else {
          out.innerHTML = `<strong>Curated Overview:</strong> <p style="margin-top:.25rem;color:var(--text-secondary)">${escapeHtml(video.assistant?.summary || video.description)}</p>`;
        }
        out.classList.remove('hidden');
      });

      body.querySelectorAll('.side-quiz-opt').forEach((btn) => {
        btn.addEventListener('click', () => {
          const qi = Number(btn.dataset.qi);
          const oi = Number(btn.dataset.oi);
          const qz = video.assistant.quiz[qi];
          const fb = body.querySelector(`#sq-fb-${qi}`);
          if (oi === qz.correct) {
            fb.style.color = 'var(--success)';
            fb.textContent = `Correct! ${qz.explanation}`;
            appApi.grantXP(30, 'quiz-ace', 'Video quiz answered correctly (+30 XP)');
          } else {
            fb.style.color = 'var(--accent)';
            fb.textContent = `Not quite — ${qz.explanation}`;
          }
        });
      });

      body.querySelectorAll('.side-flashcard').forEach((card) => {
        card.addEventListener('click', () => {
          const fc = video.assistant.flashcards[Number(card.dataset.fi)];
          const flipped = card.dataset.flipped === '1';
          card.dataset.flipped = flipped ? '0' : '1';
          card.querySelector('.fc-text').textContent = flipped ? fc.front : fc.back;
        });
      });
    } else if (tab === 'notes') {
      const colors = ['#ff1f3d', '#38bdf8', '#10b981', '#f59e0b', '#a855f7'];
      let activeColor = colors[0];
      body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem">
          <strong>Smart Notebook</strong>
          <button id="export-notes-txt" class="btn-secondary" type="button" style="height:30px;padding:0 .65rem;font-size:.76rem"><i data-lucide="download"></i> Export .txt</button>
        </div>
        <form id="note-create-form" style="margin-bottom:.85rem">
          <textarea id="note-body-inp" rows="2" placeholder="Write a timestamped note..." required style="width:100%;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:10px;padding:.55rem .7rem;font-size:.86rem"></textarea>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:.45rem">
            <div style="display:flex;gap:.35rem;align-items:center">
              ${colors.map((c, idx) => `<button type="button" class="note-color-dot" data-color="${c}" aria-label="Color ${c}" style="width:18px;height:18px;border-radius:50%;background:${c};border:2px solid ${idx === 0 ? '#fff' : 'transparent'}"></button>`).join('')}
            </div>
            <button class="btn-primary" type="submit" style="height:32px;font-size:.8rem">Save Note</button>
          </div>
        </form>
        <div class="field" style="margin-bottom:.75rem">
          <input id="note-filter-inp" type="text" placeholder="Search notes..." />
        </div>
        <div id="note-list-box"></div>
      `;

      body.querySelectorAll('.note-color-dot').forEach((dot) => {
        dot.addEventListener('click', () => {
          activeColor = dot.dataset.color;
          body.querySelectorAll('.note-color-dot').forEach((d) => { d.style.borderColor = d === dot ? '#fff' : 'transparent'; });
        });
      });

      const drawNotes = (filter = '') => {
        const box = body.querySelector('#note-list-box');
        const ft = filter.trim().toLowerCase();
        const items = (state.notes[video.id] || [])
          .filter((n) => !ft || n.text.toLowerCase().includes(ft))
          .sort((a, b) => a.timeSec - b.timeSec);
        box.innerHTML = items.length ? items.map((n) => `
          <div class="note-card" style="border-left-color:${escapeHtml(n.color || '#ff1f3d')}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.3rem">
              <button class="timestamp-link note-seek-btn" data-sec="${n.timeSec}" type="button">${PLAYER.formatTime(n.timeSec)}</button>
              <div style="display:flex;gap:.45rem">
                <button class="note-edit-trigger" data-nid="${escapeHtml(n.id)}" type="button" style="font-size:.75rem;color:var(--text-muted)">Edit</button>
                <button class="note-del-trigger" data-nid="${escapeHtml(n.id)}" type="button" style="font-size:.75rem;color:var(--accent)">Delete</button>
              </div>
            </div>
            <p style="font-size:.85rem">${escapeHtml(n.text)}</p>
          </div>
        `).join('') : `<p style="font-size:.84rem;color:var(--text-muted)">No timestamped notes for this video yet.</p>`;

        box.querySelectorAll('.note-seek-btn').forEach((b) => b.addEventListener('click', () => playerApi.seekTo(Number(b.dataset.sec))));
        box.querySelectorAll('.note-del-trigger').forEach((b) => b.addEventListener('click', () => {
          state.notes[video.id] = (state.notes[video.id] || []).filter((x) => x.id !== b.dataset.nid);
          STORAGE.saveState(state);
          drawNotes(body.querySelector('#note-filter-inp').value);
        }));
        box.querySelectorAll('.note-edit-trigger').forEach((b) => b.addEventListener('click', () => {
          const note = (state.notes[video.id] || []).find((x) => x.id === b.dataset.nid);
          if (!note) return;
          appApi.openModal(`
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem">
              <h3>Edit Note (${PLAYER.formatTime(note.timeSec)})</h3>
              <button id="modal-close-btn" class="icon-btn" type="button"><i data-lucide="x"></i></button>
            </div>
            <form id="edit-note-form">
              <textarea id="edit-note-txt" rows="4" required style="width:100%;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:10px;padding:.6rem">${escapeHtml(note.text)}</textarea>
              <div style="display:flex;justify-content:flex-end;margin-top:.75rem">
                <button class="btn-primary" type="submit">Save Changes</button>
              </div>
            </form>
          `);
          document.getElementById('edit-note-form')?.addEventListener('submit', (ev) => {
            ev.preventDefault();
            note.text = document.getElementById('edit-note-txt').value.trim();
            STORAGE.saveState(state);
            appApi.closeModal();
            drawNotes(body.querySelector('#note-filter-inp').value);
          });
        }));
      };
      drawNotes();

      body.querySelector('#note-create-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = body.querySelector('#note-body-inp');
        const text = inp.value.trim();
        if (!text) return;
        const sec = Math.floor(playerApi.getCurrentTime());
        state.notes[video.id] = state.notes[video.id] || [];
        state.notes[video.id].push({ id: `n-${Date.now()}`, timeSec: sec, color: activeColor, text, updatedAt: Date.now() });
        inp.value = '';
        STORAGE.saveState(state);
        const totalNotes = Object.values(state.notes).reduce((a, arr) => a + arr.length, 0);
        if (totalNotes >= 3) appApi.grantXP(20, 'note-taker', 'Active Scholar badge progress!');
        drawNotes(body.querySelector('#note-filter-inp').value);
        appApi.toast(`Note saved at ${PLAYER.formatTime(sec)}`, 'success');
      });

      body.querySelector('#note-filter-inp')?.addEventListener('input', (e) => drawNotes(e.target.value));

      body.querySelector('#export-notes-txt')?.addEventListener('click', () => {
        const notes = (state.notes[video.id] || []).sort((a, b) => a.timeSec - b.timeSec);
        if (!notes.length) { appApi.toast('Add at least one note first.', 'warning'); return; }
        const textOut = `YouTube X — Timestamped Smart Notes\nVideo: ${video.title}\n\n` + notes.map((n) => `[${PLAYER.formatTime(n.timeSec)}] ${n.text}`).join('\n');
        const url = URL.createObjectURL(new Blob([textOut], { type: 'text/plain;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `${video.id}-notes.txt`;
        a.click();
        URL.revokeObjectURL(url);
        appApi.toast('Notes exported as .txt', 'success');
      });
    } else if (tab === 'bookmarks') {
      const bmList = state.bookmarks.filter((b) => b.videoId === video.id);
      body.innerHTML = `
        <strong style="display:block;margin-bottom:.65rem">Video Bookmarks</strong>
        <form id="bm-add-form" style="display:flex;gap:.4rem;margin-bottom:.9rem">
          <input id="bm-label-inp" type="text" placeholder="Optional moment label..." style="flex:1;min-width:0;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:8px;padding:.45rem .65rem;font-size:.83rem" />
          <button class="btn-primary" type="submit" style="height:34px;font-size:.8rem">Bookmark Now</button>
        </form>
        ${bmList.length ? bmList.map((b) => `
          <div class="queue-item" style="justify-content:space-between">
            <div>
              <button class="timestamp-link bm-jump" data-sec="${b.timeSec}" type="button">${PLAYER.formatTime(b.timeSec)}</button>
              <div style="font-size:.83rem;font-weight:600;margin-top:.25rem">${escapeHtml(b.label || 'Saved Moment')}</div>
            </div>
            <button class="bm-del" data-bid="${escapeHtml(b.id)}" type="button" style="color:var(--accent)">✕</button>
          </div>
        `).join('') : `<p style="font-size:.84rem;color:var(--text-muted)">Bookmark key moments here or view all on the Saved Moments page.</p>`}
      `;

      body.querySelector('#bm-add-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const sec = Math.floor(playerApi.getCurrentTime());
        const label = body.querySelector('#bm-label-inp').value.trim() || `Moment at ${PLAYER.formatTime(sec)}`;
        state.bookmarks.unshift({ id: `bm-${Date.now()}`, videoId: video.id, videoTitle: video.title, timeSec: sec, label, savedAt: Date.now() });
        STORAGE.saveState(state);
        renderWatchSidePanel(body, 'bookmarks', video, state, playerApi, appApi);
        appApi.toast(`Bookmarked ${PLAYER.formatTime(sec)}`, 'success');
      });
      body.querySelectorAll('.bm-jump').forEach((b) => b.addEventListener('click', () => playerApi.seekTo(Number(b.dataset.sec))));
      body.querySelectorAll('.bm-del').forEach((b) => b.addEventListener('click', () => {
        state.bookmarks = state.bookmarks.filter((x) => x.id !== b.dataset.bid);
        STORAGE.saveState(state);
        renderWatchSidePanel(body, 'bookmarks', video, state, playerApi, appApi);
      }));
    } else if (tab === 'queue') {
      const items = state.queue.map((id) => appApi.getVideoById(id)).filter(Boolean);
      const totalSec = items.reduce((a, b) => a + (b.durationSec || 0), 0);
      body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem;flex-wrap:wrap;gap:.4rem">
          <div>
            <strong>Watch Queue (${items.length})</strong>
            <div style="font-size:.76rem;color:var(--text-muted)">Total remaining: ${Math.round(totalSec / 60)} min</div>
          </div>
          <div style="display:flex;gap:.35rem">
            ${items.length ? `<button id="q-play-next" class="btn-primary" type="button" style="height:30px;padding:0 .65rem;font-size:.76rem">Play Next</button>` : ''}
            ${items.length ? `<button id="q-clear" class="btn-secondary" type="button" style="height:30px;padding:0 .65rem;font-size:.76rem">Clear</button>` : ''}
          </div>
        </div>
        ${items.length ? items.map((qv, idx) => `
          <div class="queue-item">
            <img src="${escapeHtml(qv.thumbnail)}" alt="${escapeHtml(qv.title)}" />
            <div style="flex:1;min-width:0">
              <div class="q-open" data-vid="${escapeHtml(qv.id)}" style="font-size:.82rem;font-weight:600;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(qv.title)}</div>
              <small style="color:var(--text-muted)">${escapeHtml(qv.durationText)}</small>
            </div>
            <div style="display:flex;flex-direction:column">
              <button class="q-up" data-idx="${idx}" type="button" style="font-size:.72rem">▲</button>
              <button class="q-dn" data-idx="${idx}" type="button" style="font-size:.72rem">▼</button>
            </div>
            <button class="q-rm" data-idx="${idx}" type="button" style="color:var(--accent)">✕</button>
          </div>
        `).join('') : `<p style="font-size:.84rem;color:var(--text-muted)">Queue is empty.</p>`}
      `;
      body.querySelector('#q-play-next')?.addEventListener('click', () => {
        const nextId = state.queue.shift();
        STORAGE.saveState(state);
        if (nextId) appApi.openWatch(nextId);
      });
      body.querySelector('#q-clear')?.addEventListener('click', () => {
        state.queue = [];
        STORAGE.saveState(state);
        renderWatchSidePanel(body, 'queue', video, state, playerApi, appApi);
      });
      body.querySelectorAll('.q-open').forEach((el) => el.addEventListener('click', () => appApi.openWatch(el.dataset.vid)));
      body.querySelectorAll('.q-up').forEach((b) => b.addEventListener('click', () => {
        const i = Number(b.dataset.idx);
        if (i > 0) { [state.queue[i - 1], state.queue[i]] = [state.queue[i], state.queue[i - 1]]; STORAGE.saveState(state); renderWatchSidePanel(body, 'queue', video, state, playerApi, appApi); }
      }));
      body.querySelectorAll('.q-dn').forEach((b) => b.addEventListener('click', () => {
        const i = Number(b.dataset.idx);
        if (i < state.queue.length - 1) { [state.queue[i + 1], state.queue[i]] = [state.queue[i], state.queue[i + 1]]; STORAGE.saveState(state); renderWatchSidePanel(body, 'queue', video, state, playerApi, appApi); }
      }));
      body.querySelectorAll('.q-rm').forEach((b) => b.addEventListener('click', () => {
        state.queue.splice(Number(b.dataset.idx), 1);
        STORAGE.saveState(state);
        renderWatchSidePanel(body, 'queue', video, state, playerApi, appApi);
      }));
    } else {
      const related = appApi.getVisibleVideos()
        .filter((v) => v.id !== video.id && (!state.focus.active || v.isEducational))
        .slice(0, 8);
      body.innerHTML = `
        <strong style="display:block;margin-bottom:.75rem">${state.focus.active ? 'Educational Recommendations' : 'Up Next'}</strong>
        ${related.map((rv) => `
          <div class="queue-item rel-open" data-vid="${escapeHtml(rv.id)}" style="cursor:pointer">
            <img src="${escapeHtml(rv.thumbnail)}" alt="${escapeHtml(rv.title)}" />
            <div style="flex:1;min-width:0">
              <div style="font-size:.82rem;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${escapeHtml(rv.title)}</div>
              <small style="color:var(--text-muted)">${escapeHtml(rv.durationText)} • ${escapeHtml(rv.category)}</small>
            </div>
          </div>
        `).join('')}
      `;
      body.querySelectorAll('.rel-open').forEach((el) => el.addEventListener('click', () => appApi.openWatch(el.dataset.vid)));
    }

    if (window.lucide) window.lucide.createIcons();
  }

  /* --------------------------------------------------------------------------
   * 2. Mood-Based Discovery + Surprise Me
   * -------------------------------------------------------------------------- */
  function renderMoodView(container, state, appApi) {
    const moods = window.YTX_DATA.MOODS;
    const selected = appApi.getSelectedMood() || moods[0].id;
    const moodObj = moods.find((m) => m.id === selected) || moods[0];
    const videos = appApi.getVisibleVideos().filter((v) =>
      moodObj.categories.includes(v.category) || v.tags.some((t) => moodObj.tags.includes(t.toLowerCase()))
    );

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title"><i data-lucide="sparkles"></i> Mood-Based Discovery</h1>
          <p style="font-size:.85rem;color:var(--text-secondary)">Select how you feel right now to adapt your stream intelligently.</p>
        </div>
        <button id="surprise-me-btn" class="btn-primary" type="button"><i data-lucide="shuffle"></i> Surprise Me</button>
      </div>

      <div class="mood-grid">
        ${moods.map((m) => `
          <button class="mood-card ${m.id === selected ? 'active' : ''}" data-mid="${escapeHtml(m.id)}" type="button">
            <i data-lucide="${escapeHtml(m.icon)}" style="color:var(--accent)"></i>
            <strong style="font-size:.95rem">${escapeHtml(m.label)}</strong>
            <small style="color:var(--text-secondary)">${escapeHtml(m.desc)}</small>
          </button>
        `).join('')}
      </div>

      <div class="section-header">
        <h2 class="section-title">${escapeHtml(moodObj.label)} Picks (${videos.length})</h2>
      </div>
      <div class="video-grid">${videos.map((v) => appApi.renderVideoCard(v)).join('')}</div>
    `;

    container.querySelectorAll('.mood-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        appApi.setSelectedMood(btn.dataset.mid);
        renderMoodView(container, state, appApi);
      });
    });

    container.querySelector('#surprise-me-btn')?.addEventListener('click', () => {
      const pool = videos.length ? videos : appApi.getVisibleVideos();
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick) appApi.openWatch(pick.id);
    });

    appApi.bindCards(container);
    if (window.lucide) window.lucide.createIcons();
  }

  /* --------------------------------------------------------------------------
   * 3. Dual Watch Comparison Mode
   * -------------------------------------------------------------------------- */
  function renderDualWatchView(container, state, appApi) {
    const all = appApi.getVisibleVideos().filter((v) => v.sourceType !== 'youtube-embed');
    const vidA = appApi.getVideoById(appApi.getDualIds().a) || all[0];
    const vidB = appApi.getVideoById(appApi.getDualIds().b) || all[1] || all[0];

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title"><i data-lucide="columns-2"></i> Dual Watch Comparison Mode</h1>
          <p style="font-size:.84rem;color:var(--text-secondary)">Compare two streams side by side with independent playback and audio controls.</p>
        </div>
      </div>

      <div class="dual-watch-grid">
        ${[
          { key: 'a', label: 'Stream A', video: vidA },
          { key: 'b', label: 'Stream B', video: vidB }
        ].map((pane) => `
          <div class="dual-pane">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin-bottom:.65rem;flex-wrap:wrap">
              <select class="dual-select" data-pane="${pane.key}" style="flex:1;min-width:180px;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:8px;padding:.45rem .6rem;font-size:.84rem">
                ${all.map((v) => `<option value="${escapeHtml(v.id)}" ${v.id === pane.video.id ? 'selected' : ''}>${escapeHtml(v.title)}</option>`).join('')}
              </select>
              <button class="btn-secondary dual-single-btn" data-vid="${escapeHtml(pane.video.id)}" type="button" style="height:34px;font-size:.78rem">Single Player</button>
            </div>
            <video id="dual-video-${pane.key}" playsinline controls poster="${escapeHtml(pane.video.thumbnail)}" src="${escapeHtml(pane.video.videoUrl)}"></video>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:.6rem;gap:.5rem">
              <span style="font-size:.82rem;color:var(--text-secondary)">${escapeHtml(pane.video.category)} • ${escapeHtml(pane.video.resolutionLabel || 'HD')}</span>
              <button class="btn-secondary dual-mute-btn" data-pane="${pane.key}" type="button" style="height:30px;padding:0 .65rem;font-size:.76rem">Toggle Mute</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    container.querySelectorAll('.dual-select').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        appApi.setDualId(sel.dataset.pane, e.target.value);
        renderDualWatchView(container, state, appApi);
      });
    });
    container.querySelectorAll('.dual-single-btn').forEach((btn) => {
      btn.addEventListener('click', () => appApi.openWatch(btn.dataset.vid));
    });
    container.querySelectorAll('.dual-mute-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const vid = container.querySelector(`#dual-video-${btn.dataset.pane}`);
        if (vid) {
          vid.muted = !vid.muted;
          btn.textContent = vid.muted ? 'Unmute' : 'Mute';
        }
      });
    });
    if (window.lucide) window.lucide.createIcons();
  }

  /* --------------------------------------------------------------------------
   * 4. Saved Moments Page (Bookmarks)
   * -------------------------------------------------------------------------- */
  function renderSavedMomentsView(container, state, appApi) {
    container.innerHTML = `
      <div class="section-header">
        <h1 class="section-title"><i data-lucide="bookmark"></i> Saved Moments (${state.bookmarks.length})</h1>
      </div>
      ${state.bookmarks.length ? `
        <div class="dashboard-grid">
          ${state.bookmarks.map((b) => `
            <article class="panel-card" style="margin:0;display:flex;flex-direction:column;justify-content:space-between;gap:.75rem">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.4rem">
                  <span class="timestamp-link">${PLAYER.formatTime(b.timeSec)}</span>
                  <small style="color:var(--text-muted)">${new Date(b.savedAt).toLocaleDateString()}</small>
                </div>
                <h3 style="font-size:.98rem">${escapeHtml(b.label || 'Bookmarked Moment')}</h3>
                <p style="font-size:.82rem;color:var(--text-secondary);margin-top:.25rem">${escapeHtml(b.videoTitle)}</p>
              </div>
              <div style="display:flex;gap:.5rem">
                <button class="btn-primary moment-jump-btn" data-vid="${escapeHtml(b.videoId)}" data-sec="${b.timeSec}" type="button" style="flex:1">Jump to Moment</button>
                <button class="btn-secondary moment-del-btn" data-bid="${escapeHtml(b.id)}" type="button" style="color:var(--accent)">Delete</button>
              </div>
            </article>
          `).join('')}
        </div>
      ` : `<div class="empty-state"><i data-lucide="bookmark"></i><p style="color:var(--text-secondary)">No saved video moments yet. Open any video and click Bookmark to save key timestamps.</p></div>`}
    `;

    container.querySelectorAll('.moment-jump-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        appApi.saveProgress(btn.dataset.vid, Number(btn.dataset.sec));
        appApi.openWatch(btn.dataset.vid);
      });
    });
    container.querySelectorAll('.moment-del-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.bookmarks = state.bookmarks.filter((x) => x.id !== btn.dataset.bid);
        STORAGE.saveState(state);
        renderSavedMomentsView(container, state, appApi);
      });
    });
    if (window.lucide) window.lucide.createIcons();
  }

  /* --------------------------------------------------------------------------
   * 5. Focus Mode Workspace
   * -------------------------------------------------------------------------- */
  function renderFocusView(container, state, appApi) {
    const eduVideos = appApi.getAllVideos().filter((v) => v.isEducational);
    container.innerHTML = `
      <div class="section-header">
        <h1 class="section-title"><i data-lucide="target"></i> Focus Mode Workspace</h1>
        <button id="focus-master-btn" class="btn-primary" type="button">
          ${state.focus.active ? 'Exit Focus Mode' : 'Activate Distraction-Free Mode'}
        </button>
      </div>

      <div class="dashboard-grid">
        <div class="panel-card" style="margin:0">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h3>Customizable Pomodoro</h3>
            <span style="font-size:.76rem;font-weight:700;color:var(--focus-accent)">${state.focus.mode === 'focus' ? 'STUDY SPRINT' : 'REST BREAK'}</span>
          </div>
          <div id="focus-main-timer" class="stat-value tabular-nums" style="font-size:2.6rem;margin:.45rem 0">${PLAYER.formatTime(state.focus.remainingSec)}</div>
          <p class="stat-label" style="margin-bottom:.85rem">Completed sprints: <strong>${state.focus.sessionsCompleted}</strong></p>
          <div style="display:flex;gap:.45rem;flex-wrap:wrap;margin-bottom:.85rem">
            <button id="pomo-toggle" class="btn-primary" type="button">${state.focus.running ? 'Pause' : 'Start'}</button>
            <button id="pomo-reset" class="btn-secondary" type="button">Reset</button>
            <button id="pomo-apply-custom" class="btn-ghost" type="button">Apply Custom Durations</button>
          </div>
          <div style="display:flex;gap:.65rem;flex-wrap:wrap">
            <label style="font-size:.78rem;color:var(--text-secondary)">Focus (min): <input id="pomo-fmin" type="number" min="5" max="90" value="${state.focus.focusMinutes}" style="width:58px;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:6px;padding:.25rem .4rem" /></label>
            <label style="font-size:.78rem;color:var(--text-secondary)">Break (min): <input id="pomo-bmin" type="number" min="1" max="30" value="${state.focus.breakMinutes}" style="width:58px;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:6px;padding:.25rem .4rem" /></label>
          </div>
        </div>

        <div class="panel-card" style="margin:0">
          <h3 style="margin-bottom:.75rem">Learning Goals &amp; Quick Tools</h3>
          <form id="focus-goal-form" style="display:flex;gap:.45rem;margin-bottom:.8rem">
            <input id="focus-goal-inp" type="text" placeholder="Add study goal..." required style="flex:1;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:8px;padding:.5rem .75rem" />
            <button class="btn-primary" type="submit">Add</button>
          </form>
          <div style="display:flex;flex-direction:column;gap:.45rem;margin-bottom:.85rem">
            ${state.focus.goals.map((g) => `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:.45rem .65rem;border-radius:10px;background:var(--bg-elevated)">
                <label style="display:flex;align-items:center;gap:.5rem;cursor:pointer">
                  <input type="checkbox" class="fg-chk" data-gid="${escapeHtml(g.id)}" ${g.done ? 'checked' : ''} />
                  <span style="${g.done ? 'text-decoration:line-through;color:var(--text-muted)' : ''}">${escapeHtml(g.text)}</span>
                </label>
                <button class="fg-del" data-gid="${escapeHtml(g.id)}" type="button" style="color:var(--accent)">✕</button>
              </div>
            `).join('')}
          </div>
          <div style="display:flex;gap:.5rem;flex-wrap:wrap">
            <button class="btn-secondary" data-jump="learning" type="button">Open Learning Hub</button>
            <button class="btn-secondary" data-jump="moments" type="button">Saved Moments</button>
          </div>
        </div>

        <div class="panel-card" style="margin:0">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.5rem">
            <h3>Ambient Focus Soundscape</h3>
            <span style="font-size:.72rem;font-weight:700;color:var(--info)">WEB AUDIO</span>
          </div>
          <p style="font-size:.82rem;color:var(--text-secondary);margin-bottom:.8rem">Procedural study sound synthesized locally in your browser.</p>
          <div style="display:flex;gap:.4rem;flex-wrap:wrap;margin-bottom:.75rem">
            <button class="btn-secondary sound-mode-btn" data-sound="brown" type="button">Brown Noise</button>
            <button class="btn-secondary sound-mode-btn" data-sound="rain" type="button">Soft Rain</button>
            <button class="btn-secondary sound-mode-btn" data-sound="tone" type="button">40Hz Focus</button>
            <button id="sound-stop-btn" class="btn-ghost" type="button">Stop</button>
          </div>
          <label style="display:flex;align-items:center;gap:.6rem;font-size:.8rem;color:var(--text-secondary)">
            Volume <input id="sound-vol" type="range" min="0" max="0.4" step="0.02" value="0.14" style="flex:1;accent-color:var(--accent)" />
          </label>
        </div>
      </div>

      <div class="section-header">
        <h2 class="section-title"><i data-lucide="book-open"></i> Prioritized Educational Streams</h2>
      </div>
      <div class="video-grid">${eduVideos.map((v) => appApi.renderVideoCard(v)).join('')}</div>
    `;

    container.querySelector('#focus-master-btn')?.addEventListener('click', () => appApi.toggleFocusMode());
    container.querySelector('#pomo-toggle')?.addEventListener('click', () => { appApi.togglePomodoro(); renderFocusView(container, state, appApi); });
    container.querySelector('#pomo-reset')?.addEventListener('click', () => {
      appApi.togglePomodoro(false);
      state.focus.mode = 'focus';
      state.focus.remainingSec = state.focus.focusMinutes * 60;
      STORAGE.saveState(state);
      renderFocusView(container, state, appApi);
    });
    container.querySelector('#pomo-apply-custom')?.addEventListener('click', () => {
      state.focus.focusMinutes = Math.max(5, Number(container.querySelector('#pomo-fmin').value) || 25);
      state.focus.breakMinutes = Math.max(1, Number(container.querySelector('#pomo-bmin').value) || 5);
      state.focus.remainingSec = state.focus.focusMinutes * 60;
      STORAGE.saveState(state);
      renderFocusView(container, state, appApi);
      appApi.toast('Pomodoro durations updated', 'success');
    });
    container.querySelector('#focus-goal-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const txt = container.querySelector('#focus-goal-inp').value.trim();
      if (!txt) return;
      state.focus.goals.push({ id: `fg-${Date.now()}`, text: txt, done: false });
      STORAGE.saveState(state);
      renderFocusView(container, state, appApi);
    });
    container.querySelectorAll('.fg-chk').forEach((chk) => chk.addEventListener('change', () => {
      const g = state.focus.goals.find((x) => x.id === chk.dataset.gid);
      if (g) g.done = chk.checked;
      STORAGE.saveState(state);
      renderFocusView(container, state, appApi);
    }));
    container.querySelectorAll('.fg-del').forEach((btn) => btn.addEventListener('click', () => {
      state.focus.goals = state.focus.goals.filter((x) => x.id !== btn.dataset.gid);
      STORAGE.saveState(state);
      renderFocusView(container, state, appApi);
    }));
    container.querySelectorAll('[data-jump]').forEach((b) => b.addEventListener('click', () => appApi.navigate(b.dataset.jump)));

    // Procedural Web Audio API Focus Soundscape
    const startSound = (mode) => {
      try {
        if (!window._ytxAudio) {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          window._ytxAudio = { ctx: new Ctx(), node: null, gain: null };
        }
        const a = window._ytxAudio;
        if (a.ctx.state === 'suspended') a.ctx.resume();
        if (a.node) { try { a.node.stop(); a.node.disconnect(); } catch {} a.node = null; }

        const gain = a.ctx.createGain();
        gain.gain.value = Number(container.querySelector('#sound-vol')?.value || 0.14);
        gain.connect(a.ctx.destination);
        a.gain = gain;

        if (mode === 'tone') {
          const osc = a.ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = 160;
          osc.connect(gain);
          osc.start();
          a.node = osc;
        } else {
          const len = a.ctx.sampleRate * 2;
          const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
          const data = buf.getChannelData(0);
          let last = 0;
          for (let i = 0; i < len; i++) {
            const white = Math.random() * 2 - 1;
            last = mode === 'brown' ? (last + 0.02 * white) / 1.02 : (last + 0.08 * white) / 1.08;
            data[i] = last * (mode === 'brown' ? 3.2 : 1.5);
          }
          const src = a.ctx.createBufferSource();
          src.buffer = buf;
          src.loop = true;
          src.connect(gain);
          src.start();
          a.node = src;
        }
        container.querySelectorAll('.sound-mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.sound === mode));
        appApi.toast(`Playing ${mode} focus soundscape`, 'info');
      } catch {
        appApi.toast('Browser audio context could not start', 'warning');
      }
    };

    container.querySelectorAll('.sound-mode-btn').forEach((b) => b.addEventListener('click', () => startSound(b.dataset.sound)));
    container.querySelector('#sound-stop-btn')?.addEventListener('click', () => {
      if (window._ytxAudio?.node) { try { window._ytxAudio.node.stop(); } catch {} window._ytxAudio.node = null; }
      container.querySelectorAll('.sound-mode-btn').forEach((b) => b.classList.remove('active'));
    });
    container.querySelector('#sound-vol')?.addEventListener('input', (e) => {
      if (window._ytxAudio?.gain) window._ytxAudio.gain.gain.value = Number(e.target.value);
    });

    appApi.bindCards(container);
    if (window.lucide) window.lucide.createIcons();
  }

  /* --------------------------------------------------------------------------
   * 6. Learning Hub & Gamification (XP, Levels, Badges, Progress Ring, Quizzes)
   * -------------------------------------------------------------------------- */
  function renderLearningView(container, state, appApi) {
    const courses = window.YTX_DATA.LEARNING_COURSES;
    const lvl = STORAGE.getLevelInfo(state.learning.xp);
    const totalNotes = Object.values(state.notes).reduce((a, arr) => a + arr.length, 0);
    const ringRadius = 26;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringOffset = ringCircumference * (1 - lvl.pct / 100);

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title"><i data-lucide="graduation-cap"></i> Learning Hub &amp; Gamification</h1>
          <p style="font-size:.84rem;color:var(--text-secondary)">Earn XP and badges exclusively from completed lessons and quizzes.</p>
        </div>
        <label style="font-size:.83rem;display:flex;align-items:center;gap:.4rem">
          Daily Goal:
          <input id="daily-learn-goal" type="number" min="1" max="10" value="${state.learning.dailyGoalLessons}" style="width:56px;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:8px;padding:.3rem .45rem" />
          lessons
        </label>
      </div>

      <div class="dashboard-grid">
        <div class="stat-card" style="flex-direction:row;align-items:center;gap:1rem">
          <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="${ringRadius}" fill="none" stroke="var(--bg-elevated)" stroke-width="6" />
            <circle cx="32" cy="32" r="${ringRadius}" fill="none" stroke="var(--accent)" stroke-width="6" stroke-linecap="round"
              stroke-dasharray="${ringCircumference}" stroke-dashoffset="${ringOffset}" transform="rotate(-90 32 32)" />
          </svg>
          <div>
            <span class="stat-label">Scholar Level ${lvl.level}</span>
            <div class="stat-value">${state.learning.xp} XP</div>
            <small style="color:var(--text-muted)">${lvl.currentInLevel}/${lvl.needed} XP to Level ${lvl.level + 1}</small>
          </div>
        </div>

        <div class="stat-card">
          <span class="stat-label">Learning Streak</span>
          <span class="stat-value">${state.learning.streakDays} Days</span>
          <small style="color:var(--success)">Completed lessons: ${state.learning.completedLessons.length}</small>
        </div>

        <div class="stat-card">
          <span class="stat-label">Personal Notes &amp; Badges</span>
          <span class="stat-value">${totalNotes} notes • ${state.learning.badges.length}/${STORAGE.BADGE_DEFS.length} badges</span>
          <small style="color:var(--text-muted)">Click any flashcard below to revise</small>
        </div>
      </div>

      <div class="panel-card">
        <h3 style="margin-bottom:.75rem">Achievement Badges</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:.65rem">
          ${STORAGE.BADGE_DEFS.map((b) => {
            const unlocked = state.learning.badges.includes(b.id);
            return `
              <div style="padding:.75rem;border-radius:12px;background:var(--bg-elevated);opacity:${unlocked ? '1' : '0.45'};border:1px solid ${unlocked ? 'var(--accent)' : 'var(--border-subtle)'}">
                <div style="display:flex;align-items:center;gap:.45rem;font-weight:700;font-size:.88rem">
                  <i data-lucide="${b.icon}" style="width:17px;height:17px;color:var(--accent)"></i>
                  <span>${escapeHtml(b.title)}</span>
                </div>
                <p style="font-size:.77rem;color:var(--text-secondary);margin-top:.25rem">${escapeHtml(b.desc)}</p>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      ${courses.map((course) => {
        const doneCount = course.lessons.filter((l) => state.learning.completedLessons.includes(l.id)).length;
        const pct = Math.round((doneCount / course.lessons.length) * 100);
        const qScore = state.learning.quizScores[course.id];
        return `
          <article class="panel-card">
            <div class="section-header" style="margin-bottom:.6rem">
              <div>
                <span style="font-size:.74rem;font-weight:700;color:var(--accent)">${escapeHtml(course.track)} • ${escapeHtml(course.level)}</span>
                <h2>${escapeHtml(course.title)}</h2>
                <p style="font-size:.85rem;color:var(--text-secondary)">${escapeHtml(course.summary)}</p>
              </div>
              <div style="text-align:right">
                <strong>${pct}% complete</strong>
                ${qScore !== undefined ? `<div style="font-size:.78rem;color:var(--success)">Quiz: ${qScore}/${course.quiz.length}</div>` : ''}
              </div>
            </div>
            <div class="progress-track" style="margin-bottom:.9rem"><div class="progress-fill" style="width:${pct}%"></div></div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:.55rem;margin-bottom:.9rem">
              ${course.lessons.map((l) => {
                const done = state.learning.completedLessons.includes(l.id);
                return `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:.5rem;padding:.55rem .7rem;border-radius:10px;background:var(--bg-elevated)">
                    <label style="display:flex;align-items:center;gap:.45rem;cursor:pointer;min-width:0">
                      <input type="checkbox" class="hub-lesson-chk" data-lid="${escapeHtml(l.id)}" ${done ? 'checked' : ''} />
                      <span style="font-size:.84rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(l.title)}</span>
                    </label>
                    <button class="btn-primary hub-watch-btn" data-vid="${escapeHtml(l.videoId)}" type="button" style="height:28px;padding:0 .65rem;font-size:.75rem">Watch</button>
                  </div>
                `;
              }).join('')}
            </div>

            <div style="display:flex;gap:.5rem;flex-wrap:wrap">
              <button class="btn-secondary hub-quiz-btn" data-cid="${escapeHtml(course.id)}" type="button"><i data-lucide="help-circle"></i> Interactive Quiz</button>
              <button class="btn-ghost hub-cards-btn" data-cid="${escapeHtml(course.id)}" type="button"><i data-lucide="layers"></i> Revision Flashcards</button>
            </div>
          </article>
        `;
      }).join('')}
    `;

    container.querySelector('#daily-learn-goal')?.addEventListener('change', (e) => {
      state.learning.dailyGoalLessons = Math.max(1, Number(e.target.value) || 2);
      STORAGE.saveState(state);
    });

    container.querySelectorAll('.hub-lesson-chk').forEach((chk) => {
      chk.addEventListener('change', () => {
        const lid = chk.dataset.lid;
        if (chk.checked && !state.learning.completedLessons.includes(lid)) {
          state.learning.completedLessons.push(lid);
          appApi.grantXP(40, 'first-lesson', 'Lesson completed (+40 XP)');
        } else if (!chk.checked) {
          state.learning.completedLessons = state.learning.completedLessons.filter((x) => x !== lid);
          STORAGE.saveState(state);
        }
        renderLearningView(container, state, appApi);
      });
    });

    container.querySelectorAll('.hub-watch-btn').forEach((b) => b.addEventListener('click', () => appApi.openWatch(b.dataset.vid)));

    container.querySelectorAll('.hub-quiz-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const course = courses.find((c) => c.id === btn.dataset.cid);
        if (!course) return;
        appApi.openModal(`
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.85rem">
            <h3>${escapeHtml(course.title)} — Quiz</h3>
            <button id="modal-close-btn" class="icon-btn" type="button"><i data-lucide="x"></i></button>
          </div>
          <form id="hub-quiz-form">
            ${course.quiz.map((q, qi) => `
              <div style="margin-bottom:.9rem;padding:.75rem;border-radius:12px;background:var(--bg-elevated)">
                <p style="font-weight:600;font-size:.87rem;margin-bottom:.45rem">${qi + 1}. ${escapeHtml(q.question)}</p>
                ${q.options.map((o, oi) => `
                  <label style="display:flex;align-items:center;gap:.45rem;margin-bottom:.3rem;font-size:.84rem;cursor:pointer">
                    <input type="radio" name="hq-${qi}" value="${oi}" required /> <span>${escapeHtml(o)}</span>
                  </label>
                `).join('')}
              </div>
            `).join('')}
            <button class="btn-primary" type="submit" style="width:100%">Submit Answers</button>
          </form>
        `);
        document.getElementById('hub-quiz-form')?.addEventListener('submit', (ev) => {
          ev.preventDefault();
          let score = 0;
          course.quiz.forEach((q, qi) => {
            if (Number(document.querySelector(`input[name="hq-${qi}"]:checked`)?.value) === q.correct) score += 1;
          });
          state.learning.quizScores[course.id] = score;
          appApi.grantXP(score * 30, score === course.quiz.length ? 'quiz-ace' : '', `Quiz finished: ${score}/${course.quiz.length} (+${score * 30} XP)`);
          appApi.closeModal();
          renderLearningView(container, state, appApi);
        });
      });
    });

    container.querySelectorAll('.hub-cards-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const course = courses.find((c) => c.id === btn.dataset.cid);
        if (!course) return;
        appApi.openModal(`
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.85rem">
            <h3>${escapeHtml(course.track)} — Revision Flashcards</h3>
            <button id="modal-close-btn" class="icon-btn" type="button"><i data-lucide="x"></i></button>
          </div>
          <div style="display:flex;flex-direction:column;gap:.65rem">
            ${(course.flashcards || []).map((fc, i) => `
              <button class="flashcard modal-fc" data-i="${i}" data-flip="0" type="button" style="text-align:left">
                <small style="color:var(--accent);font-weight:700">TAP TO FLIP</small>
                <span class="mfc-txt" style="font-weight:600">${escapeHtml(fc.front)}</span>
              </button>
            `).join('')}
          </div>
        `);
        document.querySelectorAll('.modal-fc').forEach((card) => {
          card.addEventListener('click', () => {
            const fc = course.flashcards[Number(card.dataset.i)];
            const f = card.dataset.flip === '1';
            card.dataset.flip = f ? '0' : '1';
            card.querySelector('.mfc-txt').textContent = f ? fc.front : fc.back;
          });
        });
      });
    });

    if (window.lucide) window.lucide.createIcons();
  }

  /* --------------------------------------------------------------------------
   * 7. Digital Wellbeing Dashboard (Chart.js + Responsive Fallback)
   * -------------------------------------------------------------------------- */
  function renderWellbeingView(container, state, appApi) {
    const wb = state.wellbeing;
    const demo = window.YTX_DATA.DEMO_WELLBEING;
    const useDemo = !!wb.includeDemoBaseline;

    const liveMin = Math.round(wb.liveTotalSeconds / 60);
    const liveEduMin = Math.round(wb.liveEducationalSeconds / 60);
    const liveEntMin = Math.round(wb.liveEntertainmentSeconds / 60);

    const eduMin = liveEduMin + (useDemo ? demo.educationalMinutes : 0);
    const entMin = liveEntMin + (useDemo ? demo.entertainmentMinutes : 0);
    const totalMin = eduMin + entMin;
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const weekly = days.map((_, i) => Math.round((wb.liveWeeklySeconds[i] || 0) / 60) + (useDemo ? demo.weeklyMinutes[i] : 0));
    const goalPct = Math.min(100, Math.round((liveMin / Math.max(1, wb.dailyGoalMinutes)) * 100));

    const catTotals = {};
    window.YTX_DATA.CATEGORIES.filter((c) => c !== 'All').forEach((cat) => {
      const m = Math.round((wb.liveCategorySeconds[cat] || 0) / 60) + (useDemo ? (demo.categoryMinutes[cat] || 0) : 0);
      if (m > 0) catTotals[cat] = m;
    });

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title"><i data-lucide="activity"></i> Digital Wellbeing Analytics</h1>
          <p style="font-size:.84rem;color:var(--text-secondary)">Tracks active video playback time (not idle page time), separated from demo baseline.</p>
        </div>
        <label style="display:flex;align-items:center;gap:.45rem;font-size:.83rem;padding:.42rem .8rem;border-radius:999px;background:var(--bg-surface);border:1px solid var(--border-subtle);cursor:pointer">
          <input id="wb-demo-chk" type="checkbox" ${useDemo ? 'checked' : ''} /> Include Demonstration Baseline
        </label>
      </div>

      <div class="dashboard-grid">
        <div class="stat-card">
          <span class="stat-label">Watch Time (${useDemo ? 'Live + Demo' : 'Live Playback Only'})</span>
          <span class="stat-value">${totalMin} min</span>
          <small style="color:var(--text-muted)">Actual live playback recorded: ${wb.liveTotalSeconds}s (${liveMin}m)</small>
        </div>
        <div class="stat-card">
          <span class="stat-label">Educational vs Entertainment</span>
          <span class="stat-value">${eduMin}m / ${entMin}m</span>
          <div class="progress-track"><div class="progress-fill" style="width:${Math.round((eduMin / Math.max(1, totalMin)) * 100)}%"></div></div>
        </div>
        <div class="stat-card">
          <span class="stat-label">Videos Completed &amp; Sprints</span>
          <span class="stat-value">${wb.liveCompletedIds.length} vids • ${state.focus.sessionsCompleted} sprints</span>
          <small style="color:var(--text-muted)">Daily activity recap updated live</small>
        </div>
        <div class="stat-card">
          <span class="stat-label">Live Daily Goal (${wb.dailyGoalMinutes}m)</span>
          <span class="stat-value">${goalPct}%</span>
          <div class="progress-track"><div class="progress-fill" style="width:${goalPct}%"></div></div>
        </div>
      </div>

      <div class="dashboard-grid">
        <div class="panel-card" style="margin:0">
          <h3 style="margin-bottom:.65rem">Weekly Viewing Trends (Minutes)</h3>
          <canvas id="wb-weekly-chart" height="170"></canvas>
          <div id="wb-weekly-fallback" class="bar-chart hidden">
            ${weekly.map((v, i) => `
              <div class="bar-col">
                <small style="font-size:.7rem;color:var(--text-muted)">${v}m</small>
                <div class="bar-rect" style="height:${Math.max(8, Math.round((v / Math.max(10, ...weekly)) * 120))}px"></div>
                <span style="font-size:.74rem">${days[i]}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="panel-card" style="margin:0">
          <h3 style="margin-bottom:.65rem">Category Distribution</h3>
          ${Object.entries(catTotals).map(([cat, mins]) => `
            <div style="margin-bottom:.65rem">
              <div style="display:flex;justify-content:space-between;font-size:.82rem;margin-bottom:.2rem">
                <span>${escapeHtml(cat)}</span><strong>${mins} min</strong>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${Math.round((mins / Math.max(1, ...Object.values(catTotals))) * 100)}%"></div></div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="panel-card">
        <h3 style="margin-bottom:.75rem">Screen-Time Goals &amp; Break Reminders</h3>
        <div class="form-grid">
          <div class="field"><label>Daily Goal (minutes)</label><input id="wb-goal-val" type="number" min="10" max="480" value="${wb.dailyGoalMinutes}" /></div>
          <div class="field"><label>Break Reminder Every (minutes)</label><input id="wb-break-val" type="number" min="5" max="120" value="${wb.breakIntervalMinutes}" /></div>
        </div>
        <button id="wb-save-prefs" class="btn-primary" type="button">Save Wellbeing Settings</button>
      </div>
    `;

    // Render Chart.js when available, else reveal CSS bar chart fallback
    const canvas = container.querySelector('#wb-weekly-chart');
    if (window.Chart && canvas) {
      new window.Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: days,
          datasets: [{
            label: 'Minutes',
            data: weekly,
            backgroundColor: 'rgba(255, 31, 61, 0.7)',
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: '#9ca3af' }, grid: { display: false } },
            y: { ticks: { color: '#9ca3af' }, grid: { color: 'rgba(255,255,255,0.08)' } }
          }
        }
      });
    } else {
      canvas?.classList.add('hidden');
      container.querySelector('#wb-weekly-fallback')?.classList.remove('hidden');
    }

    container.querySelector('#wb-demo-chk')?.addEventListener('change', (e) => {
      wb.includeDemoBaseline = e.target.checked;
      STORAGE.saveState(state);
      renderWellbeingView(container, state, appApi);
    });
    container.querySelector('#wb-save-prefs')?.addEventListener('click', () => {
      wb.dailyGoalMinutes = Math.max(10, Number(container.querySelector('#wb-goal-val').value) || 60);
      wb.breakIntervalMinutes = Math.max(5, Number(container.querySelector('#wb-break-val').value) || 25);
      STORAGE.saveState(state);
      appApi.toast('Wellbeing settings updated', 'success');
      renderWellbeingView(container, state, appApi);
    });
    if (window.lucide) window.lucide.createIcons();
  }

  /* --------------------------------------------------------------------------
   * 8. Creator Studio (Local IndexedDB Uploads + Homepage Card Preview)
   * -------------------------------------------------------------------------- */
  async function renderStudioView(container, state, appApi) {
    const uploads = state.studioMeta || [];
    const storageEst = await STORAGE.estimateStorage();

    container.innerHTML = `
      <div class="section-header">
        <div>
          <h1 class="section-title"><i data-lucide="clapperboard"></i> Creator Studio (Local Workspace)</h1>
          <p style="font-size:.84rem;color:var(--text-secondary)">Videos are stored strictly locally in your browser via IndexedDB — never uploaded to a public server.</p>
        </div>
        ${storageEst ? `<span style="font-size:.78rem;color:var(--text-muted)">Browser Storage: ${storageEst.usageMB} MB used</span>` : ''}
      </div>

      <div class="panel-card">
        <h2 style="margin-bottom:.85rem">Publish Local Video</h2>
        <form id="st-upload-form">
          <div class="form-grid">
            <div class="field"><label>Video File (MP4 / WebM / MOV)</label><input id="st-file" type="file" accept="video/*" required /></div>
            <div class="field"><label>Custom Thumbnail (Optional Image)</label><input id="st-thumb" type="file" accept="image/*" /></div>
          </div>

          <div class="form-grid" style="margin-bottom:.85rem">
            <div id="st-video-preview-box" class="hidden">
              <label style="display:block;font-size:.82rem;font-weight:600;margin-bottom:.35rem">Video Preview</label>
              <video id="st-preview-vid" controls style="width:100%;border-radius:12px;background:#000"></video>
            </div>
            <div>
              <label style="display:block;font-size:.82rem;font-weight:600;margin-bottom:.35rem">Homepage Card Preview</label>
              <div id="st-card-preview" class="video-card" style="max-width:320px"></div>
            </div>
          </div>

          <div class="form-grid">
            <div class="field"><label>Title</label><input id="st-title" type="text" placeholder="Enter video title..." required /></div>
            <div class="field"><label>Category</label>
              <select id="st-cat">${window.YTX_DATA.CATEGORIES.filter((c) => c !== 'All').map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}</select>
            </div>
            <div class="field"><label>Tags (comma-separated)</label><input id="st-tags" type="text" placeholder="demo, engineering, rwd" /></div>
            <div class="field"><label>Local Visibility</label>
              <select id="st-vis">
                <option value="public">Public (Homepage &amp; Search)</option>
                <option value="unlisted">Unlisted (Studio Link)</option>
                <option value="private">Private (Studio Only)</option>
              </select>
            </div>
          </div>
          <div class="field"><label>Description</label><textarea id="st-desc" rows="2" placeholder="Describe your video..."></textarea></div>
          <button class="btn-primary" type="submit"><i data-lucide="save"></i> Save Locally to Studio</button>
        </form>
      </div>

      <div class="panel-card">
        <h2 style="margin-bottom:.85rem">Your Local Videos (${uploads.length})</h2>
        ${uploads.length ? uploads.map((u) => `
          <div class="queue-item" style="justify-content:space-between;flex-wrap:wrap;padding:.75rem">
            <div style="display:flex;align-items:center;gap:.75rem;flex:1;min-width:220px">
              <img src="${escapeHtml(u.thumbnailDataUrl || 'assets/thumbnails/nasa_apollo11.jpg')}" alt="${escapeHtml(u.title)}" style="width:110px" />
              <div>
                <strong>${escapeHtml(u.title)}</strong>
                <div style="font-size:.78rem;color:var(--text-muted)">${escapeHtml(u.category)} • ${escapeHtml(u.durationText)} • ${escapeHtml(u.visibility)}</div>
              </div>
            </div>
            <div style="display:flex;gap:.45rem">
              <button class="btn-primary st-play" data-id="${escapeHtml(u.id)}" type="button" style="height:32px;font-size:.8rem">Play</button>
              <button class="btn-secondary st-edit" data-id="${escapeHtml(u.id)}" type="button" style="height:32px;font-size:.8rem">Edit</button>
              <button class="btn-secondary st-del" data-id="${escapeHtml(u.id)}" type="button" style="height:32px;font-size:.8rem;color:var(--accent)">Delete</button>
            </div>
          </div>
        `).join('') : `<p style="color:var(--text-muted);font-size:.86rem">No local videos yet.</p>`}
      </div>
    `;

    let selectedFile = null;
    let durationSec = 60;
    let thumbUrl = '';

    const updateCardPreview = () => {
      const title = container.querySelector('#st-title').value.trim() || 'Untitled Local Video';
      const cat = container.querySelector('#st-cat').value;
      const box = container.querySelector('#st-card-preview');
      box.innerHTML = `
        <div class="thumb-wrap">
          <img src="${escapeHtml(thumbUrl || 'assets/thumbnails/nasa_apollo11.jpg')}" alt="Preview" />
          <span class="source-badge">Local Studio</span>
          <span class="duration-badge">${PLAYER.formatTime(durationSec)}</span>
        </div>
        <div class="card-body">
          <img class="card-avatar" src="assets/avatars/ch_creator.svg" alt="${escapeHtml(state.profile.username)}" />
          <div class="card-meta">
            <div class="card-title">${escapeHtml(title)}</div>
            <div class="card-sub">${escapeHtml(state.profile.username)} • ${escapeHtml(cat)}</div>
          </div>
        </div>
      `;
    };
    updateCardPreview();

    container.querySelector('#st-title').addEventListener('input', updateCardPreview);
    container.querySelector('#st-cat').addEventListener('change', updateCardPreview);

    container.querySelector('#st-file').addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      selectedFile = f;
      const prev = container.querySelector('#st-preview-vid');
      const obj = URL.createObjectURL(f);
      appApi.trackObjectUrl(obj);
      prev.src = obj;
      container.querySelector('#st-video-preview-box').classList.remove('hidden');
      prev.onloadedmetadata = () => {
        if (Number.isFinite(prev.duration) && prev.duration > 0) {
          durationSec = Math.round(prev.duration);
          updateCardPreview();
        }
      };
      if (!container.querySelector('#st-title').value) {
        container.querySelector('#st-title').value = f.name.replace(/\.[^.]+$/, '');
        updateCardPreview();
      }
    });

    container.querySelector('#st-thumb').addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => { thumbUrl = String(r.result || ''); updateCardPreview(); };
      r.readAsDataURL(f);
    });

    container.querySelector('#st-upload-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!selectedFile) { appApi.toast('Select a video file first.', 'warning'); return; }
      const id = `studio-${Date.now()}`;
      try {
        await STORAGE.saveVideoBlob(id, selectedFile);
        state.studioMeta.unshift({
          id,
          title: container.querySelector('#st-title').value.trim(),
          description: container.querySelector('#st-desc').value.trim(),
          category: container.querySelector('#st-cat').value,
          tags: container.querySelector('#st-tags').value.split(',').map((t) => t.trim()).filter(Boolean),
          visibility: container.querySelector('#st-vis').value,
          durationSec,
          durationText: PLAYER.formatTime(durationSec),
          thumbnailDataUrl: thumbUrl,
          createdAt: Date.now()
        });
        appApi.grantXP(50, 'creator-local', 'Saved locally in IndexedDB (+50 XP)');
        renderStudioView(container, state, appApi);
      } catch {
        appApi.toast('Browser storage limit reached or IndexedDB blocked.', 'warning');
      }
    });

    container.querySelectorAll('.st-play').forEach((b) => b.addEventListener('click', () => appApi.openWatch(b.dataset.id)));
    container.querySelectorAll('.st-del').forEach((b) => b.addEventListener('click', async () => {
      await STORAGE.deleteVideoBlob(b.dataset.id).catch(() => {});
      state.studioMeta = state.studioMeta.filter((x) => x.id !== b.dataset.id);
      STORAGE.saveState(state);
      renderStudioView(container, state, appApi);
      appApi.toast('Removed local upload', 'info');
    }));
    container.querySelectorAll('.st-edit').forEach((b) => b.addEventListener('click', () => {
      const item = state.studioMeta.find((x) => x.id === b.dataset.id);
      if (!item) return;
      appApi.openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem">
          <h3>Edit Local Video</h3>
          <button id="modal-close-btn" class="icon-btn" type="button"><i data-lucide="x"></i></button>
        </div>
        <form id="st-edit-form">
          <div class="field"><label>Title</label><input id="ste-title" type="text" value="${escapeHtml(item.title)}" required /></div>
          <div class="field"><label>Visibility</label>
            <select id="ste-vis">
              <option value="public" ${item.visibility === 'public' ? 'selected' : ''}>Public</option>
              <option value="unlisted" ${item.visibility === 'unlisted' ? 'selected' : ''}>Unlisted</option>
              <option value="private" ${item.visibility === 'private' ? 'selected' : ''}>Private</option>
            </select>
          </div>
          <div class="field"><label>Description</label><textarea id="ste-desc" rows="3">${escapeHtml(item.description || '')}</textarea></div>
          <button class="btn-primary" type="submit" style="width:100%">Save</button>
        </form>
      `);
      document.getElementById('st-edit-form')?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        item.title = document.getElementById('ste-title').value.trim();
        item.visibility = document.getElementById('ste-vis').value;
        item.description = document.getElementById('ste-desc').value.trim();
        STORAGE.saveState(state);
        appApi.closeModal();
        renderStudioView(container, state, appApi);
      });
    }));
    if (window.lucide) window.lucide.createIcons();
  }

  /* --------------------------------------------------------------------------
   * 9. Vertical Shorts Experience (Real Vertical / Short-Form Clips)
   * -------------------------------------------------------------------------- */
  function renderShortsView(container, state, appApi) {
    const shorts = window.YTX_DATA.SHORTS;
    container.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;max-width:430px;margin:0 auto .75rem">
        <h1 class="section-title"><i data-lucide="zap"></i> Shorts</h1>
        <div style="display:flex;gap:.35rem">
          <button id="sh-prev" class="icon-btn" type="button" aria-label="Previous short"><i data-lucide="chevron-up"></i></button>
          <button id="sh-next" class="icon-btn" type="button" aria-label="Next short"><i data-lucide="chevron-down"></i></button>
        </div>
      </div>
      <div id="shorts-feed" class="shorts-feed" tabindex="0">
        ${shorts.map((s, idx) => {
          const ch = window.YTX_DATA.CHANNELS[s.channelId];
          const liked = state.shortLikes.includes(s.id);
          const saved = state.shortSaved.includes(s.id);
          const subbed = state.subscriptions.includes(ch.id);
          return `
            <article class="short-slide" data-idx="${idx}">
              <video class="sh-vid" playsinline muted loop preload="metadata" poster="${escapeHtml(s.thumbnail)}" src="${escapeHtml(s.videoUrl)}"></video>
              <div class="short-overlay">
                <div style="flex:1;padding-right:.75rem">
                  <div style="display:flex;align-items:center;gap:.5rem;margin-bottom:.4rem">
                    <img src="${escapeHtml(ch.avatar)}" alt="${escapeHtml(ch.name)}" style="width:32px;height:32px;border-radius:50%" />
                    <strong style="font-size:.86rem">${escapeHtml(ch.name)}</strong>
                    <button class="btn-primary sh-sub" data-cid="${escapeHtml(ch.id)}" type="button" style="height:26px;padding:0 .65rem;font-size:.73rem">${subbed ? 'Subscribed' : 'Subscribe'}</button>
                  </div>
                  <h2 style="font-size:.98rem;font-weight:700">${escapeHtml(s.title)}</h2>
                  <p style="font-size:.78rem;color:rgba(255,255,255,.82);margin-top:.2rem">${escapeHtml(s.attribution)}</p>
                </div>
                <div class="short-actions">
                  <button class="short-action-btn sh-like ${liked ? 'liked' : ''}" data-sid="${escapeHtml(s.id)}" type="button" aria-label="Like"><i data-lucide="heart"></i></button>
                  <button class="short-action-btn sh-comment" data-sid="${escapeHtml(s.id)}" type="button" aria-label="Comments"><i data-lucide="message-circle"></i></button>
                  <button class="short-action-btn sh-save ${saved ? 'liked' : ''}" data-sid="${escapeHtml(s.id)}" type="button" aria-label="Save"><i data-lucide="bookmark"></i></button>
                  <button class="short-action-btn sh-share" data-sid="${escapeHtml(s.id)}" type="button" aria-label="Share"><i data-lucide="share-2"></i></button>
                </div>
              </div>
              <div style="position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.25)">
                <div class="sh-prog" style="height:100%;width:0%;background:var(--accent)"></div>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;

    const feed = container.querySelector('#shorts-feed');
    const slides = Array.from(feed.querySelectorAll('.short-slide'));
    let activeIdx = 0;

    const activate = (idx) => {
      activeIdx = Math.max(0, Math.min(slides.length - 1, idx));
      slides.forEach((sl, i) => {
        const v = sl.querySelector('.sh-vid');
        if (i === activeIdx) v.play().catch(() => {});
        else v.pause();
      });
    };

    slides.forEach((sl) => {
      const v = sl.querySelector('.sh-vid');
      const bar = sl.querySelector('.sh-prog');
      v.addEventListener('timeupdate', () => {
        if (v.duration) bar.style.width = `${(v.currentTime / v.duration) * 100}%`;
      });
    });

    const obs = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting && en.intersectionRatio >= 0.65) activate(Number(en.target.dataset.idx));
      });
    }, { root: feed, threshold: 0.65 });
    slides.forEach((s) => obs.observe(s));

    const go = (idx) => slides[Math.max(0, Math.min(slides.length - 1, idx))]?.scrollIntoView({ behavior: 'smooth' });
    container.querySelector('#sh-prev').addEventListener('click', () => go(activeIdx - 1));
    container.querySelector('#sh-next').addEventListener('click', () => go(activeIdx + 1));

    const onKey = (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); go(activeIdx + 1); }
      if (e.key === 'ArrowUp') { e.preventDefault(); go(activeIdx - 1); }
    };
    document.addEventListener('keydown', onKey);

    container.querySelectorAll('.sh-like').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.sid;
      if (state.shortLikes.includes(id)) state.shortLikes = state.shortLikes.filter((x) => x !== id);
      else state.shortLikes.push(id);
      STORAGE.saveState(state);
      renderShortsView(container, state, appApi);
    }));
    container.querySelectorAll('.sh-save').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.sid;
      if (state.shortSaved.includes(id)) state.shortSaved = state.shortSaved.filter((x) => x !== id);
      else state.shortSaved.push(id);
      STORAGE.saveState(state);
      appApi.toast('Updated saved Shorts', 'success');
      renderShortsView(container, state, appApi);
    }));
    container.querySelectorAll('.sh-sub').forEach((b) => b.addEventListener('click', () => {
      appApi.toggleSubscription(b.dataset.cid);
      renderShortsView(container, state, appApi);
    }));
    container.querySelectorAll('.sh-share').forEach((b) => b.addEventListener('click', () => appApi.toast('Short link copied!', 'success')));
    container.querySelectorAll('.sh-comment').forEach((b) => b.addEventListener('click', () => {
      const sid = b.dataset.sid;
      const list = state.shortComments[sid] || [];
      appApi.openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem">
          <h3>Short Comments</h3>
          <button id="modal-close-btn" class="icon-btn" type="button"><i data-lucide="x"></i></button>
        </div>
        <div style="max-height:200px;overflow-y:auto;margin-bottom:.75rem">
          ${list.length ? list.map((c) => `<p style="font-size:.85rem;margin-bottom:.45rem"><strong>${escapeHtml(c.author)}:</strong> ${escapeHtml(c.text)}</p>`).join('') : `<p style="font-size:.84rem;color:var(--text-muted)">No comments yet.</p>`}
        </div>
        <form id="sh-c-form" style="display:flex;gap:.45rem">
          <input id="sh-c-inp" type="text" placeholder="Add a comment..." required style="flex:1;background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:999px;padding:.45rem .8rem" />
          <button class="btn-primary" type="submit">Post</button>
        </form>
      `);
      document.getElementById('sh-c-form')?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const txt = document.getElementById('sh-c-inp').value.trim();
        if (!txt) return;
        state.shortComments[sid] = state.shortComments[sid] || [];
        state.shortComments[sid].unshift({ author: state.profile.username, text: txt });
        STORAGE.saveState(state);
        appApi.closeModal();
        appApi.toast('Comment added', 'success');
      });
    }));

    if (window.lucide) window.lucide.createIcons();

    return () => {
      obs.disconnect();
      document.removeEventListener('keydown', onKey);
    };
  }

  return {
    renderWatchSidePanel,
    renderMoodView,
    renderDualWatchView,
    renderSavedMomentsView,
    renderFocusView,
    renderLearningView,
    renderWellbeingView,
    renderStudioView,
    renderShortsView
  };
})();
