/**
 * 數位方舟 ARG 共用核心引擎 (ArkCore)
 * 負責：localStorage 跨 14 關進度存檔、Web Audio 合成音效、Web Speech 繁中語音導覽、提示/錯誤追蹤、防偽驗證碼
 * （未來若要串接 Firebase Firestore，僅需在 saveLevelResult() 中補上 Firestore addDoc/setDoc 呼叫即可。）
 */
window.ArkCore = (function () {
  const STORE_KEY = "digital_ark_progress_v1";
  let audioCtx = null;
  let soundEnabled = true;
  let voiceEnabled = false;
  let toastTimer = null;

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            player: parsed.player || { classGroup: "", seat: "", name: "" },
            settings: parsed.settings || { sound: true, voice: false },
            levels: parsed.levels || {}
          };
        }
      }
    } catch (e) {
      console.warn("localStorage read failed:", e);
    }
    return {
      player: { classGroup: "", seat: "", name: "" },
      settings: { sound: true, voice: false },
      levels: {}
    };
  }

  function saveStore(data) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn("localStorage write failed:", e);
    }
  }

  function initSettings() {
    const s = loadStore();
    soundEnabled = s.settings.sound !== false;
    voiceEnabled = Boolean(s.settings.voice);
  }

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type, volume, delay) {
    if (!soundEnabled) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume || 0.08, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const sfx = {
    click: () => playTone(620, 0.055, "triangle", 0.04, 0),
    ok: () => {
      playTone(523.25, 0.12, "sine", 0.08, 0);
      playTone(659.25, 0.14, "sine", 0.08, 0.09);
      playTone(783.99, 0.22, "triangle", 0.09, 0.18);
    },
    err: () => {
      playTone(210, 0.14, "sawtooth", 0.06, 0);
      playTone(165, 0.2, "sawtooth", 0.06, 0.12);
    },
    unlock: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        playTone(f, 0.26, "triangle", 0.09, i * 0.09);
      });
    },
    victory: () => {
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
      notes.forEach((f, i) => {
        playTone(f, i === notes.length - 1 ? 0.55 : 0.18, "triangle", 0.1, i * 0.11);
      });
    },
    hint: () => {
      playTone(440, 0.1, "sine", 0.06, 0);
      playTone(587.33, 0.16, "sine", 0.06, 0.08);
    }
  };

  // 聲音數位化示波器試聽：模擬不同取樣頻率與量化位元的失真感
  function playQuantizedSample(sampleRateKHz, bits) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const duration = 1.05;
    const outRate = ctx.sampleRate;
    const buf = ctx.createBuffer(1, Math.floor(outRate * duration), outRate);
    const data = buf.getChannelData(0);

    // 用簡短雙音旋律模擬類比訊號（包含高頻泛音讓低取樣率失真更明顯）
    const holdStep = Math.max(1, Math.round(outRate / (sampleRateKHz * 1000)));
    const levels = Math.pow(2, bits);
    let lastHeld = 0;

    for (let i = 0; i < data.length; i++) {
      if (i % holdStep === 0) {
        const t = i / outRate;
        const baseFreq = t < 0.52 ? 440 : 659.25;
        let v =
          0.55 * Math.sin(2 * Math.PI * baseFreq * t) +
          0.25 * Math.sin(2 * Math.PI * baseFreq * 2 * t) +
          0.12 * Math.sin(2 * Math.PI * baseFreq * 3.5 * t);
        const env = Math.min(1, t * 25) * Math.min(1, (duration - t) * 14);
        v *= env;
        // 量化
        const q = Math.round(((v + 1) / 2) * (levels - 1)) / (levels - 1);
        lastHeld = q * 2 - 1;
      }
      data[i] = lastHeld * 0.24;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start();
  }

  function speak(text, force) {
    if ((!voiceEnabled && !force) || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "zh-TW";
      u.rate = 1.02;
      u.pitch = 1.0;
      const voices = window.speechSynthesis.getVoices();
      const zh = voices.find((v) => /zh-TW|zh_TW/i.test(v.lang)) || voices.find((v) => /zh/i.test(v.lang));
      if (zh) u.voice = zh;
      window.speechSynthesis.speak(u);
    } catch (e) {
      console.warn("Speech error:", e);
    }
  }

  function stopSpeech() {
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
  }

  function setSound(enabled) {
    soundEnabled = Boolean(enabled);
    const s = loadStore();
    s.settings.sound = soundEnabled;
    saveStore(s);
  }

  function setVoice(enabled) {
    voiceEnabled = Boolean(enabled);
    const s = loadStore();
    s.settings.voice = voiceEnabled;
    saveStore(s);
    if (!voiceEnabled) stopSpeech();
  }

  function isSoundOn() { return soundEnabled; }
  function isVoiceOn() { return voiceEnabled; }

  function showToast(msg, ms) {
    const el = document.getElementById("ark-toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), ms || 2800);
  }

  function getPlayer() {
    return loadStore().player;
  }

  function setPlayer(player) {
    const s = loadStore();
    s.player = {
      classGroup: (player.classGroup || "").trim(),
      seat: (player.seat || "").trim(),
      name: (player.name || "").trim()
    };
    saveStore(s);
  }

  function getLevelState(levelId) {
    const s = loadStore();
    return s.levels[String(levelId)] || null;
  }

  function saveLevelState(levelId, partial) {
    const s = loadStore();
    const key = String(levelId);
    const prev = s.levels[key] || {};
    s.levels[key] = Object.assign({}, prev, partial, { updatedAt: new Date().toISOString() });
    saveStore(s);
    return s.levels[key];
  }

  function clearLevelState(levelId) {
    const s = loadStore();
    delete s.levels[String(levelId)];
    saveStore(s);
  }

  function getAllProgress() {
    return loadStore().levels;
  }

  function makeVerifyCode(levelCode, playerName, elapsedSec, errors, hints) {
    const raw = `${levelCode}|${playerName || "AGENT"}|${elapsedSec}|${errors}|${hints}|ARK2049`;
    let h = 2166136261;
    for (let i = 0; i < raw.length; i++) {
      h ^= raw.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const hex = (h >>> 0).toString(16).toUpperCase().padStart(8, "0").slice(0, 6);
    return `${levelCode}-${hex}`;
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function launchConfetti() {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ["#22d3ee", "#34d399", "#fbbf24", "#38bdf8", "#fb7185", "#f0f9ff"];
    const parts = Array.from({ length: 110 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.4,
      vx: (Math.random() - 0.5) * 4,
      vy: 2.2 + Math.random() * 3.8,
      size: 5 + Math.random() * 6,
      rot: Math.random() * 360,
      vr: (Math.random() - 0.5) * 10,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));
    let frames = 0;
    function step() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      parts.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.04;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      });
      frames++;
      if (frames < 190) {
        requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    requestAnimationFrame(step);
  }

  function bindGlobalToggles() {
    const soundBtn = document.getElementById("btn-toggle-sound");
    const voiceBtn = document.getElementById("btn-toggle-voice");
    if (soundBtn) {
      const paint = () => {
        soundBtn.classList.toggle("active", soundEnabled);
        soundBtn.textContent = soundEnabled ? "音效：開" : "音效：關";
      };
      paint();
      soundBtn.addEventListener("click", () => {
        setSound(!soundEnabled);
        paint();
        if (soundEnabled) sfx.click();
        showToast(soundEnabled ? "已開啟合成音效" : "已關閉合成音效");
      });
    }
    if (voiceBtn) {
      const paint = () => {
        voiceBtn.classList.toggle("active", voiceEnabled);
        voiceBtn.textContent = voiceEnabled ? "語音旁白：開" : "語音旁白：關";
      };
      paint();
      voiceBtn.addEventListener("click", () => {
        setVoice(!voiceEnabled);
        paint();
        sfx.click();
        showToast(voiceEnabled ? "已開啟中文語音導覽" : "已關閉中文語音導覽");
      });
    }
  }

  initSettings();

  return {
    sfx,
    playQuantizedSample,
    speak,
    stopSpeech,
    setSound,
    setVoice,
    isSoundOn,
    isVoiceOn,
    showToast,
    getPlayer,
    setPlayer,
    getLevelState,
    saveLevelState,
    clearLevelState,
    getAllProgress,
    makeVerifyCode,
    formatDuration,
    launchConfetti,
    bindGlobalToggles
  };
})();
