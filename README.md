# YouTube X — Beyond Watching

> **Independent Educational Project Notice:** YouTube X is an independent educational Responsive Web Design prototype inspired by YouTube, Netflix, Apple TV, Spotify, and Linear. It is **not** an official Google or YouTube product.

---

## Live Link

> [!TIP]
> **Live App:** [https://youtube-20-iota.vercel.app](https://youtube-20-iota.vercel.app)

---

## 1. Project Introduction

**YouTube X (Beyond Watching)** is a frontend-only, next-generation video streaming, active-learning, and digital wellbeing web application built for a college Responsive Web Design demonstration. It runs directly in the browser via **VS Code Live Server** with zero backend servers, API keys, or `npm` build steps.

---

## 2. Objectives

- Reimagine video streaming around intentional learning, distraction-free focus, and digital wellbeing.
- Showcase production-grade Responsive Web Design across `320px` mobile screens, tablets, laptops, and large `1441px+` monitors.
- Pair verified Public Domain & Creative Commons media with reliable offline local MP4 clips so classroom demonstrations work seamlessly online or offline.

---

## 3. Technologies Used

- **HTML5**: Semantic landmarks (`<header>`, `<aside>`, `<main>`, `<section>`, `<article>`, `<footer>`), ARIA attributes, `<video>` + `<track>` WebVTT captions.
- **CSS3**: CSS Grid, Flexbox, CSS Custom Properties (4 themes), fluid typography (`clamp()`), responsive aspect ratios, subtle glassmorphism, and `prefers-reduced-motion` media queries.
- **Vanilla JavaScript (ES6+)**: Modular architecture (`storage.js`, `data.js`, `player.js`, `features.js`, `app.js`).
- **Progressive Libraries (CDN with graceful fallback)**: Lucide Icons, GSAP, Three.js, Chart.js.
- **Browser APIs**: `LocalStorage`, `IndexedDB` (`ytx_media_db`), Web Speech API (`SpeechRecognition`), Picture-in-Picture API, Fullscreen API, IntersectionObserver.

---

## 4. Original Added Features

- **4 Selectable Themes**: Midnight OLED, Classic Light, Cinematic Crimson, and Arctic Blue.
- **Advanced HTML5 Video Player**: Buffered + played seek bar, chapter markers, hover timestamp preview tooltip, A–B segment looping, WebVTT captions toggle, playback speed (`0.5x–2x`), Theater Mode, Ambient Cinema Mode, Floating Mini Player, and keyboard shortcuts (`Space`/`K`, `J`/`L`, `M`, `T`, `C`, `F`).
- **Dual Watch Comparison Mode**: Side-by-side independent video comparison (stacks vertically on mobile).
- **Simulated Smart Video Assistant**: Curated summaries, key points, key terminology, chapter jumps, transcript keyword search, interactive quizzes, and flip revision flashcards (explicitly labeled as a local simulated assistant).
- **Timestamped Smart Notes & Bookmarks**: Color-coded timestamped notebook with search, edit/delete, `.txt` export, and a dedicated **Saved Moments** page.
- **Focus Mode & Learning Hub**: Distraction shield hiding Shorts/comments/entertainment feeds, customizable Pomodoro timer, study goals, structured courses, XP/Level/Badge gamification, and revision flashcards.
- **Mood-Based Discovery & Command Palette**: 6 mood filters + **Surprise Me**, plus a `Ctrl+K` / `Cmd+K` Command Palette.
- **Digital Wellbeing & Creator Studio**: Real active playback tracking separated from demo baseline charts, plus local `IndexedDB` video uploads with live homepage card previews.

---

## 5. Responsive Design Techniques

- **320px–520px (Small & Modern Smartphones)**: Single-column grids, hidden secondary header clutter, fixed mobile bottom navigation bar, stacked Dual Watch panes.
- **521px–1024px (Tablets)**: 2-column grid, compact icon-rail sidebar expandable into a drawer.
- **1025px–1440px (Laptops)**: 3-column comfortable / 4-column compact grid, full collapsible sidebar.
- **1441px+ (Large Displays)**: 4-column comfortable / 5-column compact grid with `1720px` max container width and `min-width: 0` overflow guards.

---

## 6. Setup Instructions (VS Code Live Server)

1. Open the `youtube-x` folder in **Visual Studio Code**.
2. Right-click `index.html` and choose **"Open with Live Server"**.
3. Alternatively, serve locally with Python: `python -m http.server 5501` inside `youtube-x`.

---

## 7. Media Attribution

- **NASA Media Archive (`images-api.nasa.gov`)**: Public Domain space, Earth observation, solar corona, Mars Perseverance, JWST, Apollo 11, and black hole simulations (including local offline MP4 clips in `assets/videos/`).
- **Blender Foundation Open Movies**: *Big Buck Bunny*, *Sintel*, *Tears of Steel* (CC BY 3.0), and *Elephants Dream* (CC BY 2.5) via Wikimedia Commons.
- **Wikimedia Commons**: Educational, nature, wildlife, travel, music, and gaming videos licensed under CC0, Public Domain, CC BY 3.0 / 4.0, CC BY-SA 4.0, and GPLv3.
- **Demo Metrics Notice**: View counts, subscriber counts, starter comments, and optional Digital Wellbeing baseline minutes are clearly labeled demonstration figures, distinct from your live local browser activity.

---

## 8. Known Limitations

- Frontend-only architecture: uploads, comments, notes, and playlists persist in `LocalStorage` and `IndexedDB` on the current browser rather than syncing across devices.
- Voice search and Picture-in-Picture depend on individual browser API support.
- Remote Wikimedia/NASA streams require internet connectivity; 3 local NASA MP4 files in `assets/videos/` provide guaranteed offline playback.

---

## 9. Future Scope

- Optional WebRTC peer watch-party rooms and collaborative shared notes.
- Offline Service Worker caching for installed PWA behavior.
- Automated WebVTT caption generation using WebGPU client-side models.

---

## 10. Suggested Classroom Demonstration Sequence

1. **Homepage & Themes**: Showcase the Midnight OLED hero muted preview, toggle all 4 themes, switch grid density, and open `Ctrl+K` Command Palette.
2. **Responsive Resize**: Demonstrate `1440px` desktop, `768px` tablet compact rail, and `375px` mobile bottom navigation with zero horizontal overflow.
3. **Player & Beyond Watching**: Play *Earth Views from the ISS* (local MP4), toggle Ambient Cinema Mode (`C`), set an A–B loop, enable `CC` captions, and navigate away to trigger the **Floating Mini Player**.
4. **Learning & Productivity**: Open **Timestamped Notes**, **Saved Moments**, **Focus Mode** Pomodoro, and **Learning Hub** XP/quizzes.
5. **Dual Watch, Moods, Wellbeing & Studio**: Compare two streams in **Dual Watch**, trigger **Surprise Me** in **Mood Discovery**, inspect live playback stats in **Digital Wellbeing**, and preview a local file in **Creator Studio**.
