/**
 * ============================================================================
 * FROST | Material You (M3) Task Management & Pomodoro Chrono Clock
 * Features: 
 *   - Butter-smooth interactive Analog Clock Dial (Rotational drag setting)
 *   - Custom Web Audio Synthesizer (Rotary clicks, Singing Bowl chime, Pocket-watch ticks)
 *   - Dual Clock Modes: Pomodoro Focus Timer & Ambient Continuous-Sweep Swiss Clock
 *   - Task Binding: Link any task directly to the Pomodoro timer
 *   - Timeline Horizon Slider & 4-Box Matrix View
 *   - Material 3 Swiper Friction Verification
 * ============================================================================
 */

(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // OWASP Security & Sanitization Primitives
  // --------------------------------------------------------------------------
  function sanitizeUrl(rawUrl, allowHttp = true) {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    const trimmed = rawUrl.trim();
    if (!trimmed) return '';
    try {
      const parsed = new URL(trimmed, window.location.origin);
      const allowed = allowHttp ? ['https:', 'http:'] : ['https:'];
      if (!allowed.includes(parsed.protocol)) return '';
      return parsed.href;
    } catch (e) {
      return '';
    }
  }

  function sanitizeImageDataUrl(raw) {
    if (!raw || typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    // Strictly allow raster image data URLs only (blocks SVG/HTML script data URIs)
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
      return trimmed;
    }
    return '';
  }

  function sanitizeHexColor(raw, fallback = '#38bdf8') {
    if (typeof raw === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.trim())) {
      return raw.trim();
    }
    return fallback;
  }

  function escapeAttr(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/[&<>'"]/g, t => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[t] || t));
  }

  function stripUnsafeKeys(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(stripUnsafeKeys);
    const clean = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      clean[k] = stripUnsafeKeys(v);
    }
    return clean;
  }



  // --------------------------------------------------------------------------
  // 1. Audio Synthesizer Engine (Rotary Clicks, Singing Bowl, Soft Ticks)
  // --------------------------------------------------------------------------
  class MinimalSound {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.tickingEnabled = true;
      this.masterVolume = 0.8;
      this.clicksEnabled = true;
      this.chimesEnabled = true;
      this.soundscapeMode = 'off';
      this.activeSoundscape = 'off';
      this.activeSoundscapeNodes = null;
    }

    init() {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
      }
    }

    playTone(freq, duration = 0.08, gainVal = 0.04, type = 'sine') {
      if (!this.enabled) return;
      try {
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

        const scaledGain = gainVal * this.masterVolume;
        gain.gain.setValueAtTime(scaledGain, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + duration);
      } catch (e) {
        // Audio error silent fallback
      }
    }

    // Crisp mechanical ratchet click for dial rotation
    playRotaryClick(pitchRatio = 1) {
      if (!this.enabled || !this.clicksEnabled) return;
      try {
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();

        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        const baseFreq = 950 * Math.max(0.7, Math.min(1.4, pitchRatio));
        osc.frequency.setValueAtTime(baseFreq, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(280, this.ctx.currentTime + 0.022);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1400, this.ctx.currentTime);
        filter.Q.setValueAtTime(4, this.ctx.currentTime);

        gain.gain.setValueAtTime(0.065 * this.masterVolume, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.022);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.022);
      } catch (e) {}
    }

    // Rapid fluttering clicks when clicking presets
    playFlutterRatchet(count = 5) {
      if (!this.enabled) return;
      for (let i = 0; i < count; i++) {
        setTimeout(() => {
          this.playRotaryClick(1 + (i * 0.08));
        }, i * 35);
      }
    }

    // Singing Bowl Harmonics for Session Completion
    playSingingBowl() {
      if (!this.enabled || !this.chimesEnabled) return;
      try {
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();

        // 3 Layered Harmonics: Fundamental 432Hz, 864Hz, 1296Hz
        const harmonics = [
          { f: 432, g: 0.12 * this.masterVolume, decay: 3.2 },
          { f: 864, g: 0.06 * this.masterVolume, decay: 2.6 },
          { f: 1296, g: 0.03 * this.masterVolume, decay: 1.8 }
        ];

        harmonics.forEach(h => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(h.f, this.ctx.currentTime);

          gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(h.g, this.ctx.currentTime + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.00001, this.ctx.currentTime + h.decay);

          osc.connect(gain);
          gain.connect(this.ctx.destination);

          osc.start();
          osc.stop(this.ctx.currentTime + h.decay);
        });
      } catch (e) {}
    }

    // Precision mechanical pocket-watch tick (independent escapement acoustic click)
    playPocketTick() {
      if (!this.enabled || !this.tickingEnabled) return;
      try {
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = 'triangle';
        const t = this.ctx.currentTime;
        osc.frequency.setValueAtTime(2200, t);
        osc.frequency.exponentialRampToValueAtTime(550, t + 0.014);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1800, t);
        filter.Q.setValueAtTime(3.5, t);

        gain.gain.setValueAtTime(0.045 * this.masterVolume, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.014);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(t);
        osc.stop(t + 0.015);
      } catch (e) {
        this.playTone(1800, 0.015, 0.015, 'sine');
      }
    }

    setMasterVolume(vol) {
      const clamped = Math.max(0, Math.min(1, Number(vol) || 0));
      this.masterVolume = clamped;
      if (this.activeSoundscapeNodes && this.activeSoundscapeNodes.gain && this.ctx) {
        const base = this.activeSoundscape === 'rain' ? 0.04 : 0.065;
        try {
          this.activeSoundscapeNodes.gain.gain.setTargetAtTime(base * clamped, this.ctx.currentTime, 0.05);
        } catch (e) {}
      }
      return clamped;
    }

    setSoundscapeMode(mode) {
      this.soundscapeMode = mode || 'off';
      this.setSoundscape(this.soundscapeMode);
    }

    previewSoundscape(type, durationMs = 2200) {
      if (this.previewTimer) {
        clearTimeout(this.previewTimer);
        this.previewTimer = null;
      }
      this.setSoundscape(type);
      if (this.enabled && this.soundscapeMode !== 'off') {
        this.previewTimer = setTimeout(() => {
          this.previewTimer = null;
          this.stopSoundscape();
        }, durationMs);
      }
    }

    setTicking(enabled) {
      this.tickingEnabled = Boolean(enabled);
    }

    // ------------------------------------------------------------------------
    // Focus Soundscapes Engine (Web Audio Synthesis: Mutually Exclusive)
    // ------------------------------------------------------------------------
    setSoundscape(type) {
      if (this.previewTimer) {
        clearTimeout(this.previewTimer);
        this.previewTimer = null;
      }
      this.stopSoundscape();
      const norm = (type === 'rain' || type === 'pink-noise') ? 'rain' :
                   (type === 'gamma' || type === 'gamma-40' || type === 'theta' || type === 'theta-6') ? 'gamma' : 'off';
      this.soundscapeMode = norm;

      if (!this.enabled || norm === 'off') {
        return;
      }

      this.init();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume();

      this.activeSoundscape = norm;
      if (norm === 'rain') {
        this.startRainSoundscape();
      } else if (norm === 'gamma') {
        this.startGammaSoundscape();
      }
    }

    startThetaSoundscape() {
      if (!this.ctx) return;
      try {
        const oscLeft = this.ctx.createOscillator();
        const oscRight = this.ctx.createOscillator();
        oscLeft.type = 'sine';
        oscRight.type = 'sine';
        oscLeft.frequency.setValueAtTime(196, this.ctx.currentTime);
        oscRight.frequency.setValueAtTime(202, this.ctx.currentTime);

        const tremolo = this.ctx.createOscillator();
        tremolo.type = 'sine';
        tremolo.frequency.setValueAtTime(6, this.ctx.currentTime);

        const tremoloDepth = this.ctx.createGain();
        tremoloDepth.gain.setValueAtTime(0.3, this.ctx.currentTime);

        const ampModGain = this.ctx.createGain();
        ampModGain.gain.setValueAtTime(0.5, this.ctx.currentTime);

        tremolo.connect(tremoloDepth);
        tremoloDepth.connect(ampModGain.gain);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(280, this.ctx.currentTime);

        const masterFadeGain = this.ctx.createGain();
        masterFadeGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
        masterFadeGain.gain.linearRampToValueAtTime(0.065 * this.masterVolume, this.ctx.currentTime + 1.2);

        if (this.ctx.createStereoPanner) {
          const panLeft = this.ctx.createStereoPanner();
          const panRight = this.ctx.createStereoPanner();
          panLeft.pan.setValueAtTime(-0.85, this.ctx.currentTime);
          panRight.pan.setValueAtTime(0.85, this.ctx.currentTime);

          oscLeft.connect(panLeft);
          panLeft.connect(filter);
          oscRight.connect(panRight);
          panRight.connect(filter);
        } else {
          oscLeft.connect(filter);
          oscRight.connect(filter);
        }

        filter.connect(ampModGain);
        ampModGain.connect(masterFadeGain);
        masterFadeGain.connect(this.ctx.destination);

        oscLeft.start();
        oscRight.start();
        tremolo.start();

        this.activeSoundscapeNodes = {
          oscillators: [oscLeft, oscRight, tremolo],
          gain: masterFadeGain
        };
      } catch (e) {
        console.warn('Theta soundscape initialization error', e);
      }
    }

    startRainSoundscape() {
      if (!this.ctx) return;
      try {
        const bufferSize = this.ctx.sampleRate * 2;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0.0;

        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          data[i] = (lastOut + (0.02 * white)) / 1.02;
          lastOut = data[i];
          data[i] *= 2.8;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(650, this.ctx.currentTime);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.04 * this.masterVolume, this.ctx.currentTime + 1.2);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        noise.start();
        this.activeSoundscapeNodes = { source: noise, gain: gain, filter: filter };
      } catch (e) {}
    }

    startGammaSoundscape() {
      if (!this.ctx) return;
      try {
        // True 40Hz Binaural Entrainment:
        // Left Ear = 200 Hz, Right Ear = 240 Hz -> Net Beat Frequency = 40 Hz
        const oscLeft = this.ctx.createOscillator();
        const oscRight = this.ctx.createOscillator();
        oscLeft.type = 'sine';
        oscRight.type = 'sine';
        oscLeft.frequency.setValueAtTime(200, this.ctx.currentTime);
        oscRight.frequency.setValueAtTime(240, this.ctx.currentTime);

        // Isochronic 40Hz Tremolo Modulator for monaural/speaker entrainment
        const tremolo = this.ctx.createOscillator();
        tremolo.type = 'sine';
        tremolo.frequency.setValueAtTime(40, this.ctx.currentTime);

        // Tremolo Depth Gain (strictly bounded to prevent negative gain phase cancellation)
        const tremoloDepth = this.ctx.createGain();
        tremoloDepth.gain.setValueAtTime(0.35, this.ctx.currentTime);

        // Constant DC offset gain node (0.5 + 0.35 * sin(40t) = 0.15 to 0.85 multiplier)
        const ampModGain = this.ctx.createGain();
        ampModGain.gain.setValueAtTime(0.5, this.ctx.currentTime);

        tremolo.connect(tremoloDepth);
        tremoloDepth.connect(ampModGain.gain);

        // Warm lowpass filter to remove harshness
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(320, this.ctx.currentTime);

        // Master Volume Fade Gain (Decoupled from 40Hz audio-rate modulation to prevent WebKit clipping)
        const masterFadeGain = this.ctx.createGain();
        masterFadeGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
        masterFadeGain.gain.linearRampToValueAtTime(0.065 * this.masterVolume, this.ctx.currentTime + 1.2);

        // Stereo Panning for Binaural Entrainment
        if (this.ctx.createStereoPanner) {
          const panLeft = this.ctx.createStereoPanner();
          const panRight = this.ctx.createStereoPanner();
          panLeft.pan.setValueAtTime(-0.85, this.ctx.currentTime);
          panRight.pan.setValueAtTime(0.85, this.ctx.currentTime);

          oscLeft.connect(panLeft);
          panLeft.connect(filter);

          oscRight.connect(panRight);
          panRight.connect(filter);
        } else {
          oscLeft.connect(filter);
          oscRight.connect(filter);
        }

        filter.connect(ampModGain);
        ampModGain.connect(masterFadeGain);
        masterFadeGain.connect(this.ctx.destination);

        oscLeft.start();
        oscRight.start();
        tremolo.start();

        this.activeSoundscapeNodes = {
          oscillators: [oscLeft, oscRight, tremolo],
          gain: masterFadeGain
        };
      } catch (e) {
        console.warn('Gamma soundscape initialization error', e);
      }
    }

    stopSoundscape() {
      this.activeSoundscape = 'off';
      if (this.activeSoundscapeNodes) {
        try {
          const nodes = this.activeSoundscapeNodes;
          // Synchronously clear reference immediately so subsequent operations never conflict or orphan nodes
          this.activeSoundscapeNodes = null;
          if (nodes.gain && this.ctx && this.ctx.state === 'running') {
            try {
              nodes.gain.gain.cancelScheduledValues(this.ctx.currentTime);
              nodes.gain.gain.setValueAtTime(nodes.gain.gain.value, this.ctx.currentTime);
              nodes.gain.gain.linearRampToValueAtTime(0.0001, this.ctx.currentTime + 0.15);
            } catch (err) {}
          }
          setTimeout(() => {
            try {
              if (nodes.source) {
                try { nodes.source.stop(); } catch (e) {}
                try { nodes.source.disconnect(); } catch (e) {}
              }
              if (nodes.oscillators) {
                nodes.oscillators.forEach(osc => {
                  try { osc.stop(); } catch (err) {}
                  try { osc.disconnect(); } catch (err) {}
                });
              }
              if (nodes.gain) {
                try { nodes.gain.disconnect(); } catch (e) {}
              }
              if (nodes.filter) {
                try { nodes.filter.disconnect(); } catch (e) {}
              }
            } catch (e) {}
          }, 180);
        } catch (e) {
          this.activeSoundscapeNodes = null;
        }
      }
    }

    playClick() {
      if (!this.enabled || !this.clicksEnabled) return;
      this.playTone(850, 0.035, 0.025);
    }

    playChime() {
      if (!this.enabled || !this.chimesEnabled) return;
      this.playTone(523.25, 0.12, 0.05); // C5
      setTimeout(() => this.playTone(659.25, 0.2, 0.05), 70); // E5
    }

    toggle() {
      this.enabled = !this.enabled;
      if (!this.enabled) {
        this.stopSoundscape();
      }
      return this.enabled;
    }
  }

  // --------------------------------------------------------------------------
  // 2. Micro Confetti Celebration Engine
  // --------------------------------------------------------------------------
  class SubtleConfetti {
    constructor(canvasId) {
      this.canvas = document.getElementById(canvasId);
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.particles = [];
      this.animating = false;
      this.dpr = 1;
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }

    resize() {
      if (!this.canvas) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.canvas.width = Math.floor(w * this.dpr);
      this.canvas.height = Math.floor(h * this.dpr);
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
      if (this.ctx && typeof this.ctx.setTransform === 'function') {
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      }
    }

    getPalette() {
      let primary = '#a8c7fa';
      try {
        const computed = getComputedStyle(document.body).getPropertyValue('--md-sys-color-primary').trim();
        if (computed) primary = computed;
      } catch (e) {}
      return [primary, '#7fe5a8', '#d0bcff', '#ffb77c', '#f9a8d4', '#fde68a', '#ffffff'];
    }

    spawnWave(x, y, count, spreadScale = 1) {
      const palette = this.getPalette();
      const shapes = ['ribbon', 'ribbon', 'ribbon', 'circle', 'diamond', 'star'];

      for (let i = 0; i < count; i++) {
        const isFountain = Math.random() < 0.72;
        const angle = isFountain
          ? (-Math.PI / 2) + (Math.random() - 0.5) * Math.PI * 0.92
          : Math.random() * Math.PI * 2;
        const speed = (isFountain ? (Math.random() * 11 + 6) : (Math.random() * 7 + 3)) * spreadScale;

        this.particles.push({
          x: x + (Math.random() - 0.5) * 18,
          y: y + (Math.random() - 0.5) * 10,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (isFountain ? 2.4 : 0.8),
          drag: 0.945 + Math.random() * 0.028,
          gravity: 0.24 + Math.random() * 0.1,
          size: Math.random() * 5.5 + 4.5,
          aspect: 0.45 + Math.random() * 0.35,
          shape: shapes[Math.floor(Math.random() * shapes.length)],
          color: palette[Math.floor(Math.random() * palette.length)],
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.22,
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: 0.12 + Math.random() * 0.16,
          wobble: Math.random() * Math.PI * 2,
          wobbleSpeed: 0.06 + Math.random() * 0.08,
          wobbleAmp: 0.45 + Math.random() * 0.85,
          life: 1,
          decay: 0.0085 + Math.random() * 0.0075
        });
      }
    }

    burst(x = window.innerWidth / 2, y = window.innerHeight * 0.56) {
      if (!this.canvas || !this.ctx) return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      this.resize();

      this.spawnWave(x, y, 72, 1.0);
      setTimeout(() => {
        if (!this.canvas || !this.ctx) return;
        this.spawnWave(x, y - 10, 26, 0.72);
        if (!this.animating) {
          this.animating = true;
          this.render();
        }
      }, 110);

      if (!this.animating) {
        this.animating = true;
        this.render();
      }
    }

    drawStar(ctx, r) {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.lineTo(Math.cos(a + Math.PI / 4) * (r * 0.38), Math.sin(a + Math.PI / 4) * (r * 0.38));
      }
      ctx.closePath();
      ctx.fill();
    }

    render() {
      this.updateScrollIsland?.();
      if (!this.ctx) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.ctx.clearRect(0, 0, w, h);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.wobble += p.wobbleSpeed;
        p.x += p.vx + Math.sin(p.wobble) * p.wobbleAmp;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;
        p.tilt += p.tiltSpeed;
        p.life -= p.decay;

        if (p.life <= 0 || p.y > h + 40) {
          this.particles.splice(i, 1);
          continue;
        }

        const alpha = p.life < 0.28 ? (p.life / 0.28) : 1;
        const flipY = Math.cos(p.tilt);

        this.ctx.save();
        this.ctx.translate(p.x, p.y);
        this.ctx.rotate(p.rotation);
        this.ctx.scale(1, Math.max(0.18, Math.abs(flipY)));
        this.ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        this.ctx.fillStyle = p.color;

        if (p.shape === 'circle') {
          this.ctx.beginPath();
          this.ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          this.ctx.fill();
        } else if (p.shape === 'diamond') {
          const s = p.size * 0.55;
          this.ctx.beginPath();
          this.ctx.moveTo(0, -s);
          this.ctx.lineTo(s * 0.72, 0);
          this.ctx.lineTo(0, s);
          this.ctx.lineTo(-s * 0.72, 0);
          this.ctx.closePath();
          this.ctx.fill();
        } else if (p.shape === 'star') {
          this.drawStar(this.ctx, p.size * 0.65);
        } else {
          const rw = p.size;
          const rh = p.size * p.aspect;
          this.ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
        }
        this.ctx.restore();
      }

      if (this.particles.length > 0) {
        requestAnimationFrame(() => this.render());
      } else {
        this.animating = false;
        this.ctx.clearRect(0, 0, w, h);
      }
    }
  }

  // --------------------------------------------------------------------------
  // 3. Data Persistence & State Store
  // --------------------------------------------------------------------------
  const STORAGE_KEY = 'frost_m3_tasks_v4';

  const INITIAL_TASKS = [
    {
      id: 'task-1',
      title: 'Operating Systems: Multithreaded Memory Allocator',
      description: 'Implement explicit free-list allocator in C with boundary coalesce logic.',
      category: 'academic',
      priority: 'critical',
      createdAt: Date.now() - 36 * 3600 * 1000,
      updatedAt: Date.now() - 36 * 3600 * 1000,
      deadline: Date.now() + 5 * 3600 * 1000, // Imminent & Cracking
      estimatedMinutes: 45,
      completed: false,
      subtasks: [
        { id: 'sub-1', text: 'Write mm_init and header block tags', completed: true },
        { id: 'sub-2', text: 'Pass synthetic memory trace test', completed: false }
      ]
    },
    {
      id: 'task-2',
      title: 'Finalize Distributed Gateway API Specification',
      description: 'Complete OpenAPI routes and token revocation edge handlers.',
      category: 'engineering',
      priority: 'high',
      createdAt: Date.now() - 48 * 3600 * 1000,
      updatedAt: Date.now() - 48 * 3600 * 1000,
      deadline: Date.now() - 3 * 3600 * 1000, // Overdue & Shattered
      estimatedMinutes: 30,
      completed: false,
      subtasks: [
        { id: 'sub-3', text: 'Validate Swagger interactive modal', completed: false }
      ]
    },
    {
      id: 'task-3',
      title: 'Paper Analysis: Transformer KV Cache Sparsity',
      description: 'Draft notes on attention head pruning for weekly reading group.',
      category: 'academic',
      priority: 'medium',
      createdAt: Date.now() - 12 * 3600 * 1000,
      updatedAt: Date.now() - 12 * 3600 * 1000,
      deadline: Date.now() + 32 * 3600 * 1000, // Healthy & Strategic
      estimatedMinutes: 50,
      completed: false,
      subtasks: [
        { id: 'sub-4', text: 'Review methodology sections', completed: true },
        { id: 'sub-5', text: 'Replicate benchmark throughput', completed: false }
      ]
    },
    {
      id: 'task-4',
      title: 'Material 3 Design System Architecture',
      description: 'Align tonal palettes, Butter Needle physics, and accessibility contrast ratios.',
      category: 'personal',
      priority: 'low',
      createdAt: Date.now() - 2 * 3600 * 1000,
      updatedAt: Date.now() - 2 * 3600 * 1000,
      deadline: Date.now() + 74 * 3600 * 1000, // Future (72h+)
      estimatedMinutes: 25,
      completed: false,
      subtasks: []
    },
    {
      id: 'task-5',
      title: 'Quarterly Infrastructure Retrospective',
      description: 'Review systemic bottlenecks and outline delivery goals.',
      category: 'work',
      priority: 'high',
      createdAt: Date.now() - 60 * 3600 * 1000,
      updatedAt: Date.now() - 60 * 3600 * 1000,
      deadline: Date.now() - 10 * 3600 * 1000,
      estimatedMinutes: 45,
      completed: true,
      subtasks: []
    }
  ];

  const CUSTOM_CATEGORIES_KEY = 'dodado_custom_categories';
  const HIDDEN_CATEGORIES_KEY = 'dodado_hidden_categories';
  const TOMBSTONES_KEY = 'dodado_task_tombstones';
  const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
  const DEFAULT_CATEGORIES = [
    { id: 'academic', name: 'Academic', color: '#60a5fa' },
    { id: 'engineering', name: 'Engineering', color: '#34d399' },
    { id: 'work', name: 'Work', color: '#f59e0b' },
    { id: 'personal', name: 'Personal', color: '#a855f7' }
  ];

  class FrostStore {
    constructor(app = null) {
      this.app = app;
      this.tasks = this.loadTasks();
      this.customCategories = this.loadCustomCategories();
      this.hiddenDefaultCategories = this.loadHiddenDefaultCategories();
      this.tombstones = this.loadTombstones();
      this.timeOffsetHours = 0;
      this.currentView = 'grid'; // 'grid' | 'matrix'
      this.timelineHorizonStep = 0; // 0: All, 1: Overdue, 2: <6h, 3: <24h, 4: >72h
      this.activeFilter = 'all';
      this.categoryFilter = 'all';
      this.sortFilter = 'urgency';
      this.searchQuery = '';
      this.boundTask = null; // Currently linked task for Pomodoro Focus
    }

    loadTombstones() {
      try {
        const raw = localStorage.getItem(TOMBSTONES_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            const cutoff = Date.now() - TOMBSTONE_TTL_MS;
            const pruned = {};
            Object.entries(parsed).forEach(([id, ts]) => {
              if (typeof ts === 'number' && ts >= cutoff) pruned[id] = ts;
            });
            return pruned;
          }
        }
      } catch (e) {}
      return {};
    }

    saveTombstones() {
      try {
        localStorage.setItem(TOMBSTONES_KEY, JSON.stringify(this.tombstones || {}));
      } catch (e) {}
    }

    recordTombstone(id, timestamp = Date.now()) {
      if (!id) return;
      if (!this.tombstones) this.tombstones = {};
      const prev = this.tombstones[id] || 0;
      if (timestamp > prev) {
        this.tombstones[id] = timestamp;
        this.saveTombstones();
      }
    }

    clearTombstone(id) {
      if (this.tombstones && Object.prototype.hasOwnProperty.call(this.tombstones, id)) {
        delete this.tombstones[id];
        this.saveTombstones();
      }
    }

    mergeTombstones(remoteTombstones) {
      if (!remoteTombstones || typeof remoteTombstones !== 'object') return false;
      if (!this.tombstones) this.tombstones = {};
      const cutoff = Date.now() - TOMBSTONE_TTL_MS;
      let changed = false;
      Object.entries(remoteTombstones).forEach(([id, ts]) => {
        if (typeof ts === 'number' && ts >= cutoff && ts > (this.tombstones[id] || 0)) {
          this.tombstones[id] = ts;
          changed = true;
        }
      });
      if (changed) this.saveTombstones();
      return changed;
    }

    isDeletedByTombstone(task) {
      if (!task || !task.id || !this.tombstones) return false;
      const deletedAt = this.tombstones[task.id];
      if (!deletedAt) return false;
      const taskTime = task.updatedAt || task.createdAt || 0;
      return deletedAt >= taskTime;
    }

    loadCustomCategories() {
      try {
        const raw = localStorage.getItem(CUSTOM_CATEGORIES_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (e) {}
      return [];
    }

    saveCustomCategories() {
      try {
        localStorage.setItem(CUSTOM_CATEGORIES_KEY, JSON.stringify(this.customCategories));
        this.app?.auth?.triggerAutoSync();
      } catch (e) {}
    }

    loadHiddenDefaultCategories() {
      try {
        const raw = localStorage.getItem(HIDDEN_CATEGORIES_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (e) {}
      return [];
    }

    saveHiddenDefaultCategories() {
      try {
        localStorage.setItem(HIDDEN_CATEGORIES_KEY, JSON.stringify(this.hiddenDefaultCategories || []));
      } catch (e) {}
    }

    getAllCategories() {
      const hidden = new Set(this.hiddenDefaultCategories || []);
      const visibleDefaults = DEFAULT_CATEGORIES.filter(c => !hidden.has(c.id));
      return [...visibleDefaults, ...this.customCategories];
    }

    addCustomCategory(name, color = '#38bdf8') {
      const trimmed = (name || '').trim();
      if (!trimmed) return null;
      const id = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || ('cat-' + Date.now());
      const existing = this.getAllCategories().find(c => c.id === id);
      if (existing) return existing;
      if (this.hiddenDefaultCategories && this.hiddenDefaultCategories.includes(id)) {
        this.hiddenDefaultCategories = this.hiddenDefaultCategories.filter(h => h !== id);
        this.saveHiddenDefaultCategories();
        return DEFAULT_CATEGORIES.find(c => c.id === id);
      }
      const newCat = { id, name: trimmed, color };
      this.customCategories.push(newCat);
      this.saveCustomCategories();
      return newCat;
    }

    deleteCustomCategory(id) {
      if (this.getAllCategories().length <= 1) return false;
      const idx = this.customCategories.findIndex(c => c.id === id);
      if (idx !== -1) {
        this.customCategories.splice(idx, 1);
        this.saveCustomCategories();
        return true;
      }
      if (DEFAULT_CATEGORIES.some(c => c.id === id)) {
        if (!this.hiddenDefaultCategories) this.hiddenDefaultCategories = [];
        if (!this.hiddenDefaultCategories.includes(id)) {
          this.hiddenDefaultCategories.push(id);
          this.saveHiddenDefaultCategories();
        }
        return true;
      }
      return false;
    }

    loadTasks() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw !== null) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            return parsed.map(t => this.normalizeTask(t)).filter(Boolean);
          }
        }
      } catch (e) {
        console.warn('Storage read fallback', e);
      }
      return INITIAL_TASKS.map(t => this.normalizeTask(t)).filter(Boolean);
    }

    saveTasks() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.tasks));
        this.app?.auth?.triggerAutoSync();
      } catch (e) {
        console.warn('Storage write failure', e);
      }
    }

    normalizeTask(t) {
      if (!t || typeof t !== 'object') return null;
      const now = this.getEffectiveTime();
      const safeIdRe = /^[A-Za-z0-9_-]{1,80}$/;
      const rawId = t.id !== undefined && t.id !== null ? String(t.id) : '';
      const id = safeIdRe.test(rawId) ? rawId : (`task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
      const createdAt = typeof t.createdAt === 'number' ? t.createdAt : (t.createdAt ? new Date(t.createdAt).getTime() || now : now);
      const updatedAt = typeof t.updatedAt === 'number' ? t.updatedAt : (t.updatedAt ? new Date(t.updatedAt).getTime() || createdAt : createdAt);
      const deadline = typeof t.deadline === 'number' ? t.deadline : (t.deadline ? new Date(t.deadline).getTime() || (now + 24 * 3600 * 1000) : (now + 24 * 3600 * 1000));
      const estMin = Math.max(1, parseInt(t.estimatedMinutes, 10) || 25);
      const estSec = Math.max(60, parseInt(t.estimatedDurationSec, 10) || (estMin * 60));

      return {
        id,
        title: (t.title || 'Untitled Task').trim(),
        description: (t.description || '').trim(),
        category: t.category || 'academic',
        priority: ['critical', 'high', 'medium', 'low'].includes(t.priority) ? t.priority : 'medium',
        createdAt,
        updatedAt,
        deadline,
        estimatedDurationSec: estSec,
        estimatedMinutes: estMin,
        link: sanitizeUrl(t.link || ''),
        location: t.location || '',
        attachments: Array.isArray(t.attachments)
          ? t.attachments.slice(0, 12).map(a => ({
              name: String(a?.name || 'file').slice(0, 140),
              size: String(a?.size || ''),
              type: String(a?.type || 'application/octet-stream').slice(0, 80),
              dataUrl: sanitizeImageDataUrl(a?.dataUrl || '')
            }))
          : [],
        completed: Boolean(t.completed),
        pinned: Boolean(t.pinned),
        subtasks: Array.isArray(t.subtasks)
          ? t.subtasks.map((s, idx) => {
              const rawSubId = s && s.id !== undefined && s.id !== null ? String(s.id) : '';
              const fallbackSubId = `sub-${id}-${idx}`.slice(0, 80);
              return {
                id: safeIdRe.test(rawSubId) ? rawSubId : (safeIdRe.test(fallbackSubId) ? fallbackSubId : `sub-${Date.now()}-${idx}`),
                text: (s?.text || '').trim(),
                completed: Boolean(s?.completed)
              };
            })
          : []
      };
    }

    addTask(taskData) {
      const task = this.normalizeTask(taskData);
      if (!task) return null;
      task.updatedAt = Date.now();
      this.clearTombstone(task.id);
      this.tasks.unshift(task);
      this.saveTasks();
      this.app?.auth?.syncTaskToFirestore(task);
      return task;
    }

    updateTask(id, updates) {
      const task = this.tasks.find(t => t.id === id);
      if (!task) return null;
      Object.assign(task, updates);
      task.updatedAt = Date.now();
      this.saveTasks();
      this.app?.auth?.syncTaskToFirestore(task);
      return task;
    }

    toggleTask(id, forcedState = null) {
      const task = this.tasks.find(t => t.id === id);
      if (!task) return null;
      task.completed = forcedState !== null ? Boolean(forcedState) : !task.completed;
      task.updatedAt = Date.now();
      if (task.completed && Array.isArray(task.subtasks)) {
        task.subtasks.forEach(s => s.completed = true);
      }
      this.saveTasks();
      this.app?.auth?.syncTaskToFirestore(task);
      return task;
    }

    deleteTask(id) {
      const idx = this.tasks.findIndex(t => t.id === id);
      if (idx !== -1) {
        const removed = this.tasks.splice(idx, 1)[0];
        this.recordTombstone(id, Date.now());
        this.saveTasks();
        if (this.boundTask && this.boundTask.id === id) {
          this.boundTask = null;
        }
        this.app?.auth?.deleteTaskFromFirestore(id);
        return removed;
      }
      return null;
    }

    clearCompletedTasks() {
      const removed = this.tasks.filter(t => t.completed);
      if (removed.length === 0) return 0;
      const now = Date.now();
      removed.forEach(t => {
        this.recordTombstone(t.id, now);
        if (this.boundTask && this.boundTask.id === t.id) this.boundTask = null;
        this.app?.auth?.deleteTaskFromFirestore(t.id);
      });
      this.tasks = this.tasks.filter(t => !t.completed);
      this.saveTasks();
      return removed.length;
    }

    getEffectiveTime() {
      return Date.now() + (this.timeOffsetHours * 3600 * 1000);
    }
  }

  // --------------------------------------------------------------------------
  // 4. Precision Chrono Suite (Focus Pomodoro • Stopwatch • Swiss Ambient)
  // --------------------------------------------------------------------------
  class PomodoroChronoClock {
    constructor(app) {
      this.app = app;
      this.sound = app.sound;

      // Chrono Operating Modes: 'pomodoro' | 'stopwatch' | 'ambient'
      this.mode = 'pomodoro';

      // Pomodoro Session State
      this.chronoPrefsKey = 'dodado_chrono_prefs';
      this.baseDocumentTitle = document.title || 'Dodado — Tasks & Focus';
      this.durationMinutes = 25;
      this.remainingSeconds = 25 * 60;
      this.isRunning = false;
      this.cycleCount = 1; // 1 to 4
      this.sessionType = 'focus'; // 'focus' | 'break'
      this.lastSecondRecorded = -1;
      this.loadChronoPrefs();

      // Stopwatch Mode State
      this.isStopwatchRunning = false;
      this.stopwatchStartTime = 0;
      this.stopwatchAccumulated = 0;
      this.stopwatchLaps = [];
      this.lastLapTotalTime = 0;

      // Daily Focus Goal Tracking
      this.dailyTargetMinutes = 120;
      this.dailyFocusMinutes = 0;
      this.dailySessionsCount = 0;
      this.loadDailyStats();

      // Rotational Needle Physics & Drag State
      this.isDraggingNeedle = false;
      this.currentAngle = (this.durationMinutes / 60) * 360;
      this.lastMinuteNotched = this.durationMinutes;

      this.cacheDOM();
      this.generateDialTicks();
      this.bindEvents();
      this.initDialRotationalDrag();
      this.updateDialDisplay(this.durationMinutes, 0);
      this.updatePresetChipsActive(this.durationMinutes);
      this.updateCycleDots();
      this.updateDailyStatsUI();
    }

    cacheDOM() {
      this.dom = {
        clockSidebar: document.getElementById('clock-sidebar'),
        clockSidebarCard: document.querySelector('.clock-sidebar-card'),
        clockDialContainer: document.querySelector('.clock-dial-container'),
        toggleClockSidebarBtn: document.getElementById('toggle-clock-sidebar-btn'),
        mobileClockFab: document.getElementById('mobile-clock-fab'),
        mobileFabTime: document.getElementById('mobile-fab-time'),

        // Mode Switcher Tabs
        tabModePomodoro: document.getElementById('tab-mode-pomodoro'),
        tabModeStopwatch: document.getElementById('tab-mode-stopwatch'),
        tabModeAmbient: document.getElementById('tab-mode-ambient'),
        
        // Task Binding & Direct Selector
        clockTaskBinding: document.getElementById('clock-task-binding'),
        clockTaskSelect: document.getElementById('clock-task-select'),
        clearBoundTaskBtn: document.getElementById('clear-bound-task-btn'),

        // Analog Dial Elements
        dialInteractiveZone: document.getElementById('dial-interactive-zone'),
        dialDragTooltip: document.getElementById('dial-drag-tooltip'),
        analogClockSvg: document.getElementById('analog-clock-svg'),
        dialTicksGroup: document.getElementById('dial-ticks-group'),
        dialTimeArc: document.getElementById('dial-time-arc'),
        pomodoroNeedleGroup: document.getElementById('pomodoro-needle-group'),
        needleBlade: document.getElementById('needle-blade'),
        needleTipDot: document.getElementById('needle-tip-dot'),
        dialTopLabel: document.getElementById('dial-top-label'),
        dialRightLabel: document.getElementById('dial-right-label'),
        dialBottomLabel: document.getElementById('dial-bottom-label'),
        dialLeftLabel: document.getElementById('dial-left-label'),
        liveClockDate: document.getElementById('live-clock-date'),
        liveClockDateText: document.getElementById('live-clock-date-text'),
        liveClockHands: document.getElementById('live-clock-hands'),
        liveHourHand: document.getElementById('live-hour-hand'),
        liveMinuteHand: document.getElementById('live-minute-hand'),
        liveSecondHand: document.getElementById('live-second-hand'),

        // Digital & Progress
        clockDigitalSection: document.getElementById('clock-digital-section'),
        clockDigitalDisplay: document.getElementById('clock-digital-display'),
        digitalTimeWrap: document.getElementById('digital-time-display-wrap'),
        timeTypeInputWrap: document.getElementById('time-type-input-wrap'),
        timeTypeInput: document.getElementById('time-type-input'),
        timeTypeSubmitBtn: document.getElementById('time-type-submit-btn'),
        timeTypeCancelBtn: document.getElementById('time-type-cancel-btn'),
        clockSessionLabel: document.getElementById('clock-session-label'),
        clockTimeFormatWrap: document.getElementById('clock-time-format-wrap'),
        timeFormat12hBtn: document.getElementById('time-format-12h'),
        timeFormat24hBtn: document.getElementById('time-format-24h'),
        clockSkipBreakBtn: document.getElementById('clock-skip-break-btn'),
        clockFocusMetrics: document.getElementById('clock-focus-metrics'),
        dailyFocusStat: document.getElementById('daily-focus-stat'),
        dailyFocusBar: document.getElementById('daily-focus-bar'),
        cycleDots: document.querySelectorAll('.cycle-dot'),
        cycleCountText: document.getElementById('cycle-count-text'),

        // Soundscape Chips & Independent Tick Toggle
        soundscapeChips: document.querySelectorAll('.soundscape-chip'),
        clockTickToggleBtn: document.getElementById('clock-tick-toggle-btn'),

        // Presets & Controls
        clockPresetsGroup: document.getElementById('clock-presets-group'),
        presetChips: document.querySelectorAll('.preset-chip'),
        clockResetBtn: document.getElementById('clock-reset-btn'),
        clockMinusBtn: document.getElementById('clock-minus-btn'),
        clockMinusLabel: document.getElementById('clock-minus-label'),
        clockPlayBtn: document.getElementById('clock-play-btn'),
        clockPlayIcon: document.getElementById('clock-play-icon'),
        clockPlayText: document.getElementById('clock-play-text'),
        clockPlusBtn: document.getElementById('clock-plus-btn'),
        clockPlusLabel: document.getElementById('clock-plus-label'),
        clockLapBtn: document.getElementById('clock-lap-btn'),

        // Stopwatch Laps
        clockLapsSection: document.getElementById('clock-laps-section'),
        clockLapsList: document.getElementById('clock-laps-list'),
        clearLapsBtn: document.getElementById('clear-laps-btn')
      };
    }

    // Generate 60 precise tick marks around 240px SVG circle
    generateDialTicks() {
      const g = this.dom.dialTicksGroup;
      g.innerHTML = '';
      const cx = 120;
      const cy = 120;

      for (let i = 0; i < 60; i++) {
        const isMajor = (i % 5 === 0);
        const angleRad = (i * 6 - 90) * (Math.PI / 180);
        const outerR = 104;
        const innerR = isMajor ? 92 : 98;

        const x1 = cx + outerR * Math.cos(angleRad);
        const y1 = cy + outerR * Math.sin(angleRad);
        const x2 = cx + innerR * Math.cos(angleRad);
        const y2 = cy + innerR * Math.sin(angleRad);

        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', x1);
        line.setAttribute('y1', y1);
        line.setAttribute('x2', x2);
        line.setAttribute('y2', y2);
        line.setAttribute('class', isMajor ? 'tick-major' : 'tick-minor');
        g.appendChild(line);
      }
    }

    bindEvents() {
      // Chrono Mode Tabs (Focus, Stopwatch, Ambient Clock)
      const clockTabs = [
        [this.dom.tabModePomodoro, 'pomodoro'],
        [this.dom.tabModeStopwatch, 'stopwatch'],
        [this.dom.tabModeAmbient, 'ambient']
      ].filter(([el]) => Boolean(el));
      clockTabs.forEach(([el, mode], idx) => {
        el.addEventListener('click', () => this.setClockMode(mode));
        el.addEventListener('keydown', (e) => {
          if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
          e.preventDefault();
          const dir = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
          const [nextEl, nextMode] = clockTabs[(idx + dir + clockTabs.length) % clockTabs.length];
          nextEl?.focus();
          this.setClockMode(nextMode);
        });
      });

      // Soundscape Chips: Mutually Exclusive Ambient Audio (Off, Rain, 40Hz)
      this.dom.soundscapeChips.forEach(chip => {
        chip.addEventListener('click', (e) => {
          const btn = e.currentTarget;
          const type = btn.getAttribute('data-soundscape') || 'off';
          this.dom.soundscapeChips.forEach(c => c.classList.remove('active'));
          btn.classList.add('active');
          this.sound.playClick();

          // Sync with customizer preferences and selector
          if (this.app.customizer) {
            this.app.customizer.prefs.soundscapeMode = type;
            this.app.customizer.savePrefs();
            if (this.app.customizer.soundscapeSelect) {
              this.app.customizer.soundscapeSelect.value = type;
            }
          }

          // If actively in deep focus sprint, transition soundscape immediately
          const labels = { off: 'Off', rain: 'Soft rain', gamma: '40Hz hum' };
          if (this.isRunning && this.sessionType === 'focus') {
            if (type !== 'off') {
              this.sound.setSoundscape(type);
            } else {
              this.sound.stopSoundscape();
            }
            this.app.showToast(`Ambience: ${labels[type] || type}`, 'graphic_eq');
          } else if (type !== 'off' && this.sound.enabled) {
            this.sound.previewSoundscape(type);
            this.app.showToast(`Ambience: ${labels[type] || type} (preview)`, 'graphic_eq');
          } else {
            this.sound.stopSoundscape();
            this.app.showToast(`Ambience: ${labels[type] || type}`, 'graphic_eq');
          }
        });
      });

      // Independent Mechanical Tick Toggle
      this.dom.clockTickToggleBtn?.addEventListener('click', () => {
        const nextState = !this.sound.tickingEnabled;
        this.sound.setTicking(nextState);
        this.dom.clockTickToggleBtn.classList.toggle('active', nextState);
        this.dom.clockTickToggleBtn.setAttribute('aria-pressed', String(nextState));

        if (this.app.customizer) {
          this.app.customizer.prefs.mechanicalTicking = nextState;
          this.app.customizer.savePrefs();
          if (this.app.customizer.mechanicalTickingToggle) {
            this.app.customizer.mechanicalTickingToggle.checked = nextState;
          }
        }

        if (nextState) {
          this.sound.playPocketTick();
          this.app.showToast('Clock tick on', 'schedule');
        } else {
          this.sound.playClick();
          this.app.showToast('Clock tick off', 'volume_off');
        }
      });

      // Direct Task Selection from Pomodoro Dropdown
      this.dom.clockTaskSelect?.addEventListener('change', (e) => {
        const selectedId = e.target.value;
        if (!selectedId) {
          this.unbindTask();
          this.app.showToast('Unlinked task');
        } else {
          const task = this.app.store.tasks.find(t => t.id === selectedId);
          if (task) {
            this.bindTask(task);
            this.sound.playClick();
            this.app.showToast(`Focusing on "${task.title}"`);
          }
        }
      });

      // Skip Break Button
      this.dom.clockSkipBreakBtn?.addEventListener('click', () => {
        this.skipBreak();
      });

      // Clear Bound Task
      this.dom.clearBoundTaskBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.unbindTask();
      });

      // Primary Play / Pause Button
      this.dom.clockPlayBtn?.addEventListener('click', () => {
        if (this.mode === 'pomodoro') {
          this.toggleTimer();
        } else if (this.mode === 'stopwatch') {
          this.toggleStopwatch();
        } else {
          // In ambient mode, pressing play switches directly to pomodoro
          this.setClockMode('pomodoro');
          this.startTimer();
        }
      });

      // Reset Button
      this.dom.clockResetBtn?.addEventListener('click', () => {
        this.sound.playClick();
        if (this.mode === 'pomodoro') {
          this.resetTimer();
        } else if (this.mode === 'stopwatch') {
          this.resetStopwatch();
        }
      });

      // Minus Stepper Button (Pomodoro Mode)
      this.dom.clockMinusBtn?.addEventListener('click', () => {
        if (this.mode !== 'pomodoro') return;
        if (this.isRunning) {
          this.app.showToast('Pause the timer first to change the length.');
          this.highlightPauseButton();
          return;
        }
        this.sound.playRotaryClick(0.9);
        const step = this.app.customizer?.prefs?.scrollStep || 5;
        const newMins = Math.max(1, this.durationMinutes - step);
        this.adjustDurationMinutes(newMins);
      });

      // Plus Stepper Button (Pomodoro Mode)
      this.dom.clockPlusBtn?.addEventListener('click', () => {
        if (this.mode !== 'pomodoro') return;
        if (this.isRunning) {
          this.app.showToast('Pause the timer first to change the length.');
          this.highlightPauseButton();
          return;
        }
        this.sound.playRotaryClick(1.15);
        const step = this.app.customizer?.prefs?.scrollStep || 5;
        const newMins = Math.min(120, this.durationMinutes + step);
        this.adjustDurationMinutes(newMins);
      });

      // 12H / 24H Format Toggle Buttons (Ambient Mode)
      this.dom.timeFormat12hBtn?.addEventListener('click', () => {
        this.app.customizer?.setTimeFormat('12h', true);
      });

      this.dom.timeFormat24hBtn?.addEventListener('click', () => {
        this.app.customizer?.setTimeFormat('24h', true);
      });

      // Mouse Wheel Scroll over Time Display (Adjust by scrollStep)
      this.dom.digitalTimeWrap?.addEventListener('wheel', (e) => {
        if (this.mode !== 'pomodoro') return;
        e.preventDefault();
        if (this.isRunning) {
          this.app.showToast('Pause timer before adjusting duration', 'lock_clock');
          this.highlightPauseButton();
          return;
        }
        const step = this.app.customizer?.prefs?.scrollStep || 5;
        const delta = e.deltaY < 0 ? step : -step;
        const newMins = Math.max(1, Math.min(120, this.durationMinutes + delta));
        this.sound.playRotaryClick(delta > 0 ? 1.05 : 0.95);
        this.adjustDurationMinutes(newMins);
      }, { passive: false });

      // Mouse Wheel Scroll over Analog Dial
      this.dom.dialInteractiveZone?.addEventListener('wheel', (e) => {
        if (this.mode !== 'pomodoro') return;
        e.preventDefault();
        if (this.isRunning) {
          this.app.showToast('Pause timer before adjusting duration', 'lock_clock');
          this.highlightPauseButton();
          return;
        }
        const step = this.app.customizer?.prefs?.scrollStep || 5;
        const delta = e.deltaY < 0 ? step : -step;
        const newMins = Math.max(1, Math.min(120, this.durationMinutes + delta));
        this.sound.playRotaryClick(delta > 0 ? 1.05 : 0.95);
        this.adjustDurationMinutes(newMins);
      }, { passive: false });

      // Mouse Wheel Scroll over Inline Time Type Input
      this.dom.timeTypeInput?.addEventListener('wheel', (e) => {
        e.preventDefault();
        const step = this.app.customizer?.prefs?.scrollStep || 5;
        const delta = e.deltaY < 0 ? step : -step;
        let current = parseInt(this.dom.timeTypeInput.value, 10);
        if (isNaN(current)) current = this.durationMinutes || 25;
        const newMins = Math.max(1, Math.min(120, current + delta));
        this.dom.timeTypeInput.value = newMins;
        if (!this.isRunning) {
          this.adjustDurationMinutes(newMins);
        }
        this.sound.playRotaryClick(delta > 0 ? 1.05 : 0.95);
      }, { passive: false });

      // Tap on Time Display to Type Duration Directly (With 1-120 min Limits)
      this.dom.digitalTimeWrap?.addEventListener('click', () => {
        if (this.mode !== 'pomodoro') {
          this.app.showToast('Switch to Focus to type a custom length.');
          return;
        }
        if (this.isRunning) {
          this.app.showToast('Pause the timer first to type a length.', 'lock_clock');
          this.highlightPauseButton();
          return;
        }
        this.sound.playClick();
        this.openTimeTypeEditor();
      });

      this.dom.timeTypeSubmitBtn?.addEventListener('click', () => this.applyTypedDuration());
      this.dom.timeTypeCancelBtn?.addEventListener('click', () => this.closeTimeTypeEditor());

      this.dom.timeTypeInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.applyTypedDuration();
        } else if (e.key === 'Escape') {
          const sp = document.getElementById('sound-quick-popover');
          const sb = document.getElementById('toggle-sound-btn');
          if (sp && !sp.classList.contains('hidden')) {
            sp.classList.add('hidden');
            sb?.setAttribute('aria-expanded', 'false');
            sb?.classList.remove('is-open');
            e.preventDefault();
            return;
          }
          e.preventDefault();
          this.closeTimeTypeEditor();
        }
      });

      // Stopwatch Lap Split Button (Stopwatch Mode)
      this.dom.clockLapBtn?.addEventListener('click', () => {
        if (this.mode === 'stopwatch') {
          this.recordStopwatchLap();
        }
      });

      // Clear Laps Button
      this.dom.clearLapsBtn?.addEventListener('click', () => {
        this.sound.playClick();
        this.clearStopwatchLaps();
      });

      // Quick Duration Preset Chips
      this.dom.presetChips.forEach(chip => {
        chip.addEventListener('click', (e) => {
          const mins = parseInt(e.currentTarget.getAttribute('data-mins'), 10);
          const presetType = e.currentTarget.getAttribute('data-session-type') || 'focus';
          this.setDurationPreset(mins, false, presetType);
        });
      });

      // Responsive Mobile Drawer Toggle (sync sliding tab pill on open)
      const toggleDrawer = () => {
        this.dom.clockSidebar.classList.toggle('drawer-open');
        requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
      };
      this.dom.mobileClockFab?.addEventListener('click', toggleDrawer);
      this.dom.toggleClockSidebarBtn?.addEventListener('click', toggleDrawer);
    }

    // ------------------------------------------------------------------------
    // Mode Switching: Focus • Stopwatch • Ambient
    // ------------------------------------------------------------------------
    setClockMode(newMode) {
      if (this.mode === newMode) return;
      this.sound.playClick();

      // Pause whichever timer was running
      if (this.isRunning) this.pauseTimer();
      if (this.isStopwatchRunning) this.pauseStopwatch();

      this.mode = newMode;

      // Update Tabs
      this.dom.tabModePomodoro?.classList.toggle('active', newMode === 'pomodoro');
      this.dom.tabModeStopwatch?.classList.toggle('active', newMode === 'stopwatch');
      this.dom.tabModeAmbient?.classList.toggle('active', newMode === 'ambient');
      this.dom.tabModePomodoro?.setAttribute('aria-selected', String(newMode === 'pomodoro'));
      this.dom.tabModeStopwatch?.setAttribute('aria-selected', String(newMode === 'stopwatch'));
      this.dom.tabModeAmbient?.setAttribute('aria-selected', String(newMode === 'ambient'));

      // Unconditionally hide skip break button unless actively in pomodoro resting break
      if (newMode !== 'pomodoro' || this.sessionType !== 'break') {
        this.dom.clockSkipBreakBtn?.classList.add('hidden');
      } else {
        this.dom.clockSkipBreakBtn?.classList.remove('hidden');
      }

      if (newMode === 'pomodoro') {
        this.dom.dialDragTooltip?.classList.remove('hidden');
        this.dom.clockSessionLabel.textContent = this.sessionType === 'focus' ? 'Focus session' : 'Resting Break';
        this.dom.clockSessionLabel.classList.remove('hidden');
        this.dom.clockTimeFormatWrap?.classList.add('hidden');

        // Restore 60-minute dial numerals
        this.dom.dialTopLabel.textContent = '60';
        if (this.dom.dialBottomLabel) this.dom.dialBottomLabel.textContent = '30';
        if (this.dom.dialLeftLabel) this.dom.dialLeftLabel.textContent = '45';
        this.dom.dialRightLabel?.classList.remove('hidden');
        if (this.dom.dialRightLabel) this.dom.dialRightLabel.textContent = '15';

        this.dom.clockPresetsGroup?.classList.remove('hidden');
        this.dom.clockFocusMetrics?.classList.remove('hidden');
        this.dom.clockLapsSection?.classList.add('hidden');
        this.dom.liveClockDate?.classList.add('hidden');
        this.dom.liveClockHands?.classList.add('hidden');
        this.dom.pomodoroNeedleGroup?.classList.remove('hidden');

        // Restore Needle styling
        this.dom.needleBlade.setAttribute('fill', 'url(#needleGrad)');
        this.dom.needleTipDot.setAttribute('fill', '#ffffff');

        // Stepper buttons for Pomodoro mode
        this.dom.clockMinusBtn?.classList.remove('hidden');
        this.dom.clockPlusBtn?.classList.remove('hidden');
        this.dom.clockLapBtn?.classList.add('hidden');

        // Play button text
        this.dom.clockPlayText.textContent = this.isRunning ? 'Pause Focus' : 'Start Focus';
        this.dom.clockPlayIcon.textContent = this.isRunning ? 'pause' : 'play_arrow';

        this.setDurationPreset(this.durationMinutes, false, this.sessionType);
      } else if (newMode === 'stopwatch') {
        this.dom.dialDragTooltip?.classList.add('hidden');
        this.dom.clockSidebarCard?.classList.remove('is-extended-duration');
        this.dom.dialInteractiveZone?.classList.remove('is-extended-duration');
        this.dom.clockSkipBreakBtn?.classList.add('hidden');

        this.dom.clockSessionLabel.textContent = 'Stopwatch';
        this.dom.clockSessionLabel.classList.remove('hidden');
        this.dom.clockTimeFormatWrap?.classList.add('hidden');

        // Restore 60-second dial numerals
        this.dom.dialTopLabel.textContent = '60';
        if (this.dom.dialBottomLabel) this.dom.dialBottomLabel.textContent = '30';
        if (this.dom.dialLeftLabel) this.dom.dialLeftLabel.textContent = '45';
        this.dom.dialRightLabel?.classList.remove('hidden');
        if (this.dom.dialRightLabel) this.dom.dialRightLabel.textContent = '15';

        this.dom.dialTimeArc.setAttribute('d', ''); // Clear arc in stopwatch
        this.dom.clockPresetsGroup?.classList.add('hidden');
        this.dom.clockFocusMetrics?.classList.add('hidden');
        this.dom.clockLapsSection?.classList.remove('hidden');
        this.dom.liveClockDate?.classList.add('hidden');
        this.dom.liveClockHands?.classList.add('hidden');
        this.dom.pomodoroNeedleGroup?.classList.remove('hidden');

        // Stopwatch needle color accent (vibrant chronometer orange)
        this.dom.needleBlade.setAttribute('fill', 'url(#stopwatchNeedleGrad)');
        this.dom.needleTipDot.setAttribute('fill', '#f97316');

        // Stepper buttons hidden, Lap Split shown
        this.dom.clockMinusBtn?.classList.add('hidden');
        this.dom.clockPlusBtn?.classList.add('hidden');
        this.dom.clockLapBtn?.classList.remove('hidden');

        // Play button text
        this.dom.clockPlayText.textContent = this.isStopwatchRunning ? 'Stop' : 'Start';
        this.dom.clockPlayIcon.textContent = this.isStopwatchRunning ? 'pause' : 'play_arrow';

        this.updateStopwatchDisplay();
      } else if (newMode === 'ambient') {
        this.dom.dialDragTooltip?.classList.add('hidden');
        this.dom.clockSidebarCard?.classList.remove('is-extended-duration');
        this.dom.dialInteractiveZone?.classList.remove('is-extended-duration');
        this.dom.clockSkipBreakBtn?.classList.add('hidden');

        // Display 12H / 24H segmented toggle
        this.dom.clockSessionLabel.textContent = '';
        this.dom.clockSessionLabel.classList.add('hidden');
        this.dom.clockTimeFormatWrap?.classList.remove('hidden');

        // 12-hour Swiss watch dial numerals: 12 top, 6 bottom, 9 left; 3 o'clock holds date aperture
        this.dom.dialTopLabel.textContent = '12';
        if (this.dom.dialBottomLabel) this.dom.dialBottomLabel.textContent = '6';
        if (this.dom.dialLeftLabel) this.dom.dialLeftLabel.textContent = '9';
        this.dom.dialRightLabel?.classList.add('hidden'); // Date window takes 3 o'clock aperture

        this.dom.dialTimeArc.setAttribute('d', '');
        this.dom.clockPresetsGroup?.classList.add('hidden');
        this.dom.clockFocusMetrics?.classList.remove('hidden');
        this.dom.clockLapsSection?.classList.add('hidden');
        this.dom.liveClockDate?.classList.remove('hidden');
        this.dom.liveClockHands?.classList.remove('hidden');
        this.dom.pomodoroNeedleGroup?.classList.add('hidden');

        this.dom.clockMinusBtn?.classList.add('hidden');
        this.dom.clockPlusBtn?.classList.add('hidden');
        this.dom.clockLapBtn?.classList.add('hidden');

        this.dom.clockPlayText.textContent = 'Start Focus';
        this.dom.clockPlayIcon.textContent = 'play_arrow';
      }
    }

    // ------------------------------------------------------------------------
    // Rotational Drag Interaction: Smooth Like Butter
    // ------------------------------------------------------------------------
    initDialRotationalDrag() {
      const zone = this.dom.dialInteractiveZone;

      const getAngleFromEvent = (e) => {
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        const rect = zone.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = clientX - cx;
        const dy = clientY - cy;

        let angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
        if (angle < 0) angle += 360;
        return angle;
      };

      const handleStart = (e) => {
        if (this.mode !== 'pomodoro') return;

        // If timer is actively running, prevent accidental needle dragging and prompt user
        if (this.isRunning) {
          this.app.showToast('Pause the timer first to drag the dial.', 'lock_clock');
          this.highlightPauseButton();
          return;
        }

        this.isDraggingNeedle = true;
        zone.classList.add('is-dragging');
        handleMove(e);
      };

      const handleMove = (e) => {
        if (!this.isDraggingNeedle) return;
        const angle = getAngleFromEvent(e);
        this.currentAngle = angle;

        // Map angle 0-360 to minutes 1-60
        let mins = Math.round((angle / 360) * 60);
        if (mins === 0) mins = 60;

        // Notch click sound when crossing whole minute notches
        if (mins !== this.lastMinuteNotched) {
          const pitchRatio = 0.8 + (mins / 60) * 0.6;
          this.sound.playRotaryClick(pitchRatio);
          this.lastMinuteNotched = mins;
        }

        this.durationMinutes = mins;
        this.remainingSeconds = mins * 60;
        this.sessionType = 'focus';
        this.dom.clockSessionLabel.textContent = 'Focus session';
        this.dom.clockSkipBreakBtn?.classList.add('hidden');

        // 1:1 Instantaneous Rotational Tracking
        this.dom.pomodoroNeedleGroup.style.transform = `rotate(${angle}deg)`;
        this.updateArcWedge(angle);
        this.updateDigitalReadout(this.remainingSeconds);
        this.updatePresetChipsActive(mins);
      };

      const handleEnd = () => {
        if (!this.isDraggingNeedle) return;
        this.isDraggingNeedle = false;
        zone.classList.remove('is-dragging');

        // Snap to exact minute angle with spring transition
        const exactAngle = (this.durationMinutes / 60) * 360;
        this.currentAngle = exactAngle;
        this.dom.pomodoroNeedleGroup.style.transform = `rotate(${exactAngle}deg)`;
        this.updateArcWedge(exactAngle);
        this.saveChronoPrefs();
      };

      zone.addEventListener('mousedown', handleStart);
      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleEnd);

      zone.addEventListener('touchstart', handleStart, { passive: true });
      window.addEventListener('touchmove', handleMove, { passive: true });
      window.addEventListener('touchend', handleEnd);
    }

    // Preset / Duration Gliding (explicitSessionType keeps short focus sprints from flipping into breaks)
    setDurationPreset(minutes, force = false, explicitSessionType = null) {
      if (this.isRunning && !force) {
        this.app.showToast('Pause the timer first to change the length.', 'lock_clock');
        this.highlightPauseButton();
        return;
      }

      if (this.isRunning) this.pauseTimer();
      this.sound.playFlutterRatchet(5);

      this.durationMinutes = minutes;
      this.remainingSeconds = minutes * 60;
      this.sessionType = explicitSessionType || this.sessionType || 'focus';
      this.dom.clockSessionLabel.textContent = this.sessionType === 'focus' ? 'Focus session' : 'Break';
      if (this.sessionType === 'break') {
        this.dom.clockSkipBreakBtn?.classList.remove('hidden');
      } else {
        this.dom.clockSkipBreakBtn?.classList.add('hidden');
        this.saveChronoPrefs();
      }

      const targetAngle = (minutes / 60) * 360;
      this.currentAngle = targetAngle;

      // Animate needle with smooth spring physics
      this.dom.pomodoroNeedleGroup.style.transition = 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)';
      this.dom.pomodoroNeedleGroup.style.transform = `rotate(${targetAngle}deg)`;

      this.updateArcWedge(targetAngle);
      this.updateDigitalReadout(this.remainingSeconds);
      this.updatePresetChipsActive(minutes);
    }

    skipBreak() {
      if (this.mode !== 'pomodoro' || this.sessionType !== 'break') {
        this.dom.clockSkipBreakBtn?.classList.add('hidden');
        return;
      }
      this.sound.playClick();
      if (this.app.store.boundTask) {
        const targetMins = Math.max(5, Math.min(60, this.app.store.boundTask.estimatedMinutes || 25));
        this.setDurationPreset(targetMins, true, 'focus');
      } else {
        this.setDurationPreset(25, true, 'focus');
      }
      this.sessionType = 'focus';
      this.dom.clockSessionLabel.textContent = 'Focus session';
      this.dom.clockSkipBreakBtn?.classList.add('hidden');
      this.app.showToast('Break skipped. Back to it.', 'bolt');
    }

    adjustDurationMinutes(newMins) {
      if (this.isRunning) {
        this.app.showToast('Pause the timer first to change the length.', 'lock_clock');
        this.highlightPauseButton();
        return;
      }
      const clamped = Math.max(1, Math.min(120, newMins));
      this.setDurationPreset(clamped, true, 'focus');
    }

    openTimeTypeEditor() {
      this.dom.digitalTimeWrap?.classList.add('hidden');
      this.dom.timeTypeInputWrap?.classList.remove('hidden');
      if (this.dom.timeTypeInput) {
        this.dom.timeTypeInput.value = this.durationMinutes;
        setTimeout(() => {
          this.dom.timeTypeInput?.focus();
          this.dom.timeTypeInput?.select();
        }, 50);
      }
    }

    closeTimeTypeEditor() {
      this.dom.digitalTimeWrap?.classList.remove('hidden');
      this.dom.timeTypeInputWrap?.classList.add('hidden');
    }

    applyTypedDuration() {
      const input = this.dom.timeTypeInput;
      if (!input) return;
      const raw = parseInt(input.value, 10);
      if (isNaN(raw)) {
        this.closeTimeTypeEditor();
        return;
      }

      // Enforce limits: 1 to 120 minutes
      let clamped = raw;
      if (raw < 1) {
        clamped = 1;
        this.app.showToast('Min length is 1 min.');
      } else if (raw > 120) {
        clamped = 120;
        this.app.showToast('Max length is 120 min.');
      }

      this.sound.playRotaryClick(1.2);
      this.setDurationPreset(clamped, true, 'focus');
      this.closeTimeTypeEditor();
      this.app.showToast(`Set to ${clamped} min`);
    }

    highlightPauseButton() {
      if (!this.dom.clockPlayBtn) return;
      this.sound.playTone(400, 0.08, 0.03, 'sine');
      this.dom.clockPlayBtn.classList.remove('pulse-attention');
      void this.dom.clockPlayBtn.offsetWidth; // Trigger reflow for re-animation
      this.dom.clockPlayBtn.classList.add('pulse-attention');
      setTimeout(() => {
        this.dom.clockPlayBtn?.classList.remove('pulse-attention');
      }, 1600);
    }

    updatePresetChipsActive(minutes) {
      this.dom.presetChips.forEach(chip => {
        const m = parseInt(chip.getAttribute('data-mins'), 10);
        chip.classList.toggle('active', m === minutes);
      });
    }

    // Calculate SVG pie sector path from 0° (12 o'clock) to angle
    updateArcWedge(angleDeg) {
      if (angleDeg <= 0.5) {
        this.dom.dialTimeArc.setAttribute('d', '');
        return;
      }
      const effectiveAngle = angleDeg >= 360 ? ((angleDeg % 360) || 359.99) : angleDeg;
      const clampedAngle = Math.min(359.99, Math.max(0.1, effectiveAngle));
      const cx = 120;
      const cy = 120;
      const r = 104;

      const startRad = -90 * (Math.PI / 180); // 12 o'clock
      const endRad = (clampedAngle - 90) * (Math.PI / 180);

      const x1 = cx + r * Math.cos(startRad);
      const y1 = cy + r * Math.sin(startRad);
      const x2 = cx + r * Math.cos(endRad);
      const y2 = cy + r * Math.sin(endRad);

      const largeArcFlag = clampedAngle > 180 ? 1 : 0;
      const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;

      this.dom.dialTimeArc.setAttribute('d', d);

      // Color shift for breaks vs extended (>60m) overtime flow vs regular focus
      const isExtended = this.sessionType !== 'break' && (this.durationMinutes > 60 || this.remainingSeconds > 3600);

      if (this.sessionType === 'break') {
        this.dom.dialTimeArc.setAttribute('fill', 'url(#arcGradBreak)');
        this.dom.clockSidebarCard?.classList.remove('is-extended-duration');
        this.dom.dialInteractiveZone?.classList.remove('is-extended-duration');
      } else if (isExtended) {
        this.dom.dialTimeArc.setAttribute('fill', 'url(#arcGradExtended)');
        this.dom.clockSidebarCard?.classList.add('is-extended-duration');
        this.dom.dialInteractiveZone?.classList.add('is-extended-duration');
        if (this.mode === 'pomodoro') {
          this.dom.needleBlade?.setAttribute('fill', 'url(#needleGradExtended)');
          this.dom.needleTipDot?.setAttribute('fill', '#a5b4fc');
        }
      } else {
        this.dom.dialTimeArc.setAttribute('fill', 'url(#arcGradFocus)');
        this.dom.clockSidebarCard?.classList.remove('is-extended-duration');
        this.dom.dialInteractiveZone?.classList.remove('is-extended-duration');
        if (this.mode === 'pomodoro') {
          this.dom.needleBlade?.setAttribute('fill', 'url(#needleGrad)');
          this.dom.needleTipDot?.setAttribute('fill', '#ffffff');
        }
      }
    }

    updateTabTitle(totalSeconds = null) {
      if (totalSeconds === null || !this.isRunning || this.mode !== 'pomodoro') {
        document.title = this.baseDocumentTitle;
        return;
      }
      const m = Math.floor(totalSeconds / 60);
      const s = Math.floor(totalSeconds % 60);
      const prefix = this.sessionType === 'break' ? 'Break · ' : '';
      document.title = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} · ${prefix}Dodado`;
    }

    updateDigitalReadout(totalSeconds) {
      const m = Math.floor(totalSeconds / 60);
      const s = Math.floor(totalSeconds % 60);
      const str = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      this.dom.clockDigitalDisplay.textContent = str;
      if (this.dom.mobileFabTime) {
        this.dom.mobileFabTime.textContent = str;
      }
    }

    updateDialDisplay(minutes, seconds = 0) {
      const totalSec = minutes * 60 + seconds;
      const angle = (totalSec / 3600) * 360;
      this.dom.pomodoroNeedleGroup.style.transform = `rotate(${angle}deg)`;
      this.updateArcWedge(angle);
      this.updateDigitalReadout(totalSec);
    }

    // ------------------------------------------------------------------------
    // Timer Execution Loop (Pomodoro Focus)
    // ------------------------------------------------------------------------
    toggleTimer() {
      if (this.isRunning) {
        this.pauseTimer();
      } else {
        this.startTimer();
      }
    }

    startTimer() {
      this.isRunning = true;
      this.sound.playChime();
      this.dom.clockPlayBtn.classList.add('is-running');
      this.dom.clockPlayIcon.textContent = 'pause';
      this.dom.clockPlayText.textContent = 'Pause Focus';

      this.startTime = performance.now();
      this.initialRemainingSeconds = this.remainingSeconds;

      // Background Watchdog Interval to ensure completion fires in inactive tabs
      if (this.watchdogInterval) clearInterval(this.watchdogInterval);
      this.watchdogInterval = setInterval(() => {
        if (this.isRunning) {
          this.tick(performance.now());
        }
      }, 500);

      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }

      if (this.sessionType === 'focus') {
        const mode = this.app.customizer?.prefs?.soundscapeMode || 'off';
        if (mode && mode !== 'off') {
          this.sound.setSoundscape(mode);
        } else {
          this.sound.stopSoundscape();
        }
      } else {
        this.sound.stopSoundscape();
      }
    }

    pauseTimer() {
      this.isRunning = false;
      if (this.watchdogInterval) {
        clearInterval(this.watchdogInterval);
        this.watchdogInterval = null;
      }
      this.sound.playClick();
      this.sound.stopSoundscape();
      this.updateTabTitle(null);
      this.dom.clockPlayBtn.classList.remove('is-running');
      this.dom.clockPlayIcon.textContent = 'play_arrow';
      this.dom.clockPlayText.textContent = 'Resume Focus';
    }

    resetTimer() {
      this.pauseTimer();
      this.remainingSeconds = this.durationMinutes * 60;
      this.setDurationPreset(this.durationMinutes, false, this.sessionType);
    }

    // ------------------------------------------------------------------------
    // Stopwatch Engine (High-Resolution Lap Timer)
    // ------------------------------------------------------------------------
    toggleStopwatch() {
      if (this.isStopwatchRunning) {
        this.pauseStopwatch();
      } else {
        this.startStopwatch();
      }
    }

    startStopwatch() {
      this.isStopwatchRunning = true;
      this.sound.playChime();
      this.stopwatchStartTime = performance.now();
      this.dom.clockPlayBtn.classList.add('is-running');
      this.dom.clockPlayIcon.textContent = 'pause';
      this.dom.clockPlayText.textContent = 'Stop';
    }

    pauseStopwatch() {
      if (!this.isStopwatchRunning) return;
      this.isStopwatchRunning = false;
      this.sound.playClick();
      this.stopwatchAccumulated += performance.now() - this.stopwatchStartTime;
      this.dom.clockPlayBtn.classList.remove('is-running');
      this.dom.clockPlayIcon.textContent = 'play_arrow';
      this.dom.clockPlayText.textContent = 'Resume';
    }

    resetStopwatch() {
      this.isStopwatchRunning = false;
      this.stopwatchAccumulated = 0;
      this.stopwatchStartTime = 0;
      this.lastLapTotalTime = 0;
      this.dom.clockPlayBtn.classList.remove('is-running');
      this.dom.clockPlayIcon.textContent = 'play_arrow';
      this.dom.clockPlayText.textContent = 'Start';
      this.dom.pomodoroNeedleGroup.style.transform = 'rotate(0deg)';
      this.dom.clockDigitalDisplay.textContent = '00:00.0';
    }

    recordStopwatchLap() {
      const currentTotal = this.getStopwatchElapsedMs();
      if (currentTotal <= 0) return;

      this.sound.playRotaryClick(1.3);
      const splitTime = currentTotal - this.lastLapTotalTime;
      this.lastLapTotalTime = currentTotal;

      const lapNumber = this.stopwatchLaps.length + 1;
      const lapData = {
        id: lapNumber,
        splitFormatted: this.formatStopwatchTime(splitTime),
        totalFormatted: this.formatStopwatchTime(currentTotal)
      };

      this.stopwatchLaps.unshift(lapData);
      this.renderStopwatchLaps();
    }

    clearStopwatchLaps() {
      this.stopwatchLaps = [];
      this.lastLapTotalTime = 0;
      this.renderStopwatchLaps();
    }

    renderStopwatchLaps() {
      const container = this.dom.clockLapsList;
      if (!container) return;

      if (this.stopwatchLaps.length === 0) {
        container.innerHTML = '<div class="laps-empty">No laps yet. Tap the flag while it\'s running.</div>';
        return;
      }

      container.innerHTML = this.stopwatchLaps.map(lap => `
        <div class="lap-row">
          <span class="lap-num">#${lap.id}</span>
          <span class="lap-split">+${lap.splitFormatted}</span>
          <span class="lap-total">${lap.totalFormatted}</span>
        </div>
      `).join('');
    }

    getStopwatchElapsedMs() {
      if (this.isStopwatchRunning) {
        return this.stopwatchAccumulated + (performance.now() - this.stopwatchStartTime);
      }
      return this.stopwatchAccumulated;
    }

    formatStopwatchTime(ms) {
      const totalSec = Math.floor(ms / 1000);
      const m = Math.floor(totalSec / 60);
      const s = totalSec % 60;
      const tenths = Math.floor((ms % 1000) / 100);
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
    }

    updateStopwatchDisplay() {
      const elapsedMs = this.getStopwatchElapsedMs();
      const str = this.formatStopwatchTime(elapsedMs);
      this.dom.clockDigitalDisplay.textContent = str;

      // Needle sweeps 1 full turn (360°) every 60 seconds
      const secFraction = (elapsedMs / 1000) % 60;
      const angle = (secFraction / 60) * 360;
      this.dom.pomodoroNeedleGroup.style.transform = `rotate(${angle}deg)`;
    }

    // ------------------------------------------------------------------------
    // Continuous 60fps Frame Loop
    // ------------------------------------------------------------------------
    tick(currentTime) {
      // 1. Ambient Swiss Clock Mode
      if (this.mode === 'ambient') {
        const now = new Date(this.app.store.getEffectiveTime());
        const ms = now.getMilliseconds();
        const s = now.getSeconds() + ms / 1000;
        const m = now.getMinutes() + s / 60;
        const h = (now.getHours() % 12) + m / 60;

        // Continuous Mechanical Sweep
        this.dom.liveSecondHand.style.transform = `rotate(${s * 6}deg)`;
        this.dom.liveMinuteHand.style.transform = `rotate(${m * 6}deg)`;
        this.dom.liveHourHand.style.transform = `rotate(${h * 30}deg)`;

        // Digital display formatted according to 12h vs 24h format
        const is12h = this.app.customizer?.prefs?.timeFormat !== '24h';
        let str;
        if (is12h) {
          let hours = now.getHours();
          const ampm = hours >= 12 ? 'PM' : 'AM';
          hours = hours % 12;
          if (hours === 0) hours = 12;
          str = `${String(hours).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')} ${ampm}`;
        } else {
          str = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
        }
        this.dom.clockDigitalDisplay.textContent = str;
        if (this.dom.liveClockDateText) {
          this.dom.liveClockDateText.textContent = String(now.getDate());
        }
        return;
      }

      // 2. Stopwatch Mode
      if (this.mode === 'stopwatch') {
        if (this.isStopwatchRunning) {
          this.updateStopwatchDisplay();
        }
        return;
      }

      // 3. Pomodoro Focus Timer Mode
      if (!this.isRunning) return;

      const elapsedSec = (currentTime - this.startTime) / 1000;
      const currentRemaining = Math.max(0, this.initialRemainingSeconds - elapsedSec);
      this.remainingSeconds = currentRemaining;

      // Needle Sweep Motion: 60fps Butter Smooth Sweep vs. Discrete Quartz 1s Step
      let currentAngle;
      if (this.app.customizer?.prefs?.needleSweep === 'quartz') {
        const steppedRemaining = Math.ceil(currentRemaining);
        currentAngle = (steppedRemaining / 3600) * 360;
      } else {
        currentAngle = (currentRemaining / 3600) * 360;
      }
      this.dom.pomodoroNeedleGroup.style.transform = `rotate(${currentAngle}deg)`;
      this.updateArcWedge(currentAngle);
      this.updateDigitalReadout(Math.ceil(currentRemaining));

      // Pocket tick sound + tab countdown on integer second boundary
      const currentIntSec = Math.floor(currentRemaining);
      if (currentIntSec !== this.lastSecondRecorded) {
        this.updateTabTitle(Math.ceil(currentRemaining));
        if (this.app.customizer?.prefs?.mechanicalTicking !== false) {
          this.sound.playPocketTick();
        }
        this.lastSecondRecorded = currentIntSec;
      }

      // Check Completion
      if (currentRemaining <= 0) {
        this.handleSessionCompleted();
      }
    }

    handleSessionCompleted() {
      this.pauseTimer();
      this.sound.playSingingBowl();
      this.app.confetti.burst();

      // Tab title flash & HTML5 Notification
      const origTitle = document.title;
      let flashCount = 0;
      const flashInterval = setInterval(() => {
        document.title = (flashCount % 2 === 0) ? '🔔 (Done!) Dodado' : origTitle;
        flashCount++;
        if (flashCount > 10) {
          clearInterval(flashInterval);
          document.title = origTitle;
        }
      }, 800);

      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification('Focus Session Completed! 🎉', {
            body: this.app.store.boundTask
              ? `You finished focusing on "${this.app.store.boundTask.title}". Time for a well-deserved break!`
              : 'Great work! Take a breath, stretch, and grab some water.',
            icon: 'icons/icon-192.png'
          });
        } catch (e) {}
      }

      // Accumulate Daily Focus Minutes & Sessions
      if (this.sessionType === 'focus') {
        this.dailyFocusMinutes += this.durationMinutes;
        this.dailySessionsCount += 1;
        this.saveDailyStats();
        this.updateDailyStatsUI();
      }

      // Cycle completion increment
      this.cycleCount = (this.cycleCount % 4) + 1;
      this.updateCycleDots();
      this.saveChronoPrefs();

      // If a task was bound, prompt to verify!
      if (this.app.store.boundTask) {
        const task = this.app.store.boundTask;
        this.app.openConfirmDialog({
          title: 'Focus session complete',
          message: `Ready to mark "${task.title}" as done?`,
          confirmLabel: 'Mark done',
          onConfirm: () => this.app.openVerificationModal(task)
        });
      }

      // Stop ongoing soundscape
      this.sound.stopSoundscape();

      // Check if Continuous Flow (Skip Breaks Entirely) is enabled
      if (this.app.customizer?.prefs?.skipBreaksEntirely) {
        this.app.showToast('Skipped break. Next focus block ready.', 'fast_forward');
        this.setDurationPreset(this.durationMinutes || 25, false, 'focus');
        this.dom.clockSkipBreakBtn?.classList.add('hidden');
        if (this.app.customizer?.prefs?.autostartBreaks) {
          setTimeout(() => this.startTimer(), 400);
        }
        return;
      }

      // Switch to break duration and display skip break option
      this.setDurationPreset(5, true, 'break');
      this.dom.clockSkipBreakBtn?.classList.remove('hidden');

      // Auto-start breaks if enabled in Customization preferences
      if (this.app.customizer?.prefs?.autostartBreaks) {
        setTimeout(() => this.startTimer(), 400);
      }
    }

    // ------------------------------------------------------------------------
    // Daily Stats Local Storage Persistence
    // ------------------------------------------------------------------------
    loadChronoPrefs() {
      try {
        const raw = localStorage.getItem(this.chronoPrefsKey);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        const mins = parseInt(parsed.durationMinutes, 10);
        const cycle = parseInt(parsed.cycleCount, 10);
        if (!isNaN(mins) && mins >= 1 && mins <= 120) {
          this.durationMinutes = mins;
          this.remainingSeconds = mins * 60;
        }
        if (!isNaN(cycle) && cycle >= 1 && cycle <= 4) {
          this.cycleCount = cycle;
        }
      } catch (e) {}
    }

    saveChronoPrefs() {
      try {
        localStorage.setItem(this.chronoPrefsKey, JSON.stringify({
          durationMinutes: this.durationMinutes,
          cycleCount: this.cycleCount
        }));
      } catch (e) {}
    }

    getTodayStatsKey() {
      const today = new Date().toISOString().split('T')[0];
      return `frost_daily_stats_${today}`;
    }

    loadDailyStats() {
      try {
        const raw = localStorage.getItem(this.getTodayStatsKey());
        if (raw) {
          const parsed = JSON.parse(raw);
          this.dailyFocusMinutes = parsed.minutes || 0;
          this.dailySessionsCount = parsed.sessions || 0;
        }
      } catch (e) {}
    }

    saveDailyStats() {
      try {
        localStorage.setItem(this.getTodayStatsKey(), JSON.stringify({
          minutes: this.dailyFocusMinutes,
          sessions: this.dailySessionsCount
        }));
        this.app?.auth?.triggerAutoSync();
      } catch (e) {}
    }

    updateDailyStatsUI() {
      if (this.dom.dailyFocusStat) {
        this.dom.dailyFocusStat.textContent = `${this.dailyFocusMinutes} / ${this.dailyTargetMinutes}m`;
      }
      if (this.dom.dailyFocusBar) {
        const pct = Math.min(100, Math.round((this.dailyFocusMinutes / this.dailyTargetMinutes) * 100));
        this.dom.dailyFocusBar.style.width = `${pct}%`;
      }
    }

    updateCycleDots() {
      this.dom.cycleDots.forEach((dot, idx) => {
        dot.classList.toggle('active', idx < this.cycleCount);
      });
      this.dom.cycleCountText.textContent = `Cycle ${this.cycleCount}/4`;
    }

    // ------------------------------------------------------------------------
    // Task Binding Logic & Dropdown Synchronizer
    // ------------------------------------------------------------------------
    bindTask(task) {
      this.app.store.boundTask = task;
      if (this.dom.clockTaskSelect) {
        this.dom.clockTaskSelect.value = task.id;
      }
      this.dom.clearBoundTaskBtn?.classList.remove('hidden');
      if (this.dom.clockTaskBinding) {
        this.dom.clockTaskBinding.style.borderColor = 'var(--md-sys-color-primary)';
      }

      // Auto-set duration to task's estimated duration (clamped 5-60)
      const targetMins = Math.max(5, Math.min(60, task.estimatedMinutes || 25));
      this.setClockMode('pomodoro');
      this.setDurationPreset(targetMins, false, 'focus');

      // Smooth scroll into view on mobile or highlight
      this.dom.clockSidebar?.classList.add('drawer-open');
      if (document.body?.classList?.contains('zen-mode-active')) {
        this.app.renderZenSpotlight();
      }
    }

    unbindTask() {
      this.app.store.boundTask = null;
      if (this.dom.clockTaskSelect) {
        this.dom.clockTaskSelect.value = '';
      }
      this.dom.clearBoundTaskBtn?.classList.add('hidden');
      if (this.dom.clockTaskBinding) {
        this.dom.clockTaskBinding.style.borderColor = 'var(--md-sys-color-outline-variant)';
      }
      if (document.body?.classList?.contains('zen-mode-active')) {
        this.app.renderZenSpotlight();
      }
    }

    populateTaskSelectOptions() {
      if (!this.dom.clockTaskSelect) return;
      const currentSelectedId = this.app.store.boundTask ? this.app.store.boundTask.id : '';
      const activeTasks = this.app.store.tasks.filter(t => !t.completed);

      // Rebuild options list
      this.dom.clockTaskSelect.innerHTML = '<option value="">General focus</option>';
      let foundActive = false;

      activeTasks.forEach(task => {
        const opt = document.createElement('option');
        opt.value = task.id;
        const est = task.estimatedMinutes || 25;
        opt.textContent = `${task.title} (${est}m)`;
        if (task.id === currentSelectedId) {
          opt.selected = true;
          foundActive = true;
        }
        this.dom.clockTaskSelect.appendChild(opt);
      });

      if (!foundActive && currentSelectedId) {
        this.unbindTask();
      }
    }
  }

  // --------------------------------------------------------------------------
  // 4b. Workspace Customization Suite Manager
  // --------------------------------------------------------------------------
  class CustomizerManager {
    constructor(app) {
      this.app = app;
      this.storageKey = 'frostfocus_customizer_prefs';
      this.defaults = {
        theme: 'frost-blue',
        customColor: '#38bdf8',
        pitchBlack: false,
        timeFormat: '12h',
        scrollStep: 5,
        font: 'plus-jakarta',
        masterSound: true,
        masterVolume: 80,
        ratchetSound: true,
        chimeSound: true,
        mechanicalTicking: true,
        soundscapeMode: 'off',
        needleStyle: 'sword',
        needleSweep: 'smooth',
        autostartBreaks: false,
        skipBreaksEntirely: false
      };
      this.prefs = this.loadPrefs();
      this.cacheElements();
      this.applyAll();
      this.bindEvents();
    }

    loadPrefs() {
      try {
        const raw = localStorage.getItem(this.storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          // Migrate legacy pitch-black theme to universal pitchBlack flag
          if (parsed.theme === 'pitch-black') {
            parsed.theme = 'frost-blue';
            parsed.pitchBlack = true;
          }
          // Normalize legacy soundscape values to standardized set (off, rain, gamma)
          if (parsed.soundscapeMode === 'gamma-40' || parsed.soundscapeMode === 'theta-6') {
            parsed.soundscapeMode = 'gamma';
          } else if (parsed.soundscapeMode === 'pink-noise') {
            parsed.soundscapeMode = 'rain';
          } else if (!['off', 'rain', 'gamma'].includes(parsed.soundscapeMode)) {
            parsed.soundscapeMode = 'off';
          }
          return { ...this.defaults, ...parsed };
        }
      } catch (e) {}
      return { ...this.defaults };
    }

    savePrefs() {
      try {
        localStorage.setItem(this.storageKey, JSON.stringify(this.prefs));
        this.app?.auth?.triggerAutoSync();
      } catch (e) {}
    }

    cacheElements() {
      this.modal = document.getElementById('customizer-modal');
      this.openBtn = document.getElementById('open-customizer-btn');
      this.footerOpenBtn = document.getElementById('footer-customizer-btn');
      this.closeBtn = document.getElementById('close-customizer-modal-btn');
      this.doneBtn = document.getElementById('close-customizer-done-btn');
      this.resetBtn = document.getElementById('reset-customizer-btn');

      this.pitchBlackToggle = document.getElementById('pref-pitch-black');
      this.pitchBlackMasterCard = document.getElementById('pitch-black-master-card');

      this.themeCards = document.querySelectorAll('.theme-card');
      this.customThemeCard = document.getElementById('custom-theme-card');
      this.customColorPicker = document.getElementById('custom-theme-picker');
      this.customHexInput = document.getElementById('custom-theme-hex');
      this.customDotIndicator = document.getElementById('custom-dot-indicator');
      this.customSwatchPreview = document.getElementById('custom-swatch-preview');

      this.fontChips = document.querySelectorAll('.font-chip');
      this.needleCards = document.querySelectorAll('.needle-style-card');

      this.masterSoundToggle = document.getElementById('pref-master-sound');
      this.masterVolumeSlider = document.getElementById('pref-master-volume');
      this.volumeValLabel = document.getElementById('pref-volume-val');
      this.ratchetToggle = document.getElementById('pref-ratchet-sound');
      this.chimeToggle = document.getElementById('pref-chime-sound');
      this.soundscapeSelect = document.getElementById('pref-soundscape-mode');

      this.skipBreaksEntirelyToggle = document.getElementById('pref-skip-breaks-entirely');
      this.autostartToggle = document.getElementById('pref-autostart-breaks');
      this.mechanicalTickingToggle = document.getElementById('pref-mechanical-ticking');
      this.needleSweepSelect = document.getElementById('pref-needle-sweep');
      this.timeFormatSelect = document.getElementById('pref-time-format');
      this.scrollStepSelect = document.getElementById('pref-scroll-step');

      this.timeFormat12hBtn = document.getElementById('time-format-12h');
      this.timeFormat24hBtn = document.getElementById('time-format-24h');
    }

    applyAll() {
      this.applyTheme(this.prefs.theme, false);
      this.applyPitchBlack(this.prefs.pitchBlack, false);
      this.setTimeFormat(this.prefs.timeFormat || '12h', false);
      this.setScrollStep(this.prefs.scrollStep || 5, false);
      this.applyFont(this.prefs.font, false);
      this.applySoundPrefs(false);
      this.applyNeedleStyle(this.prefs.needleStyle, false);
      this.applyNeedleSweep(this.prefs.needleSweep || 'smooth', false);
      this.syncUI();
    }

    applyPitchBlack(enabled, notify = false) {
      this.prefs.pitchBlack = Boolean(enabled);
      const strVal = this.prefs.pitchBlack ? 'true' : 'false';
      document.body.setAttribute('data-pitch-black', strVal);
      document.documentElement.setAttribute('data-pitch-black', strVal);
      if (this.pitchBlackToggle) {
        this.pitchBlackToggle.checked = this.prefs.pitchBlack;
      }
      if (this.pitchBlackMasterCard) {
        this.pitchBlackMasterCard.classList.toggle('active', this.prefs.pitchBlack);
      }
      this.savePrefs();
      if (notify) {
        this.app.sound.playClick();
        const msg = this.prefs.pitchBlack ? 'Pitch Black on' : 'Pitch Black off';
        this.app.showToast(msg, 'dark_mode');
      }
    }

    setTimeFormat(fmt, notify = false) {
      this.prefs.timeFormat = fmt === '24h' ? '24h' : '12h';
      if (this.timeFormatSelect) this.timeFormatSelect.value = this.prefs.timeFormat;
      if (this.timeFormat12hBtn) this.timeFormat12hBtn.classList.toggle('active', this.prefs.timeFormat === '12h');
      if (this.timeFormat24hBtn) this.timeFormat24hBtn.classList.toggle('active', this.prefs.timeFormat === '24h');
      this.savePrefs();
      if (notify) {
        this.app.sound.playClick();
        this.app.showToast(this.prefs.timeFormat === '24h' ? '24-hour clock' : '12-hour clock', 'schedule');
      }
    }

    setScrollStep(step, notify = false) {
      const parsed = parseInt(step, 10);
      this.prefs.scrollStep = (!isNaN(parsed) && parsed > 0) ? parsed : 5;
      if (this.scrollStepSelect) this.scrollStepSelect.value = String(this.prefs.scrollStep);

      const minusBadge = document.getElementById('clock-minus-label');
      const plusBadge = document.getElementById('clock-plus-label');
      const minusBtn = document.getElementById('clock-minus-btn');
      const plusBtn = document.getElementById('clock-plus-btn');

      if (minusBadge) minusBadge.textContent = `-${this.prefs.scrollStep}m`;
      if (plusBadge) plusBadge.textContent = `+${this.prefs.scrollStep}m`;
      if (minusBtn) minusBtn.title = `Subtract ${this.prefs.scrollStep} min`;
      if (plusBtn) plusBtn.title = `Add ${this.prefs.scrollStep} min`;

      this.savePrefs();
      if (notify) {
        this.app.sound.playClick();
        this.app.showToast(`Step size: ${this.prefs.scrollStep} min`, 'tune');
      }
    }

    hexToRgb(hex) {
      if (!hex || typeof hex !== 'string') return null;
      let clean = hex.replace('#', '').trim();
      if (clean.length === 3) {
        clean = clean.split('').map(c => c + c).join('');
      }
      if (clean.length !== 6) return null;
      const num = parseInt(clean, 16);
      if (isNaN(num)) return null;
      return {
        r: (num >> 16) & 255,
        g: (num >> 8) & 255,
        b: num & 255
      };
    }

    applyCustomColor(hex, notify = false) {
      const rgb = this.hexToRgb(hex);
      if (!rgb) return;
      const formattedHex = `#${((1 << 24) + (rgb.r << 16) + (rgb.g << 8) + rgb.b).toString(16).slice(1)}`;
      this.prefs.customColor = formattedHex;

      if (this.customColorPicker) this.customColorPicker.value = formattedHex;
      if (this.customHexInput) this.customHexInput.value = formattedHex;
      if (this.customDotIndicator) this.customDotIndicator.style.background = formattedHex;
      if (this.customSwatchPreview) this.customSwatchPreview.style.borderColor = formattedHex;

      if (this.prefs.theme === 'custom') {
        const lum = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
        const onPrimary = lum > 0.5 ? '#06080a' : '#ffffff';
        const onPrimaryContainer = lum > 0.5 ? '#111827' : '#f0f4f8';

        document.body.style.setProperty('--md-sys-color-primary', formattedHex);
        document.body.style.setProperty('--md-sys-color-on-primary', onPrimary);
        document.body.style.setProperty('--md-sys-color-primary-container', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.24)`);
        document.body.style.setProperty('--md-sys-color-on-primary-container', onPrimaryContainer);
        document.body.style.setProperty('--primary-rgb', `${rgb.r}, ${rgb.g}, ${rgb.b}`);
        document.body.style.setProperty('--theme-accent-gradient', `linear-gradient(135deg, ${formattedHex} 0%, rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.5) 100%)`);
        document.body.style.setProperty('--theme-glow', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.35)`);

        const bgR = Math.round(rgb.r * 0.08);
        const bgG = Math.round(rgb.g * 0.08);
        const bgB = Math.round(rgb.b * 0.08);
        document.body.style.setProperty('--md-sys-color-surface-container', `rgb(${18 + bgR}, ${20 + bgG}, ${25 + bgB})`);
        document.body.style.setProperty('--md-sys-color-surface-container-high', `rgb(${24 + bgR}, ${26 + bgG}, ${32 + bgB})`);
        document.body.style.setProperty('--md-sys-color-surface-container-highest', `rgb(${30 + bgR}, ${33 + bgG}, ${40 + bgB})`);
      }

      this.savePrefs();
      if (notify) {
        this.app.sound.playClick();
        this.app.showToast(`Custom Accent: ${formattedHex.toUpperCase()}`, 'palette');
      }
    }

    applyTheme(themeKey, notify = true) {
      this.prefs.theme = themeKey;
      document.body.setAttribute('data-theme', themeKey);

      if (themeKey === 'custom') {
        this.applyCustomColor(this.prefs.customColor || '#38bdf8', false);
      } else {
        document.body.style.removeProperty('--md-sys-color-primary');
        document.body.style.removeProperty('--md-sys-color-on-primary');
        document.body.style.removeProperty('--md-sys-color-primary-container');
        document.body.style.removeProperty('--md-sys-color-on-primary-container');
        document.body.style.removeProperty('--primary-rgb');
        document.body.style.removeProperty('--theme-accent-gradient');
        document.body.style.removeProperty('--theme-glow');
        document.body.style.removeProperty('--md-sys-color-surface-container');
        document.body.style.removeProperty('--md-sys-color-surface-container-high');
        document.body.style.removeProperty('--md-sys-color-surface-container-highest');
      }

      this.themeCards.forEach(card => {
        card.classList.toggle('active', card.dataset.theme === themeKey);
      });

      this.savePrefs();
      if (notify) {
        this.app.sound.playClick();
        const names = {
          'frost-blue': 'Frost',
          'emerald-mint': 'Mint',
          'amethyst-violet': 'Violet',
          'amber-sunset': 'Amber',
          'rose-quartz': 'Rose',
          'onyx-carbon': 'Carbon',
          'custom': 'Custom'
        };
        this.app.showToast(`Theme: ${names[themeKey] || themeKey}`, 'palette');
      }
    }

    applyFont(fontKey, notify = true) {
      this.prefs.font = fontKey;
      document.body.setAttribute('data-font', fontKey);
      this.fontChips.forEach(chip => {
        if (chip.dataset.font === fontKey) {
          chip.classList.add('active');
        } else {
          chip.classList.remove('active');
        }
      });
      this.savePrefs();
      if (notify) {
        this.app.sound.playClick();
        const names = {
          'plus-jakarta': 'Jakarta',
          'inter': 'Inter',
          'outfit': 'Outfit',
          'jetbrains-mono': 'Mono',
          'cinzel': 'Serif'
        };
        this.app.showToast(`Font: ${names[fontKey] || fontKey}`, 'text_fields');
      }
    }

    applySoundPrefs(notify = true) {
      const snd = this.app.sound;
      snd.enabled = Boolean(this.prefs.masterSound);
      snd.masterVolume = (typeof this.prefs.masterVolume === 'number' ? this.prefs.masterVolume : 80) / 100;
      snd.clicksEnabled = Boolean(this.prefs.ratchetSound);
      snd.chimesEnabled = Boolean(this.prefs.chimeSound);
      snd.setTicking(this.prefs.mechanicalTicking !== false);
      const mode = (this.prefs.soundscapeMode === 'rain' || this.prefs.soundscapeMode === 'gamma') ? this.prefs.soundscapeMode : 'off';
      snd.soundscapeMode = mode;

      if (!snd.enabled) {
        snd.stopSoundscape();
      }
      if (this.masterVolumeSlider) {
        this.masterVolumeSlider.disabled = !snd.enabled;
      }

      if (this.app.dom.soundOnSvg && this.app.dom.soundOffSvg) {
        if (snd.enabled) {
          this.app.dom.soundOnSvg.classList.remove('hidden');
          this.app.dom.soundOffSvg.classList.add('hidden');
        } else {
          this.app.dom.soundOnSvg.classList.add('hidden');
          this.app.dom.soundOffSvg.classList.remove('hidden');
        }
      }

      // Sync Tick toggle button in clock UI
      const tickBtn = document.getElementById('clock-tick-toggle-btn');
      if (tickBtn) {
        const isTickActive = this.prefs.mechanicalTicking !== false;
        tickBtn.classList.toggle('active', isTickActive);
        tickBtn.setAttribute('aria-pressed', String(isTickActive));
      }

      // Sync Soundscape chips in clock UI
      document.querySelectorAll('.soundscape-chip').forEach(chip => {
        const chipMode = chip.getAttribute('data-soundscape');
        chip.classList.toggle('active', chipMode === mode);
      });

      this.app?.syncSoundPopoverUI?.();
      this.savePrefs();
    }

    applyNeedleStyle(needleKey, notify = true) {
      this.prefs.needleStyle = needleKey;
      document.body.setAttribute('data-needle', needleKey);
      this.needleCards.forEach(card => {
        if (card.dataset.needle === needleKey) {
          card.classList.add('active');
        } else {
          card.classList.remove('active');
        }
      });
      this.savePrefs();
      if (notify) {
        this.app.sound.playClick();
        const names = {
          'sword': 'Sword',
          'pin': 'Minimal',
          'glow': 'Glow'
        };
        this.app.showToast(`Hand: ${names[needleKey] || needleKey}`, 'schedule');
      }
    }

    applyNeedleSweep(sweepKey, notify = false) {
      this.prefs.needleSweep = sweepKey;
      document.body.setAttribute('data-sweep', sweepKey);
      this.savePrefs();
      if (notify) {
        this.app.sound.playClick();
        const msg = sweepKey === 'quartz' ? '1s tick' : 'Smooth';
        this.app.showToast(`Hand sweep: ${msg}`, 'timer');
      }
    }

    syncUI() {
      if (this.pitchBlackToggle) this.pitchBlackToggle.checked = Boolean(this.prefs.pitchBlack);
      if (this.pitchBlackMasterCard) this.pitchBlackMasterCard.classList.toggle('active', Boolean(this.prefs.pitchBlack));
      if (this.timeFormatSelect) this.timeFormatSelect.value = this.prefs.timeFormat || '12h';
      if (this.scrollStepSelect) this.scrollStepSelect.value = String(this.prefs.scrollStep || 5);

      if (this.timeFormat12hBtn) this.timeFormat12hBtn.classList.toggle('active', this.prefs.timeFormat !== '24h');
      if (this.timeFormat24hBtn) this.timeFormat24hBtn.classList.toggle('active', this.prefs.timeFormat === '24h');

      if (this.masterSoundToggle) this.masterSoundToggle.checked = this.prefs.masterSound;
      if (this.masterVolumeSlider) {
        this.masterVolumeSlider.value = this.prefs.masterVolume;
        this.masterVolumeSlider.disabled = !this.prefs.masterSound;
        if (this.volumeValLabel) this.volumeValLabel.textContent = `${this.prefs.masterVolume}%`;
      }
      if (this.ratchetToggle) this.ratchetToggle.checked = this.prefs.ratchetSound;
      if (this.chimeToggle) this.chimeToggle.checked = this.prefs.chimeSound;
      if (this.soundscapeSelect) this.soundscapeSelect.value = this.prefs.soundscapeMode || 'off';

      if (this.customColorPicker) this.customColorPicker.value = this.prefs.customColor || '#38bdf8';
      if (this.customHexInput) this.customHexInput.value = this.prefs.customColor || '#38bdf8';
      if (this.customDotIndicator) this.customDotIndicator.style.background = this.prefs.customColor || '#38bdf8';
      if (this.customSwatchPreview) this.customSwatchPreview.style.borderColor = this.prefs.customColor || '#38bdf8';

      if (this.skipBreaksEntirelyToggle) this.skipBreaksEntirelyToggle.checked = Boolean(this.prefs.skipBreaksEntirely);
      if (this.autostartToggle) this.autostartToggle.checked = Boolean(this.prefs.autostartBreaks);
      if (this.mechanicalTickingToggle) this.mechanicalTickingToggle.checked = this.prefs.mechanicalTicking !== false;
      if (this.needleSweepSelect) this.needleSweepSelect.value = this.prefs.needleSweep || 'smooth';

      const tickBtn = document.getElementById('clock-tick-toggle-btn');
      if (tickBtn) {
        const isTickActive = this.prefs.mechanicalTicking !== false;
        tickBtn.classList.toggle('active', isTickActive);
        tickBtn.setAttribute('aria-pressed', String(isTickActive));
      }

      const activeSoundMode = (this.prefs.soundscapeMode === 'rain' || this.prefs.soundscapeMode === 'gamma') ? this.prefs.soundscapeMode : 'off';
      document.querySelectorAll('.soundscape-chip').forEach(chip => {
        chip.classList.toggle('active', chip.getAttribute('data-soundscape') === activeSoundMode);
      });

      this.themeCards.forEach(card => {
        card.classList.toggle('active', card.dataset.theme === this.prefs.theme);
      });
      this.fontChips.forEach(chip => {
        chip.classList.toggle('active', chip.dataset.font === this.prefs.font);
      });
      this.needleCards.forEach(card => {
        card.classList.toggle('active', card.dataset.needle === this.prefs.needleStyle);
      });
    }

    bindEvents() {
      this.openBtn?.addEventListener('click', () => this.openModal());
      this.footerOpenBtn?.addEventListener('click', () => this.openModal());
      this.closeBtn?.addEventListener('click', () => this.closeModal());
      this.doneBtn?.addEventListener('click', () => this.closeModal());
      this.modal?.addEventListener('click', (e) => {
        if (e.target === this.modal) this.closeModal();
      });

      this.resetBtn?.addEventListener('click', () => this.resetToDefaults());

      this.pitchBlackToggle?.addEventListener('change', (e) => {
        this.applyPitchBlack(e.target.checked, true);
      });

      this.pitchBlackMasterCard?.addEventListener('click', (e) => {
        if (e.target.closest('.m3-switch') || e.target.tagName === 'INPUT') return;
        if (this.pitchBlackToggle) {
          this.pitchBlackToggle.checked = !this.pitchBlackToggle.checked;
          this.applyPitchBlack(this.pitchBlackToggle.checked, true);
        }
      });

      this.timeFormatSelect?.addEventListener('change', (e) => {
        this.setTimeFormat(e.target.value, true);
      });

      this.scrollStepSelect?.addEventListener('change', (e) => {
        this.setScrollStep(e.target.value, true);
      });

      this.themeCards.forEach(card => {
        card.addEventListener('click', (e) => {
          if (e.target.closest('#custom-theme-picker') || e.target.closest('#custom-theme-hex')) return;
          const theme = card.dataset.theme;
          if (theme) this.applyTheme(theme, true);
        });
      });

      this.customColorPicker?.addEventListener('input', (e) => {
        this.applyCustomColor(e.target.value, false);
        if (this.prefs.theme !== 'custom') this.applyTheme('custom', false);
      });

      this.customColorPicker?.addEventListener('change', (e) => {
        this.applyCustomColor(e.target.value, true);
        if (this.prefs.theme !== 'custom') this.applyTheme('custom', true);
      });

      this.customHexInput?.addEventListener('input', (e) => {
        let val = e.target.value.trim();
        if (!val.startsWith('#')) val = '#' + val;
        if (/^#[0-9a-fA-F]{6}$/.test(val)) {
          this.applyCustomColor(val, false);
          if (this.prefs.theme !== 'custom') this.applyTheme('custom', false);
        }
      });

      this.customHexInput?.addEventListener('change', (e) => {
        let val = e.target.value.trim();
        if (!val.startsWith('#')) val = '#' + val;
        if (/^#[0-9a-fA-F]{6}$/.test(val)) {
          this.applyCustomColor(val, true);
          if (this.prefs.theme !== 'custom') this.applyTheme('custom', true);
        } else {
          this.customHexInput.value = this.prefs.customColor || '#38bdf8';
        }
      });

      this.fontChips.forEach(chip => {
        chip.addEventListener('click', () => {
          const font = chip.dataset.font;
          if (font) this.applyFont(font, true);
        });
      });

      this.needleCards.forEach(card => {
        card.addEventListener('click', () => {
          const needle = card.dataset.needle;
          if (needle) this.applyNeedleStyle(needle, true);
        });
      });

      this.masterSoundToggle?.addEventListener('change', (e) => {
        this.prefs.masterSound = e.target.checked;
        this.applySoundPrefs(false);
        if (this.prefs.masterSound) this.app.sound.playClick();
      });

      this.masterVolumeSlider?.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        this.prefs.masterVolume = val;
        if (this.volumeValLabel) this.volumeValLabel.textContent = `${val}%`;
        this.applySoundPrefs(false);
        this.app.sound.setMasterVolume(val / 100);
      });

      this.masterVolumeSlider?.addEventListener('change', () => {
        this.app.sound.playClick();
      });

      this.ratchetToggle?.addEventListener('change', (e) => {
        this.prefs.ratchetSound = e.target.checked;
        this.applySoundPrefs(false);
        if (this.prefs.ratchetSound) this.app.sound.playRotaryClick();
      });

      this.chimeToggle?.addEventListener('change', (e) => {
        this.prefs.chimeSound = e.target.checked;
        this.applySoundPrefs(false);
        if (this.prefs.chimeSound) this.app.sound.playChime();
      });

      this.soundscapeSelect?.addEventListener('change', (e) => {
        const mode = e.target.value || 'off';
        this.prefs.soundscapeMode = mode;
        this.applySoundPrefs(false);
        this.app.sound.playClick();
        if (this.app.chronoClock && this.app.chronoClock.isRunning && this.app.chronoClock.sessionType === 'focus') {
          if (mode !== 'off') {
            this.app.sound.setSoundscape(mode);
          } else {
            this.app.sound.stopSoundscape();
          }
        } else if (mode !== 'off' && this.app.sound.enabled) {
          this.app.sound.previewSoundscape(mode);
        } else {
          this.app.sound.stopSoundscape();
        }
      });

      this.skipBreaksEntirelyToggle?.addEventListener('change', (e) => {
        this.prefs.skipBreaksEntirely = e.target.checked;
        this.savePrefs();
        this.app.sound.playClick();
        const msg = this.prefs.skipBreaksEntirely ? 'Breaks off, straight into the next block.' : 'Breaks back on.';
        this.app.showToast(msg, 'fast_forward');
      });

      this.autostartToggle?.addEventListener('change', (e) => {
        this.prefs.autostartBreaks = e.target.checked;
        this.savePrefs();
        this.app.sound.playClick();
      });

      this.mechanicalTickingToggle?.addEventListener('change', (e) => {
        this.prefs.mechanicalTicking = e.target.checked;
        this.applySoundPrefs(false);
        if (this.prefs.mechanicalTicking) {
          this.app.sound.playPocketTick();
        } else {
          this.app.sound.playClick();
        }
        const msg = this.prefs.mechanicalTicking ? 'Clock tick on' : 'Clock tick off';
        this.app.showToast(msg, 'volume_up');
      });

      this.needleSweepSelect?.addEventListener('change', (e) => {
        this.applyNeedleSweep(e.target.value, true);
      });
    }

    openModal() {
      this.app.sound.playClick();
      this.syncUI();
      this.modal?.classList.remove('hidden');
    }

    closeModal() {
      this.app.sound.playClick();
      this.modal?.classList.add('hidden');
    }

    toggleModal() {
      if (this.modal && !this.modal.classList.contains('hidden')) {
        this.closeModal();
      } else {
        this.openModal();
      }
    }

    resetToDefaults() {
      this.prefs = { ...this.defaults };
      if (this.app?.store) {
        this.app.store.hiddenDefaultCategories = [];
        this.app.store.saveHiddenDefaultCategories?.();
        this.app.populateAllCategorySelects?.();
      }
      document.body.style.removeProperty('--md-sys-color-primary');
      document.body.style.removeProperty('--md-sys-color-on-primary');
      document.body.style.removeProperty('--md-sys-color-primary-container');
      document.body.style.removeProperty('--md-sys-color-on-primary-container');
      document.body.style.removeProperty('--primary-rgb');
      document.body.style.removeProperty('--theme-accent-gradient');
      document.body.style.removeProperty('--theme-glow');
      this.applyAll();
      this.app?.syncSoundPopoverUI?.();
      this.savePrefs();
      this.app.sound.playChime();
      this.app.showToast('Settings reset to defaults', 'restart_alt');
    }
  }

  // --------------------------------------------------------------------------
  // 5. Account Mode, Guest Mode & Google Auth Cloud Backup Manager
  // --------------------------------------------------------------------------
  const AUTH_STATE_KEY = 'dodado_auth_state';
  const FIREBASE_CONFIG_KEY = 'dodado_firebase_config';

  const DEFAULT_FIREBASE_CONFIG = {
    apiKey: (typeof window !== 'undefined' && window.__ENV__?.VITE_FIREBASE_API_KEY) ||
            'AIzaSyAvYHkzulY_QE2rAg6p5i4SmOW8tHIVpS8',
    authDomain: (typeof window !== 'undefined' && window.__ENV__?.VITE_FIREBASE_AUTH_DOMAIN) ||
                'dodado-67804.firebaseapp.com',
    projectId: (typeof window !== 'undefined' && window.__ENV__?.VITE_FIREBASE_PROJECT_ID) ||
               'dodado-67804',
    storageBucket: (typeof window !== 'undefined' && window.__ENV__?.VITE_FIREBASE_STORAGE_BUCKET) ||
                   'dodado-67804.firebasestorage.app',
    messagingSenderId: (typeof window !== 'undefined' && window.__ENV__?.VITE_FIREBASE_MESSAGING_SENDER_ID) ||
                       '505160305560',
    appId: (typeof window !== 'undefined' && window.__ENV__?.VITE_FIREBASE_APP_ID) ||
            '1:505160305560:web:c55fb2b2129f6b862439ed',
    measurementId: (typeof window !== 'undefined' && window.__ENV__?.VITE_FIREBASE_MEASUREMENT_ID) ||
                   'G-TXY1B2GTHP'
  };

  class AuthManager {
    constructor(app) {
      this.app = app;
      this.mode = 'guest'; // 'guest' | 'account'
      this.currentUser = {
        uid: 'guest',
        displayName: 'Guest User',
        email: '',
        photoURL: null,
        isAnonymous: true,
        provider: 'local'
      };
      this.lastSyncedTimestamp = 0;
      this.syncStatus = 'local'; // 'local' | 'synced' | 'syncing'
      this.autoSyncTimer = null;
      this.firebaseApp = null;
      this.firestore = null;
      this.authService = null;
      this.pendingMergeCallback = null;
      this.firestoreUnsubscribe = null;
      this.isApplyingRemoteSnapshot = false;

      this.cacheDOM();
      this.loadAuthState();
      this.initFirebase();
      this.bindEvents();
      this.updateUI();

      window.onGoogleLibraryLoad = () => {
        this.initGoogleIdentityServices();
      };
      this.initGoogleIdentityServices();
    }

    cacheDOM() {
      this.dom = {
        authStatusBtn: document.getElementById('auth-status-btn'),
        authPillAvatar: document.getElementById('auth-pill-avatar'),
        authPillBadge: document.getElementById('auth-pill-badge'),
        authPillName: document.getElementById('auth-pill-name'),
        authSyncIndicator: document.getElementById('auth-sync-indicator'),
        authSyncDot: document.getElementById('auth-sync-dot'),
        authSyncText: document.getElementById('auth-sync-text'),

        // Account Modal
        accountModal: document.getElementById('account-modal'),
        closeAccountModalBtn: document.getElementById('close-account-modal-btn'),
        closeAccountDoneBtn: document.getElementById('close-account-done-btn'),
        accountDisplayName: document.getElementById('account-display-name'),
        accountTierBadge: document.getElementById('account-tier-badge'),
        accountEmail: document.getElementById('account-email'),
        accountAvatarCircle: document.getElementById('account-avatar-circle'),
        accountAvatarImg: document.getElementById('account-avatar-img'),

        guestAuthSection: document.getElementById('guest-auth-section'),
        userAuthSection: document.getElementById('user-auth-section'),
        googleSignInBtn: document.getElementById('google-signin-btn'),
        manualSyncBtn: document.getElementById('manual-sync-btn'),
        cloudRestoreBtn: document.getElementById('cloud-restore-btn'),
        signOutBtn: document.getElementById('sign-out-btn'),

        syncHealthTag: document.getElementById('sync-health-tag'),
        syncHealthText: document.getElementById('sync-health-text'),
        syncLastTime: document.getElementById('sync-last-time'),
        syncStatTasks: document.getElementById('sync-stat-tasks'),
        syncStatCategories: document.getElementById('sync-stat-categories'),
        syncStatMinutes: document.getElementById('sync-stat-minutes'),

        accountExportDataBtn: document.getElementById('account-export-data-btn'),
        accountExportMdBtn: document.getElementById('account-export-md-btn'),
        accountExportCsvBtn: document.getElementById('account-export-csv-btn'),
        accountImportDataBtn: document.getElementById('account-import-data-btn'),
        accountImportFileInput: document.getElementById('account-import-file-input'),

        // Authenticated Data Vault Buttons
        accountExportDataBtnAuth: document.getElementById('account-export-data-btn-auth'),
        accountExportMdBtnAuth: document.getElementById('account-export-md-btn-auth'),
        accountExportCsvBtnAuth: document.getElementById('account-export-csv-btn-auth'),
        accountImportDataBtnAuth: document.getElementById('account-import-data-btn-auth'),

        // In-App Auth Dialog
        authModal: document.getElementById('auth-modal'),
        closeAuthModalBtn: document.getElementById('close-auth-modal-btn'),
        cancelAuthBtn: document.getElementById('cancel-auth-btn'),
        confirmGoogleAuthBtn: document.getElementById('confirm-google-auth-btn'),

        // Merge Dialog
        mergeAccountModal: document.getElementById('merge-account-modal'),
        closeMergeModalBtn: document.getElementById('close-merge-modal-btn'),
        mergeModalMsg: document.getElementById('merge-modal-msg'),
        mergeKeepCloudBtn: document.getElementById('merge-keep-cloud-btn'),
        mergeConfirmBtn: document.getElementById('merge-confirm-btn')
      };
    }

    loadAuthState() {
      try {
        const raw = localStorage.getItem(AUTH_STATE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.mode === 'account' && parsed.user) {
            this.mode = 'account';
            this.currentUser = parsed.user;
            this.lastSyncedTimestamp = parsed.lastSynced || 0;
            this.syncStatus = 'offline';
          }
        }
      } catch (e) {
        console.warn('Auth state read error', e);
      }
    }

    saveAuthState() {
      try {
        const payload = {
          mode: this.mode,
          user: this.currentUser,
          lastSynced: this.lastSyncedTimestamp
        };
        localStorage.setItem(AUTH_STATE_KEY, JSON.stringify(payload));
      } catch (e) {
        console.warn('Auth state save error', e);
      }
    }

    getGoogleClientId() {
      const custom = localStorage.getItem('dodado_google_client_id');
      if (custom && custom.trim()) return custom.trim();
      return (this.dom.cfgGoogleClientId?.value || '').trim();
    }

    initGoogleIdentityServices() {
      try {
        const clientId = this.getGoogleClientId();
        if (this.dom.cfgGoogleClientId && clientId) {
          this.dom.cfgGoogleClientId.value = clientId;
        }

        if (window.google?.accounts?.id && clientId && this.dom.googleGisContainer) {
          google.accounts.id.initialize({
            client_id: clientId,
            callback: (response) => this.handleGoogleCredentialResponse(response)
          });
          this.dom.googleGisContainer.innerHTML = '';
          google.accounts.id.renderButton(this.dom.googleGisContainer, {
            theme: 'outline',
            size: 'large',
            type: 'standard',
            shape: 'pill',
            width: 280,
            logo_alignment: 'left'
          });
          if (this.dom.googleSignInBtn) {
            this.dom.googleSignInBtn.style.display = 'none';
          }
        }
      } catch (e) {
        console.warn('GIS init error', e);
      }
    }

    handleGoogleCredentialResponse(response) {
      try {
        if (!response || !response.credential) return;
        const base64Url = response.credential.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
        const payload = JSON.parse(jsonPayload);

        const user = {
          uid: 'goog_' + payload.sub,
          sub: payload.sub,
          displayName: payload.name || 'Google User',
          email: payload.email || '',
          photoURL: payload.picture || null,
          isAnonymous: false,
          provider: 'google.com'
        };

        this.handleSignInProcess(user);
      } catch (e) {
        console.error('Credential parse error', e);
        this.app.showToast('Failed to parse Google credentials', 'error');
      }
    }

    initFirebase() {
      try {
        if (window.firebase) {
          if (!firebase.apps || !firebase.apps.length) {
            this.firebaseApp = firebase.initializeApp(DEFAULT_FIREBASE_CONFIG);
          } else {
            this.firebaseApp = firebase.app();
          }
          this.authService = firebase.auth();
          this.firestore = firebase.firestore();

          this.authService.onAuthStateChanged((fbUser) => {
            if (fbUser) {
              if (this.currentUser && this.currentUser.uid === fbUser.uid && this.mode === 'account') {
                return;
              }
              this.handleSignInProcess({
                uid: fbUser.uid,
                displayName: fbUser.displayName || 'Google User',
                email: fbUser.email || '',
                photoURL: fbUser.photoURL || null,
                isAnonymous: false,
                provider: 'google.com'
              });
            }
          });
        }
      } catch (e) {
        console.warn('Firebase init error', e);
      }
    }

    initFirebaseIfConfigured() {
      this.initFirebase();
    }

    bindEvents() {
      this.dom.authStatusBtn?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.openAccountModal();
      });

      this.dom.closeAccountModalBtn?.addEventListener('click', () => {
        this.closeAccountModal();
      });

      this.dom.closeAccountDoneBtn?.addEventListener('click', () => {
        this.closeAccountModal();
      });

      this.dom.accountModal?.addEventListener('click', (e) => {
        if (e.target === this.dom.accountModal) {
          this.closeAccountModal();
        }
      });

      this.dom.googleSignInBtn?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.triggerGoogleSignInFlow();
      });

      this.dom.closeAuthModalBtn?.addEventListener('click', () => {
        this.closeInAppAuthModal();
      });

      this.dom.cancelAuthBtn?.addEventListener('click', () => {
        this.closeInAppAuthModal();
      });

      this.dom.authModal?.addEventListener('click', (e) => {
        if (e.target === this.dom.authModal) {
          this.closeInAppAuthModal();
        }
      });

      this.dom.confirmGoogleAuthBtn?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.triggerGoogleSignInFlow();
      });

      this.dom.manualSyncBtn?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.syncToCloud(true);
      });

      this.dom.cloudRestoreBtn?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.restoreFromCloud(true);
      });

      this.dom.signOutBtn?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.signOut();
      });

      this.dom.accountExportDataBtn?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.exportData();
      });

      this.dom.accountExportMdBtn?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.exportMarkdown();
      });

      this.dom.accountExportCsvBtn?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.exportCSV();
      });

      this.dom.accountExportDataBtnAuth?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.exportData();
      });

      this.dom.accountExportMdBtnAuth?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.exportMarkdown();
      });

      this.dom.accountExportCsvBtnAuth?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.exportCSV();
      });

      this.dom.accountImportDataBtnAuth?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.dom.accountImportFileInput?.click();
      });

      this.dom.accountImportDataBtn?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.dom.accountImportFileInput?.click();
      });

      this.dom.accountImportFileInput?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (file) {
          this.importData(file);
          e.target.value = '';
        }
      });

      this.dom.mergeConfirmBtn?.addEventListener('click', () => {
        if (this.pendingMergeCallback) {
          this.pendingMergeCallback(true);
          this.pendingMergeCallback = null;
        }
        this.dom.mergeAccountModal?.classList.add('hidden');
      });

      this.dom.mergeKeepCloudBtn?.addEventListener('click', () => {
        if (this.pendingMergeCallback) {
          this.pendingMergeCallback(false);
          this.pendingMergeCallback = null;
        }
        this.dom.mergeAccountModal?.classList.add('hidden');
      });

      this.dom.closeMergeModalBtn?.addEventListener('click', () => {
        this.pendingMergeCallback = null;
        this.dom.mergeAccountModal?.classList.add('hidden');
      });

      this.dom.mergeAccountModal?.addEventListener('click', (e) => {
        if (e.target === this.dom.mergeAccountModal) {
          this.pendingMergeCallback = null;
          this.dom.mergeAccountModal?.classList.add('hidden');
        }
      });
    }

    openAccountModal() {
      this.initGoogleIdentityServices();
      this.updateUI();
      this.dom.accountModal?.classList.remove('hidden');
    }

    closeAccountModal() {
      this.dom.accountModal?.classList.add('hidden');
    }

    openInAppAuthModal() {
      this.dom.authModal?.classList.remove('hidden');
    }

    closeInAppAuthModal() {
      this.dom.authModal?.classList.add('hidden');
    }

    triggerGoogleSignInFlow() {
      if (!navigator.onLine) {
        this.app.showToast('Connect to the internet to sign in. Your tasks stay on this device.', 'info');
        return;
      }
      if (window.location.protocol === 'file:') {
        this.app.showToast('Google Sign-In requires http://localhost:5500 (file:// is not supported by Google Auth).', 'warning');
        return;
      }
      if (window.location.hostname === '127.0.0.1') {
        const port = window.location.port ? `:${window.location.port}` : '';
        this.app.showToast(`Firebase requires "localhost" instead of "127.0.0.1". Please open http://localhost${port}`, 'warning');
        return;
      }
      if (this.authService) {
        const provider = new firebase.auth.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        this.setSyncStatus('syncing');
        this.authService.signInWithPopup(provider)
          .then((result) => {
            const user = {
              uid: result.user.uid,
              displayName: result.user.displayName || 'Google User',
              email: result.user.email || '',
              photoURL: result.user.photoURL || null,
              isAnonymous: false,
              provider: 'google.com'
            };
            this.handleSignInProcess(user);
          })
          .catch((err) => {
            console.warn('Google Auth popup error', err);
            this.setSyncStatus(this.mode === 'account' ? 'offline' : 'local');
            if (err.code !== 'auth/popup-closed-by-user') {
              const messages = {
                'auth/unauthorized-domain': `Domain "${window.location.hostname}" is not authorized in Firebase Console (Authentication > Settings > Authorized domains).`,
                'auth/operation-not-supported-in-this-environment': 'Sign-in popup is not supported in this environment (file:// protocol). Use a local server at http://localhost:5500.',
                'auth/popup-blocked': 'Allow pop-ups for Dodado, then try signing in again.',
                'auth/network-request-failed': 'Could not reach Google. Check your connection and try again.'
              };
              this.app.showToast(messages[err.code] || `Sign-in error: ${err.message || err.code}`, 'warning');
            }
          });
        return;
      }

      // GIS token client fallback
      const clientId = this.getGoogleClientId();
      if (window.google?.accounts?.oauth2 && clientId) {
        try {
          const tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: 'openid email profile https://www.googleapis.com/auth/drive.appdata',
            callback: async (tokenResponse) => {
              if (tokenResponse && tokenResponse.access_token) {
                const expiresIn = parseInt(tokenResponse.expires_in, 10) || 3599;
                this.tokenExpiresAt = Date.now() + expiresIn * 1000;
                await this.handleGoogleOAuthSuccess(tokenResponse.access_token);
              } else if (tokenResponse && tokenResponse.error) {
                this.app.showToast('Google Sign-In was cancelled', 'warning');
              }
            }
          });
          tokenClient.requestAccessToken({ prompt: 'select_account' });
          return;
        } catch (e) {
          console.warn('Google OAuth token request error', e);
        }
      }

      this.app.showToast('Authentication service is initializing. Please try again.', 'info');
    }

    async handleGoogleOAuthSuccess(accessToken) {
      this.googleAccessToken = accessToken;
      try {
        this.setSyncStatus('syncing');
        const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        if (!res.ok) throw new Error('Could not fetch Google profile');
        const profile = await res.json();

        const user = {
          uid: 'goog_' + profile.sub,
          sub: profile.sub,
          displayName: profile.name || 'Google User',
          email: profile.email || '',
          photoURL: profile.picture || null,
          isAnonymous: false,
          provider: 'google.com'
        };

        this.closeInAppAuthModal();
        this.handleSignInProcess(user);
        await this.syncToGoogleDrive(false);
      } catch (err) {
        console.error('Google profile error', err);
        this.app.showToast('Google authentication error: ' + err.message, 'error');
      }
    }

    isTokenExpired() {
      if (!this.googleAccessToken) return true;
      if (this.tokenExpiresAt && Date.now() > this.tokenExpiresAt - 30000) {
        return true;
      }
      return false;
    }

    async syncToGoogleDrive(showToast = false) {
      if (!this.googleAccessToken || this.mode !== 'account') return;
      if (this.isTokenExpired()) {
        this.googleAccessToken = null;
        this.setSyncStatus('offline');
        this.app.showToast('Google session expired. Tap Sign In to reconnect.', 'warning');
        return;
      }
      try {
        this.setSyncStatus('syncing');

        // Zero-Backend Drive Backup: hidden appDataFolder & tasks_backup.json
        const searchUrl = "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name%3D'tasks_backup.json'+and+trashed%3Dfalse&fields=files(id,name,modifiedTime)";
        const searchRes = await fetch(searchUrl, {
          headers: { Authorization: `Bearer ${this.googleAccessToken}` }
        });

        if (searchRes.status === 401) {
          this.googleAccessToken = null;
          this.setSyncStatus('offline');
          this.app.showToast('Google session expired. Please sign in again.', 'warning');
          return;
        }

        const searchData = await searchRes.json();
        const existingFile = searchData.files && searchData.files[0];

        // Two-way sync: fetch existing cloud tasks and merge (Last-Write-Wins) before uploading
        if (existingFile && existingFile.id) {
          try {
            const getRes = await fetch(
              `https://www.googleapis.com/drive/v3/files/${existingFile.id}?alt=media`,
              { headers: { Authorization: `Bearer ${this.googleAccessToken}` } }
            );
            if (getRes.ok) {
              const cloudPayload = await getRes.json();
              if (cloudPayload && (Array.isArray(cloudPayload.tasks) || cloudPayload.data?.tasks)) {
                this.mergePayloadLWW(cloudPayload);
              }
            }
          } catch (fetchErr) {
            console.warn('Could not read cloud backup for two-way merge', fetchErr);
          }
        }

        const payload = {
          version: 2,
          app: 'Dodado',
          updatedAt: new Date().toISOString(),
          user: {
            sub: this.currentUser.sub || this.currentUser.uid,
            name: this.currentUser.displayName,
            email: this.currentUser.email
          },
          tasks: this.app.store?.tasks || [],
          tombstones: this.app.store?.tombstones || {},
          customCategories: this.app.store?.customCategories || [],
          dailyStats: {
            minutes: this.app.chronoClock?.dailyFocusMinutes || 0,
            sessions: this.app.chronoClock?.dailySessionsCount || 0
          },
          preferences: this.app.customizer?.prefs || {}
        };

        if (existingFile && existingFile.id) {
          const patchRes = await fetch(
            `https://www.googleapis.com/upload/drive/v3/files/${existingFile.id}?uploadType=media`,
            {
              method: 'PATCH',
              headers: {
                Authorization: `Bearer ${this.googleAccessToken}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify(payload, null, 2)
            }
          );
          if (patchRes.status === 401) {
            this.googleAccessToken = null;
            this.setSyncStatus('offline');
            this.app.showToast('Google session expired. Tap Sign In to reconnect.', 'warning');
            return;
          }
        } else {
          const metadata = {
            name: 'tasks_backup.json',
            parents: ['appDataFolder'],
            mimeType: 'application/json'
          };
          const boundary = '-------dodadoboundary' + Math.random().toString(36).substring(2);
          const delimiter = '\r\n--' + boundary + '\r\n';
          const closeDelim = '\r\n--' + boundary + '--';

          const multipartBody =
            delimiter +
            'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
            JSON.stringify(metadata) +
            delimiter +
            'Content-Type: application/json\r\n\r\n' +
            JSON.stringify(payload, null, 2) +
            closeDelim;

          const postRes = await fetch(
            'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${this.googleAccessToken}`,
                'Content-Type': `multipart/related; boundary=${boundary}`
              },
              body: multipartBody
            }
          );
          if (postRes.status === 401) {
            this.googleAccessToken = null;
            this.setSyncStatus('offline');
            this.app.showToast('Google session expired. Tap Sign In to reconnect.', 'warning');
            return;
          }
        }
        this.onSyncSuccess(showToast);
      } catch (err) {
        console.warn('Google Drive sync error', err);
        this.setSyncStatus('offline');
      }
    }

    mergePayloadLWW(cloudPayload) {
      if (!cloudPayload) return;
      const remoteTombstones = cloudPayload.tombstones || cloudPayload.data?.tombstones;
      if (remoteTombstones) {
        this.app.store.mergeTombstones(remoteTombstones);
      }
      const rawCloudTasks = cloudPayload.tasks || cloudPayload.data?.tasks;
      if (!Array.isArray(rawCloudTasks)) return;

      const currentTasks = this.app.store?.tasks || [];
      const taskMap = new Map();

      // Seed with non-tombstoned cloud tasks
      rawCloudTasks.forEach(ct => {
        const norm = this.app.store.normalizeTask(ct);
        if (!norm || this.app.store.isDeletedByTombstone(norm)) return;
        taskMap.set(norm.id, norm);
      });

      // Compare non-tombstoned local tasks using updatedAt (Last-Write-Wins)
      currentTasks.forEach(lt => {
        const normLocal = this.app.store.normalizeTask(lt);
        if (!normLocal || this.app.store.isDeletedByTombstone(normLocal)) return;
        if (taskMap.has(normLocal.id)) {
          const cloudTask = taskMap.get(normLocal.id);
          const cloudTime = cloudTask.updatedAt || cloudTask.createdAt || 0;
          const localTime = normLocal.updatedAt || normLocal.createdAt || 0;
          if (localTime >= cloudTime) {
            taskMap.set(normLocal.id, normLocal);
          }
        } else {
          taskMap.set(normLocal.id, normLocal);
        }
      });

      this.app.store.tasks = Array.from(taskMap.values());
      this.app.store.saveTasks();

      // Merge custom categories
      const rawCloudCats = cloudPayload.customCategories || cloudPayload.data?.customCategories;
      if (Array.isArray(rawCloudCats)) {
        const currentCats = this.app.store.customCategories || [];
        const catMap = new Map();
        rawCloudCats.forEach(c => { if (c && c.id) catMap.set(c.id, c); });
        currentCats.forEach(c => { if (c && c.id) catMap.set(c.id, c); });
        this.app.store.customCategories = Array.from(catMap.values());
        this.app.store.saveCustomCategories();
        this.app.populateAllCategorySelects?.();
      }

      this.app.render();
    }

    async restoreFromCloud(showToast = true) {
      if (this.mode !== 'account') {
        this.app.showToast('Please sign in with Google to restore from cloud', 'info');
        return;
      }
      this.setSyncStatus('syncing');
      this.app.setTasksLoading?.(true);
      this.app.hideSyncErrorBanner?.();

      // 1. Primary: Restore from Cloud Firestore
      if (this.firestore && this.currentUser && this.currentUser.uid) {
        try {
          const uid = this.currentUser.uid;
          const [tasksSnap, userDocSnap] = await Promise.all([
            this.firestore.collection('users').doc(uid).collection('tasks').get(),
            this.firestore.collection('users').doc(uid).get().catch(() => null)
          ]);

          const cloudTasks = [];
          if (tasksSnap && typeof tasksSnap.forEach === 'function') {
            tasksSnap.forEach(doc => {
              const data = doc.data();
              if (data && data.id) {
                cloudTasks.push(this.app.store.normalizeTask(data));
              }
            });
          }

          const userData = userDocSnap && userDocSnap.exists ? userDocSnap.data() : null;
          const userPayload = userData?.data || userData;

          if (cloudTasks.length > 0 || userPayload) {
            if (userPayload?.tombstones) {
              this.app.store.mergeTombstones(userPayload.tombstones);
            }
            if (cloudTasks.length > 0) {
              const mergedMap = new Map();
              (this.app.store.tasks || []).forEach(localT => {
                if (!this.app.store.isDeletedByTombstone(localT)) mergedMap.set(localT.id, localT);
              });
              cloudTasks.forEach(cloudT => {
                if (this.app.store.isDeletedByTombstone(cloudT)) return;
                const localT = mergedMap.get(cloudT.id);
                const cloudTime = cloudT.updatedAt || cloudT.createdAt || 0;
                const localTime = localT ? (localT.updatedAt || localT.createdAt || 0) : 0;
                if (!localT || cloudTime >= localTime) {
                  mergedMap.set(cloudT.id, cloudT);
                }
              });
              this.app.store.tasks = Array.from(mergedMap.values());
              this.app.store.saveTasks();
            }
            if (userPayload) {
              const rawCats = userPayload.customCategories;
              if (Array.isArray(rawCats)) {
                this.app.store.customCategories = rawCats;
                this.app.store.saveCustomCategories();
                this.app.populateAllCategorySelects?.();
              }
              const stats = userPayload.dailyStats;
              if (stats && typeof stats.minutes === 'number') {
                this.app.chronoClock.dailyFocusMinutes = stats.minutes;
                this.app.chronoClock.dailySessionsCount = stats.sessions || 0;
                this.app.chronoClock.saveDailyStats();
                this.app.chronoClock.updateDailyStatsUI();
              }
              const prefs = userPayload.preferences;
              if (prefs && typeof prefs === 'object') {
                this.app.customizer.prefs = { ...this.app.customizer.prefs, ...prefs };
                this.app.customizer.applyAll();
                this.app.customizer.savePrefs();
              }
            }
            this.app.render();
            this.lastSyncedTimestamp = Date.now();
            this.setSyncStatus('synced');
            this.saveAuthState();
            this.updateSyncStatsUI();
            this.app.sound.playChime();
            this.app.setTasksLoading?.(false);
            if (showToast) {
              this.app.showToast(`Merged ${cloudTasks.length} task(s) from Cloud Firestore`, 'cloud_done');
            }
            return;
          }
        } catch (fsErr) {
          console.warn('Firestore restore query failed, trying Drive/local fallback', fsErr);
        }
      }

      // 2. Secondary: Restore from Google Drive appDataFolder
      if (this.googleAccessToken) {
        if (this.isTokenExpired()) {
          this.googleAccessToken = null;
          this.setSyncStatus('offline');
          this.app.showToast('Google session expired. Tap Sign In to reconnect.', 'warning');
          return;
        }
        try {
          const searchRes = await fetch(
            "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name%3D'tasks_backup.json'+and+trashed%3Dfalse&fields=files(id,name,modifiedTime)",
            { headers: { Authorization: `Bearer ${this.googleAccessToken}` } }
          );
          if (searchRes.status === 401) {
            this.googleAccessToken = null;
            this.setSyncStatus('offline');
            this.app.showToast('Google session expired. Tap Sign In to reconnect.', 'warning');
            return;
          }
          const searchData = await searchRes.json();
          const existingFile = searchData.files && searchData.files[0];

          if (existingFile && existingFile.id) {
            const getRes = await fetch(
              `https://www.googleapis.com/drive/v3/files/${existingFile.id}?alt=media`,
              { headers: { Authorization: `Bearer ${this.googleAccessToken}` } }
            );
            if (getRes.ok) {
              const cloudPayload = await getRes.json();
              this.applyFullCloudPayload(cloudPayload);
              this.lastSyncedTimestamp = Date.now();
              this.setSyncStatus('synced');
              this.saveAuthState();
              this.updateSyncStatsUI();
              this.app.sound.playChime();
              if (showToast) {
                this.app.showToast('All progress safely restored from Google Drive', 'cloud_done');
              }
              return;
            }
          } else {
            this.setSyncStatus('synced');
            this.app.showToast('No existing cloud backup found in Google Drive yet', 'info');
            return;
          }
        } catch (err) {
          console.warn('Google Drive restore error', err);
        }
      }

      // 2. Fallback to local account vault
      const accountBackupRaw = localStorage.getItem('dodado_account_backup_' + this.currentUser.uid);
      if (accountBackupRaw) {
        this.restoreCloudBackup(this.currentUser, accountBackupRaw);
        this.setSyncStatus('synced');
        if (showToast) {
          this.app.showToast('Restored progress from local account vault', 'cloud_done');
        }
      } else {
        this.setSyncStatus('offline');
        this.app.showToast('No cloud backup found to restore', 'info');
      }
      this.app.setTasksLoading?.(false);
    }

    applyFullCloudPayload(payload) {
      if (!payload) return;
      payload = stripUnsafeKeys(payload);
      const rawTasks = payload.tasks || payload.data?.tasks;
      if (Array.isArray(rawTasks)) {
        this.app.store.tasks = rawTasks.map(t => this.app.store.normalizeTask(t));
        this.app.store.saveTasks();
      }
      const rawCats = payload.customCategories || payload.data?.customCategories;
      if (Array.isArray(rawCats)) {
        this.app.store.customCategories = rawCats;
        this.app.store.saveCustomCategories();
        this.app.populateAllCategorySelects?.();
      }
      const stats = payload.dailyStats || payload.data?.dailyStats;
      if (stats && typeof stats.minutes === 'number') {
        this.app.chronoClock.dailyFocusMinutes = stats.minutes;
        this.app.chronoClock.dailySessionsCount = stats.sessions || 0;
        this.app.chronoClock.saveDailyStats();
        this.app.chronoClock.updateDailyStatsUI();
      }
      const prefs = payload.preferences || payload.data?.preferences;
      if (prefs && typeof prefs === 'object') {
        this.app.customizer.prefs = { ...this.app.customizer.prefs, ...prefs };
        this.app.customizer.applyAll();
        this.app.customizer.savePrefs();
      }
      this.app.render();
    }

    handleSignInProcess(newUser) {
      const currentTasks = this.app.store?.tasks || [];
      const hasGuestTasks = currentTasks.length > 0;
      const accountBackupRaw = localStorage.getItem('dodado_account_backup_' + newUser.uid);

      if (hasGuestTasks && accountBackupRaw) {
        this.pendingMergeCallback = (shouldMerge) => {
          if (shouldMerge) {
            this.mergeGuestAndCloud(newUser, accountBackupRaw);
          } else {
            this.restoreCloudBackup(newUser, accountBackupRaw);
          }
          this.completeSignIn(newUser);
        };
        this.dom.mergeAccountModal?.classList.remove('hidden');
      } else {
        this.completeSignIn(newUser);
      }
    }

    mergeGuestAndCloud(newUser, accountBackupRaw) {
      try {
        const parsed = JSON.parse(accountBackupRaw);
        this.mergePayloadLWW(parsed);
      } catch (e) {
        console.warn('Merge failed', e);
      }
    }

    restoreCloudBackup(newUser, accountBackupRaw) {
      try {
        const parsed = JSON.parse(accountBackupRaw);
        this.applyFullCloudPayload(parsed);
      } catch (e) {
        console.warn('Restore failed', e);
      }
    }

    completeSignIn(user) {
      this.mode = 'account';
      this.currentUser = user;
      this.syncStatus = 'syncing';
      this.saveAuthState();

      this.closeAccountModal();
      this.closeInAppAuthModal();

      this.syncInitialOnSignIn(user.uid);
      if (!this.firestore) this.syncToCloud(false);
      this.updateUI();

      this.app.sound.playChime();
      this.app.showToast(`Signed in as ${user.displayName}`, 'person');
    }

    async syncInitialOnSignIn(uid) {
      if (!this.firestore) return;
      try {
        this.setSyncStatus('syncing');
        const [snapshot, userDocSnap] = await Promise.all([
          this.firestore.collection('users').doc(uid).collection('tasks').get(),
          this.firestore.collection('users').doc(uid).get().catch(() => null)
        ]);
        const userMeta = userDocSnap && userDocSnap.exists ? (userDocSnap.data()?.data || userDocSnap.data()) : null;
        if (userMeta?.tombstones) {
          this.app.store.mergeTombstones(userMeta.tombstones);
        }

        const cloudTasksMap = new Map();
        const operations = [];
        snapshot.forEach(doc => {
          const data = doc.data();
          if (data && data.id) {
            const normCloud = this.app.store.normalizeTask(data);
            if (!normCloud) return;
            if (this.app.store.isDeletedByTombstone(normCloud)) {
              const docRef = this.firestore.collection('users').doc(uid).collection('tasks').doc(normCloud.id);
              operations.push({ ref: docRef, remove: true });
            } else {
              cloudTasksMap.set(normCloud.id, normCloud);
            }
          }
        });

        const localTasks = this.app.store?.tasks || [];
        const mergedTasksMap = new Map(cloudTasksMap);

        localTasks.forEach(localTask => {
          const normLocal = this.app.store.normalizeTask(localTask);
          if (!normLocal || this.app.store.isDeletedByTombstone(normLocal)) return;
          if (cloudTasksMap.has(normLocal.id)) {
            const cloudTask = cloudTasksMap.get(normLocal.id);
            const cloudTime = cloudTask.updatedAt || cloudTask.createdAt || 0;
            const localTime = normLocal.updatedAt || normLocal.createdAt || 0;
            if (localTime >= cloudTime) {
              mergedTasksMap.set(normLocal.id, normLocal);
              const docRef = this.firestore.collection('users').doc(uid).collection('tasks').doc(normLocal.id);
              operations.push({ ref: docRef, data: normLocal, merge: true });
            }
          } else {
            mergedTasksMap.set(normLocal.id, normLocal);
            const docRef = this.firestore.collection('users').doc(uid).collection('tasks').doc(normLocal.id);
            operations.push({ ref: docRef, data: normLocal, merge: false });
          }
        });

        // Batch chunking (safe 400 operations per batch against Firestore limit of 500)
        const BATCH_SIZE = 400;
        for (let i = 0; i < operations.length; i += BATCH_SIZE) {
          const batch = this.firestore.batch();
          const chunk = operations.slice(i, i + BATCH_SIZE);
          chunk.forEach(op => {
            if (op.remove) {
              batch.delete(op.ref);
            } else if (op.merge) {
              batch.set(op.ref, op.data, { merge: true });
            } else {
              batch.set(op.ref, op.data);
            }
          });
          await batch.commit();
        }

        this.app.store.tasks = Array.from(mergedTasksMap.values());
        this.app.store.saveTasks();
        this.app.render();

        this.subscribeToFirestore(uid);
        this.onSyncSuccess(false);
      } catch (err) {
        console.warn('Firestore initial sync error', err);
        this.setSyncStatus('offline');
      }
    }

    subscribeToFirestore(uid) {
      if (this.firestoreUnsubscribe) {
        this.firestoreUnsubscribe();
        this.firestoreUnsubscribe = null;
      }
      if (this.firestoreUserUnsubscribe) {
        this.firestoreUserUnsubscribe();
        this.firestoreUserUnsubscribe = null;
      }
      if (!this.firestore) return;

      this.isApplyingRemoteSnapshot = false;
      this.firestoreUnsubscribe = this.firestore.collection('users').doc(uid).collection('tasks')
        .onSnapshot({ includeMetadataChanges: true }, (snapshot) => {
          const tasksMap = new Map();
          (this.app.store?.tasks || []).forEach(t => tasksMap.set(t.id, t));

          let hasChanges = false;
          snapshot.docChanges().forEach((change) => {
            const taskData = change.doc.data();
            if (change.type === 'added' || change.type === 'modified') {
              const existing = tasksMap.get(taskData.id);
              const remoteTime = taskData.updatedAt || taskData.createdAt || 0;
              const localTime = existing ? (existing.updatedAt || existing.createdAt || 0) : 0;
              if (!existing || remoteTime >= localTime) {
                tasksMap.set(taskData.id, this.app.store.normalizeTask(taskData));
                hasChanges = true;
              }
            } else if (change.type === 'removed') {
              if (tasksMap.has(change.doc.id)) {
                tasksMap.delete(change.doc.id);
                hasChanges = true;
              }
            }
          });

          if (hasChanges) {
            this.isApplyingRemoteSnapshot = true;
            this.app.store.tasks = Array.from(tasksMap.values());
            this.app.store.saveTasks();
            this.app.render();
            this.isApplyingRemoteSnapshot = false;
            this.updateSyncStatsUI();

            // Pulse highlight remote changes
            const changedDocIds = snapshot.docChanges().map(c => c.doc?.id).filter(Boolean);
            setTimeout(() => {
              changedDocIds.forEach(id => {
                const safeDomId = CSS.escape(String(id));
                const card = document.querySelector(`.task-card[data-task-id="${safeDomId}"]`) ||
                             document.querySelector(`.m3-task-card[data-task-id="${safeDomId}"]`);
                if (card) {
                  card.classList.add('remote-sync-highlight');
                  setTimeout(() => card.classList.remove('remote-sync-highlight'), 1500);
                }
              });
            }, 60);
          }
          this.setSyncStatus(snapshot.metadata?.fromCache ? 'offline'
            : snapshot.metadata?.hasPendingWrites ? 'syncing' : 'synced');
        }, (error) => {
          console.warn('Firestore onSnapshot listener error', error);
          this.setSyncStatus('offline');
          this.app.showSyncErrorBanner?.('Real-time sync paused. Your changes are saved locally.');
        });

      // Real-time listener on users/{uid} metadata doc (customCategories, dailyStats, preferences, tombstones)
      this.firestoreUserUnsubscribe = this.firestore.collection('users').doc(uid)
        .onSnapshot((docSnap) => {
          if (!docSnap || !docSnap.exists) return;
          const userData = docSnap.data();
          const userPayload = userData?.data || userData;
          if (!userPayload) return;

          this.isApplyingRemoteSnapshot = true;
          try {
            if (userPayload.tombstones) {
              const hadNewTombstones = this.app.store.mergeTombstones(userPayload.tombstones);
              if (hadNewTombstones) {
                const before = this.app.store.tasks.length;
                this.app.store.tasks = this.app.store.tasks.filter(t => !this.app.store.isDeletedByTombstone(t));
                if (this.app.store.tasks.length !== before) {
                  this.app.store.saveTasks();
                  this.app.render();
                }
              }
            }
            if (Array.isArray(userPayload.customCategories)) {
              const cur = JSON.stringify(this.app.store.customCategories || []);
              const next = JSON.stringify(userPayload.customCategories);
              if (cur !== next) {
                this.app.store.customCategories = userPayload.customCategories;
                try { localStorage.setItem(CUSTOM_CATEGORIES_KEY, next); } catch (_) {}
                this.app.populateAllCategorySelects?.();
                this.app.render();
              }
            }
            if (userPayload.dailyStats && typeof userPayload.dailyStats.minutes === 'number') {
              if (userPayload.dailyStats.minutes > (this.app.chronoClock?.dailyFocusMinutes || 0)) {
                this.app.chronoClock.dailyFocusMinutes = userPayload.dailyStats.minutes;
                this.app.chronoClock.dailySessionsCount = userPayload.dailyStats.sessions || 0;
                this.app.chronoClock.saveDailyStats();
                this.app.chronoClock.updateDailyStatsUI();
              }
            }
            if (userPayload.preferences && typeof userPayload.preferences === 'object') {
              const mergedPrefs = { ...this.app.customizer.prefs, ...userPayload.preferences };
              if (JSON.stringify(mergedPrefs) !== JSON.stringify(this.app.customizer.prefs)) {
                this.app.customizer.prefs = mergedPrefs;
                this.app.customizer.applyAll();
                this.app.customizer.savePrefs();
              }
            }
          } finally {
            this.isApplyingRemoteSnapshot = false;
          }
        }, (err) => {
          console.warn('Firestore user metadata listener error', err);
        });
    }

    syncTaskToFirestore(task) {
      if (this.mode !== 'account' || !this.firestore || !this.currentUser.uid || this.isApplyingRemoteSnapshot) return;
      try {
        this.firestore.collection('users').doc(this.currentUser.uid).collection('tasks').doc(task.id)
          .set(task, { merge: true })
          .then(() => {
            this.lastSyncedTimestamp = Date.now();
            this.setSyncStatus('synced');
            this.saveAuthState();
            this.updateSyncStatsUI();
          })
          .catch((e) => {
            console.warn('Task sync error', e);
            this.setSyncStatus('offline');
          });
      } catch (e) {
        console.warn('Task sync error', e);
      }
    }

    deleteTaskFromFirestore(taskId) {
      if (this.mode !== 'account' || !this.firestore || !this.currentUser.uid || this.isApplyingRemoteSnapshot) return;
      try {
        const uid = this.currentUser.uid;
        this.firestore.collection('users').doc(uid).set(
          { tombstones: this.app.store?.tombstones || {}, updatedAt: Date.now() },
          { merge: true }
        ).catch(() => {});
        this.firestore.collection('users').doc(uid).collection('tasks').doc(taskId)
          .delete()
          .then(() => {
            this.lastSyncedTimestamp = Date.now();
            this.setSyncStatus('synced');
            this.saveAuthState();
            this.updateSyncStatsUI();
          })
          .catch((e) => {
            console.warn('Task delete sync error', e);
            this.setSyncStatus('offline');
          });
      } catch (e) {
        console.warn('Task delete error', e);
      }
    }

    signOut() {
      if (this.firestoreUnsubscribe) {
        this.firestoreUnsubscribe();
        this.firestoreUnsubscribe = null;
      }
      if (this.firestoreUserUnsubscribe) {
        this.firestoreUserUnsubscribe();
        this.firestoreUserUnsubscribe = null;
      }
      this.syncToCloud(false);

      if (this.authService) {
        try { this.authService.signOut(); } catch (e) {}
      }

      this.mode = 'guest';
      this.currentUser = {
        uid: 'guest',
        displayName: 'Guest User',
        email: '',
        photoURL: null,
        isAnonymous: true,
        provider: 'local'
      };
      this.syncStatus = 'local';
      this.saveAuthState();
      this.updateUI();

      this.app.sound.playClick();
      this.app.showToast('Signed out • Switched to Guest Mode', 'person');
    }

    syncToCloud(showToast = false) {
      if (this.mode !== 'account') return;

      this.setSyncStatus('syncing');

      const payload = {
        version: 1,
        timestamp: Date.now(),
        userId: this.currentUser.uid,
        userEmail: this.currentUser.email,
        data: {
          tasks: this.app.store?.tasks || [],
          tombstones: this.app.store?.tombstones || {},
          customCategories: this.app.store?.customCategories || [],
          dailyStats: {
            minutes: this.app.chronoClock?.dailyFocusMinutes || 0,
            sessions: this.app.chronoClock?.dailySessionsCount || 0,
            key: this.app.chronoClock?.getTodayStatsKey?.() || ''
          },
          preferences: this.app.customizer?.prefs || {}
        }
      };

      try {
        localStorage.setItem('dodado_account_backup_' + this.currentUser.uid, JSON.stringify(payload));
      } catch (e) {
        console.warn('Local vault write failure', e);
      }

      if (this.googleAccessToken) {
        this.syncToGoogleDrive(showToast);
        return;
      }

      if (this.firestore && this.currentUser.uid) {
        this.firestore.collection('users').doc(this.currentUser.uid).set(payload, { merge: true })
          .then(() => {
            this.onSyncSuccess(showToast);
          })
          .catch((err) => {
            console.warn('Firestore sync failed, local backup preserved', err);
            this.setSyncStatus('offline');
            if (showToast) this.app.showToast('Cloud backup failed. Your local copy is still available.', 'warning');
          });
      } else {
        this.setSyncStatus('offline');
        if (showToast) this.app.showToast('Saved on this device. Sign in to connect cloud backup.', 'info');
      }
    }

    onSyncSuccess(showToast) {
      this.lastSyncedTimestamp = Date.now();
      this.setSyncStatus('synced');
      this.saveAuthState();
      this.updateSyncStatsUI();
      if (showToast) {
        this.app.showToast('All progress safely backed up to your account', 'cloud_done');
      }
    }

    triggerAutoSync() {
      if (this.mode !== 'account') return;
      if (this.autoSyncTimer) clearTimeout(this.autoSyncTimer);
      this.setSyncStatus('syncing');
      this.autoSyncTimer = setTimeout(() => {
        this.syncToCloud(false);
      }, 1200);
    }

    exportData() {
      const payload = {
        app: 'Dodado',
        exportedAt: new Date().toISOString(),
        user: this.currentUser,
        tasks: this.app.store.tasks,
        customCategories: this.app.store.customCategories,
        dailyStats: {
          minutes: this.app.chronoClock.dailyFocusMinutes,
          sessions: this.app.chronoClock.dailySessionsCount
        },
        preferences: this.app.customizer.prefs
      };

      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `dodado-backup-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      this.app.showToast('Progress exported safely to JSON', 'download');
    }

    exportMarkdown() {
      const tasks = this.app.store?.tasks || [];
      const dateStr = new Date().toISOString().slice(0, 10);
      const timeStr = new Date().toLocaleTimeString();

      let md = `# Dodado Tasks & Focus Backup\n`;
      md += `*Exported on ${dateStr} at ${timeStr}*\n\n`;

      const total = tasks.length;
      const completedCount = tasks.filter(t => t.completed).length;
      const pendingCount = total - completedCount;
      md += `> **Summary:** ${total} Total Tasks | ${pendingCount} Pending | ${completedCount} Completed\n\n`;

      const categories = this.app.store?.customCategories || [];
      const catMap = new Map();
      catMap.set('uncategorized', { name: 'Inbox / General', tasks: [] });
      categories.forEach(c => catMap.set(c.id, { name: c.name, tasks: [] }));

      tasks.forEach(task => {
        const cat = catMap.get(task.category) || catMap.get('uncategorized');
        cat.tasks.push(task);
      });

      catMap.forEach((group) => {
        if (group.tasks.length === 0) return;
        md += `## ${group.name}\n\n`;
        group.tasks.forEach(task => {
          const check = task.completed ? '[x]' : '[ ]';
          const prio = task.priority ? ` \`#${task.priority}\`` : '';
          const due = task.deadline ? ` 📅 ${new Date(task.deadline).toLocaleDateString()}` : '';
          const est = task.estimatedMinutes ? ` ⏱️ ${task.estimatedMinutes}m` : '';
          md += `- ${check} **${task.title}**${prio}${due}${est}\n`;
          if (task.description) {
            md += `  > ${task.description.replace(/\n/g, '\n  > ')}\n`;
          }
          if (Array.isArray(task.subtasks) && task.subtasks.length > 0) {
            task.subtasks.forEach(st => {
              const stCheck = st.completed ? '[x]' : '[ ]';
              md += `  - ${stCheck} ${st.text || st.title || ""}\n`;
            });
          }
        });
        md += `\n`;
      });

      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dodado-tasks-${dateStr}.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      this.app.showToast('Tasks exported to Markdown (.md)', 'description');
    }

    exportCSV() {
      const tasks = this.app.store?.tasks || [];
      const dateStr = new Date().toISOString().slice(0, 10);

      const escapeCSV = (val) => {
        if (val === null || val === undefined) return '""';
        let raw = String(val);
        // OWASP CWE-1236: Neutralize spreadsheet formula injection characters
        if (/^[=+\-@\t\r]/.test(raw)) {
          raw = "'" + raw;
        }
        const str = raw.replace(/"/g, '""');
        return `"${str}"`;
      };

      const headers = [
        'ID',
        'Title',
        'Status',
        'Priority',
        'Category',
        'Due Date',
        'Estimated Minutes',
        'Subtasks Total',
        'Subtasks Done',
        'Description',
        'Created At',
        'Updated At'
      ];

      const rows = tasks.map(t => {
        const subTotal = Array.isArray(t.subtasks) ? t.subtasks.length : 0;
        const subDone = Array.isArray(t.subtasks) ? t.subtasks.filter(s => s.completed).length : 0;
        return [
          escapeCSV(t.id),
          escapeCSV(t.title),
          escapeCSV(t.completed ? 'Completed' : 'Pending'),
          escapeCSV(t.priority || 'medium'),
          escapeCSV(t.category || 'general'),
          escapeCSV(t.deadline ? new Date(t.deadline).toISOString() : ''),
          escapeCSV(t.estimatedMinutes || 0),
          escapeCSV(subTotal),
          escapeCSV(subDone),
          escapeCSV(t.description || ''),
          escapeCSV(t.createdAt ? new Date(t.createdAt).toISOString() : ''),
          escapeCSV(t.updatedAt ? new Date(t.updatedAt).toISOString() : '')
        ].join(',');
      });

      const csvContent = [headers.join(','), ...rows].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dodado-tasks-${dateStr}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      this.app.showToast('Tasks exported to Spreadsheet (.csv)', 'table_chart');
    }

    importData(file) {
      if (!file || file.size > 5 * 1024 * 1024) {
        this.app.showToast('Backup file exceeds 5 MB safety limit.', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const parsed = stripUnsafeKeys(JSON.parse(e.target.result));
          if (parsed && (Array.isArray(parsed.tasks) || parsed.data?.tasks)) {
            const rawTasks = Array.isArray(parsed.tasks) ? parsed.tasks : parsed.data.tasks;
            const tasks = rawTasks.slice(0, 2000).map(t => this.app.store.normalizeTask(t)).filter(Boolean);
            this.app.store.tasks = tasks;
            this.app.store.saveTasks();

            const customCats = parsed.customCategories || parsed.data?.customCategories;
            if (Array.isArray(customCats)) {
              this.app.store.customCategories = customCats;
              this.app.store.saveCustomCategories();
              this.app.populateAllCategorySelects();
            }

            const stats = parsed.dailyStats || parsed.data?.dailyStats;
            if (stats && typeof stats.minutes === 'number') {
              this.app.chronoClock.dailyFocusMinutes = stats.minutes;
              this.app.chronoClock.dailySessionsCount = stats.sessions || 0;
              this.app.chronoClock.saveDailyStats();
              this.app.chronoClock.updateDailyStatsUI();
            }

            const prefs = parsed.preferences || parsed.data?.preferences;
            if (prefs && typeof prefs === 'object') {
              this.app.customizer.prefs = { ...this.app.customizer.prefs, ...prefs };
              this.app.customizer.applyAll();
              this.app.customizer.savePrefs();
            }

            this.app.render();
            this.triggerAutoSync();
            this.app.sound.playChime();
            this.app.showToast('Progress restored successfully from backup', 'upload_file');
          } else {
            this.app.showToast('Invalid Dodado backup file format', 'error');
          }
        } catch (err) {
          console.error(err);
          this.app.showToast('Failed to parse backup file', 'error');
        }
      };
      reader.readAsText(file);
    }

    updateUI() {
      const isAccount = (this.mode === 'account');

      if (this.dom.authStatusBtn) {
        this.dom.authStatusBtn.classList.toggle('guest', !isAccount);
        this.dom.authStatusBtn.classList.toggle('user-pill', isAccount);
      }
      if (this.dom.authPillBadge) {
        this.dom.authPillBadge.textContent = isAccount ? 'Google' : 'Guest';
      }
      if (this.dom.authPillName) {
        const firstName = isAccount ? (this.currentUser.displayName.split(' ')[0] || 'User') : 'Guest Mode';
        this.dom.authPillName.textContent = firstName;
      }
      if (this.dom.authPillAvatar) {
        if (isAccount && this.currentUser.photoURL) {
          const safePhoto = sanitizeUrl(this.currentUser.photoURL, false);
          this.dom.authPillAvatar.innerHTML = safePhoto
            ? `<img src="${escapeAttr(safePhoto)}" alt="Profile" referrerpolicy="no-referrer">`
            : `<span class="material-symbols-rounded">person</span>`;
        } else if (isAccount) {
          const initial = (this.currentUser.displayName || 'U')[0].toUpperCase();
          this.dom.authPillAvatar.innerHTML = `<span style="font-weight:700;font-size:13px;">${escapeAttr(initial)}</span>`;
        } else {
          this.dom.authPillAvatar.innerHTML = `<span class="material-symbols-rounded">person</span>`;
        }
      }

      if (this.dom.accountDisplayName) {
        this.dom.accountDisplayName.textContent = this.currentUser.displayName || 'Guest User';
      }
      if (this.dom.accountTierBadge) {
        this.dom.accountTierBadge.textContent = isAccount ? 'Google Account' : 'Guest Mode';
        this.dom.accountTierBadge.style.color = isAccount ? '#22c55e' : '';
      }
      if (this.dom.accountEmail) {
        this.dom.accountEmail.textContent = isAccount
          ? this.currentUser.email
          : 'Local offline workspace • No account connected';
      }
      if (this.dom.accountAvatarImg && this.dom.accountAvatarCircle) {
        if (isAccount && this.currentUser.photoURL) {
          this.dom.accountAvatarImg.src = this.currentUser.photoURL;
          this.dom.accountAvatarImg.classList.remove('hidden');
          this.dom.accountAvatarCircle.classList.add('hidden');
        } else {
          this.dom.accountAvatarImg.removeAttribute?.('src');
          this.dom.accountAvatarImg.classList.add('hidden');
          this.dom.accountAvatarCircle.classList.remove('hidden');
        }
      }

      this.dom.guestAuthSection?.classList.toggle('hidden', isAccount);
      this.dom.userAuthSection?.classList.toggle('hidden', !isAccount);

      this.updateSyncStatsUI();
      this.setSyncStatus(this.syncStatus);
    }

    setSyncStatus(status) {
      this.syncStatus = status;
      if (this.dom.authSyncDot) {
        this.dom.authSyncDot.className = 'sync-dot ' + status;
      }
      if (this.dom.authSyncText) {
        this.dom.authSyncText.className = 'sync-status-text ' + status;
        if (status === 'synced') {
          this.dom.authSyncText.textContent = 'Synced';
        } else if (status === 'syncing') {
          this.dom.authSyncText.textContent = 'Syncing...';
        } else {
          this.dom.authSyncText.textContent = status === 'local' ? 'On device' : 'Offline';
        }
      }
      if (this.dom.authSyncIndicator) {
        const titles = {
          local: 'Offline • Saved Locally (Guest Mode)',
          offline: 'Offline • Saved Locally',
          synced: 'Cloud sync complete',
          syncing: 'Syncing to your account...'
        };
        this.dom.authSyncIndicator.title = titles[status] || status;
      }
      if (this.dom.syncHealthTag) {
        const tagClass = (status === 'syncing') ? 'syncing' : ((status === 'synced') ? 'synced' : 'offline');
        this.dom.syncHealthTag.className = 'sync-health-tag ' + tagClass;
      }
      if (this.dom.syncHealthText) {
        this.dom.syncHealthText.textContent = status === 'syncing'
          ? 'Syncing to your account...'
          : (status === 'synced' ? 'Cloud sync complete' : 'Cloud sync unavailable — local copy available');
      }
    }

    updateSyncStatsUI() {
      if (this.dom.syncStatTasks) {
        this.dom.syncStatTasks.textContent = (this.app.store?.tasks?.length || 0);
      }
      if (this.dom.syncStatCategories) {
        this.dom.syncStatCategories.textContent = (this.app.store?.customCategories?.length || 0);
      }
      if (this.dom.syncStatMinutes) {
        this.dom.syncStatMinutes.textContent = `${this.app.chronoClock?.dailyFocusMinutes || 0}m`;
      }
      if (this.dom.syncLastTime) {
        if (this.lastSyncedTimestamp > 0) {
          const d = new Date(this.lastSyncedTimestamp);
          const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          this.dom.syncLastTime.textContent = `Last backed up: Today at ${timeStr}`;
        } else {
          this.dom.syncLastTime.textContent = 'Last backed up: Never';
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // 5.5 Gemini, ChatGPT & AI Agent Integration Bridge
  // --------------------------------------------------------------------------
  class AIAgentBridge {
    constructor(app) {
      this.app = app;
      this.parsedTasks = [];
      this.cacheDOM();
      this.bindEvents();
      this.populateSpecs();
      this.checkURLIntents();
      this.initMessageListener();
    }

    cacheDOM() {
      this.dom = {
        openAiBridgeBtn: document.getElementById('open-ai-bridge-btn'),
        aiBridgeModal: document.getElementById('ai-bridge-modal'),
        closeAiBridgeBtn: document.getElementById('close-ai-bridge-btn'),
        closeAiBridgeDoneBtn: document.getElementById('close-ai-bridge-done-btn'),

        aiRawInput: document.getElementById('ai-raw-input'),
        aiParseBtn: document.getElementById('ai-parse-btn'),
        aiPasteClipboardBtn: document.getElementById('ai-paste-clipboard-btn'),

        aiParsedPreviewZone: document.getElementById('ai-parsed-preview-zone'),
        aiPreviewCount: document.getElementById('ai-preview-count'),
        aiParsedChipsList: document.getElementById('ai-parsed-chips-list'),
        aiConfirmImportBtn: document.getElementById('ai-confirm-import-btn'),

        aiImportDriveFileBtn: document.getElementById('ai-import-drive-file-btn'),
        aiDriveFileInput: document.getElementById('ai-drive-file-input'),
        aiCopyDrivePromptBtn: document.getElementById('ai-copy-drive-prompt-btn'),

        aiCopyIntentPromptBtn: document.getElementById('ai-copy-intent-prompt-btn'),
        aiTestIntentBtn: document.getElementById('ai-test-intent-btn'),

        toggleAiSpecsBtn: document.getElementById('toggle-ai-specs-btn'),
        aiSpecsBody: document.getElementById('ai-specs-body'),
        aiSpecsArrowIcon: document.getElementById('ai-specs-arrow-icon'),
        aiGeminiSchemaCode: document.getElementById('ai-gemini-schema-code'),
        aiCopyGeminiSpecBtn: document.getElementById('ai-copy-gemini-spec-btn'),
        aiCopyChatgptSpecBtn: document.getElementById('ai-copy-chatgpt-spec-btn')
      };
    }

    bindEvents() {
      const openModal = () => {
        this.app.sound.playClick();
        this.openModal();
      };
      this.dom.openAiBridgeBtn?.addEventListener('click', openModal);

      const closeModal = () => this.closeModal();
      this.dom.closeAiBridgeBtn?.addEventListener('click', closeModal);
      this.dom.closeAiBridgeDoneBtn?.addEventListener('click', closeModal);
      this.dom.aiBridgeModal?.addEventListener('click', (e) => {
        if (e.target === this.dom.aiBridgeModal) closeModal();
      });

      // Symmetrical tab switcher (click + Arrow keys)
      const tabBtns = Array.from(this.dom.aiBridgeModal?.querySelectorAll('.ai-tab-btn') || []);
      tabBtns.forEach((btn, idx) => {
        btn.addEventListener('click', () => {
          this.app.sound.playClick();
          const target = btn.dataset.tab;
          tabBtns.forEach(b => {
            const isTarget = b === btn;
            b.classList.toggle('active', isTarget);
            b.setAttribute('aria-selected', isTarget ? 'true' : 'false');
          });
          const panels = this.dom.aiBridgeModal?.querySelectorAll('.ai-tab-panel') || [];
          panels.forEach(p => {
            const matches = p.id === `ai-tab-${target}`;
            p.classList.toggle('hidden', !matches);
            p.classList.toggle('active', matches);
          });
        });
        btn.addEventListener('keydown', (e) => {
          if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
          e.preventDefault();
          const dir = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
          const next = tabBtns[(idx + dir + tabBtns.length) % tabBtns.length];
          next?.focus();
          next?.click();
        });
      });

      document.getElementById('ai-clear-input-btn')?.addEventListener('click', () => {
        this.app.sound.playClick();
        if (this.dom.aiRawInput) {
          this.dom.aiRawInput.value = '';
          this.dom.aiRawInput.focus();
        }
      });

      document.getElementById('ai-discard-preview-btn')?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.parsedTasks = [];
        this.dom.aiParsedPreviewZone?.classList.add('hidden');
      });

      this.dom.aiParseBtn?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.handleManualParse();
      });

      this.dom.aiRawInput?.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          this.handleManualParse();
        }
      });

      this.dom.aiPasteClipboardBtn?.addEventListener('click', async () => {
        this.app.sound.playClick();
        try {
          if (navigator.clipboard && navigator.clipboard.readText) {
            const clipText = await navigator.clipboard.readText();
            if (clipText && this.dom.aiRawInput) {
              this.dom.aiRawInput.value = clipText;
              this.handleManualParse();
              this.app.showToast('Pasted and split into tasks', 'content_paste');
            }
          } else {
            this.app.showToast('Clipboard blocked. Paste with Ctrl+V.', 'info');
            this.dom.aiRawInput?.focus();
          }
        } catch (err) {
          this.dom.aiRawInput?.focus();
          this.app.showToast('Press Ctrl+V to paste', 'info');
        }
      });

      this.dom.aiConfirmImportBtn?.addEventListener('click', () => {
        this.app.sound.playChime();
        if (this.parsedTasks.length > 0) {
          const count = this.importTasksBatch(this.parsedTasks, 'Gemini / AI NLP');
          this.parsedTasks = [];
          if (this.dom.aiRawInput) this.dom.aiRawInput.value = '';
          this.dom.aiParsedPreviewZone?.classList.add('hidden');
          this.closeModal();
        }
      });

      this.dom.aiImportDriveFileBtn?.addEventListener('click', () => {
        this.app.sound.playClick();
        this.dom.aiDriveFileInput?.click();
      });

      this.dom.aiDriveFileInput?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (file) {
          if (file.size > 5 * 1024 * 1024) {
            this.app.showToast('File exceeds 5 MB safety limit.', 'error');
            return;
          }
          const reader = new FileReader();
          reader.onload = (evt) => {
            const content = evt.target?.result;
            if (typeof content === 'string') {
              if (this.dom.aiRawInput) this.dom.aiRawInput.value = content;
              this.handleManualParse();
              this.app.sound.playChime();
              this.app.showToast(`Loaded ${file.name}`, 'folder_open');
            }
          };
          reader.readAsText(file);
          e.target.value = '';
        }
      });

      this.dom.aiCopyDrivePromptBtn?.addEventListener('click', () => {
        const prompt = 'Please format my tasks as a valid JSON file named dodado_tasks.json in Google Drive using this exact structure:\n{\n  "tasks": [\n    {\n      "title": "Example task name",\n      "category": "academic",\n      "priority": "high",\n      "estimatedMinutes": 45\n    }\n  ]\n}';
        this.copyToClipboard(prompt, 'Copied Gemini Drive directive to clipboard!');
      });

      this.dom.aiCopyIntentPromptBtn?.addEventListener('click', () => {
        const directive = 'When giving me tasks for Dodado, generate a clickable 1-click add link using this template:\nhttps://kushalarvind.tech/demos/frostfocus/?action=import_ai&tasks=[{"title":"Task Title","priority":"high","category":"work","estimatedMinutes":30}]';
        this.copyToClipboard(directive, 'Copied prompt');
      });

      this.dom.aiTestIntentBtn?.addEventListener('click', () => {
        const sampleTasks = [
          { title: "Review Gemini AI Agent Specs", category: "engineering", priority: "critical", estimatedMinutes: 25 },
          { title: "Plan sprint milestones with team", category: "work", priority: "high", estimatedMinutes: 45 }
        ];
        this.importTasksBatch(sampleTasks, 'Simulated Gemini Link');
        this.closeModal();
      });

      this.dom.toggleAiSpecsBtn?.addEventListener('click', () => {
        const isClosed = this.dom.aiSpecsBody?.classList.contains('hidden');
        this.dom.aiSpecsBody?.classList.toggle('hidden', !isClosed);
        this.dom.toggleAiSpecsBtn?.classList.toggle('open', isClosed);
      });

      this.dom.aiCopyGeminiSpecBtn?.addEventListener('click', () => {
        const text = this.dom.aiGeminiSchemaCode?.textContent || '';
        this.copyToClipboard(text, 'Copied Gemini Tool Declaration!');
      });

      this.dom.aiCopyChatgptSpecBtn?.addEventListener('click', () => {
        const openApiSpec = {
          openapi: "3.1.0",
          info: { title: "Dodado Task API", version: "1.0.0" },
          paths: {
            "/add_tasks": {
              post: {
                operationId: "addDodadoTasks",
                summary: "Add tasks to Dodado board",
                requestBody: {
                  content: {
                    "application/json": {
                      schema: {
                        type: "object",
                        properties: {
                          tasks: {
                            type: "array",
                            items: {
                              type: "object",
                              properties: {
                                title: { type: "string" },
                                category: { type: "string" },
                                priority: { type: "string" },
                                estimatedMinutes: { type: "integer" }
                              },
                              required: ["title"]
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        };
        this.copyToClipboard(JSON.stringify(openApiSpec, null, 2), 'Copied OpenAPI Schema!');
      });
    }

    openModal() {
      this.dom.aiBridgeModal?.classList.remove('hidden');
      this.dom.aiRawInput?.focus();
    }

    closeModal() {
      this.dom.aiBridgeModal?.classList.add('hidden');
    }

    copyToClipboard(text, toastMsg) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          this.app.sound.playClick();
          this.app.showToast(toastMsg, 'content_copy');
        }).catch(() => {
          this.fallbackCopy(text, toastMsg);
        });
      } else {
        this.fallbackCopy(text, toastMsg);
      }
    }

    fallbackCopy(text, toastMsg) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      this.app.sound.playClick();
      this.app.showToast(toastMsg, 'content_copy');
    }

    handleManualParse() {
      const raw = (this.dom.aiRawInput?.value || '').trim();
      if (!raw) {
        this.app.showToast('Paste something first', 'warning');
        return;
      }
      this.parsedTasks = this.parseAIText(raw);
      if (this.parsedTasks.length === 0) {
        this.app.showToast("Couldn't find any tasks there. Try a list or checkboxes.", 'info');
        this.dom.aiParsedPreviewZone?.classList.add('hidden');
        return;
      }
      this.renderPreviewChips(this.parsedTasks);
      this.dom.aiParsedPreviewZone?.classList.remove('hidden');
      setTimeout(() => {
        this.dom.aiParsedPreviewZone?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 50);
      this.app.showToast(`Found ${this.parsedTasks.length} task${this.parsedTasks.length === 1 ? '' : 's'}`, 'auto_awesome');
    }

    parseAIText(raw) {
      // 1. Check for JSON format
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map(t => this.normalizeTask(t)).filter(Boolean);
        }
        if (parsed && Array.isArray(parsed.tasks)) {
          return parsed.tasks.map(t => this.normalizeTask(t)).filter(Boolean);
        }
      } catch (e) {
        // Not direct JSON, proceed to intelligent NLP line parsing
      }

      // 2. Intelligent Markdown / Bullet / Numbered list parsing
      const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
      const results = [];

      for (const line of lines) {
        // Skip purely explanatory lines like "Here are your tasks:"
        if (/^(here (are|is)|sure|hello|certainly|tasks for|today's tasks)/i.test(line) && !line.includes('-') && !line.includes('[')) {
          continue;
        }

        let cleaned = line.replace(/^([*\-•]|\d+[\.\)]|\-\s*\[[\sXx]?\])\s*/, '').trim();
        if (!cleaned || cleaned.length < 2) continue;

        // Priority detection
        let priority = 'medium';
        if (/\b(critical|urgent|emergency|p0|asap)\b/i.test(cleaned)) {
          priority = 'critical';
        } else if (/\b(high|important|crucial|p1)\b/i.test(cleaned)) {
          priority = 'high';
        } else if (/\b(low|trivial|minor|p3)\b/i.test(cleaned)) {
          priority = 'low';
        }

        // Time / Duration detection (e.g. 45m, 1h, 1.5 hrs, 90 mins)
        let estimatedMinutes = 30;
        const hrMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i);
        const minMatch = cleaned.match(/(\d+)\s*(?:minutes?|mins?|m)\b/i);
        if (hrMatch) {
          estimatedMinutes = Math.round(parseFloat(hrMatch[1]) * 60);
        } else if (minMatch) {
          estimatedMinutes = parseInt(minMatch[1], 10);
        }

        // Category detection: #tags or contextual keywords
        let category = 'personal';
        const tagMatch = cleaned.match(/#([a-zA-Z0-9_\-]+)/);
        if (tagMatch) {
          category = tagMatch[1].toLowerCase();
        } else if (/\b(exam|study|homework|research|paper|assignment|lab|reading|lecture)\b/i.test(cleaned)) {
          category = 'academic';
        } else if (/\b(bug|code|git|build|pr|deploy|architecture|api|backend|frontend|server)\b/i.test(cleaned)) {
          category = 'engineering';
        } else if (/\b(meeting|client|report|email|sync|presentation|budget|call|roadmap)\b/i.test(cleaned)) {
          category = 'work';
        }

        // Clean up title
        let title = cleaned
          .replace(/#([a-zA-Z0-9_\-]+)/g, '')
          .replace(/\((?:priority:\s*)?(?:high|critical|urgent|medium|low|p[0-3])[^)]*\)/gi, '')
          .replace(/\(\d+\s*(?:m|mins?|hours?|hrs?)[^)]*\)/gi, '')
          .replace(/-\s*(?:\d+\s*(?:m|mins?|hours?|hrs?)|high|critical|urgent|medium|low|academic|engineering|work|personal).*/gi, '')
          .replace(/\[(?:priority:\s*)?[^\]]*\]/gi, '')
          .trim();

        if (title.length > 0) {
          results.push({
            title,
            category,
            priority,
            estimatedMinutes: Math.min(Math.max(estimatedMinutes, 5), 480)
          });
        }
      }

      return results;
    }

    normalizeTask(t) {
      if (!t || typeof t !== 'object') return null;
      const title = String(t.title || t.name || t.task || '').trim();
      if (!title) return null;
      const category = String(t.category || t.cat || 'personal').toLowerCase();
      let priority = String(t.priority || t.prio || 'medium').toLowerCase();
      if (!['critical', 'high', 'medium', 'low'].includes(priority)) priority = 'medium';
      const estimatedMinutes = parseInt(t.estimatedMinutes || t.estMinutes || t.minutes || t.duration || 30, 10);
      return {
        title,
        category,
        priority,
        estimatedMinutes: isNaN(estimatedMinutes) ? 30 : Math.min(Math.max(estimatedMinutes, 5), 480)
      };
    }

    renderPreviewChips(tasks) {
      if (!this.dom.aiParsedChipsList || !this.dom.aiPreviewCount) return;
      this.dom.aiPreviewCount.textContent = `${tasks.length} task${tasks.length === 1 ? '' : 's'} ready`;
      this.dom.aiParsedChipsList.innerHTML = tasks.map((t, idx) => `
        <div class="ai-parsed-chip" data-idx="${idx}">
          <div class="ai-chip-left">
            <span class="material-symbols-rounded ai-chip-icon">${this.getCategoryIcon(t.category)}</span>
            <span class="ai-chip-title">${this.escapeHTML(t.title)}</span>
          </div>
          <div class="ai-chip-meta">
            <span class="ai-tag-prio ${t.priority}">${t.priority}</span>
            <span class="ai-tag-cat">#${this.escapeHTML(t.category)}</span>
            <span class="ai-tag-time font-tabular">${t.estimatedMinutes}m</span>
            <button type="button" class="ai-chip-remove-btn" title="Remove task" aria-label="Remove parsed task" data-idx="${idx}">
              <span class="material-symbols-rounded">close</span>
            </button>
          </div>
        </div>
      `).join('');

      this.dom.aiParsedChipsList.querySelectorAll('.ai-chip-remove-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.idx, 10);
          if (!isNaN(idx)) {
            this.parsedTasks.splice(idx, 1);
            if (this.parsedTasks.length === 0) {
              this.dom.aiParsedPreviewZone?.classList.add('hidden');
            } else {
              this.renderPreviewChips(this.parsedTasks);
            }
          }
        });
      });
    }

    getCategoryIcon(cat) {
      const map = {
        academic: 'school',
        engineering: 'terminal',
        work: 'work',
        personal: 'person'
      };
      return map[cat] || 'task_alt';
    }

    importTasksBatch(tasks, sourceName = 'AI Agent') {
      if (!Array.isArray(tasks) || tasks.length === 0) return 0;
      let count = 0;
      const now = this.app.store.getEffectiveTime();

      tasks.forEach((t, idx) => {
        const norm = this.normalizeTask(t);
        if (!norm) return;

        const totalSec = norm.estimatedMinutes * 60;
        const newTask = {
          id: `task-ai-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          title: norm.title,
          description: `Imported via ${sourceName} integration`,
          category: norm.category,
          priority: norm.priority,
          createdAt: now,
          updatedAt: Date.now(),
          deadline: now + 24 * 3600 * 1000,
          estimatedDurationSec: totalSec,
          estimatedMinutes: norm.estimatedMinutes,
          link: '',
          location: '',
          attachments: [],
          completed: false,
          subtasks: []
        };

        this.app.store.tasks.unshift(newTask);
        count++;
      });

      if (count > 0) {
        this.app.store.saveTasks();
        this.app.render();
        this.app.sound.playChime();
        this.app.showToast(`✨ Added ${count} task${count === 1 ? '' : 's'} via ${sourceName}!`, 'auto_awesome');
      }
      return count;
    }

    confirmURLImport(pendingTasks, sourceName) {
      if (!Array.isArray(pendingTasks) || pendingTasks.length === 0) return;
      const existing = document.getElementById('url-intent-confirm-dialog');
      if (existing) existing.remove();

      const overlay = document.createElement('div');
      overlay.id = 'url-intent-confirm-dialog';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', 'Confirm task import');
      overlay.style.cssText = 'position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,0.65);backdrop-filter:blur(8px);';

      const card = document.createElement('div');
      card.style.cssText = 'width:min(440px,100%);background:#141821;color:#edf2f7;border:1px solid rgba(255,255,255,0.14);border-radius:16px;padding:20px;box-shadow:0 24px 60px rgba(0,0,0,0.5);font-family:inherit;';

      const heading = document.createElement('h3');
      heading.textContent = `Import ${pendingTasks.length} task${pendingTasks.length === 1 ? '' : 's'}?`;
      heading.style.cssText = 'margin:0 0 6px;font-size:18px;font-weight:700;';

      const desc = document.createElement('p');
      desc.textContent = `Source: ${sourceName}. Confirm only if you recognize this link.`;
      desc.style.cssText = 'margin:0 0 14px;font-size:13px;color:rgba(237,242,247,0.72);';

      const list = document.createElement('ul');
      list.style.cssText = 'margin:0 0 16px;padding:10px 14px 10px 26px;max-height:200px;overflow:auto;background:rgba(255,255,255,0.04);border-radius:10px;font-size:13px;line-height:1.5;';
      pendingTasks.forEach(item => {
        const li = document.createElement('li');
        const title = item && typeof item === 'object' ? String(item.title || item.name || item.task || 'Untitled Task') : 'Untitled Task';
        li.textContent = title.slice(0, 140);
        list.appendChild(li);
      });

      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex;justify-content:flex-end;gap:10px;';

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.style.cssText = 'padding:8px 14px;border-radius:9px;border:1px solid rgba(255,255,255,0.16);background:transparent;color:#edf2f7;cursor:pointer;font-size:13px;';

      const confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.textContent = 'Confirm Import';
      confirmBtn.style.cssText = 'padding:8px 14px;border-radius:9px;border:none;background:#38bdf8;color:#081018;font-weight:700;cursor:pointer;font-size:13px;';

      const close = () => overlay.remove();
      cancelBtn.addEventListener('click', close);
      confirmBtn.addEventListener('click', () => {
        close();
        this.importTasksBatch(pendingTasks, sourceName);
      });
      overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

      actions.append(cancelBtn, confirmBtn);
      card.append(heading, desc, list, actions);
      overlay.appendChild(card);
      document.body.appendChild(overlay);
      confirmBtn.focus();
    }

    checkURLIntents() {
      try {
        const search = window.location.search;
        if (!search) return;

        const params = new URLSearchParams(search);
        let foundIntent = false;
        const pendingGroups = [];

        // 1. Single Task Intent: ?add=Task+Title&category=work&priority=high&time=30
        const addTitle = params.get('add') || params.get('title');
        if (addTitle) {
          const category = params.get('cat') || params.get('category') || 'personal';
          const priority = params.get('prio') || params.get('priority') || 'medium';
          const time = parseInt(params.get('time') || params.get('est') || '30', 10);
          pendingGroups.push({ tasks: [{ title: addTitle, category, priority, estimatedMinutes: time }], source: 'Web Intent URL' });
          foundIntent = true;
        }

        // 2. Batch AI JSON Intent: ?action=import_ai&tasks=[...] or ?batch=[...]
        const rawBatch = params.get('tasks') || params.get('batch') || params.get('tasks_b64');
        if (rawBatch && rawBatch.length <= 32768) {
          try {
            let decoded = rawBatch;
            if (params.has('tasks_b64') || rawBatch.startsWith('ey') || rawBatch.startsWith('W3')) {
              decoded = atob(rawBatch);
            }
            const parsed = stripUnsafeKeys(JSON.parse(decoded));
            const taskList = (Array.isArray(parsed) ? parsed : (parsed.tasks || [])).slice(0, 25);
            if (taskList.length > 0) {
              pendingGroups.push({ tasks: taskList, source: 'Gemini Deep-Link' });
              foundIntent = true;
            }
          } catch (e) {
            console.warn('Batch task decode error', e);
          }
        }

        // Clean up URL query parameters cleanly without refreshing page
        if (foundIntent) {
          window.history.replaceState({}, document.title, window.location.pathname);
          const mergedTasks = pendingGroups.flatMap(g => g.tasks).slice(0, 25);
          const sourceLabel = [...new Set(pendingGroups.map(g => g.source))].join(' + ');
          this.confirmURLImport(mergedTasks, sourceLabel);
        }
      } catch (e) {
        console.warn('URL intent checking error', e);
      }
    }

    initMessageListener() {
      const ALLOWED_EXTENSION_ORIGINS = [];
      window.addEventListener('message', (event) => {
        // OWASP A01/A08: strictly validate postMessage origin (same-origin or explicit allowlist only)
        const origin = event.origin || '';
        const isTrustedOrigin =
          origin === window.location.origin ||
          ALLOWED_EXTENSION_ORIGINS.includes(origin);
        if (!isTrustedOrigin) return;

        if (event.data && typeof event.data === 'object' && (event.data.type === 'DODADO_ADD_TASKS' || event.data.type === 'DODADO_IMPORT_TASKS' || event.data.action === 'import_ai')) {
          const list = event.data.tasks || event.data.payload;
          if (Array.isArray(list) && list.length > 0) {
            const safeList = stripUnsafeKeys(list.slice(0, 50));
            const safeSource = String(event.data.source || 'AI Browser Extension').slice(0, 60);
            this.importTasksBatch(safeList, safeSource);
          }
        }
      });
    }

    populateSpecs() {
      const geminiSpec = {
        name: "add_dodado_tasks",
        description: "Add one or more tasks to the user's Dodado workspace board",
        parameters: {
          type: "OBJECT",
          properties: {
            tasks: {
              type: "ARRAY",
              description: "List of tasks to create",
              items: {
                type: "OBJECT",
                properties: {
                  title: { type: "STRING", description: "Clear, actionable task title" },
                  category: { type: "STRING", enum: ["academic", "engineering", "work", "personal"] },
                  priority: { type: "STRING", enum: ["critical", "high", "medium", "low"] },
                  estimatedMinutes: { type: "INTEGER", description: "Estimated focus time in minutes" }
                },
                required: ["title"]
              }
            }
          },
          required: ["tasks"]
        }
      };
      if (this.dom.aiGeminiSchemaCode) {
        this.dom.aiGeminiSchemaCode.textContent = JSON.stringify(geminiSpec, null, 2);
      }
    }

    escapeHTML(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }
  }

  // --------------------------------------------------------------------------
  // 6. Main Application Controller
  // --------------------------------------------------------------------------
  class FrostApp {
    constructor() {
      this.store = new FrostStore(this);
      this.sound = new MinimalSound();
      this.confetti = new SubtleConfetti('confetti-canvas');

      this.activeVerifyingTask = null;
      this.pendingSubtasks = [];
      this.pendingAttachments = [];

      // Tactile Swiper State
      this.sliderDragging = false;
      this.sliderStartX = 0;
      this.sliderMaxDist = 0;
      this.sliderCurrentX = 0;

      this.cacheDOM();
      this.initExpressiveLoader(1800);
      this.chronoClock = new PomodoroChronoClock(this);
      this.customizer = new CustomizerManager(this);
      this.auth = new AuthManager(this);
      this.aiBridge = new AIAgentBridge(this);
      this.initStreamManager();
      this.quickAddState = {
        due: 'today',
        priority: 'high',
        category: 'academic'
      };
      this.populateAllCategorySelects();
      this.bindEvents();
      this.initModalFocusTrap();
      this.initVerificationSwiper();
      this.startContinuousRenderLoop();
      this.updateFabPosition();
      window.addEventListener('resize', () => this.updateFabPosition());
      this.render();
    }

    cacheDOM() {
      this.dom = {
        viewGridBtn: document.getElementById('view-grid-btn'),
        viewMatrixBtn: document.getElementById('view-matrix-btn'),
        disciplineVal: document.getElementById('discipline-val'),
        disciplineBar: document.getElementById('discipline-bar'),
        toggleSoundBtn: document.getElementById('toggle-sound-btn'),
        soundOnSvg: document.getElementById('sound-on-svg'),
        soundOffSvg: document.getElementById('sound-off-svg'),
        bottomNewTaskFab: document.getElementById('bottom-new-task-fab'),

        // Timeline Slider
        timelineStatusBadge: document.getElementById('timeline-status-badge'),
        timeWarpSlider: document.getElementById('time-warp-slider'),
        warpLabel: document.getElementById('warp-label'),
        horizonSlider: document.getElementById('horizon-slider'),
        milestoneChips: document.querySelectorAll('.m3-chip'),
        badgeStep0: document.getElementById('badge-step-0'),
        badgeStep1: document.getElementById('badge-step-1'),
        badgeStep2: document.getElementById('badge-step-2'),
        badgeStep3: document.getElementById('badge-step-3'),
        badgeStep4: document.getElementById('badge-step-4'),

        // Toolbar
        searchInput: document.getElementById('search-input'),
        clearSearchBtn: document.getElementById('clear-search-btn'),
        filterChips: document.querySelectorAll('.m3-filter-chip'),
        categoryFilter: document.getElementById('category-filter'),
        sortSelect: document.getElementById('sort-select'),

        // Effortless Quick-Add Bar
        quickAddForm: document.getElementById('quick-add-form'),
        quickAddInput: document.getElementById('quick-add-input'),
        quickDueBtn: document.getElementById('quick-due-btn'),
        quickDueLabel: document.getElementById('quick-due-label'),
        quickPrioBtn: document.getElementById('quick-prio-btn'),
        quickPrioLabel: document.getElementById('quick-prio-label'),
        quickCatBtn: document.getElementById('quick-cat-btn'),
        quickCatLabel: document.getElementById('quick-cat-label'),

        // Views
        tasksGrid: document.getElementById('tasks-grid'),
        tasksMatrix: document.getElementById('tasks-matrix'),
        emptyState: document.getElementById('empty-state'),

        // Quadrants
        countBoxOverdue: document.getElementById('count-box-overdue'),
        countBoxCracking: document.getElementById('count-box-cracking'),
        countBoxPristine: document.getElementById('count-box-pristine'),
        countBoxCompleted: document.getElementById('count-box-completed'),
        boxTasksOverdue: document.getElementById('box-tasks-overdue'),
        boxTasksCracking: document.getElementById('box-tasks-cracking'),
        boxTasksPristine: document.getElementById('box-tasks-pristine'),
        boxTasksCompleted: document.getElementById('box-tasks-completed'),

        // Verification Swiper Modal
        verificationModal: document.getElementById('verification-modal'),
        closeVerifBtn: document.getElementById('close-verif-btn'),
        cancelVerifActionBtn: document.getElementById('cancel-verif-action-btn'),
        verifTaskCat: document.getElementById('verif-task-cat'),
        verifTaskTitle: document.getElementById('verif-task-title'),
        verifTaskMeta: document.getElementById('verif-task-meta'),
        sliderTrack: document.getElementById('slider-track'),
        sliderThumb: document.getElementById('slider-thumb'),
        sliderFill: document.getElementById('slider-fill'),
        sliderTrackText: document.getElementById('slider-track-text'),

        // Task Form Modal
        taskModal: document.getElementById('task-modal'),
        taskModalHeading: document.getElementById('task-modal-heading'),
        closeTaskModalBtn: document.getElementById('close-task-modal-btn'),
        cancelTaskBtn: document.getElementById('cancel-task-btn'),
        taskForm: document.getElementById('task-form'),
        editTaskId: document.getElementById('edit-task-id'),
        taskTitleInput: document.getElementById('task-title-input'),
        taskDescInput: document.getElementById('task-desc-input'),
        taskCategorySelect: document.getElementById('task-category-select'),
        taskPrioritySelect: document.getElementById('task-priority-select'),
        taskDeadlineInput: document.getElementById('task-deadline-input'),
        
        // Duration HMS Segments
        taskEstHours: document.getElementById('task-est-hours'),
        taskEstMinutes: document.getElementById('task-est-minutes'),
        taskEstSeconds: document.getElementById('task-est-seconds'),

        // Media Link & OpenStreetMap Location
        taskLinkInput: document.getElementById('task-link-input'),
        taskLinkPreviewBox: document.getElementById('task-link-preview-box'),
        taskLocationInput: document.getElementById('task-location-input'),
        locateMapBtn: document.getElementById('locate-map-btn'),
        taskMapPreviewBox: document.getElementById('task-map-preview-box'),

        // File Attachments & Drag and Drop
        taskDropzone: document.getElementById('task-dropzone'),
        taskFileInput: document.getElementById('task-file-input'),
        browseFilesBtn: document.getElementById('browse-files-btn'),
        taskAttachmentsPreview: document.getElementById('task-attachments-preview'),

        newSubtaskInput: document.getElementById('new-subtask-input'),
        addSubtaskBtn: document.getElementById('add-subtask-btn'),
        subtasksPreview: document.getElementById('subtasks-preview'),

        // Clear Completed & Confirmation Modal
        clearCompletedBtn: document.getElementById('clear-completed-btn'),
        clearCompletedCount: document.getElementById('clear-completed-count'),
        quadrantClearCompletedBtn: document.getElementById('quadrant-clear-completed-btn'),
        confirmModal: document.getElementById('confirm-modal'),
        confirmModalTitle: document.getElementById('confirm-modal-title'),
        confirmModalMessage: document.getElementById('confirm-modal-message'),
        confirmModalCancel: document.getElementById('confirm-modal-cancel'),
        confirmModalProceed: document.getElementById('confirm-modal-proceed'),
        closeConfirmModalBtn: document.getElementById('close-confirm-modal-btn'),

        // Floating Toast
        frostToast: document.getElementById('frost-toast'),
        toastIcon: document.getElementById('toast-icon'),
        toastMessage: document.getElementById('toast-message'),

        // Zen Focus Mode Cockpit & Spotlight Elements
        toggleZenBtn: document.getElementById('toggle-zen-btn'),
        zenExitPill: document.getElementById('zen-exit-pill'),
        zenTaskSpotlight: document.getElementById('zen-task-spotlight'),
        zenSpotlightTitle: document.getElementById('zen-spotlight-title'),
        zenSpotlightDesc: document.getElementById('zen-spotlight-desc'),
        zenSpotlightMeta: document.getElementById('zen-spotlight-meta'),
        zenMilestonesWrap: document.getElementById('zen-milestones-wrap'),
        zenMilestonesList: document.getElementById('zen-milestones-list'),
        zenMediaWrap: document.getElementById('zen-media-wrap'),
        zenVideoFrame: document.getElementById('zen-video-frame'),
        zenMapWrap: document.getElementById('zen-map-wrap'),
        zenMapFrame: document.getElementById('zen-map-frame'),
        zenAttachmentsWrap: document.getElementById('zen-attachments-wrap'),
        zenAttachmentsList: document.getElementById('zen-attachments-list'),
        zenSpotlightFooter: document.getElementById('zen-spotlight-footer'),
        zenCompleteTaskBtn: document.getElementById('zen-complete-task-btn'),
        zenSpotlightExitBtn: document.getElementById('zen-spotlight-exit-btn'),

        // Data Backup, Restore & Shortcuts Reference
        exportDataBtn: document.getElementById('export-data-btn'),
        importDataFile: document.getElementById('import-data-file'),
        shortcutsHelpBtn: document.getElementById('shortcuts-help-btn'),
        shortcutsModal: document.getElementById('shortcuts-modal'),
        closeShortcutsModalBtn: document.getElementById('close-shortcuts-modal-btn'),
        shortcutsModalDoneBtn: document.getElementById('shortcuts-modal-done-btn'),

        // Real-Time Event Stream Suite
        openStreamModalBtn: document.getElementById('open-stream-modal-btn'),
        streamModal: document.getElementById('stream-modal'),
        closeStreamModalBtn: document.getElementById('close-stream-modal-btn'),
        closeStreamDoneBtn: document.getElementById('close-stream-done-btn'),
        streamTableMount: document.getElementById('stream-table-mount'),
        streamPulseDot: document.getElementById('stream-pulse-dot'),
        streamConnStatusPill: document.getElementById('stream-conn-status-pill'),
        streamConnStatusText: document.getElementById('stream-conn-status-text'),
        streamStatEps: document.getElementById('stream-telemetry-eps'),
        streamStatLat: document.getElementById('stream-telemetry-lat'),
        streamStatBuf: document.getElementById('stream-telemetry-buf'),
        streamStatTomb: document.getElementById('stream-telemetry-tomb'),
        streamSeedBurstBtn: document.getElementById('stream-seed-burst-btn'),
        streamToggleDemoBtn: document.getElementById('stream-toggle-demo-btn'),
        streamToggleDemoText: document.getElementById('stream-toggle-demo-text'),
        streamClearBufferBtn: document.getElementById('stream-clear-buffer-btn'),

        // Save Task Button in Protocol Modal
        saveTaskBtn: document.getElementById('save-task-btn'),

        // Category Management & Quick Add
        btnQuickAddCategory: document.getElementById('btn-quick-add-category'),
        quickCategoryForm: document.getElementById('quick-category-form'),
        closeQuickCatBtn: document.getElementById('close-quick-cat-btn'),
        newCatNameInput: document.getElementById('new-cat-name-input'),
        quickCatColorPicker: document.getElementById('quick-cat-color-picker'),
        saveNewCategoryBtn: document.getElementById('save-new-category-btn'),
        customizerCategoryChips: document.getElementById('customizer-category-chips'),
        customizerCatNameInput: document.getElementById('customizer-cat-name-input'),
        customizerCatAddBtn: document.getElementById('customizer-cat-add-btn'),

        // Workspace Customization Suite Elements
        openCustomizerBtn: document.getElementById('open-customizer-btn'),
        footerCustomizerBtn: document.getElementById('footer-customizer-btn'),
        customizerModal: document.getElementById('customizer-modal'),
        closeCustomizerModalBtn: document.getElementById('close-customizer-modal-btn'),
        closeCustomizerDoneBtn: document.getElementById('close-customizer-done-btn'),
        resetCustomizerBtn: document.getElementById('reset-customizer-btn')
      };
    }

    bindEvents() {
      // Show macOS shortcut glyph on Apple devices
      const searchKbdHint = document.getElementById('search-kbd-hint');
      if (searchKbdHint && typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '')) {
        searchKbdHint.textContent = '⌘K';
      }

      // Sound & Volume Quick Popover
      const soundPop = document.getElementById('sound-quick-popover');
      const soundPopPct = document.getElementById('sound-pop-pct');
      const soundPopMute = document.getElementById('sound-pop-mute-toggle');
      const soundPopVol = document.getElementById('sound-pop-volume');
      const soundPopTick = document.getElementById('sound-pop-tick-toggle');
      const soundPopPills = document.querySelectorAll('[data-pop-soundscape]');

      const syncSoundPopoverUI = () => {
        const enabled = this.sound.enabled;
        const pct = Math.round((this.sound.masterVolume ?? 0.8) * 100);
        if (soundPopPct) soundPopPct.textContent = enabled ? `${pct}%` : 'Muted';
        if (soundPopMute) soundPopMute.checked = enabled;
        if (soundPopVol) {
          soundPopVol.value = String(pct);
          soundPopVol.disabled = !enabled;
        }
        if (soundPopTick) soundPopTick.checked = Boolean(this.sound.tickingEnabled);
        const mode = this.sound.soundscapeMode || 'off';
        soundPopPills.forEach(p => p.classList.toggle('active', p.dataset.popSoundscape === mode));
        this.dom.soundOnSvg?.classList.toggle('hidden', !enabled);
        this.dom.soundOffSvg?.classList.toggle('hidden', enabled);
      };

      this.dom.toggleSoundBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!soundPop) {
          const on = this.sound.toggle();
          syncSoundPopoverUI();
          if (on) this.sound.playClick();
          return;
        }
        const opening = soundPop.classList.contains('hidden');
        soundPop.classList.toggle('hidden', !opening);
        this.dom.toggleSoundBtn.setAttribute('aria-expanded', String(opening));
        this.dom.toggleSoundBtn.classList.toggle('is-open', opening);
        if (opening) {
          syncSoundPopoverUI();
          if (window.innerWidth <= 680) {
            const rect = this.dom.toggleSoundBtn.getBoundingClientRect();
            soundPop.style.top = `${Math.round(rect.bottom + 8)}px`;
          } else {
            soundPop.style.top = '';
          }
          this.sound.playClick();
        } else {
          soundPop.style.top = '';
        }
      });

      soundPopMute?.addEventListener('change', (e) => {
        const on = Boolean(e.target.checked);
        this.sound.enabled = on;
        if (!on) this.sound.stopSoundscape();
        if (this.customizer) {
          this.customizer.prefs.masterSound = on;
          const prefToggle = document.getElementById('pref-master-sound');
          if (prefToggle) prefToggle.checked = on;
          this.customizer.savePrefs();
        }
        syncSoundPopoverUI();
        if (on) this.sound.playClick();
      });

      soundPopVol?.addEventListener('input', (e) => {
        const val = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
        this.sound.setMasterVolume(val / 100);
        if (val > 0 && !this.sound.enabled) this.sound.enabled = true;
        if (this.customizer) {
          this.customizer.prefs.masterVolume = val;
          const prefVol = document.getElementById('pref-master-volume');
          const prefVal = document.getElementById('pref-volume-val');
          if (prefVol) prefVol.value = String(val);
          if (prefVal) prefVal.textContent = `${val}%`;
          this.customizer.savePrefs();
        }
        syncSoundPopoverUI();
      });

      soundPopPills.forEach(pill => {
        pill.addEventListener('click', () => {
          const mode = pill.dataset.popSoundscape || 'off';
          if (this.chronoClock?.isRunning && this.chronoClock?.sessionType === 'focus') {
            this.sound.setSoundscapeMode(mode);
          } else if (mode !== 'off' && this.sound.enabled) {
            this.sound.previewSoundscape(mode);
          } else {
            this.sound.soundscapeMode = mode;
            this.sound.stopSoundscape();
          }
          if (this.customizer) {
            this.customizer.prefs.soundscapeMode = mode;
            const prefSel = document.getElementById('pref-soundscape-mode');
            if (prefSel) prefSel.value = mode;
            this.customizer.savePrefs();
          }
          document.querySelectorAll('.soundscape-chip').forEach(c => c.classList.toggle('active', c.dataset.soundscape === mode));
          syncSoundPopoverUI();
          this.sound.playClick();
        });
      });

      soundPopTick?.addEventListener('change', (e) => {
        const on = Boolean(e.target.checked);
        this.sound.setTicking(on);
        if (this.customizer) {
          this.customizer.prefs.mechanicalTicking = on;
          const prefTick = document.getElementById('pref-mechanical-ticking');
          if (prefTick) prefTick.checked = on;
          this.customizer.savePrefs();
        }
        document.getElementById('clock-tick-toggle-btn')?.classList.toggle('active', on);
        syncSoundPopoverUI();
      });

      const closeSoundPopover = () => {
        if (soundPop && !soundPop.classList.contains('hidden')) {
          soundPop.classList.add('hidden');
          soundPop.style.top = '';
          this.dom.toggleSoundBtn?.setAttribute('aria-expanded', 'false');
          this.dom.toggleSoundBtn?.classList.remove('is-open');
        }
      };
      this.syncSoundPopoverUI = syncSoundPopoverUI;
      this.closeSoundPopover = closeSoundPopover;
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && soundPop && !soundPop.classList.contains('hidden')) {
          closeSoundPopover();
          e._dodadoHandled = true;
          e.stopPropagation?.();
        }
      });
      document.addEventListener('click', (e) => {
        if (soundPop && !soundPop.classList.contains('hidden')) {
          if (!soundPop.contains(e.target) && !this.dom.toggleSoundBtn.contains(e.target)) {
            closeSoundPopover();
          }
        }
      });




      // View Switcher (Grid vs 4-Box Matrix)
      this.dom.viewGridBtn.addEventListener('click', () => {
        this.sound.playClick();
        this.store.currentView = 'grid';
        this.dom.viewGridBtn.classList.add('active');
        this.dom.viewMatrixBtn.classList.remove('active');
        this.dom.tasksGrid.classList.remove('hidden');
        this.dom.tasksMatrix.classList.add('hidden');
        this.render();
      });

      this.dom.viewMatrixBtn.addEventListener('click', () => {
        this.sound.playClick();
        this.store.currentView = 'matrix';
        this.dom.viewMatrixBtn.classList.add('active');
        this.dom.viewGridBtn.classList.remove('active');
        this.dom.tasksGrid.classList.add('hidden');
        this.dom.tasksMatrix.classList.remove('hidden');
        this.render();
      });

      // Timeline Horizon Slider
      this.dom.horizonSlider.addEventListener('input', (e) => {
        const step = parseInt(e.target.value, 10);
        this.setTimelineHorizonStep(step);
      });

      this.dom.milestoneChips.forEach(chip => {
        chip.addEventListener('click', (e) => {
          this.sound.playClick();
          const step = parseInt(e.currentTarget.getAttribute('data-step'), 10);
          this.dom.horizonSlider.value = step;
          this.setTimelineHorizonStep(step);
        });
      });

      // Time Warp Decay Simulator (Inline Scrubber)
      this.dom.timeWarpSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        this.store.timeOffsetHours = val;
        this.dom.warpLabel.textContent = val === 0 ? 'Now' : `+${val}h`;
        this.render();
      });

      // Search & Filters
      this.dom.searchInput.addEventListener('input', (e) => {
        this.store.searchQuery = e.target.value.trim().toLowerCase();
        this.dom.clearSearchBtn.classList.toggle('hidden', this.store.searchQuery.length === 0);
        this.render();
      });

      this.dom.clearSearchBtn.addEventListener('click', () => {
        this.dom.searchInput.value = '';
        this.store.searchQuery = '';
        this.dom.clearSearchBtn.classList.add('hidden');
        this.render();
        this.dom.searchInput.focus();
      });

      document.getElementById('reset-task-filters-btn')?.addEventListener('click', () => {
        this.store.searchQuery = '';
        this.store.activeFilter = 'all';
        this.store.categoryFilter = 'all';
        this.store.timeOffsetHours = 0;
        this.dom.searchInput.value = '';
        this.dom.clearSearchBtn.classList.add('hidden');
        this.dom.categoryFilter.value = 'all';
        this.dom.horizonSlider.value = '0';
        this.dom.timeWarpSlider.value = '0';
        this.dom.warpLabel.textContent = 'Now';
        this.setTimelineHorizonStep(0);
        this.dom.searchInput.focus();
      });

      // Effortless M3 Quick-Add Bar Listeners
      const dueOptions = [
        { id: 'today', label: 'Today' },
        { id: 'tomorrow', label: 'Tomorrow' },
        { id: 'weekend', label: 'Weekend' },
        { id: 'nextweek', label: 'Next Week' }
      ];
      const prioOptions = [
        { id: 'high', label: 'High' },
        { id: 'critical', label: 'Critical' },
        { id: 'low', label: 'Low' },
        { id: 'medium', label: 'Med' }
      ];

      this.dom.quickDueBtn?.addEventListener('click', () => {
        this.sound.playClick();
        const curIdx = dueOptions.findIndex(o => o.id === this.quickAddState.due);
        const next = dueOptions[(curIdx + 1) % dueOptions.length];
        this.quickAddState.due = next.id;
        if (this.dom.quickDueLabel) this.dom.quickDueLabel.textContent = next.label;
      });

      this.dom.quickPrioBtn?.addEventListener('click', () => {
        this.sound.playClick();
        const curIdx = prioOptions.findIndex(o => o.id === this.quickAddState.priority);
        const next = prioOptions[(curIdx + 1) % prioOptions.length];
        this.quickAddState.priority = next.id;
        if (this.dom.quickPrioLabel) this.dom.quickPrioLabel.textContent = next.label;
      });

      this.dom.quickCatBtn?.addEventListener('click', () => {
        this.sound.playClick();
        const cats = this.store.getAllCategories();
        if (!cats.length) return;
        const curIdx = cats.findIndex(c => c.id === this.quickAddState.category);
        const next = cats[(curIdx + 1) % cats.length];
        this.quickAddState.category = next.id;
        if (this.dom.quickCatLabel) this.dom.quickCatLabel.textContent = next.name.split('/')[0].trim();
      });

      this.dom.quickAddForm?.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = (this.dom.quickAddInput?.value || '').trim();
        if (!title) return;

        let deadline = Date.now() + 8 * 3600 * 1000;
        const now = this.store.getEffectiveTime();
        if (this.quickAddState.due === 'today') {
          deadline = new Date(now).setHours(23, 59, 0, 0);
        } else if (this.quickAddState.due === 'tomorrow') {
          deadline = new Date(now + 24 * 3600 * 1000).setHours(23, 59, 0, 0);
        } else if (this.quickAddState.due === 'weekend') {
          const d = new Date(now);
          const day = d.getDay();
          const diff = (6 - day + 7) % 7 || 7;
          deadline = new Date(d.setDate(d.getDate() + diff)).setHours(23, 59, 0, 0);
        } else if (this.quickAddState.due === 'nextweek') {
          deadline = now + 7 * 24 * 3600 * 1000;
        }

        this.store.addTask({
          title,
          description: '',
          category: this.quickAddState.category,
          priority: this.quickAddState.priority,
          deadline,
          estimatedMinutes: 30,
          completed: false,
          subtasks: []
        });

        if (this.dom.quickAddInput) this.dom.quickAddInput.value = '';
        this.sound.playChime();
        this.showToast('Task added. Press N to add another.', 'check_circle');
        this.render();
      });

      // 4-Box Matrix Quick Add Priority Buttons
      document.querySelectorAll('.quadrant-quick-add-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const targetPrio = btn.getAttribute('data-priority') || 'medium';
          this.quickAddState.priority = targetPrio;
          const match = prioOptions.find(o => o.id === targetPrio);
          if (this.dom.quickPrioLabel && match) {
            this.dom.quickPrioLabel.textContent = match.label;
          }
          this.sound.playClick();
          this.dom.quickAddInput?.focus();
          this.showToast(`Quick-Add priority set to ${match ? match.label : targetPrio}`, 'add_task');
        });
      });

      this.dom.filterChips.forEach(chip => {
        chip.addEventListener('click', (e) => {
          this.sound.playClick();
          this.dom.filterChips.forEach(c => c.classList.remove('active'));
          e.currentTarget.classList.add('active');
          this.store.activeFilter = e.currentTarget.getAttribute('data-filter');
          this.render();
        });
      });

      this.dom.categoryFilter.addEventListener('change', (e) => {
        this.store.categoryFilter = e.target.value;
        this.render();
      });

      this.dom.sortSelect.addEventListener('change', (e) => {
        this.store.sortFilter = e.target.value;
        this.render();
      });

      // Mousewheel cycling for Select options: Category, Priority, Filter, and Sort
      const makeSelectScrollable = (selectEl) => {
        if (!selectEl) return;
        selectEl.addEventListener('wheel', (e) => {
          e.preventDefault();
          if (selectEl.options.length <= 1) return;
          const delta = e.deltaY < 0 ? -1 : 1;
          const nextIdx = Math.max(0, Math.min(selectEl.options.length - 1, selectEl.selectedIndex + delta));
          if (nextIdx !== selectEl.selectedIndex) {
            selectEl.selectedIndex = nextIdx;
            selectEl.dispatchEvent(new Event('change', { bubbles: true }));
            this.sound?.playRotaryClick(1.05);
          }
        }, { passive: false });
      };

      makeSelectScrollable(this.dom.categoryFilter);
      makeSelectScrollable(this.dom.sortSelect);
      makeSelectScrollable(this.dom.taskCategorySelect);
      makeSelectScrollable(this.dom.taskPrioritySelect);

      // Quick Add Custom Category Form in Task Modal
      this.dom.btnQuickAddCategory?.addEventListener('click', () => {
        this.sound.playClick();
        this.dom.quickCategoryForm?.classList.toggle('hidden');
        if (!this.dom.quickCategoryForm?.classList.contains('hidden')) {
          this.dom.newCatNameInput?.focus();
        }
      });

      this.dom.closeQuickCatBtn?.addEventListener('click', () => {
        this.dom.quickCategoryForm?.classList.add('hidden');
      });

      let selectedQuickColor = '#38bdf8';
      this.dom.quickCatColorPicker?.querySelectorAll('.cat-color-dot').forEach(dot => {
        dot.addEventListener('click', (e) => {
          this.sound.playClick();
          this.dom.quickCatColorPicker.querySelectorAll('.cat-color-dot').forEach(d => {
            d.classList.remove('active');
            d.setAttribute('aria-pressed', 'false');
          });
          e.currentTarget.classList.add('active');
          e.currentTarget.setAttribute('aria-pressed', 'true');
          selectedQuickColor = e.currentTarget.getAttribute('data-color') || '#38bdf8';
        });
      });

      this.dom.saveNewCategoryBtn?.addEventListener('click', () => {
        const name = this.dom.newCatNameInput?.value.trim();
        if (!name) {
          this.showToast('Add a category name first', 'error');
          return;
        }
        const newCat = this.store.addCustomCategory(name, selectedQuickColor);
        if (newCat) {
          this.populateAllCategorySelects(newCat.id);
          this.dom.quickCategoryForm?.classList.add('hidden');
          if (this.dom.newCatNameInput) this.dom.newCatNameInput.value = '';
          this.showToast(`Added "${newCat.name}"`, 'category');
        }
      });

      this.dom.newCatNameInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.dom.saveNewCategoryBtn?.click();
        }
      });

      // Customizer Add Category
      this.dom.customizerCatAddBtn?.addEventListener('click', () => {
        const name = this.dom.customizerCatNameInput?.value.trim();
        if (!name) return;
        const newCat = this.store.addCustomCategory(name, '#38bdf8');
        if (newCat) {
          this.populateAllCategorySelects();
          if (this.dom.customizerCatNameInput) this.dom.customizerCatNameInput.value = '';
          this.showToast(`Added "${newCat.name}"`, 'category');
        }
      });

      this.dom.customizerCatNameInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.dom.customizerCatAddBtn?.click();
        }
      });

      // Task Creation Trigger (Floating Bottom Frosted Glass FAB)
      this.dom.bottomNewTaskFab?.addEventListener('click', () => {
        this.sound.playClick();
        this.openCreateTaskModal();
      });

      this.dom.closeTaskModalBtn.addEventListener('click', () => this.closeTaskModal());
      this.dom.cancelTaskBtn.addEventListener('click', () => this.closeTaskModal());
      this.dom.taskModal?.addEventListener('click', (e) => {
        if (e.target === this.dom.taskModal) this.closeTaskModal();
      });

      this.dom.taskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleSaveTask();
      });

      this.dom.saveTaskBtn?.addEventListener('click', (e) => {
        if (this.dom.taskForm.checkValidity && !this.dom.taskForm.checkValidity()) {
          this.dom.taskForm.reportValidity();
          return;
        }
        e.preventDefault();
        this.handleSaveTask();
      });

      this.dom.addSubtaskBtn.addEventListener('click', () => this.handleAddPendingSubtask());
      this.dom.newSubtaskInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.handleAddPendingSubtask();
        }
      });

      // Clear Completed Tasks Triggers
      this.dom.clearCompletedBtn?.addEventListener('click', () => {
        this.promptClearCompleted();
      });

      this.dom.quadrantClearCompletedBtn?.addEventListener('click', () => {
        this.promptClearCompleted();
      });

      // Confirmation Modal Actions
      this.dom.confirmModalCancel?.addEventListener('click', () => this.closeConfirmModal());
      this.dom.closeConfirmModalBtn?.addEventListener('click', () => this.closeConfirmModal());
      this.dom.confirmModal?.addEventListener('click', (e) => {
        if (e.target === this.dom.confirmModal) this.closeConfirmModal();
      });
      this.dom.confirmModalProceed?.addEventListener('click', () => this.handleExecuteConfirmedAction());

      // Verification Dismissal
      this.dom.closeVerifBtn.addEventListener('click', () => this.closeVerificationModal());
      this.dom.verificationModal?.addEventListener('click', (e) => {
        if (e.target === this.dom.verificationModal) this.closeVerificationModal();
      });
      this.dom.cancelVerifActionBtn.addEventListener('click', () => this.closeVerificationModal());

      // Zen Focus Mode Cockpit Toggle
      this.dom.toggleZenBtn?.addEventListener('click', () => this.toggleZenMode());
      this.dom.zenExitPill?.addEventListener('click', () => this.toggleZenMode(false));
      this.dom.zenSpotlightExitBtn?.addEventListener('click', () => this.toggleZenMode(false));
      this.dom.zenCompleteTaskBtn?.addEventListener('click', () => {
        if (this.store.boundTask) {
          this.openVerificationModal(this.store.boundTask);
        }
      });

      // HMS Duration Auto-advance
      this.dom.taskEstHours?.addEventListener('input', (e) => {
        if (e.target.value.length >= 2) this.dom.taskEstMinutes?.focus();
      });
      this.dom.taskEstMinutes?.addEventListener('input', (e) => {
        if (e.target.value.length >= 2) this.dom.taskEstSeconds?.focus();
      });

      // Mouse Wheel Scroll on HMS Duration Fields (Adjusts by scrollStep or 1 hr)
      this.dom.taskEstHours?.addEventListener('wheel', (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 1 : -1;
        let val = parseInt(this.dom.taskEstHours.value, 10) || 0;
        val = Math.max(0, Math.min(23, val + delta));
        this.dom.taskEstHours.value = val;
        this.sound.playRotaryClick(delta > 0 ? 1.05 : 0.95);
      }, { passive: false });

      this.dom.taskEstMinutes?.addEventListener('wheel', (e) => {
        e.preventDefault();
        const step = this.customizer?.prefs?.scrollStep || 5;
        const delta = e.deltaY < 0 ? step : -step;
        let val = parseInt(this.dom.taskEstMinutes.value, 10) || 0;
        val = Math.max(0, Math.min(59, val + delta));
        this.dom.taskEstMinutes.value = val;
        this.sound.playRotaryClick(delta > 0 ? 1.05 : 0.95);
      }, { passive: false });

      this.dom.taskEstSeconds?.addEventListener('wheel', (e) => {
        e.preventDefault();
        const step = this.customizer?.prefs?.scrollStep || 5;
        const delta = e.deltaY < 0 ? step : -step;
        let val = parseInt(this.dom.taskEstSeconds.value, 10) || 0;
        val = Math.max(0, Math.min(59, val + delta));
        this.dom.taskEstSeconds.value = val;
        this.sound.playRotaryClick(delta > 0 ? 1.05 : 0.95);
      }, { passive: false });

      // Live Previews for Link & Location
      this.dom.taskLinkInput?.addEventListener('input', () => this.updateInlineLinkPreview());
      this.dom.locateMapBtn?.addEventListener('click', () => this.updateInlineMapPreview());
      this.dom.taskLocationInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.updateInlineMapPreview();
        }
      });

      // Drag and Drop File Attachments
      this.initFileDropzone();

      // Backup & Restore Actions
      this.dom.exportDataBtn?.addEventListener('click', () => this.exportData());
      this.dom.importDataFile?.addEventListener('change', (e) => this.importData(e));

      // Keyboard Shortcuts Reference Modal
      this.dom.shortcutsHelpBtn?.addEventListener('click', () => this.toggleShortcutsModal(true));
      this.dom.closeShortcutsModalBtn?.addEventListener('click', () => this.toggleShortcutsModal(false));
      this.dom.shortcutsModalDoneBtn?.addEventListener('click', () => this.toggleShortcutsModal(false));
      this.dom.shortcutsModal?.addEventListener('click', (e) => {
        if (e.target === this.dom.shortcutsModal) this.toggleShortcutsModal(false);
      });

      // Real-Time Event Stream Modal
      document.getElementById('header-new-task-btn')?.addEventListener('click', () => {
        this.sound.playClick();
        this.openCreateTaskModal();
      });
      // Watermelon-Inspired Continuous Sliding Tab Indicators (Grid/Matrix + Chrono Tabs)
      const initSlidingIndicator = (containerSel, btnSel) => {
        const container = document.querySelector(containerSel);
        if (!container) return;
        container.classList.add('has-sliding-pill');
        let pill = container.querySelector('.sliding-tab-pill');
        if (!pill) {
          pill = document.createElement('span');
          pill.className = 'sliding-tab-pill';
          pill.setAttribute('aria-hidden', 'true');
          container.insertBefore(pill, container.firstChild);
        }
        const positionPill = () => {
          const active = container.querySelector(btnSel + '.active');
          if (!active || !pill) return;
          const left = active.offsetLeft || 0;
          const width = active.offsetWidth || 0;
          if (width > 0) {
            pill.style.transform = `translateX(${left}px)`;
            pill.style.width = `${width}px`;
            pill.style.opacity = '1';
            container.classList.add('pill-ready');
          }
        };
        container.querySelectorAll(btnSel).forEach(btn => {
          btn.addEventListener('click', () => requestAnimationFrame(positionPill));
        });
        if (typeof MutationObserver !== 'undefined') {
          const mo = new MutationObserver(() => requestAnimationFrame(positionPill));
          mo.observe(container, { subtree: true, attributes: true, attributeFilter: ['class'] });
        }
        if (typeof ResizeObserver !== 'undefined') {
          const ro = new ResizeObserver(() => requestAnimationFrame(positionPill));
          ro.observe(container);
        }
        window.addEventListener('resize', positionPill);
        window.addEventListener('dodado:reposition-pills', () => requestAnimationFrame(positionPill));
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(positionPill).catch(() => {});
        }
        setTimeout(positionPill, 60);
        setTimeout(positionPill, 450);
      };
      initSlidingIndicator('.m3-segmented-button-container', '.m3-segment-btn');
      initSlidingIndicator('.clock-mode-tabs', '.chrono-tab-btn');

      // Watermelon-Inspired Floating Scroll Island (progress + quick-add + smooth back-to-top)
      const scrollIsland = document.getElementById('scroll-island');
      const scrollIslandFill = document.getElementById('scroll-island-progress-fill');
      const scrollIslandCount = document.getElementById('scroll-island-count');
      const updateScrollIsland = () => {
        if (!scrollIsland) return;
        const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
        const docH = Math.max(1, (document.documentElement.scrollHeight || 0) - window.innerHeight);
        const pct = Math.max(0, Math.min(100, Math.round((scrollY / docH) * 100)));
        const anyModalOpen = Boolean(document.querySelector('.m3-modal-scrim:not(.hidden)'));
        const isZen = document.body.classList.contains('zen-mode-active');
        const show = scrollY > 220 && !anyModalOpen && !isZen;
        scrollIsland.hidden = !show;
        scrollIsland.classList.toggle('is-visible', show);
        if (scrollIslandFill) scrollIslandFill.style.width = `${pct}%`;
        if (scrollIslandCount) {
          const openCount = (this.store?.tasks || []).filter(t => !t.completed).length;
          scrollIslandCount.textContent = `${openCount} open`;
        }
      };
      this.updateScrollIsland = updateScrollIsland;
      window.addEventListener('scroll', updateScrollIsland, { passive: true });
      document.getElementById('scroll-island-top-btn')?.addEventListener('click', () => {
        this.sound.playClick();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      document.getElementById('scroll-island-add-btn')?.addEventListener('click', () => {
        this.sound.playClick();
        this.openCreateTaskModal();
      });

      // Universal Mousewheel Ergonomics for ALL Toggle Switches, Dropdowns & Volume Sliders
      const switchCooldowns = new WeakMap();
      document.querySelectorAll('.m3-switch').forEach(sw => {
        sw.addEventListener('wheel', (e) => {
          const input = sw.querySelector('input[type="checkbox"]');
          if (!input || input.disabled) return;
          e.preventDefault();
          e.stopPropagation();
          const now = Date.now();
          if (now - (switchCooldowns.get(input) || 0) < 140) return;
          switchCooldowns.set(input, now);
          const nextVal = e.deltaY < 0; // scroll up = ON, scroll down = OFF
          if (input.checked !== nextVal) {
            input.checked = nextVal;
            input.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }, { passive: false });
      });

      const selectWheelCooldowns = new WeakMap();
      document.querySelectorAll('select.m3-native-select, select.clock-task-dropdown').forEach(sel => {
        if (sel.dataset.wheelBound === '1') return;
        sel.dataset.wheelBound = '1';
        sel.addEventListener('wheel', (e) => {
          if (sel.disabled || sel.options.length <= 1) return;
          e.preventDefault();
          e.stopPropagation();
          const now = Date.now();
          if (now - (selectWheelCooldowns.get(sel) || 0) < 110) return;
          selectWheelCooldowns.set(sel, now);
          const dir = e.deltaY > 0 ? 1 : -1;
          const nextIdx = Math.max(0, Math.min(sel.options.length - 1, sel.selectedIndex + dir));
          if (nextIdx !== sel.selectedIndex) {
            sel.selectedIndex = nextIdx;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }, { passive: false });
      });

      ['sound-pop-volume', 'pref-master-volume'].forEach(id => {
        const slider = document.getElementById(id);
        if (!slider) return;
        slider.addEventListener('wheel', (e) => {
          if (slider.disabled) return;
          e.preventDefault();
          e.stopPropagation();
          const step = e.deltaY < 0 ? 5 : -5;
          const cur = parseInt(slider.value, 10) || 0;
          const next = Math.max(0, Math.min(100, cur + step));
          if (next !== cur) {
            slider.value = String(next);
            slider.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }, { passive: false });
      });

      // Settings Category Rail Switcher
      const settingsNavBtns = document.querySelectorAll('.settings-nav-btn');
      const settingsPanes = document.querySelectorAll('.settings-pane');
      const activateSettingsTab = (target) => {
        settingsNavBtns.forEach(b => {
          const active = b.dataset.settingsTab === target;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        settingsPanes.forEach(pane => {
          const active = pane.dataset.settingsPane === target;
          pane.classList.toggle('active', active);
          pane.hidden = !active;
        });
      };
      settingsNavBtns.forEach((btn, idx) => {
        btn.addEventListener('click', () => {
          this.sound.playClick();
          activateSettingsTab(btn.dataset.settingsTab);
        });
        btn.addEventListener('keydown', (e) => {
          if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(e.key)) return;
          e.preventDefault();
          const dir = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : -1;
          const next = settingsNavBtns[(idx + dir + settingsNavBtns.length) % settingsNavBtns.length];
          next?.focus();
          next?.click();
        });
      });

      document.getElementById('open-stream-from-settings-btn')?.addEventListener('click', () => {
        this.sound.playClick();
        this.customizer?.closeModal?.();
        this.openStreamModal();
      });
      document.getElementById('sync-retry-btn')?.addEventListener('click', () => {
        this.hideSyncErrorBanner();
        this.auth?.syncToCloud?.(true);
      });
      document.getElementById('sync-error-dismiss-btn')?.addEventListener('click', () => this.hideSyncErrorBanner());

      this.dom.openStreamModalBtn?.addEventListener('click', () => this.openStreamModal());
      this.dom.closeStreamModalBtn?.addEventListener('click', () => this.closeStreamModal());
      this.dom.closeStreamDoneBtn?.addEventListener('click', () => this.closeStreamModal());
      this.dom.streamSeedBurstBtn?.addEventListener('click', () => this.streamClient?.seedDemoBurst(10));
      this.dom.streamToggleDemoBtn?.addEventListener('click', () => this.toggleStreamDemoMode());
      this.dom.streamClearBufferBtn?.addEventListener('click', () => this.streamClient?.clearAll());
      this.dom.streamModal?.addEventListener('click', (e) => {
        if (e.target === this.dom.streamModal) this.closeStreamModal();
      });

      // Global Keyboard Shortcuts
      window.addEventListener('keydown', (e) => {
        // Cmd/Ctrl+K: Instant focus search query input
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !e.altKey && !e.isComposing) {
          e.preventDefault();
          this.dom.searchInput?.focus();
          this.dom.searchInput?.select();
          return;
        }

        if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
        const inInput = ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement?.tagName)
          || document.activeElement?.isContentEditable;

        if (e.key === 'Escape') {
          if (e._dodadoHandled) return;
          const sp = document.getElementById('sound-quick-popover');
          const sb = document.getElementById('toggle-sound-btn');
          if (sp && !sp.classList.contains('hidden')) {
            sp.classList.add('hidden');
            sb?.setAttribute('aria-expanded', 'false');
            sb?.classList.remove('is-open');
            return;
          }
          // 1. Topmost open modal (all 10 modals supported)
          if (this.dom.confirmModal && !this.dom.confirmModal.classList.contains('hidden')) {
            this.closeConfirmModal();
            return;
          }
          if (this.dom.verificationModal && !this.dom.verificationModal.classList.contains('hidden')) {
            this.closeVerificationModal();
            return;
          }
          if (this.auth?.dom?.authModal && !this.auth.dom.authModal.classList.contains('hidden')) {
            this.auth.closeInAppAuthModal();
            return;
          }
          if (this.auth?.dom?.mergeAccountModal && !this.auth.dom.mergeAccountModal.classList.contains('hidden')) {
            this.auth.dom.mergeAccountModal.classList.add('hidden');
            return;
          }
          if (this.dom.streamModal && !this.dom.streamModal.classList.contains('hidden')) {
            this.closeStreamModal();
            return;
          }
          if (this.auth?.dom?.accountModal && !this.auth.dom.accountModal.classList.contains('hidden')) {
            this.auth.closeAccountModal();
            return;
          }
          if (this.aiBridge?.dom?.aiBridgeModal && !this.aiBridge.dom.aiBridgeModal.classList.contains('hidden')) {
            this.aiBridge.closeModal();
            return;
          }
          if (this.dom.shortcutsModal && !this.dom.shortcutsModal.classList.contains('hidden')) {
            this.toggleShortcutsModal(false);
            return;
          }
          if (this.customizer && !this.customizer.modal?.classList.contains('hidden')) {
            this.customizer.closeModal();
            return;
          }
          if (this.dom.taskModal && !this.dom.taskModal.classList.contains('hidden')) {
            this.closeTaskModal();
            return;
          }
          // 2. Active search / quick-add inputs
          if (document.activeElement === this.dom.searchInput && this.store.searchQuery) {
            this.dom.clearSearchBtn.click();
            return;
          }
          if (document.activeElement === this.dom.quickAddInput) {
            this.dom.quickAddInput.blur();
            return;
          }
          // 3. Slide-over mobile Chrono drawer
          const drawer = document.getElementById('clock-sidebar');
          if (drawer?.classList.contains('drawer-open')) {
            drawer.classList.remove('drawer-open');
            document.getElementById('toggle-clock-sidebar-btn')?.focus();
            return;
          }
          // 4. Zen focus mode
          if (document.body.classList.contains('zen-mode-active')) {
            this.toggleZenMode(false);
          }
        } else if (!inInput) {
          const hasOpenModal = !!(document.querySelector && document.querySelector('.m3-modal-scrim:not(.hidden)'));
          if (hasOpenModal) return;
          if (e.key === 'n' || e.key === 'N') {
            e.preventDefault();
            this.sound.playClick();
            if (this.dom.quickAddInput) {
              this.dom.quickAddInput.focus();
              this.dom.quickAddInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else {
              this.openCreateTaskModal();
            }
          } else if (e.key === 't' || e.key === 'T') {
            e.preventDefault();
            this.customizer?.toggleModal();
          } else if (e.key === '/') {
            e.preventDefault();
            if (this.dom.searchInput) {
              this.dom.searchInput.focus();
              this.dom.searchInput.select();
              this.dom.searchInput.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
            } else if (this.dom.quickAddInput) {
              this.dom.quickAddInput.focus();
              this.dom.quickAddInput.select();
            }
          } else if (e.key === ' ') {
            e.preventDefault();
            this.chronoClock.toggleTimer();
          } else if (e.key === 'r' || e.key === 'R') {
            e.preventDefault();
            this.chronoClock.resetTimer();
          } else if (e.key === 's' || e.key === 'S') {
            if (this.chronoClock.sessionType === 'break') {
              e.preventDefault();
              this.chronoClock.skipBreak();
            }
          } else if (e.key === '1') {
            e.preventDefault();
            this.dom.viewGridBtn?.click();
          } else if (e.key === '2') {
            e.preventDefault();
            this.dom.viewMatrixBtn?.click();
          } else if (e.key === 'z' || e.key === 'Z') {
            e.preventDefault();
            this.toggleZenMode();
          } else if (e.key === 'm' || e.key === 'M') {
            e.preventDefault();
            const on = this.sound.toggle();
            const pct = Math.round((this.sound.masterVolume ?? 0.8) * 100);
            const spPct = document.getElementById('sound-pop-pct');
            const spMute = document.getElementById('sound-pop-mute-toggle');
            const spVol = document.getElementById('sound-pop-volume');
            if (spPct) spPct.textContent = on ? `${pct}%` : 'Muted';
            if (spMute) spMute.checked = on;
            if (spVol) spVol.disabled = !on;
            if (this.customizer) {
              this.customizer.prefs.masterSound = on;
              const prefToggle = document.getElementById('pref-master-sound');
              if (prefToggle) prefToggle.checked = on;
              this.customizer.savePrefs();
            }
            this.dom.soundOnSvg?.classList.toggle('hidden', !on);
            this.dom.soundOffSvg?.classList.toggle('hidden', on);
            if (on) this.sound.playClick();
          } else if (e.key === '?') {
            e.preventDefault();
            this.toggleShortcutsModal();
          }
        }
      });
    }

    // ------------------------------------------------------------------------
    // Notification Toast & Modal Routines
    // ------------------------------------------------------------------------
    showToast(message, icon = 'info', options = null) {
      if (!this.dom.frostToast) return;
      this.dom.toastMessage.textContent = message;
      this.dom.toastIcon.textContent = icon;

      const actionBtn = document.getElementById('toast-action-btn');
      if (actionBtn) {
        if (options && typeof options.onAction === 'function') {
          actionBtn.textContent = options.actionLabel || 'Undo';
          actionBtn.classList.remove('hidden');
          actionBtn.onclick = () => {
            clearTimeout(this.toastTimer);
            this.dom.frostToast?.classList.add('hidden');
            actionBtn.classList.add('hidden');
            options.onAction();
          };
        } else {
          actionBtn.classList.add('hidden');
          actionBtn.onclick = null;
        }
      }

      this.dom.frostToast.classList.remove('hidden');
      clearTimeout(this.toastTimer);
      const duration = (options && options.duration) ? options.duration : (options?.onAction ? 6000 : 3200);
      this.toastTimer = setTimeout(() => {
        this.dom.frostToast?.classList.add('hidden');
        if (actionBtn) {
          actionBtn.classList.add('hidden');
          actionBtn.onclick = null;
        }
      }, duration);
    }

    openConfirmDialog({ title, message, confirmLabel = 'Confirm', onConfirm }) {
      if (!this.dom.confirmModal) {
        if (typeof onConfirm === 'function') onConfirm();
        return;
      }
      this.dom.confirmModalTitle.textContent = title || 'Confirm';
      this.dom.confirmModalMessage.textContent = message || '';
      if (this.dom.confirmModalProceed) {
        this.dom.confirmModalProceed.textContent = confirmLabel;
      }
      this.pendingConfirmAction = 'custom_callback';
      this.pendingConfirmCallback = onConfirm || null;
      this.dom.confirmModal.classList.remove('hidden');
    }

    promptClearCompleted() {
      const completedCount = this.store.tasks.filter(t => t.completed).length;
      if (completedCount === 0) {
        this.showToast('No completed tasks to clear.', 'check_circle');
        return;
      }

      this.dom.confirmModalTitle.textContent = 'Clear Completed Tasks';
      this.dom.confirmModalMessage.textContent = completedCount === 1 ? 'Delete 1 completed task? This cannot be undone.' : `Delete all ${completedCount} completed tasks? This cannot be undone.`;
      if (this.dom.confirmModalProceed) {
        this.dom.confirmModalProceed.textContent = 'Delete Permanently';
      }
      this.pendingConfirmCallback = null;
      this.pendingConfirmAction = 'clear_completed';
      this.dom.confirmModal.classList.remove('hidden');
    }

    closeConfirmModal() {
      this.dom.confirmModal.classList.add('hidden');
      this.pendingConfirmAction = null;
      this.pendingConfirmCallback = null;
    }

    handleExecuteConfirmedAction() {
      if (this.pendingConfirmAction === 'clear_completed') {
        const cleared = this.store.clearCompletedTasks();
        this.sound.playClick();
        this.closeConfirmModal();
        this.showToast(`Permanently deleted ${cleared} completed task${cleared === 1 ? '' : 's'}.`, 'delete_forever');
        this.render();
      } else if (this.pendingConfirmAction === 'custom_callback') {
        const cb = this.pendingConfirmCallback;
        this.sound.playClick();
        this.closeConfirmModal();
        if (typeof cb === 'function') cb();
      }
    }

    // ------------------------------------------------------------------------
    // Zen Focus Cockpit & Distraction-Free Flow
    // ------------------------------------------------------------------------
    toggleZenMode(forcedState) {
      const isCurrentlyZen = document.body.classList.contains('zen-mode-active');
      const targetState = typeof forcedState === 'boolean' ? forcedState : !isCurrentlyZen;

      document.body.classList.toggle('zen-mode-active', targetState);
      this.sound.playClick();

      if (targetState) {
        window.scrollTo({ top: 0, behavior: 'auto' });
        this.renderZenSpotlight();
        this.showToast('Zen mode on (Esc or Z to exit)', 'filter_center_focus');
      } else {
        if (this.dom.zenTaskSpotlight) {
          this.dom.zenTaskSpotlight.classList.add('hidden');
        }
        const layout = document.querySelector('.m3-main-layout');
        layout?.classList.remove('has-spotlight');
        this.showToast('Zen mode off', 'fullscreen_exit');
        this.updateFabPosition();
      }
    }

    renderZenSpotlight() {
      if (!this.dom.zenTaskSpotlight) return;
      const layout = document.querySelector('.m3-main-layout');
      const task = this.store.boundTask;

      if (!task) {
        layout?.classList.remove('has-spotlight');
        this.dom.zenTaskSpotlight.classList.add('hidden');
        this.dom.zenSpotlightTitle.textContent = 'General focus';
        this.dom.zenSpotlightDesc.textContent = 'Pick a task in the timer to see its notes, checklist, links, and files here.';
        this.dom.zenSpotlightMeta.innerHTML = '';
        this.dom.zenMilestonesWrap?.classList.add('hidden');
        this.dom.zenMediaWrap?.classList.add('hidden');
        this.dom.zenMapWrap?.classList.add('hidden');
        this.dom.zenAttachmentsWrap?.classList.add('hidden');
        this.dom.zenSpotlightFooter?.classList.add('hidden');
        return;
      }

      this.dom.zenTaskSpotlight.classList.remove('hidden');

      layout?.classList.add('has-spotlight');
      this.dom.zenSpotlightTitle.textContent = task.title;
      this.dom.zenSpotlightDesc.textContent = task.description || 'No notes for this one yet.';

      this.dom.zenSpotlightMeta.innerHTML = `
        <span class="m3-assist-chip">${this.escapeHTML(task.category)}</span>
        <span class="m3-priority-badge priority-${task.priority}">${task.priority.toUpperCase()}</span>
        <span class="m3-assist-chip">${task.estimatedMinutes || 25} min target</span>
      `;

      // Milestones Checklist in Zen Mode
      if (task.subtasks && task.subtasks.length > 0) {
        this.dom.zenMilestonesWrap?.classList.remove('hidden');
        if (this.dom.zenMilestonesList) {
          this.dom.zenMilestonesList.innerHTML = '';
          task.subtasks.forEach(s => {
            const li = document.createElement('li');
            li.className = s.completed ? 'done' : '';
            li.innerHTML = `
              <label class="m3-checkbox-container">
                <input type="checkbox" class="m3-checkbox-input" aria-label="${escapeAttr(s.text)}" ${s.completed ? 'checked' : ''}>
              </label>
              <span>${this.escapeHTML(s.text)}</span>
            `;
            li.querySelector('input').addEventListener('change', (e) => {
              s.completed = e.target.checked;
              task.updatedAt = Date.now();
              li.classList.toggle('done', s.completed);
              this.sound.playClick();
              this.store.saveTasks();
              this.render();
            });
            this.dom.zenMilestonesList.appendChild(li);
          });
        }
      } else {
        this.dom.zenMilestonesWrap?.classList.add('hidden');
      }

      // YouTube Media Embed in Zen Mode
      const ytId = this.extractYouTubeId(task.link);
      if (ytId) {
        this.dom.zenMediaWrap?.classList.remove('hidden');
        if (this.dom.zenVideoFrame) {
          this.dom.zenVideoFrame.innerHTML = this.buildYouTubeEmbedHTML(ytId, task.title);
        }
      } else {
        this.dom.zenMediaWrap?.classList.add('hidden');
        if (this.dom.zenVideoFrame) this.dom.zenVideoFrame.innerHTML = '';
      }

      // OpenStreetMap Location in Zen Mode
      if (task.location) {
        this.dom.zenMapWrap?.classList.remove('hidden');
        if (this.dom.zenMapFrame) {
          this.dom.zenMapFrame.innerHTML = `
            <div class="osm-map-embed-wrap">
              <iframe width="100%" height="180" frameborder="0" scrolling="no" src="https://maps.google.com/maps?q=${encodeURIComponent(task.location)}&t=&z=14&ie=UTF8&iwloc=&output=embed" class="osm-map-iframe" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin"></iframe>
              <div class="osm-map-bar">
                <span class="osm-location-text">${this.escapeHTML(task.location)}</span>
                <a href="https://www.openstreetmap.org/search?query=${encodeURIComponent(task.location)}" target="_blank" rel="noopener noreferrer" class="osm-ext-link">
                  OpenStreetMap <span class="material-symbols-rounded">open_in_new</span>
                </a>
              </div>
            </div>
          `;
        }
      } else {
        this.dom.zenMapWrap?.classList.add('hidden');
        if (this.dom.zenMapFrame) this.dom.zenMapFrame.innerHTML = '';
      }

      // Attachments in Zen Mode
      if (task.attachments && task.attachments.length > 0) {
        this.dom.zenAttachmentsWrap?.classList.remove('hidden');
        if (this.dom.zenAttachmentsList) {
          this.dom.zenAttachmentsList.innerHTML = task.attachments.map(att => `
            <div class="card-attachment-pill" title="${this.escapeHTML(att.name)} (${this.escapeHTML(String(att.size || ""))})">
              ${att.dataUrl && att.type && att.type.startsWith('image/') ? `
                <img src="${escapeAttr(sanitizeImageDataUrl(att.dataUrl))}" class="attachment-thumb" alt="${this.escapeHTML(att.name)}">
              ` : `
                <span class="material-symbols-rounded">${this.getFileIcon(att.type)}</span>
              `}
              <span>${this.escapeHTML(att.name)}</span>
            </div>
          `).join('');
        }
      } else {
        this.dom.zenAttachmentsWrap?.classList.add('hidden');
        if (this.dom.zenAttachmentsList) this.dom.zenAttachmentsList.innerHTML = '';
      }

      this.dom.zenSpotlightFooter?.classList.remove('hidden');
    }

    // ------------------------------------------------------------------------
    // Keyboard Shortcuts Cheat Sheet Reference Modal
    // ------------------------------------------------------------------------
    toggleShortcutsModal(show) {
      if (!this.dom.shortcutsModal) return;
      const isVisible = !this.dom.shortcutsModal.classList.contains('hidden');
      const targetState = typeof show === 'boolean' ? show : !isVisible;

      if (targetState) {
        this.dom.shortcutsModal.classList.remove('hidden');
        this.sound.playClick();
      } else {
        this.dom.shortcutsModal.classList.add('hidden');
      }
    }

    // ------------------------------------------------------------------------
    // JSON Data Backup & Restore
    // ------------------------------------------------------------------------
    exportData() {
      try {
        const payload = {
          version: '1.0',
          appName: 'FrostFocus Workspace',
          exportTimestamp: new Date().toISOString(),
          tasks: this.store.tasks,
          dailyStats: {
            date: new Date().toDateString(),
            focusMinutes: this.chronoClock.dailyFocusMinutes,
            sessions: this.chronoClock.dailySessionsCount
          }
        };

        const jsonStr = JSON.stringify(payload, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const filename = `frostfocus-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.sound.playChime();
        this.showToast('Workspace backup downloaded successfully', 'download_done');
      } catch (err) {
        console.error('Export failed:', err);
        this.showToast('Failed to export backup.', 'error');
      }
    }

    importData(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        this.showToast('Backup file exceeds 5 MB safety limit.', 'error');
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target.result);
          if (Array.isArray(parsed.tasks)) {
            const safeTasks = stripUnsafeKeys(parsed.tasks).slice(0, 2000).map(t => this.store.normalizeTask(t)).filter(Boolean);
            this.openConfirmDialog({
              title: 'Restore backup',
              message: `Merge ${safeTasks.length} task${safeTasks.length === 1 ? '' : 's'} from this backup with your current workspace?`,
              confirmLabel: 'Restore',
              onConfirm: () => {
                const existingIds = new Set(this.store.tasks.map(t => t.id));
                let addedCount = 0;
                safeTasks.forEach(t => {
                  if (!existingIds.has(t.id)) {
                    this.store.tasks.push(t);
                    existingIds.add(t.id);
                    addedCount++;
                  }
                });
                this.store.saveTasks();
                this.render();
                this.sound.playChime();
                this.showToast(`Restored ${addedCount} task${addedCount === 1 ? '' : 's'} from backup.`, 'cloud_done');
              }
            });
          } else {
            this.showToast('Invalid backup file format.', 'error');
          }
        } catch (err) {
          console.error('Import parse error:', err);
          this.showToast('Error reading JSON backup file.', 'error');
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file);
    }

    setTimelineHorizonStep(step) {
      this.store.timelineHorizonStep = step;
      this.dom.milestoneChips.forEach(chip => {
        const cStep = parseInt(chip.getAttribute('data-step'), 10);
        chip.classList.toggle('active', cStep === step);
      });

      const captions = [
        'All dates',
        'Overdue',
        'Due in 6 hours',
        'Due in 24 hours',
        'Later (72h+)'
      ];
      this.dom.timelineStatusBadge.textContent = captions[step] || 'Timeline Filtered';
      this.render();
    }

    // ------------------------------------------------------------------------
    // 6. Tactile Material 3 Friction Swiper ("Slide to Complete")
    // ------------------------------------------------------------------------
    initModalFocusTrap() {
      if (typeof MutationObserver === 'undefined') return;
      const getFocusable = (root) => Array.from(root.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter(el => !el.hidden && el.offsetParent !== null);

      const getTopModal = () => {
        const open = Array.from(document.querySelectorAll('.m3-modal-scrim:not(.hidden)'));
        return open.length ? open[open.length - 1] : null;
      };

      const prevFocusMap = new Map();
      const scrims = document.querySelectorAll('.m3-modal-scrim');
      const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          const modal = m.target;
          const isOpen = !modal.classList.contains('hidden');
          const wasOpen = modal.dataset.trapOpen === '1';
          if (isOpen && !wasOpen) {
            modal.dataset.trapOpen = '1';
            if (document.activeElement && !modal.contains(document.activeElement)) {
              prevFocusMap.set(modal, document.activeElement);
            }
            setTimeout(() => {
              if (modal.classList.contains('hidden') || modal.contains(document.activeElement)) return;
              const focusables = getFocusable(modal);
              const preferred = modal.querySelector('[autofocus]') || focusables[0];
              preferred?.focus();
            }, 30);
          } else if (!isOpen && wasOpen) {
            modal.dataset.trapOpen = '0';
            const returnEl = prevFocusMap.get(modal);
            prevFocusMap.delete(modal);
            if (!getTopModal() && returnEl && returnEl.isConnected && typeof returnEl.focus === 'function') {
              returnEl.focus();
            }
          }
        }
      });

      scrims.forEach(s => {
        s.dataset.trapOpen = s.classList.contains('hidden') ? '0' : '1';
        observer.observe(s, { attributes: true, attributeFilter: ['class'] });
      });

      document.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab') return;
        const modal = getTopModal();
        if (!modal) return;
        const focusables = getFocusable(modal);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!modal.contains(document.activeElement)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      });
    }

    initVerificationSwiper() {
      const track = this.dom.sliderTrack;
      const thumb = this.dom.sliderThumb;

      const getClientX = (e) => (e.touches ? e.touches[0].clientX : e.clientX);

      const startDrag = (e) => {
        if (!this.activeVerifyingTask) return;
        this.sliderDragging = true;
        this.sliderStartX = getClientX(e);
        this.sliderMaxDist = track.clientWidth - thumb.clientWidth - 8;
        thumb.style.transition = 'none';
        this.dom.sliderFill.style.transition = 'none';
      };

      const onDrag = (e) => {
        if (!this.sliderDragging) return;
        const delta = getClientX(e) - this.sliderStartX;
        this.sliderCurrentX = Math.max(0, Math.min(this.sliderMaxDist, delta));

        thumb.style.transform = `translateX(${this.sliderCurrentX}px)`;
        this.dom.sliderFill.style.width = `${this.sliderCurrentX + 24}px`;

        const ratio = this.sliderCurrentX / this.sliderMaxDist;
        if (ratio >= 0.85) {
          this.dom.sliderTrackText.textContent = 'Release to verify';
          this.dom.sliderTrackText.style.color = '#a6f0ba';
        } else {
          this.dom.sliderTrackText.textContent = 'Slide to complete →';
          this.dom.sliderTrackText.style.color = 'var(--md-sys-color-outline)';
        }
        thumb.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
      };

      const endDrag = () => {
        if (!this.sliderDragging) return;
        this.sliderDragging = false;
        const ratio = this.sliderCurrentX / this.sliderMaxDist;

        if (ratio >= 0.85) {
          completeSlider();
        } else {
          thumb.style.transition = 'transform 0.25s cubic-bezier(0.2, 0, 0, 1)';
          this.dom.sliderFill.style.transition = 'width 0.25s cubic-bezier(0.2, 0, 0, 1)';
          thumb.style.transform = 'translateX(0)';
          this.dom.sliderFill.style.width = '0';
          this.dom.sliderTrackText.textContent = 'Slide to complete →';
          this.dom.sliderTrackText.style.color = 'var(--md-sys-color-outline)';
          thumb.setAttribute('aria-valuenow', '0');
          this.sliderCurrentX = 0;
        }
      };

      const completeSlider = () => {
        if (!this.activeVerifyingTask) return;
        const maxDist = Math.max(0, track.clientWidth - thumb.clientWidth - 8);
        thumb.style.transition = 'transform 0.15s ease';
        thumb.style.transform = `translateX(${maxDist}px)`;
        this.dom.sliderFill.style.width = '100%';
        thumb.setAttribute('aria-valuenow', '100');

        this.sound.playChime();
        this.confetti.burst();

        const task = this.activeVerifyingTask;
        this.activeVerifyingTask = null;
        setTimeout(() => {
          this.completeTask(task);
          this.closeVerificationModal();
        }, 240);
      };

      thumb.addEventListener('keydown', (e) => {
        if (!this.activeVerifyingTask) return;
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'End') {
          e.preventDefault();
          completeSlider();
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault();
          const maxDist = Math.max(1, track.clientWidth - thumb.clientWidth - 8);
          this.sliderCurrentX = Math.min(maxDist, this.sliderCurrentX + maxDist * 0.25);
          thumb.style.transition = 'transform 0.12s ease';
          thumb.style.transform = `translateX(${this.sliderCurrentX}px)`;
          this.dom.sliderFill.style.width = `${this.sliderCurrentX + 24}px`;
          const pct = Math.round((this.sliderCurrentX / maxDist) * 100);
          thumb.setAttribute('aria-valuenow', String(pct));
          if (this.sliderCurrentX / maxDist >= 0.85) completeSlider();
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'Home') {
          e.preventDefault();
          const maxDist = Math.max(1, track.clientWidth - thumb.clientWidth - 8);
          this.sliderCurrentX = e.key === 'Home' ? 0 : Math.max(0, this.sliderCurrentX - maxDist * 0.25);
          thumb.style.transform = `translateX(${this.sliderCurrentX}px)`;
          this.dom.sliderFill.style.width = this.sliderCurrentX > 0 ? `${this.sliderCurrentX + 24}px` : '0';
          thumb.setAttribute('aria-valuenow', String(Math.round((this.sliderCurrentX / maxDist) * 100)));
        }
      });

      thumb.addEventListener('mousedown', startDrag);
      window.addEventListener('mousemove', onDrag);
      window.addEventListener('mouseup', endDrag);

      thumb.addEventListener('touchstart', startDrag, { passive: true });
      window.addEventListener('touchmove', onDrag, { passive: true });
      window.addEventListener('touchend', endDrag);
    }

    openVerificationModal(task) {
      this.activeVerifyingTask = task;
      this.dom.verifTaskTitle.textContent = task.title;
      this.dom.verifTaskCat.textContent = task.category;
      this.dom.verifTaskMeta.textContent = `${task.priority.toUpperCase()} Priority • Est. ${task.estimatedMinutes}m`;

      this.dom.sliderThumb.style.transform = 'translateX(0)';
      this.dom.sliderThumb.setAttribute('aria-valuenow', '0');
      this.dom.sliderFill.style.width = '0';
      this.dom.sliderTrackText.textContent = 'Slide to complete →';
      this.dom.sliderTrackText.style.color = 'var(--md-sys-color-outline)';
      this.sliderCurrentX = 0;

      this.dom.verificationModal.classList.remove('hidden');
      setTimeout(() => this.dom.sliderThumb?.focus(), 60);
    }

    closeVerificationModal() {
      this.dom.verificationModal.classList.add('hidden');
      this.activeVerifyingTask = null;
    }

    completeTask(task) {
      this.store.toggleTask(task.id, true);

      // If this was the bound task, clear binding
      if (this.store.boundTask && this.store.boundTask.id === task.id) {
        this.chronoClock.unbindTask();
      }

      this.render();
    }

    // ------------------------------------------------------------------------
    // 7. Subtle Visual Decay Engine
    // ------------------------------------------------------------------------
    getDecay(task) {
      if (task.completed) return { level: 0, text: 'Done', isOverdue: false, remainingMs: 0 };

      const now = this.store.getEffectiveTime();
      const deadline = new Date(task.deadline).getTime();
      const createdAt = new Date(task.createdAt).getTime();

      const remainingMs = deadline - now;
      const totalSpan = Math.max(1, deadline - createdAt);
      const elapsed = Math.max(0, now - createdAt);
      const ratio = elapsed / totalSpan;

      if (remainingMs <= 0) {
        return { level: 3, text: 'Overdue', isOverdue: true, remainingMs };
      }
      if (ratio >= 0.8 || remainingMs < 6 * 3600 * 1000) {
        return { level: 2, text: 'Decaying', isOverdue: false, remainingMs };
      }
      if (ratio >= 0.45 || remainingMs < 24 * 3600 * 1000) {
        return { level: 1, text: 'Aging', isOverdue: false, remainingMs };
      }
      return { level: 0, text: 'Pristine', isOverdue: false, remainingMs };
    }

    formatTime(ms) {
      if (ms <= 0) {
        const over = Math.abs(ms);
        const h = Math.floor(over / 3600000);
        const m = Math.floor((over % 3600000) / 60000);
        return `Overdue by ${h}h ${m}m`;
      }
      const h = Math.floor(ms / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      return `${h}h ${m}m left`;
    }

    // ------------------------------------------------------------------------
    // 8. Filtering & Timeline Horizon
    // ------------------------------------------------------------------------
    getFilteredTasks() {
      let list = [...this.store.tasks];
      const now = this.store.getEffectiveTime();

      if (this.store.timelineHorizonStep === 1) {
        list = list.filter(t => !t.completed && (new Date(t.deadline).getTime() - now) <= 0);
      } else if (this.store.timelineHorizonStep === 2) {
        list = list.filter(t => {
          const rem = new Date(t.deadline).getTime() - now;
          return !t.completed && rem > 0 && rem <= 6 * 3600 * 1000;
        });
      } else if (this.store.timelineHorizonStep === 3) {
        list = list.filter(t => {
          const rem = new Date(t.deadline).getTime() - now;
          return !t.completed && rem > 0 && rem <= 24 * 3600 * 1000;
        });
      } else if (this.store.timelineHorizonStep === 4) {
        list = list.filter(t => {
          const rem = new Date(t.deadline).getTime() - now;
          return !t.completed && rem > 72 * 3600 * 1000;
        });
      }

      if (this.store.activeFilter === 'today') {
        const startOfDay = new Date(now).setHours(0, 0, 0, 0);
        const endOfDay = new Date(now).setHours(23, 59, 59, 999);
        list = list.filter(t => {
          const d = new Date(t.deadline).getTime();
          return !t.completed && d >= startOfDay && d <= endOfDay;
        });
      } else if (this.store.activeFilter === 'pending' || this.store.activeFilter === 'active') {
        list = list.filter(t => !t.completed);
      } else if (this.store.activeFilter === 'urgent') {
        list = list.filter(t => !t.completed && this.getDecay(t).level >= 2);
      } else if (this.store.activeFilter === 'completed') {
        list = list.filter(t => t.completed);
      }

      if (this.store.categoryFilter !== 'all') {
        list = list.filter(t => (t.category || 'academic') === this.store.categoryFilter);
      }

      if (this.store.searchQuery) {
        const q = this.store.searchQuery.toLowerCase();
        list = list.filter(t =>
          (t.title || '').toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q)
        );
      }

      list.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        if (this.store.sortFilter === 'urgency') {
          return this.getDecay(b).level - this.getDecay(a).level;
        }
        if (this.store.sortFilter === 'deadline') {
          return new Date(a.deadline) - new Date(b.deadline);
        }
        if (this.store.sortFilter === 'priority') {
          const weights = { critical: 4, high: 3, medium: 2, low: 1 };
          return (weights[b.priority] || 1) - (weights[a.priority] || 1);
        }
        return 0;
      });

      return list;
    }

    // ------------------------------------------------------------------------
    // 9. Render Routines & Expressive Systems
    // ------------------------------------------------------------------------
    initExpressiveLoader(durationMs = 1800) {
      const loader = document.getElementById('m3-expressive-loader');
      const bar = document.getElementById('expressive-progress-bar');
      if (!loader) return;

      let isDismissed = false;
      const dismiss = () => {
        if (isDismissed) return;
        isDismissed = true;
        loader.classList.add('loader-fade-out');
        this.sound.playTone(520, 0.12, 0.03, 'sine');
        setTimeout(() => {
          loader.style.display = 'none';
        }, 460);
      };

      // Tap or press any key to enter immediately ("make it slow, keep it fast")
      loader.addEventListener('click', dismiss, { once: true });
      window.addEventListener('keydown', dismiss, { once: true });

      const startTime = performance.now();
      const step = () => {
        if (isDismissed) return;
        const elapsed = performance.now() - startTime;
        const progress = Math.min(1, elapsed / durationMs);

        if (bar) bar.style.width = `${progress * 100}%`;

        if (progress < 1) {
          requestAnimationFrame(step);
        } else {
          dismiss();
        }
      };

      requestAnimationFrame(step);
    }

    updateFabPosition() {
      const sidebar = this.dom.clockSidebar || document.getElementById('clock-sidebar');
      const fab = this.dom.bottomNewTaskFab;
      if (!sidebar || !fab) return;
      if (window.innerWidth <= 1140) {
        fab.style.right = '';
        return;
      }
      const rect = sidebar.getBoundingClientRect();
      const targetRight = Math.max(24, Math.round(window.innerWidth - rect.left + 20));
      fab.style.right = `${targetRight}px`;
    }

    render() {
      const siCount = document.getElementById('scroll-island-count');
      if (siCount && this.store) {
        const openTasks = (this.store.tasks || []).filter(t => !t.completed).length;
        siCount.textContent = `${openTasks} open`;
      }
      this.updateFabPosition();
      this.renderMetrics();
      this.renderTimelineBadges();
      this.chronoClock?.populateTaskSelectOptions();
      const filteredCount = this.getFilteredTasks().length;
      const totalCount = this.store.tasks.length;
      const hasFilters = Boolean(this.store.searchQuery || this.store.activeFilter !== 'all'
        || this.store.categoryFilter !== 'all' || this.store.timelineHorizonStep || this.store.timeOffsetHours);
      const summary = document.getElementById('task-results-summary');
      if (summary) summary.textContent = hasFilters
        ? `${filteredCount} of ${totalCount} tasks shown${this.store.timeOffsetHours ? ' · Previewing future time' : ''}`
        : `${totalCount} ${totalCount === 1 ? 'task' : 'tasks'} · ${this.store.tasks.filter(task => !task.completed).length} open`;
      const resetFilters = document.getElementById('reset-task-filters-btn');
      if (resetFilters) resetFilters.hidden = !hasFilters;
      this.dom.filterChips.forEach(chip => {
        const active = chip.getAttribute('data-filter') === this.store.activeFilter;
        chip.classList.toggle('active', active);
        chip.setAttribute('aria-pressed', String(active));
      });
      this.dom.viewGridBtn.setAttribute('aria-pressed', String(this.store.currentView === 'grid'));
      this.dom.viewMatrixBtn.setAttribute('aria-pressed', String(this.store.currentView === 'matrix'));

      if (this.store.currentView === 'grid') {
        this.renderGridView();
      } else {
        this.renderMatrixView();
      }
    }

    renderMetrics() {
      const tasks = this.store.tasks;
      let urgent = 0;
      let done = 0;

      tasks.forEach(t => {
        if (t.completed) {
          done++;
        } else if (this.getDecay(t).level >= 2) {
          urgent++;
        }
      });

      let score = 100;
      if (tasks.length > 0) {
        score = Math.max(20, Math.min(100, 100 - (urgent * 15) + (done * 2)));
      }

      this.dom.disciplineVal.textContent = `${score}%`;
      this.dom.disciplineBar.style.width = `${score}%`;

      // Clear Completed Buttons Visibility & Counter
      if (this.dom.clearCompletedBtn) {
        if (done > 0) {
          this.dom.clearCompletedBtn.classList.remove('hidden');
          if (this.dom.clearCompletedCount) this.dom.clearCompletedCount.textContent = String(done);
        } else {
          this.dom.clearCompletedBtn.classList.add('hidden');
        }
      }

      if (this.dom.quadrantClearCompletedBtn) {
        if (done > 0) {
          this.dom.quadrantClearCompletedBtn.classList.remove('hidden');
        } else {
          this.dom.quadrantClearCompletedBtn.classList.add('hidden');
        }
      }
    }

    renderTimelineBadges() {
      const now = this.store.getEffectiveTime();
      const tasks = this.store.tasks;

      let c0 = tasks.length;
      let c1 = 0; // Overdue
      let c2 = 0; // <6h
      let c3 = 0; // <24h
      let c4 = 0; // >24h

      tasks.forEach(t => {
        if (!t.completed) {
          const rem = new Date(t.deadline).getTime() - now;
          if (rem <= 0) c1++;
          else if (rem <= 6 * 3600 * 1000) c2++;
          else if (rem <= 24 * 3600 * 1000) c3++;
          else c4++;
        }
      });

      this.dom.badgeStep0.textContent = c0;
      this.dom.badgeStep1.textContent = c1;
      this.dom.badgeStep2.textContent = c2;
      this.dom.badgeStep3.textContent = c3;
      this.dom.badgeStep4.textContent = c4;
    }

    createTaskCardElement(task) {
      const decay = this.getDecay(task);
      const card = document.createElement('div');
      card.className = `m3-task-card decay-${decay.level} ${task.completed ? 'task-completed' : ''} ${task.pinned ? 'is-pinned' : ''}`;
      card.setAttribute('data-id', task.id);

      const crackLayer = document.createElement('div');
      crackLayer.className = 'card-crack-layer';
      card.appendChild(crackLayer);

      const subtasks = task.subtasks || [];
      const completedSubs = subtasks.filter(s => s.completed).length;
      const subtaskPercent = subtasks.length > 0 ? Math.round((completedSubs / subtasks.length) * 100) : 0;

      card.innerHTML += `
        <div class="card-top-meta">
          <div class="meta-badges">
            <span class="m3-assist-chip">${this.escapeHTML(task.category)}</span>
            <span class="m3-priority-badge priority-${task.priority}">${task.priority.toUpperCase()}</span>
            ${task.pinned ? `<span class="m3-assist-chip pin-badge" title="Pinned to top"><span class="material-symbols-rounded pin-chip-icon">push_pin</span> Pinned</span>` : ''}
          </div>
          <div class="card-actions-row">
            <!-- Focus on this Task in Pomodoro Chrono Clock -->
            <button class="m3-icon-button-sm focus-chrono-btn" title="Focus on this task with Chrono Clock" aria-label="Focus on '${this.escapeHTML(task.title)}' in Chrono Clock" data-action="focus">
              <span class="material-symbols-rounded">timer</span>
            </button>
            <button class="m3-icon-button-sm pin-btn ${task.pinned ? 'is-active' : ''}" title="${task.pinned ? 'Unpin task' : 'Pin to top'}" aria-label="${task.pinned ? 'Unpin task' : 'Pin task to top'}" data-action="pin">
              <span class="material-symbols-rounded">${task.pinned ? 'keep' : 'push_pin'}</span>
            </button>
            <button class="m3-icon-button-sm duplicate-btn" title="Duplicate task" aria-label="Duplicate task" data-action="duplicate">
              <span class="material-symbols-rounded">content_copy</span>
            </button>
            <button class="m3-icon-button-sm" title="Edit task" aria-label="Edit task" data-action="edit">
              <span class="material-symbols-rounded">edit</span>
            </button>
            <button class="m3-icon-button-sm" title="Delete task" aria-label="Delete task" data-action="delete">
              <span class="material-symbols-rounded">delete</span>
            </button>
          </div>
        </div>

        <div class="card-content-area">
          <h4 class="card-headline">${this.escapeHTML(task.title)}</h4>
          ${task.description ? `<p class="card-body-text">${this.escapeHTML(task.description)}</p>` : ''}
        </div>

        <!-- Location Row with Map Preview Toggle -->
        ${task.location ? `
          <div class="card-location-row">
            <span class="material-symbols-rounded">location_on</span>
            <span class="card-location-text" title="${this.escapeHTML(task.location)}">${this.escapeHTML(task.location)}</span>
            <button type="button" class="card-toggle-map-btn" data-action="toggle-card-map" title="View OpenStreetMap">
              <span class="material-symbols-rounded">map</span>
              <span>Map</span>
            </button>
          </div>
          <div class="card-map-drawer hidden" data-map-drawer="${escapeAttr(task.id)}">
            <iframe width="100%" height="160" frameborder="0" scrolling="no" src="https://maps.google.com/maps?q=${encodeURIComponent(task.location)}&t=&z=14&ie=UTF8&iwloc=&output=embed" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin"></iframe>
            <div class="osm-map-bar">
              <span class="osm-location-text">${this.escapeHTML(task.location)}</span>
              <a href="https://www.openstreetmap.org/search?query=${encodeURIComponent(task.location)}" target="_blank" rel="noopener noreferrer" class="osm-ext-link">
                OpenStreetMap <span class="material-symbols-rounded">open_in_new</span>
              </a>
            </div>
          </div>
        ` : ''}

        <!-- Media / YouTube Video Companion -->
        ${task.link ? (() => {
          const ytId = this.extractYouTubeId(task.link);
          if (ytId) {
            return `
              <div>
                <button type="button" class="card-yt-chip" data-action="toggle-card-yt">
                  <span class="material-symbols-rounded">play_circle</span>
                  <span>Play YouTube Video</span>
                </button>
                <div class="card-media-preview hidden" data-yt-drawer="${escapeAttr(task.id)}">
                  ${this.buildYouTubeEmbedHTML(ytId, task.title)}
                </div>
              </div>
            `;
          } else {
            return `
              <div class="card-attachments-row">
                <a href="${escapeAttr(sanitizeUrl(task.link))}" target="_blank" rel="noopener noreferrer" class="card-attachment-pill" title="${this.escapeHTML(task.link)}">
                  <span class="material-symbols-rounded">link</span>
                  <span>${this.escapeHTML(this.getDomain(task.link))}</span>
                  <span class="material-symbols-rounded" style="font-size:12px;">open_in_new</span>
                </a>
              </div>
            `;
          }
        })() : ''}

        <!-- File Attachments Row -->
        ${task.attachments && task.attachments.length > 0 ? `
          <div class="card-attachments-row">
            ${task.attachments.map((att) => `
              <div class="card-attachment-pill" title="${this.escapeHTML(att.name)} (${this.escapeHTML(String(att.size || ""))})">
                ${att.dataUrl && att.type && att.type.startsWith('image/') ? `
                  <img src="${escapeAttr(sanitizeImageDataUrl(att.dataUrl))}" class="attachment-thumb" alt="${this.escapeHTML(att.name)}">
                ` : `
                  <span class="material-symbols-rounded">${this.getFileIcon(att.type)}</span>
                `}
                <span class="attachment-name">${this.escapeHTML(att.name)}</span>
                <span class="attachment-size">(${this.escapeHTML(String(att.size || ""))})</span>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="card-timeline-row">
          <div class="time-pill" data-timer-id="${escapeAttr(task.id)}">
            <span class="material-symbols-rounded">schedule</span>
            <span>${task.completed ? 'Completed' : this.formatTime(decay.remainingMs)}</span>
          </div>
          ${subtasks.length > 0 ? `<span class="subtasks-indicator">${completedSubs}/${subtasks.length} done (${subtaskPercent}%)</span>` : ''}
        </div>

        ${subtasks.length > 0 ? `
          <div class="subtask-progress-track" title="${completedSubs}/${subtasks.length} milestones complete">
            <div class="subtask-progress-fill" style="width: ${subtaskPercent}%;"></div>
          </div>
          <ul class="m3-subtasks-list">
            ${subtasks.map(s => `
              <li class="subtask-row ${s.completed ? 'done' : ''}" data-sub-id="${escapeAttr(s.id)}">
                <label class="m3-checkbox-container" title="${s.completed ? 'Mark incomplete' : 'Mark complete'}">
                  <input type="checkbox" class="m3-checkbox-input" aria-label="${escapeAttr(s.text)}" ${s.completed ? 'checked' : ''} ${task.completed ? 'disabled' : ''}>
                </label>
                <span class="subtask-text">${this.escapeHTML(s.text)}</span>
              </li>
            `).join('')}
          </ul>
        ` : ''}

        <div class="card-bottom-bar">
          ${task.completed ? `
            <button class="m3-text-reopen-btn" data-action="reopen">Reopen Task</button>
          ` : `
            <button class="m3-tonal-button" data-action="verify">
              <span class="material-symbols-rounded">check_circle</span>
              <span>Mark Done</span>
            </button>
          `}
        </div>
      `;

      this.bindCardEvents(card, task);
      return card;
    }

    renderGridView() {
      const tasks = this.getFilteredTasks();
      this.dom.tasksGrid.innerHTML = '';
      this.updateEmptyState(tasks);

      if (tasks.length === 0) {
        return;
      }

      tasks.forEach(task => {
        const card = this.createTaskCardElement(task);
        this.dom.tasksGrid.appendChild(card);
      });
    }

    updateEmptyState(tasks) {
      if (!this.dom.emptyState) return;
      if (tasks.length > 0) {
        this.dom.emptyState.classList.add('hidden');
        return;
      }
      this.dom.emptyState.classList.remove('hidden');

      const searchQuery = this.store.searchQuery.trim();
      const activeFilter = this.store.activeFilter;

      let icon = 'done_all';
      let title = 'Start with one task';
      let message = 'Add a task above, then pick a time to focus.';

      if (searchQuery) {
        icon = 'search_off';
        title = 'No tasks matched your search';
        message = `No matches for "${this.escapeHTML(searchQuery)}". Try another search or use Clear filters above.`;
      } else if (activeFilter !== 'all') {
        icon = 'filter_list_off';
        const filterNames = {
          today: 'Today',
          pending: 'Pending',
          completed: 'Completed',
          overdue: 'Overdue',
          starred: 'Pinned'
        };
        const label = filterNames[activeFilter] || activeFilter;
        title = `No ${label.toLowerCase()} tasks`;
        message = `No tasks match this view. Use Clear filters above or add a task.`;
      } else if (this.store.tasks.length > 0) {
        icon = 'filter_list_off';
        title = 'No tasks in this view';
        message = 'Try another category or timeline, or use Clear filters above.';
      }

      this.dom.emptyState.innerHTML = `
        <div class="empty-icon-wrap">
          <span class="material-symbols-rounded">${icon}</span>
        </div>
        <h4>${this.escapeHTML(title)}</h4>
        <p>${message}</p>
      `;
    }

    // ------------------------------------------------------------------------
    // Real-Time Event Stream UI Methods
    // ------------------------------------------------------------------------
    initStreamManager() {
      if (typeof StreamClientManager === 'undefined') return;

      this.streamClient = new StreamClientManager({
        wsUrl: null,
        container: this.dom.streamTableMount,
        onStateChange: (state) => this.updateStreamStateUI(state),
        onMetrics: (metrics) => this.updateStreamMetricsUI(metrics)
      });

      this.streamClient.init();
    }

    setTasksLoading(isLoading) {
      const sk = document.getElementById('tasks-skeleton');
      if (!sk) return;
      sk.classList.toggle('hidden', !isLoading);
      sk.setAttribute('aria-hidden', String(!isLoading));
    }

    showSyncErrorBanner(message) {
      const banner = document.getElementById('sync-error-banner');
      const msgEl = document.getElementById('sync-error-message');
      if (!banner) return;
      if (msgEl && message) msgEl.textContent = message;
      banner.hidden = false;
    }

    hideSyncErrorBanner() {
      const banner = document.getElementById('sync-error-banner');
      if (banner) banner.hidden = true;
    }

    openStreamModal() {
      this.sound.playClick();
      this.dom.streamModal?.classList.remove('hidden');
      this.streamClient?.render();
    }

    closeStreamModal() {
      this.sound.playClick();
      this.dom.streamModal?.classList.add('hidden');
    }

    toggleStreamDemoMode() {
      if (!this.streamClient) return;
      this.sound.playClick();
      if (this.streamClient.isLocalDemoActive) {
        this.streamClient.stopLocalDemo();
        if (this.dom.streamToggleDemoText) this.dom.streamToggleDemoText.textContent = 'Auto-add';
        this.showToast('Stopped sample events');
      } else {
        this.streamClient.startLocalDemo();
        if (this.dom.streamToggleDemoText) this.dom.streamToggleDemoText.textContent = 'Pause';
        this.showToast('Auto-adding sample events', 'bolt');
      }
    }

    updateStreamStateUI(state) {
      const pill = this.dom.streamConnStatusPill;
      const text = this.dom.streamConnStatusText;
      const dot = this.dom.streamPulseDot;
      if (!pill || !text) return;

      pill.classList.remove('is-connected', 'is-degraded');
      if (state === 'streaming') {
        pill.classList.add('is-connected');
        text.textContent = 'Live';
        if (dot) dot.style.background = '#4ade80';
      } else if (state === 'degraded') {
        pill.classList.add('is-degraded');
        text.textContent = 'Offline (local)';
        if (dot) dot.style.background = '#fbbf24';
      } else if (state === 'skeleton') {
        text.textContent = 'Starting…';
        if (dot) dot.style.background = '#94a3b8';
      } else if (state === 'empty') {
        text.textContent = 'Empty';
        if (dot) dot.style.background = '#4ade80';
      }
    }

    updateStreamMetricsUI(metrics) {
      if (this.dom.streamStatEps) {
        this.dom.streamStatEps.textContent = metrics.eventsPerSec.toFixed(1);
      }
      if (this.dom.streamStatLat) {
        this.dom.streamStatLat.textContent = metrics.latencyMs.toFixed(1);
      }
      if (this.dom.streamStatBuf) {
        this.dom.streamStatBuf.textContent = metrics.bufferCount;
      }
      if (this.dom.streamStatTomb) {
        this.dom.streamStatTomb.textContent = metrics.tombstoneCount;
      }
    }

    renderMatrixView() {
      const tasks = this.getFilteredTasks();
      this.dom.emptyState.classList.add('hidden');

      this.dom.boxTasksOverdue.innerHTML = '';
      this.dom.boxTasksCracking.innerHTML = '';
      this.dom.boxTasksPristine.innerHTML = '';
      this.dom.boxTasksCompleted.innerHTML = '';

      let cOverdue = 0;
      let cCracking = 0;
      let cPristine = 0;
      let cCompleted = 0;

      tasks.forEach(task => {
        const card = this.createTaskCardElement(task);
        const decay = this.getDecay(task);

        if (task.completed) {
          this.dom.boxTasksCompleted.appendChild(card);
          cCompleted++;
        } else if (decay.isOverdue) {
          this.dom.boxTasksOverdue.appendChild(card);
          cOverdue++;
        } else if (decay.level === 2) {
          this.dom.boxTasksCracking.appendChild(card);
          cCracking++;
        } else {
          this.dom.boxTasksPristine.appendChild(card);
          cPristine++;
        }
      });

      this.dom.countBoxOverdue.textContent = cOverdue;
      this.dom.countBoxCracking.textContent = cCracking;
      this.dom.countBoxPristine.textContent = cPristine;
      this.dom.countBoxCompleted.textContent = cCompleted;

      if (cOverdue === 0) {
        this.dom.boxTasksOverdue.innerHTML = '<p class="matrix-empty-msg">No overdue tasks. Clean slate.</p>';
      }
      if (cCracking === 0) {
        this.dom.boxTasksCracking.innerHTML = '<p class="matrix-empty-msg">Nothing pressing right now.</p>';
      }
      if (cPristine === 0) {
        this.dom.boxTasksPristine.innerHTML = '<p class="matrix-empty-msg">No open tasks here.</p>';
      }
      if (cCompleted === 0) {
        this.dom.boxTasksCompleted.innerHTML = '<p class="matrix-empty-msg">Finished tasks will show up here.</p>';
      }
    }

    bindCardEvents(card, task) {
      card.querySelectorAll('.subtask-row input').forEach(input => {
        input.addEventListener('change', (e) => {
          this.sound.playClick();
          const subId = e.target.closest('.subtask-row').getAttribute('data-sub-id');
          const sub = task.subtasks.find(s => s.id === subId);
          if (sub) {
            sub.completed = e.target.checked;
            task.updatedAt = Date.now();
            this.store.saveTasks();
            this.render();
          }
        });
      });

      // Map Drawer Toggle
      card.querySelector('[data-action="toggle-card-map"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const drawer = card.querySelector(`[data-map-drawer="${CSS.escape(task.id)}"]`);
        drawer?.classList.toggle('hidden');
      });

      // YouTube Video Drawer Toggle
      card.querySelector('[data-action="toggle-card-yt"]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const drawer = card.querySelector(`[data-yt-drawer="${CSS.escape(task.id)}"]`);
        drawer?.classList.toggle('hidden');
      });

      // Drag & Drop Files Directly onto Task Card
      ['dragenter', 'dragover'].forEach(name => {
        card.addEventListener(name, (e) => {
          e.preventDefault();
          e.stopPropagation();
          card.classList.add('drag-active-card');
        });
      });

      ['dragleave', 'drop'].forEach(name => {
        card.addEventListener(name, (e) => {
          e.preventDefault();
          e.stopPropagation();
          card.classList.remove('drag-active-card');
        });
      });

      card.addEventListener('drop', (e) => {
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          this.attachFilesToTask(task, e.dataTransfer.files);
        }
      });

      // Bind Task to Pomodoro Clock
      card.querySelector('[data-action="focus"]')?.addEventListener('click', () => {
        this.sound.playClick();
        this.chronoClock.bindTask(task);
      });

      card.querySelector('[data-action="pin"]')?.addEventListener('click', () => {
        this.sound.playClick();
        this.togglePinTask(task);
      });

      card.querySelector('[data-action="duplicate"]')?.addEventListener('click', () => {
        this.sound.playClick();
        this.duplicateTask(task);
      });

      card.querySelector('[data-action="verify"]')?.addEventListener('click', () => {
        this.sound.playClick();
        this.openVerificationModal(task);
      });

      card.querySelector('[data-action="reopen"]')?.addEventListener('click', () => {
        this.store.toggleTask(task.id, false);
        this.render();
      });

      card.querySelector('[data-action="edit"]')?.addEventListener('click', () => {
        this.sound.playClick();
        this.openEditTaskModal(task);
      });

      card.querySelector('[data-action="delete"]')?.addEventListener('click', () => {
        const snapshot = { ...task };
        const prevIndex = this.store.tasks.findIndex(t => t.id === task.id);
        const wasBound = this.store.boundTask && this.store.boundTask.id === task.id;
        this.sound.playClick();
        this.store.deleteTask(task.id);
        if (wasBound) this.chronoClock.unbindTask();
        this.render();
        this.showToast(`Removed "${snapshot.title}"`, 'delete', {
          actionLabel: 'Undo',
          duration: 6000,
          onAction: () => {
            this.store.clearTombstone(snapshot.id);
            snapshot.updatedAt = Date.now();
            const insertAt = Math.max(0, Math.min(prevIndex, this.store.tasks.length));
            this.store.tasks.splice(insertAt, 0, snapshot);
            this.store.saveTasks();
            this.auth?.syncTaskToFirestore(snapshot);
            if (wasBound) this.chronoClock.bindTask(snapshot);
            this.sound.playClick();
            this.render();
            this.showToast(`Restored "${snapshot.title}"`, 'undo');
          }
        });
      });
    }

    togglePinTask(task) {
      task.pinned = !task.pinned;
      task.updatedAt = Date.now();
      this.store.saveTasks();
      this.auth?.syncTaskToFirestore(task);
      this.showToast(task.pinned ? `Pinned "${task.title}" to top` : `Unpinned "${task.title}"`);
      this.render();
    }

    duplicateTask(task) {
      const now = Date.now();
      const clonedTask = {
        ...JSON.parse(JSON.stringify(task)),
        id: 'task_' + now + '_' + Math.random().toString(36).slice(2, 7),
        title: `${task.title} (Copy)`,
        completed: false,
        pinned: false,
        createdAt: now,
        updatedAt: now
      };
      this.store.tasks.unshift(clonedTask);
      this.store.saveTasks();
      this.showToast(`Duplicated "${task.title}"`);
      this.render();
    }

    populateAllCategorySelects(selectedId = null) {
      const categories = this.store.getAllCategories();
      
      // 1. Task Modal Category Select
      if (this.dom.taskCategorySelect) {
        const currentVal = selectedId || this.dom.taskCategorySelect.value;
        this.dom.taskCategorySelect.innerHTML = categories.map(cat => 
          `<option value="${escapeAttr(cat.id)}">${this.escapeHTML(cat.name)}</option>`
        ).join('');
        if (currentVal) this.dom.taskCategorySelect.value = currentVal;
      }

      // 2. Toolbar Category Filter
      if (this.dom.categoryFilter) {
        const currentFilter = this.dom.categoryFilter.value;
        this.dom.categoryFilter.innerHTML = `
          <option value="all">All Categories</option>
          ${categories.map(cat => `<option value="${escapeAttr(cat.id)}">${this.escapeHTML(cat.name)}</option>`).join('')}
        `;
        if (currentFilter && (currentFilter === 'all' || categories.some(c => c.id === currentFilter))) {
          this.dom.categoryFilter.value = currentFilter;
        }
      }

      // 2b. Keep Quick-Add category pill synced if selected category was deleted
      if (this.quickAddState && categories.length > 0) {
        const activeCat = categories.find(c => c.id === this.quickAddState.category) || categories[0];
        this.quickAddState.category = activeCat.id;
        if (this.dom.quickCatLabel) {
          this.dom.quickCatLabel.textContent = activeCat.name.split('/')[0].trim();
        }
      }

      // 3. Customizer Category Chips (all categories deletable down to last 1)
      if (this.dom.customizerCategoryChips) {
        const canDelete = categories.length > 1;
        this.dom.customizerCategoryChips.innerHTML = categories.map(cat => `
          <div class="custom-cat-chip">
            <span class="cat-chip-dot" style="background:${sanitizeHexColor(cat.color, '#38bdf8')};"></span>
            <span>${this.escapeHTML(cat.name)}</span>
            ${canDelete ? `
              <button type="button" class="cat-chip-delete" data-cat-id="${escapeAttr(cat.id)}" title="Delete ${escapeAttr(cat.name)}" aria-label="Delete ${escapeAttr(cat.name)}">
                <span class="material-symbols-rounded">close</span>
              </button>
            ` : ''}
          </div>
        `).join('');

        this.dom.customizerCategoryChips.querySelectorAll('.cat-chip-delete').forEach(btn => {
          btn.addEventListener('click', (e) => {
            const catId = e.currentTarget.getAttribute('data-cat-id');
            if (catId && this.store.deleteCustomCategory(catId)) {
              this.sound.playClick();
              this.populateAllCategorySelects();
              this.render();
              this.showToast('Category removed', 'delete');
            }
          });
        });
      }
    }

    // ------------------------------------------------------------------------
    // 10. Task Form CRUD
    // ------------------------------------------------------------------------
    openCreateTaskModal() {
      this.populateAllCategorySelects();
      this.dom.quickCategoryForm?.classList.add('hidden');
      this.dom.taskModalHeading.textContent = 'New Task';
      this.dom.editTaskId.value = '';
      this.dom.taskForm.reset();

      const d = new Date(Date.now() + 24 * 3600 * 1000);
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      this.dom.taskDeadlineInput.value = d.toISOString().slice(0, 16);

      if (this.dom.taskEstHours) this.dom.taskEstHours.value = 0;
      if (this.dom.taskEstMinutes) this.dom.taskEstMinutes.value = 45;
      if (this.dom.taskEstSeconds) this.dom.taskEstSeconds.value = 0;

      if (this.dom.taskLinkInput) this.dom.taskLinkInput.value = '';
      if (this.dom.taskLinkPreviewBox) {
        this.dom.taskLinkPreviewBox.innerHTML = '';
        this.dom.taskLinkPreviewBox.classList.add('hidden');
      }

      if (this.dom.taskLocationInput) this.dom.taskLocationInput.value = '';
      if (this.dom.taskMapPreviewBox) {
        this.dom.taskMapPreviewBox.innerHTML = '';
        this.dom.taskMapPreviewBox.classList.add('hidden');
      }

      this.pendingAttachments = [];
      this.renderPendingAttachments();

      this.pendingSubtasks = [];
      this.renderPendingSubtasks();

      this.dom.taskModal.classList.remove('hidden');
      const modalForm = this.dom.taskModal.querySelector('.m3-dialog-form, .dialog-body');
      if (modalForm) modalForm.scrollTop = 0;
      setTimeout(() => this.dom.taskTitleInput.focus(), 100);
    }

    openEditTaskModal(task) {
      this.populateAllCategorySelects(task.category);
      this.dom.quickCategoryForm?.classList.add('hidden');
      this.dom.taskModalHeading.textContent = 'Edit Task';
      this.dom.editTaskId.value = task.id;

      this.dom.taskTitleInput.value = task.title;
      this.dom.taskDescInput.value = task.description || '';
      this.dom.taskCategorySelect.value = task.category;
      this.dom.taskPrioritySelect.value = task.priority;

      const d = new Date(task.deadline);
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      this.dom.taskDeadlineInput.value = d.toISOString().slice(0, 16);

      const totalSec = task.estimatedDurationSec || ((task.estimatedMinutes || 45) * 60);
      if (this.dom.taskEstHours) this.dom.taskEstHours.value = Math.floor(totalSec / 3600);
      if (this.dom.taskEstMinutes) this.dom.taskEstMinutes.value = Math.floor((totalSec % 3600) / 60);
      if (this.dom.taskEstSeconds) this.dom.taskEstSeconds.value = totalSec % 60;

      if (this.dom.taskLinkInput) {
        this.dom.taskLinkInput.value = task.link || '';
        this.updateInlineLinkPreview();
      }

      if (this.dom.taskLocationInput) {
        this.dom.taskLocationInput.value = task.location || '';
        this.updateInlineMapPreview();
      }

      this.pendingAttachments = task.attachments ? JSON.parse(JSON.stringify(task.attachments)) : [];
      this.renderPendingAttachments();

      this.pendingSubtasks = task.subtasks ? JSON.parse(JSON.stringify(task.subtasks)) : [];
      this.renderPendingSubtasks();

      this.dom.taskModal.classList.remove('hidden');
    }

    closeTaskModal() {
      this.dom.taskModal.classList.add('hidden');
    }

    handleAddPendingSubtask() {
      const text = this.dom.newSubtaskInput.value.trim();
      if (!text) return;
      this.pendingSubtasks.push({
        id: `sub-${Date.now()}`,
        text,
        completed: false
      });
      this.dom.newSubtaskInput.value = '';
      this.renderPendingSubtasks();
      this.sound.playClick();
    }

    renderPendingSubtasks() {
      this.dom.subtasksPreview.innerHTML = '';
      this.pendingSubtasks.forEach((s, idx) => {
        const li = document.createElement('li');
        li.innerHTML = `
          <span>${this.escapeHTML(s.text)}</span>
          <button type="button" class="m3-icon-button-sm" data-idx="${idx}" title="Remove subtask" aria-label="Remove subtask">
            <span class="material-symbols-rounded">close</span>
          </button>
        `;
        li.querySelector('button').addEventListener('click', (e) => {
          const i = parseInt(e.currentTarget.getAttribute('data-idx'), 10);
          this.pendingSubtasks.splice(i, 1);
          this.renderPendingSubtasks();
        });
        this.dom.subtasksPreview.appendChild(li);
      });
    }

    handleSaveTask() {
      const id = this.dom.editTaskId.value;
      const title = this.dom.taskTitleInput.value.trim();
      const description = this.dom.taskDescInput.value.trim();
      const category = this.dom.taskCategorySelect.value;
      const priority = this.dom.taskPrioritySelect.value;

      const h = parseInt(this.dom.taskEstHours?.value, 10) || 0;
      const m = parseInt(this.dom.taskEstMinutes?.value, 10) || 0;
      const s = parseInt(this.dom.taskEstSeconds?.value, 10) || 0;
      const totalSec = Math.max(60, (h * 3600) + (m * 60) + s);
      const estimatedMinutes = Math.max(1, Math.round(totalSec / 60));

      const link = this.dom.taskLinkInput?.value.trim() || null;
      const location = this.dom.taskLocationInput?.value.trim() || null;
      const attachments = this.pendingAttachments || [];

      if (!title) {
        this.showToast('Add a title first', 'warning');
        this.dom.taskTitleInput.focus();
        return;
      }

      let deadline = new Date(this.dom.taskDeadlineInput.value).getTime();
      if (isNaN(deadline)) {
        // Fallback to 24 hours in the future
        deadline = this.store.getEffectiveTime() + 24 * 3600 * 1000;
      }

      if (id) {
        this.store.updateTask(id, {
          title,
          description,
          category,
          priority,
          deadline,
          estimatedDurationSec: totalSec,
          estimatedMinutes,
          link,
          location,
          attachments,
          subtasks: this.pendingSubtasks
        });
      } else {
        this.store.addTask({
          title,
          description,
          category,
          priority,
          deadline,
          estimatedDurationSec: totalSec,
          estimatedMinutes,
          link,
          location,
          attachments,
          completed: false,
          subtasks: this.pendingSubtasks
        });
      }

      this.sound.playChime();
      this.showToast(id ? 'Task updated' : 'Task added', 'check_circle');
      this.closeTaskModal();
      this.render();
      if (document.body.classList.contains('zen-mode-active')) {
        this.renderZenSpotlight();
      }
    }

    // ------------------------------------------------------------------------
    // Media Previews, Drag & Drop Files & Map Helpers
    // ------------------------------------------------------------------------
    buildYouTubeEmbedHTML(ytId, title = 'Focus Companion Video') {
      const watchUrl = `https://www.youtube.com/watch?v=${ytId}`;
      const safeTitle = this.escapeHTML(title || 'YouTube Companion Video');
      return `
        <div class="yt-video-embed-wrap">
          <div class="yt-embed-header-bar">
            <span class="yt-embed-badge">
              <span class="material-symbols-rounded">smart_display</span>
              <span>YouTube Companion</span>
            </span>
            <a href="${watchUrl}" target="_blank" rel="noopener noreferrer" class="yt-embed-ext-btn" title="Open directly in YouTube">
              <span>Open on YouTube</span>
              <span class="material-symbols-rounded">open_in_new</span>
            </a>
          </div>
          <iframe
            src="https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1&enablejsapi=1"
            title="${safeTitle}"
            class="yt-embed-iframe"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerpolicy="strict-origin-when-cross-origin"
            allowfullscreen
            loading="lazy"
          ></iframe>
          <div class="yt-embed-fallback-hint">
            <span>Video playback restricted or author disabled embeds?</span>
            <a href="${watchUrl}" target="_blank" rel="noopener noreferrer">Watch on YouTube ↗</a>
          </div>
        </div>
      `;
    }

    extractYouTubeId(url) {
      if (!url || typeof url !== 'string') return null;
      const match = url.match(/(?:youtu\.be\/|(?:www\.|m\.|music\.)?youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/|live\/))([\w-]{11})/i);
      return match ? match[1] : null;
    }

    getDomain(url) {
      try {
        const u = new URL(url);
        return u.hostname.replace(/^www\./, '');
      } catch (e) {
        return url;
      }
    }

    getFileIcon(type) {
      if (!type) return 'insert_drive_file';
      if (type.startsWith('image/')) return 'image';
      if (type.includes('pdf')) return 'picture_as_pdf';
      if (type.includes('word') || type.includes('doc')) return 'article';
      if (type.includes('zip') || type.includes('compressed')) return 'folder_zip';
      if (type.includes('text') || type.includes('json') || type.includes('javascript') || type.includes('python')) return 'code';
      return 'attach_file';
    }

    formatFileSize(bytes) {
      if (!bytes || bytes === 0) return '0 B';
      const k = 1024;
      const sizes = ['B', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    updateInlineLinkPreview() {
      const url = this.dom.taskLinkInput?.value.trim();
      if (!url) {
        this.dom.taskLinkPreviewBox.innerHTML = '';
        this.dom.taskLinkPreviewBox.classList.add('hidden');
        return;
      }

      const ytId = this.extractYouTubeId(url);
      if (ytId) {
        this.dom.taskLinkPreviewBox.innerHTML = this.buildYouTubeEmbedHTML(ytId, 'Link Preview Video');
        this.dom.taskLinkPreviewBox.classList.remove('hidden');
      } else {
        this.dom.taskLinkPreviewBox.innerHTML = `
          <div class="osm-map-bar">
            <span class="material-symbols-rounded">link</span>
            <span class="osm-location-text">${this.escapeHTML(url)}</span>
            <a href="${escapeAttr(sanitizeUrl(url))}" target="_blank" rel="noopener noreferrer" class="osm-ext-link">
              Open Link <span class="material-symbols-rounded">open_in_new</span>
            </a>
          </div>
        `;
        this.dom.taskLinkPreviewBox.classList.remove('hidden');
      }
    }

    updateInlineMapPreview() {
      const loc = this.dom.taskLocationInput?.value.trim();
      if (!loc) {
        this.dom.taskMapPreviewBox.innerHTML = '';
        this.dom.taskMapPreviewBox.classList.add('hidden');
        return;
      }

      this.dom.taskMapPreviewBox.innerHTML = `
        <div class="osm-map-embed-wrap">
          <iframe width="100%" height="180" frameborder="0" scrolling="no" src="https://maps.google.com/maps?q=${encodeURIComponent(loc)}&t=&z=14&ie=UTF8&iwloc=&output=embed" class="osm-map-iframe" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin"></iframe>
          <div class="osm-map-bar">
            <span class="material-symbols-rounded">pin_drop</span>
            <span class="osm-location-text">${this.escapeHTML(loc)}</span>
            <a href="https://www.openstreetmap.org/search?query=${encodeURIComponent(loc)}" target="_blank" rel="noopener noreferrer" class="osm-ext-link">
              OpenStreetMap <span class="material-symbols-rounded">open_in_new</span>
            </a>
          </div>
        </div>
      `;
      this.dom.taskMapPreviewBox.classList.remove('hidden');
    }

    initFileDropzone() {
      const dz = this.dom.taskDropzone;
      const fileInput = this.dom.taskFileInput;
      const browseBtn = this.dom.browseFilesBtn;
      if (!dz || !fileInput) return;

      browseBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        fileInput.click();
      });

      dz.addEventListener('click', () => {
        fileInput.click();
      });

      ['dragenter', 'dragover'].forEach(name => {
        dz.addEventListener(name, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dz.classList.add('drag-active');
        });
      });

      ['dragleave', 'drop'].forEach(name => {
        dz.addEventListener(name, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dz.classList.remove('drag-active');
        });
      });

      dz.addEventListener('drop', (e) => {
        if (e.dataTransfer && e.dataTransfer.files) {
          this.handleFilesSelected(e.dataTransfer.files);
        }
      });

      fileInput.addEventListener('change', (e) => {
        if (e.target.files) {
          this.handleFilesSelected(e.target.files);
        }
      });
    }

    downsampleImageFile(file, maxDim = 640, quality = 0.75) {
      return new Promise((resolve) => {
        if (!file || !file.type.startsWith('image/')) {
          resolve(null);
          return;
        }
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          try {
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            resolve(dataUrl);
          } catch (err) {
            console.warn('Canvas export failed', err);
            resolve(null);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
        };
        img.src = objectUrl;
      });
    }

    handleFilesSelected(files) {
      Array.from(files).forEach(file => {
        const id = 'att_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
        const isImage = file.type.startsWith('image/');
        const sizeFormatted = this.formatFileSize(file.size);

        if (!isImage && file.size > 2 * 1024 * 1024) {
          this.showToast(`File "${file.name}" is over 2MB. Metadata attached.`, 'warning');
          this.pendingAttachments.push({
            id,
            name: file.name,
            size: sizeFormatted,
            type: file.type,
            dataUrl: null
          });
          this.renderPendingAttachments();
          return;
        }

        if (isImage) {
          this.downsampleImageFile(file).then(dataUrl => {
            const effectiveSize = dataUrl ? this.formatFileSize(Math.round(dataUrl.length * 0.75)) : sizeFormatted;
            this.pendingAttachments.push({
              id,
              name: file.name,
              size: effectiveSize,
              type: 'image/jpeg',
              dataUrl
            });
            this.renderPendingAttachments();
          }).catch(() => {
            this.pendingAttachments.push({
              id,
              name: file.name,
              size: sizeFormatted,
              type: file.type,
              dataUrl: null
            });
            this.renderPendingAttachments();
          });
        } else {
          this.pendingAttachments.push({
            id,
            name: file.name,
            size: sizeFormatted,
            type: file.type,
            dataUrl: null
          });
          this.renderPendingAttachments();
        }
      });
      this.sound.playClick();
    }

    renderPendingAttachments() {
      if (!this.dom.taskAttachmentsPreview) return;
      this.dom.taskAttachmentsPreview.innerHTML = '';
      this.pendingAttachments.forEach((att, idx) => {
        const li = document.createElement('li');
        li.className = 'attachment-chip';
        li.innerHTML = `
          ${att.dataUrl && att.type.startsWith('image/') ? `
            <img src="${escapeAttr(sanitizeImageDataUrl(att.dataUrl))}" class="attachment-thumb" alt="${this.escapeHTML(att.name)}">
          ` : `
            <span class="material-symbols-rounded" style="font-size:16px;">${this.getFileIcon(att.type)}</span>
          `}
          <span class="attachment-name">${this.escapeHTML(att.name)}</span>
          <span class="attachment-size">${this.escapeHTML(String(att.size || ""))}</span>
          <button type="button" class="attachment-remove-btn" title="Remove attachment" aria-label="Remove attachment" data-att-idx="${idx}">
            <span class="material-symbols-rounded" style="font-size:14px;">close</span>
          </button>
        `;
        li.querySelector('button').addEventListener('click', (e) => {
          e.stopPropagation();
          this.pendingAttachments.splice(idx, 1);
          this.renderPendingAttachments();
        });
        this.dom.taskAttachmentsPreview.appendChild(li);
      });
    }

    attachFilesToTask(task, files) {
      if (!task.attachments) task.attachments = [];
      Array.from(files).forEach(file => {
        const id = 'att_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
        const isImage = file.type.startsWith('image/');
        const sizeFormatted = this.formatFileSize(file.size);

        if (isImage) {
          this.downsampleImageFile(file).then(dataUrl => {
            const effectiveSize = dataUrl ? this.formatFileSize(Math.round(dataUrl.length * 0.75)) : sizeFormatted;
            task.attachments.push({
              id,
              name: file.name,
              size: effectiveSize,
              type: 'image/jpeg',
              dataUrl
            });
            this.store.saveTasks();
            this.render();
          }).catch(() => {
            task.attachments.push({
              id,
              name: file.name,
              size: sizeFormatted,
              type: file.type,
              dataUrl: null
            });
            this.store.saveTasks();
            this.render();
          });
        } else {
          task.attachments.push({
            id,
            name: file.name,
            size: sizeFormatted,
            type: file.type,
            dataUrl: null
          });
          this.store.saveTasks();
          this.render();
        }
      });
      this.sound.playClick();
      this.showToast(`Attached ${files.length} file(s) to "${task.title}"`, 'attach_file');
    }

    // ------------------------------------------------------------------------
    // 11. Continuous 60fps Butter Smooth Animation Loop
    // ------------------------------------------------------------------------
    startContinuousRenderLoop() {
      let lastSecondCheck = 0;

      const loop = (currentTime) => {
        // 1. Tick the Pomodoro Chrono Clock
        this.chronoClock.tick(currentTime);

        // 2. Update task countdown pills once every 1000ms
        if (currentTime - lastSecondCheck > 1000) {
          document.querySelectorAll('[data-timer-id]').forEach(el => {
            const id = el.getAttribute('data-timer-id');
            const task = this.store.tasks.find(t => t.id === id);
            if (task && !task.completed) {
              const decay = this.getDecay(task);
              const span = el.querySelector('span:last-child');
              if (span) span.textContent = this.formatTime(decay.remainingMs);
            }
          });
          lastSecondCheck = currentTime;
        }

        requestAnimationFrame(loop);
      };

      requestAnimationFrame(loop);
    }

    escapeHTML(str) {
      if (!str) return '';
      return str.replace(/[&<>'"]/g, t => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
      }[t] || t));
    }
  }

  const bootFrostApp = () => {
    try {
      window.frostApp = new FrostApp();
    } catch (err) {
      console.error('Dodado startup error:', err);
      const loader = document.getElementById('m3-expressive-loader');
      if (loader) loader.style.display = 'none';
      const banner = document.getElementById('sync-error-banner');
      const msg = document.getElementById('sync-error-message');
      if (banner && msg) {
        msg.textContent = 'Startup warning: ' + (err && err.message ? err.message : String(err));
        banner.hidden = false;
      }
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootFrostApp);
  } else {
    bootFrostApp();
  }
})();
