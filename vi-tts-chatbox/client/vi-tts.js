/*!
 * vi-tts.js — Widget đọc tiếng Việt cho BẤT KỲ chatbox nào (không phụ thuộc framework).
 *
 * Dùng nhanh:
 *   <script src="https://YOUR_SERVER/vi-tts.js"></script>
 *   <script>
 *     const tts = ViTTS.init({ server: "https://YOUR_SERVER" });
 *     tts.speak("Xin chào, tôi là trợ lý ảo.");                // đọc một đoạn
 *     tts.attach({ container: "#messages", messageSelector: ".bot-message" }); // gắn nút 🔊 + tự đọc tin mới
 *   </script>
 *
 * Mọi chatbox chỉ cần: (1) chọn container chứa tin nhắn, (2) selector của tin nhắn bot.
 */
(function (root) {
  "use strict";

  function ViTTSClient(opts) {
    this.opts = Object.assign(
      { server: "", apiKey: "", speed: 1.0, volume: 1.0, autoRead: false, prefetch: 1 },
      opts || {}
    );
    this.voice = "vi-VN-HoaiMyNeural";
    this.opts.volume = Math.max(0, Math.min(1, Number(this.opts.volume) || 0));
    this.server = this.opts.server.replace(/\/$/, "");
    this.audio = new Audio();
    this.queue = [];
    this.playing = false;
    this.token = 0; // tăng mỗi lần stop() để huỷ các lần phát cũ
    this.listeners = {};
    this.cache = new Map();
    this.rates = {}; // url -> playbackRate (1 nếu server đã tự đổi tốc độ)
    this.audio.preservesPitch = true;
  }

  var P = ViTTSClient.prototype;

  P.on = function (ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); return this; };
  P._emit = function (ev, d) { (this.listeners[ev] || []).forEach(function (f) { try { f(d); } catch (e) { console.error(e); } }); };

  P._headers = function () {
    var h = { "Content-Type": "application/json" };
    if (this.opts.apiKey) h["Authorization"] = "Bearer " + this.opts.apiKey;
    return h;
  };

  P._post = function (path, body) {
    return fetch(this.server + path, { method: "POST", headers: this._headers(), body: JSON.stringify(body) });
  };

  /** Làm sạch HTML/markdown thô ở phía client trước khi gửi (server vẫn chuẩn hoá lần nữa). */
  P.clean = function (s) {
    return String(s || "").replace(/\s+/g, " ").trim();
  };

  P._fetchAudioUrl = function (sentence) {
    var self = this, key = this.voice + "|" + this.opts.speed + "|" + sentence;
    if (this.cache.has(key)) return this.cache.get(key);
    var p = this._post("/v1/audio/speech", { input: sentence, voice: this.voice, speed: this.opts.speed })
      .then(function (r) {
        if (!r.ok) {
          return r.text().then(function (body) {
            var detail = body;
            try {
              var payload = JSON.parse(body);
              detail = payload.detail || payload.error || body;
            } catch (e) {}
            throw new Error("TTS server " + r.status + ": " + detail);
          });
        }
        var applied = r.headers.get("X-TTS-Speed-Applied") !== "0";
        var speed = self.opts.speed;
        return r.blob().then(function (b) {
          var url = URL.createObjectURL(b);
          self.rates[url] = applied ? 1 : speed;
          return url;
        });
      });
    this.cache.set(key, p);
    if (this.cache.size > 60) this.cache.delete(this.cache.keys().next().value);
    p.catch(function () { self.cache.delete(key); });
    return p;
  };

  P._splitLocal = function (text) {
    var parts = text.split(/(?<=[.!?…;:])\s+/), out = [];
    parts.forEach(function (p) {
      p = p.trim();
      while (p.length > 220) {
        var cut = p.lastIndexOf(",", 220); if (cut < 40) cut = p.lastIndexOf(" ", 220); if (cut < 40) cut = 220;
        out.push(p.slice(0, cut + 1).trim()); p = p.slice(cut + 1).trim();
      }
      if (p) out.push(p);
    });
    return out;
  };

  /** Đọc văn bản. Tự tách câu, tải trước câu kế tiếp để không bị ngắt quãng. */
  P.speak = function (text) {
    var self = this;
    this.stop();
    var myToken = this.token;
    text = this.clean(text);
    if (!text) return Promise.resolve();
    if (text.length <= 2000) {
      self._emit("start", { text: text, sentences: [text] });
      return this._playList([text], myToken)
        .then(function () { if (myToken === self.token) self._emit("end"); });
    }

    return this._post("/v1/audio/speech/chunks", { input: text })
      .then(function (r) { return r.ok ? r.json() : { sentences: self._splitLocal(text) }; })
      .catch(function () { return { sentences: self._splitLocal(text) }; })
      .then(function (data) {
        var sents = data.sentences.length ? data.sentences : [text];
        self._emit("start", { text: text, sentences: sents });
        return self._playList(sents, myToken);
      })
      .then(function () { if (myToken === self.token) self._emit("end"); });
  };

  P._playList = function (sents, myToken) {
    var self = this, i = 0;
    function prefetch(index) {
      if (index < sents.length) self._fetchAudioUrl(sents[index]).catch(function () {});
    }
    function next() {
      if (myToken !== self.token || i >= sents.length) return Promise.resolve();
      var idx = i++;
      return self._fetchAudioUrl(sents[idx])
        .then(function (url) {
          if (myToken !== self.token) return;
          prefetch(i);
          self._emit("sentence", { index: idx, text: sents[idx] });
          return new Promise(function (res) {
            self.audio.src = url;
            self.audio.playbackRate = self.rates[url] || 1;
            self.audio.volume = self.opts.volume;
            self.audio.onended = res;
            self.audio.onerror = res;
            self.audio.play().catch(res);
          });
        })
        .catch(function (err) {
          self._emit("error", err);
          return false;
        })
        .then(function (result) {
          if (result === false) return;
          return next();
        });
    }
    return next();
  };

  P.stop = function () {
    this.token++;
    try { this.audio.pause(); this.audio.removeAttribute("src"); } catch (e) {}
    this._emit("stop");
  };

  P.setSpeed = function (s) { this.opts.speed = s; };
  P.setVolume = function (v) {
    this.opts.volume = Math.max(0, Math.min(1, Number(v) || 0));
    this.audio.volume = this.opts.volume;
  };
  /**
   * Gắn vào chatbox có sẵn.
   *  container: selector/element chứa danh sách tin nhắn
   *  messageSelector: selector của từng tin nhắn của BOT
   *  autoRead: tự đọc tin bot mới xuất hiện (đợi hết streaming ~ debounceMs)
   *  button: thêm nút 🔊 cạnh mỗi tin
   */
  P.attach = function (cfg) {
    var self = this;
    cfg = Object.assign({ container: document.body, messageSelector: ".bot", autoRead: this.opts.autoRead, button: true, debounceMs: 900, textOf: null }, cfg || {});
    var box = typeof cfg.container === "string" ? document.querySelector(cfg.container) : cfg.container;
    if (!box) throw new Error("ViTTS.attach: không tìm thấy container");

    var textOf = cfg.textOf || function (el) { return el.innerText || el.textContent || ""; };
    var seen = new WeakSet(), timers = new WeakMap();

    function decorate(el) {
      if (!cfg.button || el.querySelector(":scope > .vitts-btn")) return;
      var b = document.createElement("button");
      b.className = "vitts-btn"; b.type = "button"; b.title = "Đọc to"; b.textContent = "🔊";
      b.style.cssText = "margin-left:6px;border:0;background:transparent;cursor:pointer;font-size:14px;opacity:.7";
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        var clone = el.cloneNode(true);
        clone.querySelectorAll(".vitts-btn").forEach(function (n) { n.remove(); });
        self.speak(textOf(clone));
      });
      el.appendChild(b);
    }

    function handle(el) {
      decorate(el);
      if (!cfg.autoRead || seen.has(el)) return;
      clearTimeout(timers.get(el));
      timers.set(el, setTimeout(function () {
        if (seen.has(el)) return; seen.add(el);
        var clone = el.cloneNode(true);
        clone.querySelectorAll(".vitts-btn").forEach(function (n) { n.remove(); });
        self.speak(textOf(clone));
      }, cfg.debounceMs));
    }

    box.querySelectorAll(cfg.messageSelector).forEach(function (el) { decorate(el); if (cfg.autoRead) seen.add(el); }); // tin cũ: chỉ thêm nút
    var mo = new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        var targets = [];
        m.addedNodes.forEach(function (n) { if (n.nodeType === 1) targets.push(n); });
        if (m.target && m.target.nodeType === 1) targets.push(m.target);
        targets.forEach(function (n) {
          var msg = n.matches && n.matches(cfg.messageSelector) ? n : (n.closest && n.closest(cfg.messageSelector));
          if (msg) handle(msg);
          if (n.querySelectorAll) n.querySelectorAll(cfg.messageSelector).forEach(handle);
        });
      });
    });
    mo.observe(box, { childList: true, subtree: true, characterData: true });
    return { disconnect: function () { mo.disconnect(); } };
  };

  root.ViTTS = {
    init: function (opts) { return new ViTTSClient(opts); },
    Client: ViTTSClient,
  };
})(typeof window !== "undefined" ? window : this);
