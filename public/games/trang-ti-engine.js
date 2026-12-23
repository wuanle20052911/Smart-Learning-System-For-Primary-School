/*
 * Bộ khung dùng chung cho các game Trạng Tí.
 * Mỗi trang game chỉ khai báo dữ liệu bài học rồi gọi TrangTi.start(config).
 *
 * config = {
 *   title, subtitle, icon, footer,
 *   intro: [{ title, dialog?: [{ who: 'dan'|'ti', text }], tips?: [text], visual?, note?, finale?: true, voice? }],
 *   quests: [{ badge, color: 'sky'|'amber'|'green'|'purple'|'rose', icon, title, desc, story,
 *              steps: [{ statement, question, visual?, hint, log,
 *                        options?: [{ label, correct? }],          // dạng chọn đáp án
 *                        order?: { items: [...], answer: [...], separator? } }] }]   // dạng sắp xếp
 * }
 * Văn bản trong title/story/question/hint/statement được phép chứa thẻ HTML đơn giản (<b>).
 * Nhãn đáp án và log luôn được hiển thị như văn bản thuần.
 */
(function () {
  'use strict';

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
  const $ = (id) => document.getElementById(id);
  const shuffle = (list) => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const htmlToText = (html) => {
    const div = document.createElement('div');
    div.innerHTML = String(html ?? '');
    return div.textContent || '';
  };

  /* ===================== Âm thanh & giọng đọc ===================== */
  let audioCtx = null;
  let soundOn = true;
  let viVoice = null;
  let lastSpoken = '';

  function ensureAudio() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) { /* trình duyệt không hỗ trợ âm thanh */ }
  }

  function loadVoice() {
    if (!('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    const vi = voices.filter((v) => /^vi/i.test(v.lang) || /vietnam|tiếng việt/i.test(v.name));
    if (vi.length) viVoice = vi.find((v) => /hoaimy|namminh|google|linh|natural/i.test(v.name)) || vi[0];
  }
  if ('speechSynthesis' in window) {
    loadVoice();
    window.speechSynthesis.onvoiceschanged = loadVoice;
  }

  // Chuyển ký hiệu toán sang lời đọc tiếng Việt.
  function speechText(raw) {
    let t = htmlToText(raw);
    t = t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2B50}]/gu, ' ');
    let prev;
    do { prev = t; t = t.replace(/(\d)[  ](\d{3})(?!\d)/g, '$1$2'); } while (t !== prev);
    t = t
      .replace(/_{2,}|□/g, ' chỗ trống ')
      .replace(/…|\.{3}/g, ' chấm chấm chấm ')
      .replace(/°/g, ' độ')
      .replace(/≥/g, ' lớn hơn hoặc bằng ')
      .replace(/≤/g, ' bé hơn hoặc bằng ')
      .replace(/>/g, ' lớn hơn ')
      .replace(/</g, ' bé hơn ')
      .replace(/=/g, ' bằng ')
      .replace(/\+/g, ' cộng ')
      .replace(/×/g, ' nhân ')
      .replace(/−/g, ' trừ ')
      .replace(/[→➔]/g, ' thành ')
      .replace(/\|/g, ', ')
      .replace(/\s+/g, ' ')
      .trim();
    return t;
  }

  function setSpeaking(active) { document.body.classList.toggle('is-speaking', active); }

  function stopSpeaking() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  function speak(raw, { remember = true, onDone = null, who = 'ti' } = {}) {
    const text = speechText(raw);
    if (!text) { if (onDone) onDone(); return; }
    if (remember) lastSpoken = text;
    if (!soundOn || !('speechSynthesis' in window)) {
      if (onDone) setTimeout(onDone, 1100);
      return;
    }
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      setSpeaking(false);
      if (onDone) onDone();
    };
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'vi-VN';
      if (!viVoice) loadVoice();
      if (viVoice) u.voice = viVoice;
      u.rate = who === 'dan' ? 0.98 : 1.02;
      u.pitch = who === 'dan' ? 1.24 : 1.38;
      const safety = setTimeout(finish, Math.max(2600, text.length * 95));
      u.onstart = () => setSpeaking(true);
      u.onend = () => { clearTimeout(safety); setTimeout(finish, 350); };
      u.onerror = () => { clearTimeout(safety); finish(); };
      window.speechSynthesis.speak(u);
    } catch (e) {
      finish();
    }
  }

  function tone(freq, type = 'sine', dur = 0.15, delay = 0, vol = 0.15) {
    if (!soundOn) return;
    try {
      ensureAudio();
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const at = audioCtx.currentTime + delay;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, at);
      gain.gain.setValueAtTime(vol, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(at);
      osc.stop(at + dur);
    } catch (e) { /* bỏ qua */ }
  }

  const SFX = {
    tap: () => tone(520, 'triangle', 0.08, 0, 0.12),
    correct: () => { tone(523.25, 'triangle', 0.14, 0, 0.2); tone(659.25, 'triangle', 0.14, 0.08, 0.2); tone(783.99, 'triangle', 0.24, 0.16, 0.22); },
    wrong: () => { tone(210, 'sawtooth', 0.18, 0, 0.14); tone(175, 'sawtooth', 0.24, 0.12, 0.14); },
    fanfare: () => [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => tone(n, 'triangle', 0.28, i * 0.11, 0.22))
  };

  /* ===================== Nhân vật ===================== */
  function tiSVG(mood = 'happy') {
    const mouth = mood === 'sad'
      ? '<path d="M 43 66 Q 50 60 57 66" stroke="#2c1810" stroke-width="3" fill="none" stroke-linecap="round"/>'
      : '<path class="ti-mouth-talk" d="M 41 61 Q 50 72 59 61 Z" fill="#e63946" stroke="#2c1810" stroke-width="2.5"/>';
    const brows = mood === 'sad'
      ? '<path d="M 35 45 L 43 48 M 65 45 L 57 48" stroke="#2c1810" stroke-width="2.5" stroke-linecap="round"/>'
      : '<path d="M 35 44 Q 39 41 43 44 M 57 44 Q 61 41 65 44" stroke="#2c1810" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
    return `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill="#fef3c7"/>
      <path d="M 22 32 Q 10 30 12 38 Q 20 40 28 35 Z" fill="#4a3b52" stroke="#2c1810" stroke-width="2.5"/>
      <path d="M 78 32 Q 90 30 88 38 Q 80 40 72 35 Z" fill="#4a3b52" stroke="#2c1810" stroke-width="2.5"/>
      <path d="M 24 96 C 24 75, 76 75, 76 96 Z" fill="#6d597a" stroke="#2c1810" stroke-width="3"/>
      <rect x="43" y="80" width="14" height="12" fill="#f4a261" stroke="#2c1810" stroke-width="2"/>
      <circle cx="50" cy="52" r="23" fill="#ffcdb2" stroke="#2c1810" stroke-width="3"/>
      <circle cx="35" cy="58" r="4" fill="#f28482" opacity="0.7"/>
      <circle cx="65" cy="58" r="4" fill="#f28482" opacity="0.7"/>
      <path d="M 27 36 L 27 22 Q 50 14 73 22 L 73 36 Z" fill="#4a3b52" stroke="#2c1810" stroke-width="3"/>
      <ellipse cx="50" cy="25" rx="6" ry="3.5" fill="#f4a261" stroke="#2c1810" stroke-width="2"/>
      <path d="M 44 36 Q 50 43 56 36 Z" fill="#2c1810"/>
      ${brows}
      <circle cx="40" cy="51" r="3" fill="#2c1810"/><circle cx="60" cy="51" r="3" fill="#2c1810"/>
      <circle cx="41" cy="50" r="1" fill="#fff"/><circle cx="61" cy="50" r="1" fill="#fff"/>
      ${mouth}
    </svg>`;
  }

  function danSVG() {
    return `<svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill="#dcfce7"/>
      <path d="M 20 96 C 20 72, 80 72, 80 96 Z" fill="#d97706" stroke="#2c1810" stroke-width="3"/>
      <circle cx="50" cy="53" r="25" fill="#ffcdb2" stroke="#2c1810" stroke-width="3"/>
      <circle cx="33" cy="60" r="4.5" fill="#f28482" opacity="0.7"/>
      <circle cx="67" cy="60" r="4.5" fill="#f28482" opacity="0.7"/>
      <path d="M 45 28 Q 50 18 55 28 Z" fill="#2c1810"/>
      <circle cx="40" cy="50" r="3" fill="#2c1810"/><circle cx="60" cy="50" r="3" fill="#2c1810"/>
      <path d="M 43 64 Q 50 70 57 64" stroke="#2c1810" stroke-width="3" fill="none" stroke-linecap="round"/>
    </svg>`;
  }

  /* ===================== Hình minh họa ===================== */
  const rad = (d) => (d * Math.PI) / 180;
  const pt = (cx, cy, r, d) => [cx + r * Math.cos(rad(d)), cy - r * Math.sin(rad(d))];
  const f1 = (n) => Math.round(n * 10) / 10;

  // Góc có đỉnh O, cạnh OA nằm ngang sang phải, cạnh OB quay ngược chiều kim đồng hồ `deg` độ.
  function angleSVG(v) {
    const deg = Math.max(0, Math.min(180, Number(v.deg) || 0));
    const [nameO, nameA, nameB] = v.labels || ['O', 'A', 'B'];
    const W = 340, H = 205, cx = 170, cy = 178, ray = 150;
    const parts = [];
    if (v.protractor) {
      const R = 132;
      parts.push(`<path d="M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy} Z" fill="#fef3c7" stroke="#b45309" stroke-width="2" opacity="0.95"/>`);
      for (let d = 0; d <= 180; d += 5) {
        const len = d % 30 === 0 ? 14 : d % 10 === 0 ? 9 : 5;
        const [x1, y1] = pt(cx, cy, R, d);
        const [x2, y2] = pt(cx, cy, R - len, d);
        parts.push(`<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="#92400e" stroke-width="${d % 30 === 0 ? 1.8 : 1}"/>`);
      }
      for (let d = 0; d <= 180; d += 30) {
        // Lệch nhãn khỏi vạch một chút để tia của góc không đè lên số.
        const at = d === 0 ? 8 : d === 180 ? 172 : d - 6;
        const [xo, yo] = pt(cx, cy, R - 26, at);
        const [xi, yi] = pt(cx, cy, R - 46, at);
        parts.push(`<text x="${f1(xo)}" y="${f1(yo + 4)}" text-anchor="middle" font-size="12" font-weight="800" fill="#7c2d12">${d}</text>`);
        parts.push(`<text x="${f1(xi)}" y="${f1(yi + 4)}" text-anchor="middle" font-size="10" font-weight="700" fill="#a8a29e">${180 - d}</text>`);
      }
      parts.push(`<circle cx="${cx}" cy="${cy}" r="4" fill="#b45309"/>`);
    }
    const [ax, ay] = pt(cx, cy, ray, 0);
    const [bx, by] = pt(cx, cy, ray, deg);
    // Cung đánh dấu góc
    if (deg === 90 && !v.protractor) {
      parts.push(`<path d="M ${cx + 18} ${cy} L ${cx + 18} ${cy - 18} L ${cx} ${cy - 18}" fill="none" stroke="#dc2626" stroke-width="2.5"/>`);
    } else if (deg > 0) {
      const r = v.protractor ? 22 : 30;
      const [ex, ey] = pt(cx, cy, r, deg);
      parts.push(`<path d="M ${cx + r} ${cy} A ${r} ${r} 0 0 0 ${f1(ex)} ${f1(ey)}" fill="none" stroke="#dc2626" stroke-width="2.5"/>`);
    }
    if (v.showValue) {
      const [tx, ty] = pt(cx, cy, v.protractor ? 34 : 48, deg / 2);
      parts.push(`<text x="${f1(tx)}" y="${f1(ty + 5)}" text-anchor="middle" font-size="15" font-weight="900" fill="#dc2626">${deg}°</text>`);
    }
    parts.push(`<line x1="${cx}" y1="${cy}" x2="${f1(ax)}" y2="${f1(ay)}" stroke="#2c1810" stroke-width="4" stroke-linecap="round"/>`);
    parts.push(`<line x1="${cx}" y1="${cy}" x2="${f1(bx)}" y2="${f1(by)}" stroke="#0369a1" stroke-width="4" stroke-linecap="round"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="5" fill="#2c1810"/>`);
    if (v.letters !== false) {
      const [lbx, lby] = pt(cx, cy, ray + 14, deg);
      parts.push(`<text x="${cx}" y="${cy + 22}" text-anchor="middle" font-size="16" font-weight="900" fill="#2c1810">${esc(nameO)}</text>`);
      parts.push(`<text x="${f1(ax + 4)}" y="${f1(ay + 20)}" text-anchor="middle" font-size="16" font-weight="900" fill="#2c1810">${esc(nameA)}</text>`);
      parts.push(`<text x="${f1(lbx)}" y="${f1(Math.max(16, lby + (deg > 150 ? 20 : 4)))}" text-anchor="middle" font-size="16" font-weight="900" fill="#0369a1">${esc(nameB)}</text>`);
    }
    const label = v.protractor ? `Thước đo góc đặt trên góc ${nameA}${nameO}${nameB}` : `Hình góc ${nameA}${nameO}${nameB}`;
    return `<svg class="tt-angle-svg" viewBox="0 0 ${W} ${H + 12}" role="img" aria-label="${esc(label)}">${parts.join('')}</svg>`;
  }

  const PLACE_NAMES = ['Đơn vị', 'Chục', 'Trăm', 'Nghìn', 'Chục nghìn', 'Trăm nghìn', 'Triệu', 'Chục triệu', 'Trăm triệu'];
  const CLASS_NAMES = [['donvi', 'Lớp đơn vị'], ['nghin', 'Lớp nghìn'], ['trieu', 'Lớp triệu']];

  // Bảng hàng – lớp của một số; `highlight` là danh sách vị trí hàng tính từ phải (0 = đơn vị).
  function placeTable(v) {
    const digits = String(v.number).replace(/\D/g, '');
    const n = digits.length;
    const hl = new Set(v.highlight || []);
    const places = [];
    for (let i = n - 1; i >= 0; i -= 1) places.push(i);
    const groups = [];
    places.forEach((p) => {
      const cls = Math.floor(p / 3);
      const last = groups[groups.length - 1];
      if (last && last.cls === cls) last.count += 1; else groups.push({ cls, count: 1 });
    });
    const gap = (p) => (p % 3 === 0 && p !== 0 ? ' cls-gap' : '');
    const top = groups.map((g) => `<th colspan="${g.count}" class="cls-${CLASS_NAMES[g.cls][0]}${g.cls > 0 ? ' cls-gap' : ''}">${CLASS_NAMES[g.cls][1]}</th>`).join('');
    const names = places.map((p) => `<th class="${gap(p).trim()}">${PLACE_NAMES[p]}</th>`).join('');
    const cells = places.map((p, i) => `<td class="${(hl.has(p) ? 'is-hl' : '') + gap(p)}">${digits[i]}</td>`).join('');
    return `<table class="tt-place" aria-label="Bảng hàng và lớp của số ${esc(v.number)}"><thead><tr>${top}</tr><tr>${names}</tr></thead><tbody><tr>${cells}</tr></tbody></table>`;
  }

  function renderVisual(v) {
    if (!v) return '';
    switch (v.type) {
      case 'angle':
        return angleSVG(v);
      case 'angles':
        return `<div class="tt-angle-row">${v.items.map((it) => `<figure>${angleSVG({ deg: it.deg, letters: false, showValue: true })}<figcaption>${esc(it.name)}<small>${esc(it.note || '')}</small></figcaption></figure>`).join('')}</div>`;
      case 'place':
        return placeTable(v);
      case 'compare':
        return `<div class="tt-compare"><div class="tt-card tt-num-card">${esc(v.a)}</div><div class="tt-cmp-box">${esc(v.sign || '?')}</div><div class="tt-card tt-num-card">${esc(v.b)}</div></div>`;
      case 'sequence':
        return `<div class="tt-seq">${v.items.map((it, i) => `${i ? '<span class="tt-seq-arrow">,</span>' : ''}<span class="tt-card tt-seq-item${it === '?' ? ' is-gap' : ''}">${esc(it)}</span>`).join('')}</div>`;
      case 'numbers':
        return `<div class="tt-seq">${v.items.map((it) => `<span class="tt-card tt-seq-item">${esc(it)}</span>`).join('')}</div>`;
      default:
        return '';
    }
  }

  /* ===================== Trò chơi ===================== */
  let cfg = null;
  const state = { introIdx: 0, questIdx: 0, stepIdx: 0, score: 0, mistakes: 0, locked: false, done: [], stars: [], order: [] };
  let introTimer = null;

  function shell() {
    const app = $('tt-app');
    document.title = `${cfg.title} - ${cfg.subtitle}`;
    app.innerHTML = `
      <canvas id="tt-confetti"></canvas>
      <header class="tt-header">
        <div class="tt-brand">
          <div class="tt-logo" aria-hidden="true">${esc(cfg.icon || '📜')}</div>
          <div><h1>${esc(cfg.title.toUpperCase())}</h1><p>${esc(cfg.subtitle)}</p></div>
        </div>
        <div class="tt-tools">
          <button type="button" class="tt-btn tt-sky" id="tt-replay" title="Nghe Trạng Tí đọc lại">🔁 <span class="tt-hide-sm">Nghe lại</span></button>
          <button type="button" class="tt-btn tt-amber-soft" id="tt-sound" title="Bật/Tắt giọng đọc">
            <span id="tt-sound-icon">🔊</span><span class="tt-hide-sm" id="tt-sound-label">Giọng đọc: Bật</span>
            <span class="tt-wave" aria-hidden="true"><span></span><span></span><span></span></span>
          </button>
          <button type="button" class="tt-btn tt-green-soft tt-hidden" id="tt-map-btn">🗺️ <span class="tt-hide-sm">Chọn bài</span></button>
        </div>
      </header>
      <main class="tt-main">
        <section id="tt-screen-intro" class="tt-panel">
          <div class="tt-intro-head">
            <div class="tt-intro-title"><span class="tt-badge badge-amber">BÍ KÍP <span id="tt-intro-count"></span></span><h2 id="tt-intro-title"></h2></div>
            <button type="button" class="tt-btn tt-green" id="tt-skip">Vào chơi ngay ▶</button>
          </div>
          <div class="tt-canvas" id="tt-intro-canvas"></div>
          <div class="tt-intro-nav">
            <button type="button" class="tt-btn tt-amber-soft tt-btn-lg" id="tt-prev">◀ Trước</button>
            <div class="tt-dots" id="tt-dots"></div>
            <button type="button" class="tt-btn tt-amber tt-btn-lg" id="tt-next">Tiếp theo ▶</button>
          </div>
        </section>

        <section id="tt-screen-map" class="tt-panel tt-hidden">
          <div class="tt-map-head">
            <div><h2>CHỌN THỬ THÁCH CÙNG TRẠNG TÍ</h2><p id="tt-map-sub"></p></div>
            <button type="button" class="tt-btn tt-amber-soft" id="tt-back-intro">📖 Xem lại bí kíp</button>
          </div>
          <div id="tt-champion" class="tt-card tt-champion tt-hidden">👑 Chúc mừng Trạng Nguyên Nhí! Bạn đã hoàn thành tất cả thử thách!</div>
          <div class="tt-quest-grid" id="tt-quests"></div>
        </section>

        <section id="tt-screen-game" class="tt-stack tt-hidden">
          <div class="tt-card tt-game-bar">
            <div class="tt-left"><span class="tt-badge" id="tt-quest-badge"></span><span class="tt-pill" id="tt-step-pill"></span></div>
            <div class="tt-score">⭐ <span id="tt-score">0</span></div>
          </div>
          <div class="tt-card tt-coach">
            <div class="tt-avatar" id="tt-coach-avatar"></div>
            <div class="tt-bubble is-ti"><p id="tt-coach-text" aria-live="polite"></p></div>
          </div>
          <div class="tt-panel tt-play">
            <div class="tt-problem">
              <div class="tt-problem-top">
                <span class="tt-problem-tag" id="tt-problem-tag"></span>
                <button type="button" class="tt-read" id="tt-read">🔊 Đọc lại đề</button>
              </div>
              <p class="tt-problem-text" id="tt-story"></p>
            </div>
            <div class="tt-visual" id="tt-visual"></div>
            <div class="tt-ledger">
              <div class="tt-ledger-head"><span>📋 Bài giải từng bước</span><span id="tt-progress"></span></div>
              <div class="tt-stack" id="tt-log" style="gap:8px"></div>
            </div>
            <div class="tt-ask" id="tt-ask">
              <p class="tt-question" id="tt-question"></p>
              <div id="tt-answer" style="width:100%;display:flex;flex-direction:column;align-items:center;gap:12px"></div>
            </div>
          </div>
        </section>

        <section id="tt-screen-complete" class="tt-hidden">
          <div class="tt-panel tt-complete tt-pop">
            <div class="tt-complete-tag">HOÀN THÀNH THỬ THÁCH</div>
            <h2 id="tt-complete-title"></h2>
            <p class="tt-complete-sub" id="tt-complete-sub"></p>
            <div class="tt-stars" id="tt-complete-stars"></div>
            <div class="tt-card tt-summary" id="tt-summary"></div>
            <div class="tt-actions">
              <button type="button" class="tt-btn tt-amber-soft tt-btn-lg" id="tt-to-map">🗺️ Về danh sách</button>
              <button type="button" class="tt-btn tt-green tt-btn-lg" id="tt-next-quest">Thử thách tiếp ▶</button>
            </div>
          </div>
        </section>
      </main>
      <footer class="tt-footer">${esc(cfg.footer || '')}</footer>`;

    $('tt-replay').addEventListener('click', () => {
      ensureAudio();
      if (!soundOn) { toggleSound(); return; }
      if (lastSpoken) speak(lastSpoken, { remember: false });
    });
    $('tt-sound').addEventListener('click', toggleSound);
    $('tt-map-btn').addEventListener('click', openMap);
    $('tt-skip').addEventListener('click', openMap);
    $('tt-prev').addEventListener('click', () => stepIntro(-1));
    $('tt-next').addEventListener('click', () => stepIntro(1));
    $('tt-back-intro').addEventListener('click', () => { SFX.tap(); showScreen('intro'); renderIntro(true); });
    $('tt-read').addEventListener('click', () => { SFX.tap(); speak(cfg.quests[state.questIdx].story); });
    $('tt-to-map').addEventListener('click', openMap);
    $('tt-next-quest').addEventListener('click', () => {
      if (state.questIdx < cfg.quests.length - 1) startQuest(state.questIdx + 1); else openMap();
    });
    $('tt-dots').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-intro]');
      if (!btn) return;
      SFX.tap();
      state.introIdx = Number(btn.dataset.intro);
      renderIntro(true);
    });
    $('tt-quests').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-quest]');
      if (btn) startQuest(Number(btn.dataset.quest));
    });
  }

  function toggleSound() {
    soundOn = !soundOn;
    $('tt-sound-icon').textContent = soundOn ? '🔊' : '🔇';
    $('tt-sound-label').textContent = soundOn ? 'Giọng đọc: Bật' : 'Đã tắt';
    if (!soundOn) stopSpeaking();
    else if (lastSpoken) speak(lastSpoken, { remember: false });
  }

  function showScreen(name) {
    clearTimeout(introTimer);
    ['intro', 'map', 'game', 'complete'].forEach((s) => $(`tt-screen-${s}`).classList.toggle('tt-hidden', s !== name));
    $('tt-map-btn').classList.toggle('tt-hidden', !(name === 'game' || name === 'complete'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- Màn bí kíp ---------- */
  function dialogRow(line, hidden) {
    const isDan = line.who === 'dan';
    return `<div class="tt-dialog-row${hidden ? ' tt-hidden' : ' tt-pop'}" data-line>
      <div class="tt-avatar${isDan ? ' is-dan' : ''}">${isDan ? danSVG() : tiSVG('happy')}</div>
      <div class="tt-bubble${isDan ? '' : ' is-ti'}"><p class="tt-comic">“${line.text}”</p></div>
    </div>`;
  }

  function slideVoice(slide) {
    if (slide.voice) return slide.voice;
    const parts = [];
    (slide.dialog || []).forEach((l) => parts.push(l.text));
    (slide.tips || []).forEach((t, i) => parts.push(`Bước ${i + 1}: ${t}.`));
    if (slide.note) parts.push(slide.note);
    return parts.join(' ');
  }

  function renderIntro(shouldSpeak) {
    const slide = cfg.intro[state.introIdx];
    $('tt-intro-count').textContent = `${state.introIdx + 1} / ${cfg.intro.length}`;
    $('tt-intro-title').innerHTML = slide.title;
    let body = '';
    if (slide.dialog) body += slide.dialog.map((l, i) => dialogRow(l, i > 0)).join('');
    if (slide.tips) {
      body += `<div class="tt-tip-grid">${slide.tips.map((t, i) => `<div class="tt-card tt-tip tt-pop"><span class="tt-tip-num tt-c${i % 5}">${i + 1}</span><span>${t}</span></div>`).join('')}</div>`;
    }
    if (slide.visual) body += `<div class="tt-visual">${renderVisual(slide.visual)}</div>`;
    if (slide.note) body += `<p class="tt-note">${slide.note}</p>`;
    if (slide.finale) {
      body += `<div class="tt-finale"><div class="tt-avatar">${tiSVG('happy')}</div><div class="tt-card">
        <h3>${cfg.quests.length} THỬ THÁCH ĐANG CHỜ BẠN</h3>
        <p>${cfg.quests.map((q) => `${esc(q.icon)} ${esc(q.title)}`).join(' • ')}</p></div></div>`;
    }
    $('tt-intro-canvas').innerHTML = body;
    lastSpoken = speechText(slideVoice(slide));

    const last = state.introIdx === cfg.intro.length - 1;
    $('tt-prev').disabled = state.introIdx === 0;
    $('tt-next').textContent = last ? 'Chọn thử thách 🚀' : 'Tiếp theo ▶';
    $('tt-next').className = `tt-btn tt-btn-lg ${last ? 'tt-green' : 'tt-amber'}`;
    $('tt-dots').innerHTML = cfg.intro.map((_, i) => `<button type="button" class="tt-dot${i === state.introIdx ? ' is-active' : ''}" data-intro="${i}" aria-label="Bí kíp ${i + 1}"></button>`).join('');
    playDialog(slide, shouldSpeak);
  }

  // Hiện lần lượt từng câu thoại; nếu bật giọng đọc thì chờ đọc xong câu trước.
  function playDialog(slide, shouldSpeak) {
    clearTimeout(introTimer);
    const rows = [...$('tt-intro-canvas').querySelectorAll('[data-line]')];
    if (!slide.dialog || rows.length === 0) {
      if (shouldSpeak) speak(slideVoice(slide));
      return;
    }
    const idx = state.introIdx;
    const reveal = (i) => {
      if (state.introIdx !== idx || i >= rows.length) return;
      rows[i].classList.remove('tt-hidden');
      rows[i].classList.add('tt-pop');
      const next = () => reveal(i + 1);
      if (shouldSpeak) speak(slide.dialog[i].text, { remember: false, onDone: next, who: slide.dialog[i].who });
      else if (i + 1 < rows.length) introTimer = setTimeout(next, 2200);
    };
    reveal(0);
  }

  function stepIntro(delta) {
    SFX.tap();
    if (state.introIdx + delta >= cfg.intro.length) { openMap(); return; }
    state.introIdx = Math.max(0, Math.min(cfg.intro.length - 1, state.introIdx + delta));
    renderIntro(true);
  }

  /* ---------- Bản đồ thử thách ---------- */
  function starText(n) { return '⭐'.repeat(n) + '☆'.repeat(3 - n); }

  function openMap() {
    SFX.tap();
    stopSpeaking();
    $('tt-map-sub').textContent = `Hoàn thành cả ${cfg.quests.length} thử thách để nhận danh hiệu Trạng Nguyên Nhí!`;
    $('tt-champion').classList.toggle('tt-hidden', !cfg.quests.every((_, i) => state.done[i]));
    $('tt-quests').innerHTML = cfg.quests.map((q, i) => `
      <div class="tt-card tt-quest bg-${q.color || 'sky'}">
        <div>
          <div class="tt-quest-top"><span class="tt-badge badge-${q.color || 'sky'}">${esc(q.badge)}</span><span>${starText(state.stars[i] || 0)}</span></div>
          <div class="tt-quest-title"><span class="tt-ico">${esc(q.icon)}</span><h3>${esc(q.title)}</h3>${state.done[i] ? '<span class="tt-done">✔ Đã xong</span>' : ''}</div>
          <p>${esc(q.desc)}</p>
        </div>
        <button type="button" class="tt-btn tt-amber tt-btn-lg" data-quest="${i}">${state.done[i] ? '🔄 Chơi lại' : '🚀 Bắt đầu'}</button>
      </div>`).join('');
    showScreen('map');
    speak('Hãy chọn một thử thách để cùng Trạng Tí luyện tập nhé!');
  }

  /* ---------- Giải từng bước ---------- */
  function coach(mood, html, { voice = null, onDone = null } = {}) {
    $('tt-coach-avatar').innerHTML = tiSVG(mood);
    $('tt-coach-text').innerHTML = html;
    speak(voice || html, { onDone });
  }

  function startQuest(i) {
    SFX.tap();
    Object.assign(state, { questIdx: i, stepIdx: 0, mistakes: 0, locked: false });
    const q = cfg.quests[i];
    const badge = $('tt-quest-badge');
    badge.textContent = q.badge;
    badge.className = `tt-badge badge-${q.color || 'sky'}`;
    $('tt-problem-tag').textContent = `${q.icon} Đề bài`;
    $('tt-story').innerHTML = q.story;
    $('tt-score').textContent = state.score;
    showScreen('game');
    renderStep(true);
  }

  function renderStep(readStory) {
    const q = cfg.quests[state.questIdx];
    const step = q.steps[state.stepIdx];
    state.locked = false;
    state.order = [];
    if (step.order) step.order.shuffled = null;
    $('tt-step-pill').textContent = `Bước ${state.stepIdx + 1} / ${q.steps.length}`;
    $('tt-progress').textContent = `${state.stepIdx} / ${q.steps.length} bước hoàn thành`;
    $('tt-visual').innerHTML = renderVisual(step.visual || q.visual);
    $('tt-log').innerHTML = q.steps.map((s, i) => {
      if (i < state.stepIdx) return `<div class="tt-log is-done tt-pop"><span>${s.statement}</span><span class="tt-log-val">✔ ${esc(s.log)}</span></div>`;
      if (i === state.stepIdx) return `<div class="tt-log is-now"><span>👉 ${s.statement}</span><span class="tt-log-val">Đang tính...</span></div>`;
      return `<div class="tt-log is-wait"><span>${s.statement}</span><span class="tt-log-val">Chờ bước trước</span></div>`;
    }).join('');
    $('tt-question').innerHTML = step.question;
    const ask = $('tt-ask');
    ask.classList.remove('tt-pop'); void ask.offsetWidth; ask.classList.add('tt-pop');
    if (step.order) renderOrder(step); else renderOptions(step);
    if (readStory) coach('happy', `Đọc kỹ đề nhé! ${step.question}`, { voice: `${htmlToText(q.story)} ${htmlToText(step.question)}` });
    else coach('happy', step.question);
  }

  function renderOptions(step) {
    $('tt-answer').onclick = null;
    const opts = shuffle(step.options.map((o, i) => ({ ...o, i })));
    const size = opts.length === 4 ? ' is-4' : opts.length === 2 ? ' is-2' : '';
    $('tt-answer').innerHTML = `<div class="tt-options${size}">${opts.map((o) => `<button type="button" class="tt-btn tt-opt" data-opt="${o.i}">${esc(o.label)}</button>`).join('')}</div>`;
    $('tt-answer').querySelector('.tt-options').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-opt]');
      if (btn && !btn.disabled) answerOption(step, Number(btn.dataset.opt), btn);
    });
  }

  function answerOption(step, i, btn) {
    if (state.locked) return;
    if (step.options[i].correct) {
      btn.classList.add('is-right');
      $('tt-answer').querySelectorAll('[data-opt]').forEach((b) => { b.disabled = true; });
      stepCorrect(step);
    } else {
      btn.classList.add('is-wrong');
      btn.classList.remove('tt-shake'); void btn.offsetWidth; btn.classList.add('tt-shake');
      btn.disabled = true;
      stepWrong(step);
    }
  }

  function renderOrder(step) {
    const sep = step.order.separator || '<';
    const chosen = state.order;
    const slots = step.order.answer.map((_, i) => {
      const filled = chosen[i] !== undefined;
      return `${i ? `<span class="tt-order-sep">${esc(sep)}</span>` : ''}<span class="tt-slot${filled ? ' is-filled' : ''}">${filled ? esc(step.order.items[chosen[i]]) : '?'}</span>`;
    }).join('');
    const pool = step.order.items.map((label, i) => ({ label, i }));
    if (!step.order.shuffled) step.order.shuffled = shuffle(pool);
    const buttons = step.order.shuffled
      .map((o) => `<button type="button" class="tt-btn tt-opt" data-pick="${o.i}" ${chosen.includes(o.i) ? 'disabled' : ''}>${esc(o.label)}</button>`).join('');
    const size = pool.length === 4 ? ' is-4' : pool.length === 2 ? ' is-2' : '';
    $('tt-answer').innerHTML = `
      <div class="tt-order-slots" aria-label="Thứ tự bạn đã chọn">${slots}</div>
      <div class="tt-options${size}">${buttons}</div>
      <div class="tt-order-actions"><button type="button" class="tt-btn tt-amber-soft" data-reset ${chosen.length ? '' : 'disabled'}>↺ Chọn lại</button></div>`;
    $('tt-answer').onclick = (e) => {
      if (state.locked) return;
      if (e.target.closest('[data-reset]')) { SFX.tap(); state.order = []; renderOrder(step); return; }
      const btn = e.target.closest('[data-pick]');
      if (!btn || btn.disabled) return;
      SFX.tap();
      state.order.push(Number(btn.dataset.pick));
      renderOrder(step);
      if (state.order.length === step.order.answer.length) checkOrder(step);
    };
  }

  function checkOrder(step) {
    const picked = state.order.map((i) => step.order.items[i]);
    const ok = picked.every((label, i) => label === step.order.answer[i]);
    if (ok) {
      $('tt-answer').onclick = null;
      $('tt-answer').querySelectorAll('.tt-slot').forEach((s) => { s.style.background = '#a7f3d0'; });
      stepCorrect(step);
    } else {
      state.locked = true;
      stepWrong(step, () => { state.order = []; state.locked = false; renderOrder(step); });
    }
  }

  function stepCorrect(step) {
    state.locked = true;
    SFX.correct();
    state.score += 10;
    $('tt-score').textContent = state.score;
    const q = cfg.quests[state.questIdx];
    const lastStep = state.stepIdx >= q.steps.length - 1;
    const praise = lastStep
      ? `✔ Tuyệt vời! <b>${esc(step.log)}</b>`
      : `✔ Chính xác! <b>${esc(step.log)}</b>. Sang bước tiếp theo nhé!`;
    coach('happy', praise, {
      onDone: () => {
        state.stepIdx += 1;
        if (state.stepIdx < q.steps.length) renderStep(false); else completeQuest();
      }
    });
  }

  function stepWrong(step, after) {
    SFX.wrong();
    state.mistakes += 1;
    coach('sad', `✘ Chưa đúng rồi! ${step.hint}`, { onDone: after || null });
  }

  /* ---------- Hoàn thành ---------- */
  function completeQuest() {
    SFX.fanfare();
    confetti();
    const q = cfg.quests[state.questIdx];
    const stars = state.mistakes === 0 ? 3 : state.mistakes <= 2 ? 2 : 1;
    state.done[state.questIdx] = true;
    state.stars[state.questIdx] = Math.max(stars, state.stars[state.questIdx] || 0);
    const title = stars === 3 ? 'XUẤT SẮC!' : 'HOÀN THÀNH!';
    $('tt-complete-title').textContent = title;
    $('tt-complete-sub').textContent = `Bạn đã vượt qua thử thách “${q.title}”!`;
    $('tt-complete-stars').textContent = starText(stars);
    $('tt-summary').innerHTML = `<div class="tt-summary-head">📋 Tóm tắt bài giải:</div><ul>${q.steps.map((s) => `<li>${s.statement} <b>${esc(s.log)}</b></li>`).join('')}</ul>`;
    const allDone = cfg.quests.every((_, i) => state.done[i]);
    const hasNext = state.questIdx < cfg.quests.length - 1;
    $('tt-next-quest').classList.toggle('tt-hidden', !hasNext);
    showScreen('complete');
    const extra = allDone ? ' Bạn đã hoàn thành tất cả thử thách và trở thành Trạng Nguyên Nhí!' : '';
    speak(`Chúc mừng bạn! ${title} Bạn đạt được ${stars} sao!${extra}`);
  }

  function confetti() {
    const canvas = $('tt-confetti');
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#f59e0b', '#10b981', '#3b82f6', '#ef4444', '#8b5cf6'];
    const pieces = Array.from({ length: 90 }, () => ({
      x: Math.random() * canvas.width, y: -20 - Math.random() * canvas.height * 0.4,
      w: 8 + Math.random() * 8, h: 6 + Math.random() * 6,
      vx: (Math.random() - 0.5) * 4, vy: 3 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2, vRot: (Math.random() - 0.5) * 0.15,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));
    let frame = 0;
    (function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.rot += p.vRot;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      frame += 1;
      if (frame < 160) requestAnimationFrame(tick); else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }());
  }

  /* ===================== Khởi động ===================== */
  function validate(config) {
    config.quests.forEach((q, qi) => q.steps.forEach((s, si) => {
      const where = `Thử thách ${qi + 1}, bước ${si + 1}`;
      if (s.order) {
        const sorted = [...s.order.items].sort().join('|');
        if (sorted !== [...s.order.answer].sort().join('|')) throw new Error(`${where}: đáp án sắp xếp không khớp các mục.`);
      } else if (!s.options || s.options.filter((o) => o.correct).length !== 1) {
        throw new Error(`${where}: cần đúng một đáp án đúng.`);
      }
    }));
  }

  function start(config) {
    cfg = config;
    validate(cfg);
    const boot = () => {
      shell();
      // Trong khung của trang bài học, game mượn giọng đọc của trang đó nên được nói ngay.
      // Mở riêng thì trình duyệt chặn đọc tới khi bé chạm vào trang lần đầu.
      const speechReady = window.LESSON_GAME_SPEECH_READY === true;
      renderIntro(speechReady);
      const unlock = () => {
        ensureAudio();
        loadVoice();
        window.removeEventListener('pointerdown', unlock);
        if (!speechReady && !$('tt-screen-intro').classList.contains('tt-hidden')) renderIntro(true);
      };
      window.addEventListener('pointerdown', unlock);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  }

  window.TrangTi = { start, _speechText: speechText };
}());
