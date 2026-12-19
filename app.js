(() => {
  'use strict';

  /* =========================================================================
     PROCEDURAL WEB AUDIO SYNTHESIZER (Zero External Assets)
     ========================================================================= */
  class SynthAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.noiseBuf = null;
      this.arpTimer = 0;
      this.arpStep = 0;
      this.pentatonic = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99];
      this.bassNotes = [55.0, 55.0, 65.41, 55.0, 73.42, 65.41, 49.0, 55.0];
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.34;
        this.master.connect(this.ctx.destination);

        // Pre-generate short white noise buffer for crashes & sweeps
        const len = Math.floor(this.ctx.sampleRate * 0.6);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      } catch (e) {
        this.ctx = null;
      }
    }

    setMuted(m) {
      this.muted = m;
      if (this.master && this.ctx) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime(m ? 0 : 0.34, now, 0.02);
      }
    }

    toggleMute() {
      this.init();
      this.setMuted(!this.muted);
      return this.muted;
    }

    canPlay() {
      return !this.muted && this.ctx && this.master && this.ctx.state === 'running';
    }

    // Subtle cyberpunk pulse bassline during active run
    tickPulse(dt, speedNorm, sector, phaseActive) {
      if (!this.canPlay()) return;
      const stepInterval = Math.max(0.115, 0.19 - speedNorm * 0.055);
      this.arpTimer += dt;
      if (this.arpTimer < stepInterval) return;
      this.arpTimer -= stepInterval;

      const now = this.ctx.currentTime;
      const idx = this.arpStep % this.bassNotes.length;
      const baseFreq = this.bassNotes[idx] * (1 + ((sector - 1) % 3) * 0.06);

      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(phaseActive ? baseFreq * 2 : baseFreq, now);

      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(phaseActive ? 950 : 340 + speedNorm * 260, now);
      filt.frequency.exponentialRampToValueAtTime(110, now + stepInterval * 0.85);
      filt.Q.value = 3.5;

      const amp = (idx % 2 === 0 ? 0.13 : 0.085);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + stepInterval * 0.88);

      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.master);

      osc.start(now);
      osc.stop(now + stepInterval * 0.92);
      this.arpStep++;
    }

    playShard(combo) {
      if (!this.canPlay()) return;
      const now = this.ctx.currentTime;
      const freq = this.pentatonic[Math.min(combo, this.pentatonic.length - 1)] * 1.5;

      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.08);
      osc2.frequency.setValueAtTime(freq * 2, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(this.master);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.17);
      osc2.stop(now + 0.17);
    }

    playGraze(mult) {
      if (!this.canPlay()) return;
      const now = this.ctx.currentTime;
      const base = 420 + mult * 75;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.11);

      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(base * 1.8, now);
      filt.Q.value = 4;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.master);

      osc.start(now);
      osc.stop(now + 0.15);
    }

    playPhaseDash() {
      if (!this.canPlay()) return;
      const now = this.ctx.currentTime;

      // Power chord warp
      [220, 330, 440, 660].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f * 0.7, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.9, now + 0.28);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.09, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.36);
      });

      // Filtered noise whoosh
      if (this.noiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(400, now);
        filt.frequency.exponentialRampToValueAtTime(3400, now + 0.26);
        filt.Q.value = 1.6;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.22, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

        src.connect(filt);
        filt.connect(g);
        g.connect(this.master);
        src.start(now);
        src.stop(now + 0.34);
      }
    }

    playBreach() {
      if (!this.canPlay()) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);

      g.gain.setValueAtTime(0.36, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.25);

      // Digital shatter sparkle
      const hi = this.ctx.createOscillator();
      const hg = this.ctx.createGain();
      hi.type = 'square';
      hi.frequency.setValueAtTime(1180, now);
      hi.frequency.exponentialRampToValueAtTime(420, now + 0.12);
      hg.gain.setValueAtTime(0.11, now);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      hi.connect(hg);
      hg.connect(this.master);
      hi.start(now);
      hi.stop(now + 0.14);
    }

    playLaserLock() {
      if (!this.canPlay()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.08);
      g.gain.setValueAtTime(0.07, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    playLaserFire() {
      if (!this.canPlay()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.26);
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.29);
    }

    playShieldPickup() {
      if (!this.canPlay()) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + i * 0.055);
        g.gain.setValueAtTime(0.001, now + i * 0.055);
        g.gain.linearRampToValueAtTime(0.18, now + i * 0.055 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.2);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.22);
      });
    }

    playShieldBreak() {
      if (!this.canPlay()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.35);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.4);

      if (this.noiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'highpass';
        filt.frequency.value = 900;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.28, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        src.connect(filt);
        filt.connect(ng);
        ng.connect(this.master);
        src.start(now);
        src.stop(now + 0.3);
      }
    }

    playCrash() {
      if (!this.canPlay()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(26, now + 0.6);
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.68);

      if (this.noiseBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(1800, now);
        filt.frequency.exponentialRampToValueAtTime(160, now + 0.55);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.4, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
        src.connect(filt);
        filt.connect(ng);
        ng.connect(this.master);
        src.start(now);
        src.stop(now + 0.6);
      }
    }

    playSectorUp() {
      if (!this.canPlay()) return;
      const now = this.ctx.currentTime;
      [392.0, 523.25, 659.25, 783.99].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 2400;
        const t = now + i * 0.07;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.14, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(filt);
        filt.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }
  }

  /* =========================================================================
     DOM REFERENCES & CANVAS SETUP
     ========================================================================= */
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });

  const ui = {
    hudLeft: document.getElementById('hudLeft'),
    hudCenter: document.getElementById('hudCenter'),
    pauseBtn: document.getElementById('pauseBtn'),
    muteBtn: document.getElementById('muteBtn'),
    muteLabel: document.getElementById('muteLabel'),
    iconSoundOn: document.getElementById('iconSoundOn'),
    iconSoundOff: document.getElementById('iconSoundOff'),
    scoreVal: document.getElementById('scoreVal'),
    bestHud: document.getElementById('bestHud'),
    multBadge: document.getElementById('multBadge'),
    multText: document.getElementById('multText'),
    multFill: document.getElementById('multFill'),
    sectorPill: document.getElementById('sectorPill'),
    phaseStatus: document.getElementById('phaseStatus'),
    phaseFill: document.getElementById('phaseFill'),
    shieldPip: document.getElementById('shieldPip'),
    shieldText: document.getElementById('shieldText'),
    startOverlay: document.getElementById('startOverlay'),
    pauseOverlay: document.getElementById('pauseOverlay'),
    gameOverOverlay: document.getElementById('gameOverOverlay'),
    startBtn: document.getElementById('startBtn'),
    resumeBtn: document.getElementById('resumeBtn'),
    restartBtn: document.getElementById('restartBtn'),
    menuBest: document.getElementById('menuBest'),
    newBestTag: document.getElementById('newBestTag'),
    goScore: document.getElementById('goScore'),
    goBest: document.getElementById('goBest'),
    goCombat: document.getElementById('goCombat'),
    goSector: document.getElementById('goSector'),
    touchControls: document.getElementById('touchControls'),
    touchLeft: document.getElementById('touchLeft'),
    touchRight: document.getElementById('touchRight'),
    touchPhase: document.getElementById('touchPhase'),
    desktopHint: document.getElementById('desktopHint')
  };

  const audio = new SynthAudio();

  const SECTORS = [
    { name: 'NIGHT GRID',    primary: '#00f5ff', accent: '#ff1e8e', roadTint: '#081229' },
    { name: 'DRONE SWEEP',   primary: '#00ffd5', accent: '#ff4d6d', roadTint: '#071726' },
    { name: 'RAIL LOCK',     primary: '#9d4edd', accent: '#00f5ff', roadTint: '#120a29' },
    { name: 'BLACK ICE',     primary: '#39ff9e', accent: '#ff1e8e', roadTint: '#071b1c' },
    { name: 'OVERCLOCK',     primary: '#ffd43b', accent: '#ff2a5f', roadTint: '#1b0b1f' },
    { name: 'SINGULARITY',   primary: '#ff2a85', accent: '#00f5ff', roadTint: '#180720' }
  ];

  const LANES = 5;
  let W = 0, H = 0, DPR = 1;
  let roadLeft = 0, roadRight = 0, roadWidth = 420, laneWidth = 84;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    roadWidth = Math.min(Math.max(W * 0.62, 310), 540);
    if (W < 420) roadWidth = W - 28;
    roadLeft = (W - roadWidth) * 0.5;
    roadRight = roadLeft + roadWidth;
    laneWidth = roadWidth / LANES;

    if (player) {
      player.y = Math.min(H - 125, H * 0.78);
      player.x = clamp(player.x, roadLeft + 26, roadRight - 26);
    }
    rebuildCityscape();
  }

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
  function randInt(lo, hi) { return Math.floor(rand(lo, hi + 1)); }
  function laneCenter(idx) { return roadLeft + (idx + 0.5) * laneWidth; }

  function loadBest() {
    try {
      const v = parseInt(localStorage.getItem('neon_drift_best_v1'), 10);
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBest(val) {
    try {
      localStorage.setItem('neon_drift_best_v1', String(Math.floor(val)));
    } catch (e) {}
  }

  /* =========================================================================
     GAME STATE & ENTITIES
     ========================================================================= */
  const STATE = { MENU: 0, PLAYING: 1, PAUSED: 2, GAMEOVER: 3 };
  let gameState = STATE.MENU;
  let bestScore = loadBest();
  ui.menuBest.textContent = `HIGH SCORE: ${bestScore.toLocaleString()}`;
  ui.bestHud.textContent = `BEST ${bestScore.toLocaleString()}`;

  const input = {
    left: false,
    right: false,
    pointerActive: false,
    pointerTargetX: 0,
    pointerStartY: 0,
    lastTapTime: 0
  };

  let player = null;
  let score = 0;
  let runTime = 0;
  let scrollOffset = 0;
  let baseSpeed = 430;
  let currentSpeed = 430;
  let sector = 1;
  let sectorTimer = 0;
  let sectorBanner = { text: '', sub: '', timer: 0 };

  let multiplier = 1;
  let multTimer = 0;
  let maxMult = 1;
  let shardCombo = 0;
  let grazeCount = 0;
  let breachCount = 0;

  let shakeTime = 0;
  let shakeMag = 0;
  let hitstop = 0;
  let chromaFlash = 0;
  let damageFlash = 0;

  let spawnTimer = 0;
  let shardTimer = 0;
  let laserTimer = 0;
  let lastSafeLane = 2;

  let obstacles = [];
  let shards = [];
  let lasers = [];
  let particles = [];
  let shockwaves = [];
  let popups = [];
  let trails = [];
  let rain = [];
  let buildings = [];

  function initRain() {
    rain = [];
    for (let i = 0; i < 65; i++) {
      rain.push({
        x: Math.random() * W,
        y: Math.random() * H,
        len: rand(14, 34),
        speed: rand(750, 1300),
        alpha: rand(0.08, 0.26)
      });
    }
  }

  function rebuildCityscape() {
    buildings = [];
    const sides = [-1, 1];
    sides.forEach(side => {
      let y = -120;
      while (y < H + 260) {
        const bh = rand(75, 175);
        const bw = rand(52, 135);
        const gap = rand(14, 42);
        const bx = side === -1
          ? roadLeft - gap - bw
          : roadRight + gap;
        buildings.push({
          side,
          x: bx,
          y,
          w: bw,
          h: bh,
          colorIdx: randInt(0, 2),
          hasBeacon: Math.random() < 0.45,
          hasSign: Math.random() < 0.32,
          winCols: randInt(2, 4),
          winRows: randInt(3, 7),
          seed: Math.random() * 100
        });
        y += bh + rand(18, 52);
      }
    });
  }

  function resetPlayer() {
    player = {
      x: W * 0.5,
      y: Math.min(H - 125, H * 0.78),
      vx: 0,
      tilt: 0,
      w: 24,
      h: 44,
      energy: 100,       // 0..100, costs 50 per Phase-Dash
      phaseTimer: 0,
      invulnTimer: 0,
      shield: true,
      afterimages: []
    };
  }

  function resetRun() {
    resetPlayer();
    score = 0;
    runTime = 0;
    baseSpeed = 450;
    currentSpeed = 450;
    sector = 1;
    sectorTimer = 0;
    multiplier = 1;
    multTimer = 0;
    maxMult = 1;
    shardCombo = 0;
    grazeCount = 0;
    breachCount = 0;

    shakeTime = 0;
    shakeMag = 0;
    hitstop = 0;
    chromaFlash = 0;
    damageFlash = 0;

    spawnTimer = 0.7;
    shardTimer = 0.25;
    laserTimer = 6.5;
    lastSafeLane = 2;

    obstacles = [];
    shards = [];
    lasers = [];
    particles = [];
    shockwaves = [];
    popups = [];
    trails = [];

    showBanner('SECTOR 01', SECTORS[0].name);
    updateHUD();
  }

  function showBanner(text, sub) {
    sectorBanner = { text, sub, timer: 2.3 };
  }

  function addShake(mag, time) {
    shakeMag = Math.max(shakeMag, mag);
    shakeTime = Math.max(shakeTime, time);
  }

  function addPopup(x, y, text, color, scale = 1) {
    popups.push({
      x, y, text, color, scale,
      vy: -78,
      life: 0.85,
      maxLife: 0.85
    });
  }

  function addShockwave(x, y, color, maxR = 95, lw = 3.5) {
    shockwaves.push({
      x, y, color,
      r: 8,
      maxR,
      lw,
      life: 0.36,
      maxLife: 0.36
    });
  }

  function spawnParticles(x, y, color, count, speedMin = 80, speedMax = 340, sizeMin = 2, sizeMax = 5) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = rand(speedMin, speedMax);
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color,
        size: rand(sizeMin, sizeMax),
        life: rand(0.25, 0.62),
        maxLife: 0.62,
        rot: Math.random() * Math.PI,
        vrot: rand(-9, 9)
      });
    }
  }

  function bumpMultiplier(amount = 1) {
    multiplier = Math.min(8, multiplier + amount);
    maxMult = Math.max(maxMult, multiplier);
    multTimer = 4.6;
    ui.multBadge.style.transform = 'scale(1.16)';
    setTimeout(() => { ui.multBadge.style.transform = 'scale(1)'; }, 110);
  }

  function triggerPhaseDash() {
    if (gameState !== STATE.PLAYING || !player) return;
    if (player.phaseTimer > 0.12 || player.energy < 50) return;

    player.energy = Math.max(0, player.energy - 50);
    player.phaseTimer = 0.95;
    player.invulnTimer = Math.max(player.invulnTimer, 1.28);
    chromaFlash = 0.34;
    addShake(7, 0.22);
    addShockwave(player.x, player.y, '#00f5ff', 130, 4.5);
    addShockwave(player.x, player.y, '#ff1e8e', 95, 3);
    spawnParticles(player.x, player.y + 10, '#00f5ff', 22, 120, 420, 2, 5);
    addPopup(player.x, player.y - 34, 'PHASE DASH!', '#ffd43b', 1.15);
    audio.playPhaseDash();
  }

  /* =========================================================================
     WAVE & OBSTACLE SPAWNER (Guaranteed Passable Corridors)
     ========================================================================= */
  function pickNextSafeLane() {
    const step = randInt(-1, 1);
    lastSafeLane = clamp(lastSafeLane + step, 0, LANES - 1);
    return lastSafeLane;
  }

  function spawnWave() {
    const safeLane = pickNextSafeLane();
    const palette = SECTORS[(sector - 1) % SECTORS.length];
    const roll = Math.random();

    // Pattern 1: Slalom Gate Wall with guaranteed opening
    if (roll < 0.42) {
      const blockedCount = Math.min(LANES - 1, randInt(1, sector >= 3 ? 3 : 2));
      const candidates = [];
      for (let i = 0; i < LANES; i++) {
        if (i !== safeLane) candidates.push(i);
      }
      // Shuffle candidates
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
      }
      for (let k = 0; k < blockedCount; k++) {
        const lane = candidates[k];
        obstacles.push({
          type: 'firewall',
          x: laneCenter(lane),
          y: -55,
          w: laneWidth * 0.78,
          h: 24,
          vx: 0,
          vy: 0,
          color: '#ff2e63',
          grazed: false,
          alive: true
        });
      }
      // Reward racing line through the safe opening
      if (Math.random() < 0.65) {
        spawnShardArc(safeLane, -105, 3);
      }
      return;
    }

    // Pattern 2: Sweeping Hunter Drone
    if (roll < 0.72) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      const startLane = dir === 1 ? 0 : LANES - 1;
      obstacles.push({
        type: 'drone',
        x: laneCenter(startLane),
        y: -50,
        w: 38,
        h: 34,
        vx: dir * (120 + sector * 22),
        vy: 35,
        color: '#ff9e00',
        grazed: false,
        alive: true,
        phase: Math.random() * Math.PI * 2
      });
      // Optional secondary pylon away from safe lane
      if (sector >= 2 && Math.random() < 0.55) {
        const alt = (safeLane + 2) % LANES;
        obstacles.push({
          type: 'firewall',
          x: laneCenter(alt),
          y: -120,
          w: laneWidth * 0.72,
          h: 22,
          vx: 0,
          vy: 0,
          color: '#ff2e63',
          grazed: false,
          alive: true
        });
      }
      return;
    }

    // Pattern 3: Rogue Cyber-Interceptor Cruiser (telegraphs lane shift!)
    const startLane = (safeLane + randInt(1, LANES - 1)) % LANES;
    const shiftDir = startLane < safeLane ? 1 : -1;
    const targetLane = clamp(startLane + shiftDir, 0, LANES - 1);
    const willShift = sector >= 2 && targetLane !== safeLane && Math.random() < 0.65;
    obstacles.push({
      type: 'interceptor',
      x: laneCenter(startLane),
      y: -70,
      w: 36,
      h: 64,
      vx: 0,
      vy: 115 + sector * 18,
      color: palette.accent,
      grazed: false,
      alive: true,
      willShift,
      shifted: false,
      targetX: laneCenter(targetLane),
      shiftY: H * rand(0.18, 0.34)
    });
  }

  function spawnShardArc(laneIdx, startY, count = 4) {
    const drift = randInt(-1, 1);
    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1);
      const l = clamp(laneIdx + drift * (t > 0.5 ? 1 : 0), 0, LANES - 1);
      const x = laneCenter(laneIdx) + (laneCenter(l) - laneCenter(laneIdx)) * t;
      shards.push({
        type: 'shard',
        x,
        y: startY - i * 48,
        r: 11,
        alive: true,
        phase: i * 0.6
      });
    }
  }

  function spawnShieldCore() {
    const lane = randInt(0, LANES - 1);
    shards.push({
      type: 'shield',
      x: laneCenter(lane),
      y: -50,
      r: 15,
      alive: true,
      phase: 0
    });
  }

  function spawnRailLaser() {
    // Choose a lane near player to keep tension exciting, never blocking whole road
    const playerLane = clamp(Math.floor((player.x - roadLeft) / laneWidth), 0, LANES - 1);
    const lane = Math.random() < 0.65 ? playerLane : randInt(0, LANES - 1);
    lasers.push({
      lane,
      x: laneCenter(lane),
      w: laneWidth * 0.62,
      state: 'warn',
      timer: Math.max(0.75, 1.15 - sector * 0.05),
      maxWarn: Math.max(0.75, 1.15 - sector * 0.05),
      fireDur: 0.42,
      grazed: false,
      breached: false
    });
    audio.playLaserLock();
  }

  /* =========================================================================
     UPDATE LOOP
     ========================================================================= */
  function update(dt) {
    // Hitstop freeze for crunchy impact
    if (hitstop > 0) {
      hitstop = Math.max(0, hitstop - dt);
      updateVisualFX(dt * 0.35);
      return;
    }

    if (gameState === STATE.MENU) {
      // Live cyberpunk attract mode background
      scrollOffset += 340 * dt;
      updateCityAndRain(dt, 340);
      return;
    }

    if (gameState !== STATE.PLAYING) {
      updateVisualFX(dt);
      updateCityAndRain(dt, 90);
      return;
    }

    runTime += dt;
    sectorTimer += dt;

    // Escalate sector every 20 seconds
    if (sectorTimer >= 20) {
      sectorTimer = 0;
      sector++;
      const sInfo = SECTORS[(sector - 1) % SECTORS.length];
      showBanner(`SECTOR ${String(sector).padStart(2, '0')}`, sInfo.name);
      audio.playSectorUp();
      addShake(4, 0.18);
      // Bonus shield recharge on sector milestone if damaged
      if (!player.shield) {
        player.shield = true;
        addPopup(player.x, player.y - 44, 'SHIELD RESTORED!', '#39ff9e', 1.1);
        audio.playShieldPickup();
      }
    }

    // Speed scales smoothly with time & sector
    baseSpeed = Math.min(960, 450 + runTime * 7.2 + (sector - 1) * 28);
    const phaseBoost = player.phaseTimer > 0 ? 1.52 : 1.0;
    currentSpeed = baseSpeed * phaseBoost;
    scrollOffset += currentSpeed * dt;

    const speedNorm = clamp((baseSpeed - 450) / 500, 0, 1);
    audio.tickPulse(dt, speedNorm, sector, player.phaseTimer > 0);

    // Distance score
    score += (currentSpeed * 0.032) * multiplier * dt;

    // Passive Phase recharge
    player.energy = Math.min(100, player.energy + (player.phaseTimer > 0 ? 0 : 4.2) * dt);

    // Multiplier decay
    if (multiplier > 1) {
      multTimer -= dt;
      if (multTimer <= 0) {
        multiplier = Math.max(1, multiplier - 1);
        multTimer = multiplier > 1 ? 3.2 : 0;
        shardCombo = 0;
      }
    }

    // Player timers
    if (player.phaseTimer > 0) {
      player.phaseTimer = Math.max(0, player.phaseTimer - dt);
      if (Math.random() < 0.75) {
        player.afterimages.push({
          x: player.x, y: player.y, tilt: player.tilt, life: 0.22, maxLife: 0.22
        });
      }
    }
    if (player.invulnTimer > 0) {
      player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    }

    // Player steering (responsive drift physics)
    const maxVx = 560 + speedNorm * 140;
    let targetVx = 0;

    if (input.pointerActive) {
      const dx = input.pointerTargetX - player.x;
      targetVx = clamp(dx * 11.5, -maxVx * 1.15, maxVx * 1.15);
    } else {
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      targetVx = dir * maxVx;
    }

    const accel = targetVx !== 0 ? 16 : 13;
    player.vx += (targetVx - player.vx) * Math.min(1, accel * dt);
    player.x += player.vx * dt;

    // Guardrail bounce + sparks
    const minX = roadLeft + 22;
    const maxX = roadRight - 22;
    if (player.x < minX) {
      player.x = minX;
      if (player.vx < -140) spawnParticles(roadLeft + 4, player.y, '#00f5ff', 4, 40, 140, 1.5, 3);
      player.vx = Math.max(0, player.vx * -0.25);
    } else if (player.x > maxX) {
      player.x = maxX;
      if (player.vx > 140) spawnParticles(roadRight - 4, player.y, '#00f5ff', 4, 40, 140, 1.5, 3);
      player.vx = Math.min(0, player.vx * -0.25);
    }

    player.tilt = clamp(player.vx / 520, -1, 1) * 0.36;

    // Plasma bike trails
    trails.push({
      x: player.x,
      y: player.y + 18,
      tilt: player.tilt,
      phase: player.phaseTimer > 0,
      life: 0.32,
      maxLife: 0.32
    });
    for (let i = trails.length - 1; i >= 0; i--) {
      trails[i].y += currentSpeed * dt;
      trails[i].life -= dt;
      if (trails[i].life <= 0) trails.splice(i, 1);
    }
    for (let i = player.afterimages.length - 1; i >= 0; i--) {
      player.afterimages[i].y += currentSpeed * 0.25 * dt;
      player.afterimages[i].life -= dt;
      if (player.afterimages[i].life <= 0) player.afterimages.splice(i, 1);
    }

    // Spawners
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnWave();
      const baseInterval = Math.max(0.42, 1.02 - runTime * 0.0085 - (sector - 1) * 0.05);
      spawnTimer = baseInterval * rand(0.84, 1.16);
    }

    shardTimer -= dt;
    if (shardTimer <= 0) {
      if (!player.shield && Math.random() < 0.14) {
        spawnShieldCore();
      } else {
        spawnShardArc(randInt(0, LANES - 1), -60, randInt(3, 5));
      }
      shardTimer = rand(1.6, 2.7);
    }

    if (sector >= 2) {
      laserTimer -= dt;
      if (laserTimer <= 0) {
        spawnRailLaser();
        laserTimer = Math.max(2.6, 6.2 - sector * 0.55) * rand(0.85, 1.2);
      }
    }

    // Update Shards & Shield Cores
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i];
      s.y += currentSpeed * dt;
      s.phase += dt * 6;

      // Subtle magnetic pull toward player
      const dx = player.x - s.x;
      const dy = player.y - s.y;
      const dist = Math.hypot(dx, dy);
      const pullRadius = player.phaseTimer > 0 ? 150 : 88;
      if (dist < pullRadius && dist > 1) {
        const pull = (1 - dist / pullRadius) * 440;
        s.x += (dx / dist) * pull * dt;
        s.y += (dy / dist) * pull * dt;
      }

      if (dist < s.r + 22) {
        s.alive = false;
        if (s.type === 'shield') {
          player.shield = true;
          score += 250 * multiplier;
          addShockwave(player.x, player.y, '#39ff9e', 80, 3);
          spawnParticles(s.x, s.y, '#39ff9e', 16, 80, 260);
          addPopup(s.x, s.y - 16, 'AEGIS SHIELD!', '#39ff9e', 1.1);
          audio.playShieldPickup();
        } else {
          const pts = 100 * multiplier;
          score += pts;
          player.energy = Math.min(100, player.energy + 9);
          multTimer = Math.min(4.6, Math.max(multTimer, 3.0));
          shardCombo++;
          spawnParticles(s.x, s.y, '#00f5ff', 8, 60, 200, 1.5, 3.5);
          addPopup(s.x, s.y - 12, `+${pts}`, '#7ef9ff', 0.85);
          audio.playShard(shardCombo);
        }
      }

      if (!s.alive || s.y > H + 80) shards.splice(i, 1);
    }

    // Update Obstacles & Collisions / Grazes / Breaches
    const pHalfW = 11; // forgiving core hitbox
    const pHalfH = 19;
    const grazePad = 36;

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.y += (currentSpeed + o.vy) * dt;

      if (o.type === 'drone') {
        o.phase += dt * 5;
        o.x += o.vx * dt;
        if (o.x < roadLeft + 24) { o.x = roadLeft + 24; o.vx = Math.abs(o.vx); }
        if (o.x > roadRight - 24) { o.x = roadRight - 24; o.vx = -Math.abs(o.vx); }
      } else if (o.type === 'interceptor') {
        if (o.willShift && !o.shifted && o.y > o.shiftY) {
          o.shifted = true;
        }
        if (o.shifted) {
          o.x += (o.targetX - o.x) * Math.min(1, 6.5 * dt);
        }
      }

      const dx = Math.abs(player.x - o.x);
      const dy = Math.abs(player.y - o.y);
      const hitX = pHalfW + o.w * 0.46;
      const hitY = pHalfH + o.h * 0.46;

      if (dx < hitX && dy < hitY) {
        if (player.phaseTimer > 0) {
          // PHASE BREACH SMASH!
          o.alive = false;
          breachCount++;
          bumpMultiplier(1);
          const pts = 300 * multiplier;
          score += pts;
          player.phaseTimer = Math.min(1.1, player.phaseTimer + 0.14);
          hitstop = 0.028;
          chromaFlash = 0.25;
          addShake(9, 0.2);
          addShockwave(o.x, o.y, '#ffd43b', 110, 4);
          spawnParticles(o.x, o.y, o.color, 22, 120, 440, 2.5, 6);
          spawnParticles(o.x, o.y, '#ffd43b', 10, 90, 320, 2, 4);
          addPopup(o.x, o.y - 18, `BREACH +${pts}`, '#ffd43b', 1.15);
          audio.playBreach();
        } else if (player.invulnTimer <= 0) {
          o.alive = false;
          handlePlayerHit(o.x, o.y);
        }
      } else if (!o.grazed && player.phaseTimer <= 0 && dx < hitX + grazePad && dy < hitY + grazePad) {
        o.grazed = true;
        grazeCount++;
        bumpMultiplier(1);
        const pts = 150 * multiplier;
        score += pts;
        player.energy = Math.min(100, player.energy + 18);
        spawnParticles((player.x + o.x) * 0.5, (player.y + o.y) * 0.5, '#ff1e8e', 10, 80, 260, 1.5, 3.5);
        addPopup(player.x, player.y - 34, `GRAZE x${multiplier} +${pts}`, '#ff7cc2', 0.98);
        audio.playGraze(multiplier);
      }

      if (!o.alive || o.y > H + 120) obstacles.splice(i, 1);
    }

    // Update Rail-Cannon Lasers
    for (let i = lasers.length - 1; i >= 0; i--) {
      const l = lasers[i];
      l.x = laneCenter(l.lane);
      l.w = laneWidth * 0.62;
      l.timer -= dt;

      if (l.state === 'warn' && l.timer <= 0) {
        l.state = 'fire';
        l.timer = l.fireDur;
        addShake(5, 0.16);
        audio.playLaserFire();
      } else if (l.state === 'fire') {
        const dx = Math.abs(player.x - l.x);
        const hitDist = pHalfW + l.w * 0.42;
        if (dx < hitDist) {
          if (player.phaseTimer > 0) {
            if (!l.breached) {
              l.breached = true;
              breachCount++;
              bumpMultiplier(1);
              const pts = 350 * multiplier;
              score += pts;
              addShockwave(player.x, player.y, '#00f5ff', 95, 3.5);
              addPopup(player.x, player.y - 36, `PHASE PARRY +${pts}`, '#ffd43b', 1.15);
              audio.playBreach();
            }
          } else if (player.invulnTimer <= 0) {
            handlePlayerHit(player.x, player.y);
          }
        } else if (!l.grazed && player.phaseTimer <= 0 && dx < hitDist + 34) {
          l.grazed = true;
          grazeCount++;
          bumpMultiplier(1);
          const pts = 200 * multiplier;
          score += pts;
          player.energy = Math.min(100, player.energy + 16);
          addPopup(player.x, player.y - 36, `LASER GRAZE +${pts}`, '#ff7cc2', 1.0);
          audio.playGraze(multiplier);
        }

        if (l.timer <= 0) lasers.splice(i, 1);
      }
    }

    updateCityAndRain(dt, currentSpeed);
    updateVisualFX(dt);
    updateHUD();
  }

  function handlePlayerHit(hx, hy) {
    if (player.shield) {
      player.shield = false;
      player.invulnTimer = 1.45;
      multiplier = Math.max(1, Math.floor(multiplier * 0.5));
      damageFlash = 0.45;
      chromaFlash = 0.4;
      hitstop = 0.045;
      addShake(14, 0.35);
      addShockwave(player.x, player.y, '#ff3355', 165, 5);
      spawnParticles(hx, hy, '#39ff9e', 24, 120, 400, 2, 5);
      spawnParticles(player.x, player.y, '#ff3355', 18, 90, 320, 2, 4.5);
      addPopup(player.x, player.y - 40, 'SHIELD SHATTERED!', '#ff3355', 1.2);
      audio.playShieldBreak();

      // Clear immediate overlapping hazards so recovery feels fair
      for (const o of obstacles) {
        if (Math.hypot(o.x - player.x, o.y - player.y) < 160) {
          o.alive = false;
          spawnParticles(o.x, o.y, o.color, 10, 80, 260);
        }
      }
      return;
    }

    // Fatal Crash -> Game Over
    damageFlash = 0.7;
    chromaFlash = 0.6;
    addShake(20, 0.5);
    addShockwave(player.x, player.y, '#ff1e8e', 210, 6);
    addShockwave(player.x, player.y, '#00f5ff', 140, 4);
    spawnParticles(player.x, player.y, '#00f5ff', 32, 100, 520, 2.5, 6.5);
    spawnParticles(player.x, player.y, '#ff1e8e', 30, 80, 460, 2.5, 6);
    spawnParticles(player.x, player.y, '#ffd43b', 18, 120, 380, 2, 5);
    audio.playCrash();

    triggerGameOver();
  }

  function updateCityAndRain(dt, spd) {
    for (const r of rain) {
      r.y += (r.speed + spd * 0.6) * dt;
      r.x -= 110 * dt;
      if (r.y > H + 40) {
        r.y = -40;
        r.x = Math.random() * (W + 160);
      }
      if (r.x < -40) r.x = W + 40;
    }

    const citySpd = spd * 0.42;
    for (const b of buildings) {
      b.y += citySpd * dt;
      if (b.y > H + 80) {
        b.y = -b.h - rand(30, 95);
        b.colorIdx = randInt(0, 2);
      }
    }
  }

  function updateVisualFX(dt) {
    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      if (shakeTime === 0) shakeMag = 0;
    }
    if (chromaFlash > 0) chromaFlash = Math.max(0, chromaFlash - dt * 1.6);
    if (damageFlash > 0) damageFlash = Math.max(0, damageFlash - dt * 1.8);
    if (sectorBanner.timer > 0) sectorBanner.timer = Math.max(0, sectorBanner.timer - dt);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.rot += p.vrot * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.life -= dt;
      const t = 1 - sw.life / sw.maxLife;
      sw.r = 8 + (sw.maxR - 8) * (1 - Math.pow(1 - t, 3));
      if (sw.life <= 0) shockwaves.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.y += pop.vy * dt;
      pop.vy *= 0.94;
      pop.life -= dt;
      if (pop.life <= 0) popups.splice(i, 1);
    }
  }

  /* =========================================================================
     HUD & STATE TRANSITIONS
     ========================================================================= */
  function updateHUD() {
    if (!player) return;
    const sInt = Math.floor(score);
    ui.scoreVal.textContent = sInt.toLocaleString();
    const liveBest = Math.max(bestScore, sInt);
    ui.bestHud.textContent = `BEST ${liveBest.toLocaleString()}`;

    ui.multText.textContent = `x${multiplier}`;
    ui.multBadge.classList.toggle('hot', multiplier >= 5);
    ui.multFill.style.width = multiplier > 1 ? `${clamp((multTimer / 4.6) * 100, 0, 100)}%` : '0%';

    const sInfo = SECTORS[(sector - 1) % SECTORS.length];
    ui.sectorPill.textContent = `SECTOR ${String(sector).padStart(2, '0')} // ${sInfo.name}`;

    ui.phaseFill.style.width = `${clamp(player.energy, 0, 100)}%`;
    const isPhasing = player.phaseTimer > 0;
    const isReady = player.energy >= 50;
    ui.phaseFill.classList.toggle('overdrive', isPhasing || player.energy >= 99.5);
    ui.phaseStatus.className = 'phase-status ' + (isPhasing ? 'active' : (isReady ? 'ready' : ''));
    ui.phaseStatus.textContent = isPhasing ? 'OVERDRIVE' : (player.energy >= 99.5 ? '2x READY' : (isReady ? 'READY' : 'CHARGING'));
    ui.touchPhase.classList.toggle('ready', isReady && !isPhasing);

    ui.shieldPip.classList.toggle('offline', !player.shield);
    ui.shieldText.classList.toggle('offline', !player.shield);
    ui.shieldText.textContent = player.shield ? 'AEGIS SHIELD ONLINE' : 'SHIELD OFFLINE';
  }

  function setHudVisible(visible) {
    const fn = visible ? 'remove' : 'add';
    ui.hudLeft.classList[fn]('hud-hidden');
    ui.hudCenter.classList[fn]('hud-hidden');
    ui.pauseBtn.classList[fn]('hud-hidden');
    ui.touchControls.classList[fn]('hud-hidden');
    ui.desktopHint.classList[fn]('hud-hidden');
  }

  function startGame() {
    audio.init();
    resetRun();
    gameState = STATE.PLAYING;
    ui.startOverlay.classList.add('hidden');
    ui.pauseOverlay.classList.add('hidden');
    ui.gameOverOverlay.classList.add('hidden');
    setHudVisible(true);
  }

  function togglePause() {
    if (gameState === STATE.PLAYING) {
      gameState = STATE.PAUSED;
      ui.pauseOverlay.classList.remove('hidden');
    } else if (gameState === STATE.PAUSED) {
      gameState = STATE.PLAYING;
      ui.pauseOverlay.classList.add('hidden');
    }
  }

  function triggerGameOver() {
    gameState = STATE.GAMEOVER;
    input.left = false;
    input.right = false;
    input.pointerActive = false;

    const finalScore = Math.floor(score);
    const isNewBest = finalScore > bestScore;
    if (isNewBest) {
      bestScore = finalScore;
      saveBest(bestScore);
    }

    ui.goScore.textContent = finalScore.toLocaleString();
    ui.goBest.textContent = bestScore.toLocaleString();
    ui.menuBest.textContent = `HIGH SCORE: ${bestScore.toLocaleString()}`;
    ui.goCombat.textContent = `${grazeCount} / ${breachCount}`;
    ui.goSector.textContent = `${String(sector).padStart(2, '0')} / x${maxMult}`;
    ui.newBestTag.style.display = isNewBest ? 'inline-block' : 'none';

    setHudVisible(false);
    setTimeout(() => {
      if (gameState === STATE.GAMEOVER) {
        ui.gameOverOverlay.classList.remove('hidden');
      }
    }, 340);
  }

  /* =========================================================================
     RENDERING (Neon Cyberpunk Canvas)
     ========================================================================= */
  function render(nowMs) {
    const t = nowMs * 0.001;
    const palette = SECTORS[(sector - 1) % SECTORS.length];

    ctx.save();

    // Camera Shake
    if (shakeTime > 0 && shakeMag > 0) {
      const s = shakeMag * (shakeTime / 0.35);
      ctx.translate(rand(-s, s), rand(-s, s));
    }

    // 1. Deep Cyber Void Background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#040510');
    bgGrad.addColorStop(0.55, '#070a1c');
    bgGrad.addColorStop(1, '#0d061d');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-30, -30, W + 60, H + 60);

    // 2. Abyssal Synthwave Under-Grid outside road
    drawAbyssGrid(palette, t);

    // 3. Flanking Cyberpunk Skyscrapers
    drawCityscape(palette, t);

    // 4. Elevated Neon Expressway
    drawHighway(palette, t);

    // 5. Shards & Shield Cores
    drawShards(t);

    // 6. Rail-Cannon Lasers
    drawLasers(t);

    // 7. Obstacles (Firewalls, Drones, Interceptors)
    drawObstacles(t);

    // 8. Player Bike & Trails
    if (gameState !== STATE.MENU && gameState !== STATE.GAMEOVER && player) {
      drawTrails();
      drawPlayer(t);
    }

    // 9. Shockwaves & Particles
    drawShockwaves();
    drawParticles();

    // 10. Speed Lines during Phase-Dash or High Speed
    drawSpeedLines(palette);

    // 11. Diagonal Cyber Rain
    drawRain(palette);

    // 12. Floating Score / Graze Popups
    drawPopups();

    // 13. Sector Up Hologram Banner
    drawSectorBanner();

    // 14. Chromatic / Damage Screen Edge Flash
    if (damageFlash > 0) {
      ctx.fillStyle = `rgba(255, 30, 75, ${damageFlash * 0.35})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (chromaFlash > 0) {
      ctx.strokeStyle = `rgba(0, 245, 255, ${chromaFlash * 0.7})`;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, W - 6, H - 6);
      ctx.strokeStyle = `rgba(255, 30, 142, ${chromaFlash * 0.6})`;
      ctx.strokeRect(8, 8, W - 16, H - 16);
    }

    ctx.restore();
  }

  function drawAbyssGrid(palette, t) {
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.08)';
    ctx.lineWidth = 1;
    const gridGap = 54;
    const yOff = (scrollOffset * 0.25) % gridGap;

    ctx.beginPath();
    for (let y = yOff; y < H; y += gridGap) {
      ctx.moveTo(0, y);
      ctx.lineTo(roadLeft, y);
      ctx.moveTo(roadRight, y);
      ctx.lineTo(W, y);
    }
    for (let x = roadLeft - gridGap; x > -gridGap; x -= gridGap) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (let x = roadRight + gridGap; x < W + gridGap; x += gridGap) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    ctx.stroke();

    // Ambient neon horizon glow
    const glow = ctx.createRadialGradient(W * 0.5, 0, 20, W * 0.5, 0, Math.max(W, H) * 0.65);
    glow.addColorStop(0, palette.accent + '28');
    glow.addColorStop(0.5, palette.primary + '12');
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function drawCityscape(palette, t) {
    const colors = [palette.primary, palette.accent, '#ffd43b'];
    for (const b of buildings) {
      if (b.x + b.w < -10 || b.x > W + 10) continue;

      // Rooftop body
      ctx.fillStyle = '#090d20';
      ctx.fillRect(b.x, b.y, b.w, b.h);

      // Subtle neon rim facing highway
      const rimColor = colors[b.colorIdx];
      ctx.strokeStyle = rimColor + '55';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);

      // Lit rooftop vents / windows
      const pad = 10;
      const cellW = (b.w - pad * 2) / b.winCols;
      const cellH = (b.h - pad * 2) / b.winRows;
      for (let r = 0; r < b.winRows; r++) {
        for (let c = 0; c < b.winCols; c++) {
          const hash = Math.sin(b.seed + r * 12.7 + c * 31.3);
          if (hash > 0.12) {
            ctx.fillStyle = hash > 0.68 ? rimColor + '55' : 'rgba(130, 220, 255, 0.16)';
            ctx.fillRect(
              b.x + pad + c * cellW + 2,
              b.y + pad + r * cellH + 2,
              Math.max(3, cellW - 5),
              Math.max(3, cellH - 5)
            );
          }
        }
      }

      // Blinking cyber antenna beacon
      if (b.hasBeacon) {
        const blink = 0.45 + 0.55 * Math.sin(t * 4.5 + b.seed);
        const bx = b.side === -1 ? b.x + b.w - 12 : b.x + 12;
        const by = b.y + 12;
        ctx.fillStyle = `rgba(255, 42, 95, ${blink})`;
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Holographic billboard bar facing road
      if (b.hasSign) {
        const sx = b.side === -1 ? b.x + b.w + 3 : b.x - 6;
        ctx.fillStyle = rimColor + 'bb';
        ctx.fillRect(sx, b.y + b.h * 0.22, 3, b.h * 0.52);
      }
    }
  }

  function drawHighway(palette, t) {
    // Road Deck
    const roadGrad = ctx.createLinearGradient(roadLeft, 0, roadRight, 0);
    roadGrad.addColorStop(0, '#070c1f');
    roadGrad.addColorStop(0.5, palette.roadTint);
    roadGrad.addColorStop(1, '#070c1f');
    ctx.fillStyle = roadGrad;
    ctx.fillRect(roadLeft, 0, roadWidth, H);

    // Subtle horizontal speed grid ribs on road
    const ribGap = 72;
    const ribOff = scrollOffset % ribGap;
    ctx.strokeStyle = palette.primary + '1c';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = ribOff; y < H; y += ribGap) {
      ctx.moveTo(roadLeft, y);
      ctx.lineTo(roadRight, y);
    }
    ctx.stroke();

    // Dashed Neon Lane Dividers
    ctx.save();
    ctx.strokeStyle = palette.primary + '44';
    ctx.lineWidth = 2;
    ctx.setLineDash([24, 32]);
    ctx.lineDashOffset = -(scrollOffset % 56);
    ctx.beginPath();
    for (let i = 1; i < LANES; i++) {
      const lx = roadLeft + i * laneWidth;
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, H);
    }
    ctx.stroke();
    ctx.restore();

    // Glowing Energy Guardrails (Left & Right)
    ctx.save();
    const pulse = 0.78 + 0.22 * Math.sin(t * 6);
    ctx.shadowColor = palette.primary;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = palette.primary;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(roadLeft, 0);
    ctx.lineTo(roadLeft, H);
    ctx.moveTo(roadRight, 0);
    ctx.lineTo(roadRight, H);
    ctx.stroke();

    // Secondary magenta outer rail accent
    ctx.shadowColor = palette.accent;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = `rgba(255, 30, 142, ${0.65 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(roadLeft - 6, 0);
    ctx.lineTo(roadLeft - 6, H);
    ctx.moveTo(roadRight + 6, 0);
    ctx.lineTo(roadRight + 6, H);
    ctx.stroke();
    ctx.restore();
  }

  function drawShards(t) {
    for (const s of shards) {
      ctx.save();
      ctx.translate(s.x, s.y);
      const bob = Math.sin(s.phase) * 2.5;
      ctx.translate(0, bob);

      if (s.type === 'shield') {
        ctx.rotate(t * 2.2);
        ctx.shadowColor = '#39ff9e';
        ctx.shadowBlur = 16;
        ctx.fillStyle = 'rgba(57, 255, 158, 0.28)';
        ctx.strokeStyle = '#39ff9e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(13, 0);
        ctx.lineTo(0, 15);
        ctx.lineTo(-13, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.rotate(Math.sin(s.phase * 0.7) * 0.35);
        ctx.shadowColor = '#00f5ff';
        ctx.shadowBlur = 12;
        ctx.fillStyle = 'rgba(0, 245, 255, 0.32)';
        ctx.strokeStyle = '#7ef9ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(9, 0);
        ctx.lineTo(0, 12);
        ctx.lineTo(-9, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffd43b';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawLasers(t) {
    for (const l of lasers) {
      ctx.save();
      if (l.state === 'warn') {
        const prog = 1 - l.timer / l.maxWarn;
        const flash = Math.sin(t * (18 + prog * 28)) > 0 ? 1 : 0.35;
        // Warning corridor fill
        ctx.fillStyle = `rgba(255, 30, 100, ${(0.07 + prog * 0.16) * flash})`;
        ctx.fillRect(l.x - l.w * 0.5, 0, l.w, H);

        // Converging lock-on sightlines
        const spread = (1 - prog) * l.w * 0.45;
        ctx.strokeStyle = `rgba(255, 50, 120, ${0.55 + prog * 0.45})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.moveTo(l.x - spread, 0);
        ctx.lineTo(l.x - spread, H);
        ctx.moveTo(l.x + spread, 0);
        ctx.lineTo(l.x + spread, H);
        ctx.stroke();
        ctx.setLineDash([]);

        // Top warning emitter chevron
        ctx.fillStyle = '#ff3366';
        ctx.font = '800 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('▲ LOCK ▲', l.x, 78);
      } else {
        // Active blazing rail-cannon beam!
        const fade = clamp(l.timer / l.fireDur, 0, 1);
        const beamW = l.w * (0.7 + 0.3 * fade);
        ctx.globalCompositeOperation = 'lighter';

        ctx.fillStyle = `rgba(255, 25, 110, ${0.38 * fade})`;
        ctx.fillRect(l.x - beamW * 0.65, 0, beamW * 1.3, H);

        ctx.fillStyle = `rgba(255, 90, 180, ${0.75 * fade})`;
        ctx.fillRect(l.x - beamW * 0.32, 0, beamW * 0.64, H);

        ctx.fillStyle = `rgba(255, 255, 255, ${0.95 * fade})`;
        ctx.fillRect(l.x - beamW * 0.14, 0, beamW * 0.28, H);
      }
      ctx.restore();
    }
  }

  function drawObstacles(t) {
    for (const o of obstacles) {
      ctx.save();
      ctx.translate(o.x, o.y);

      if (o.type === 'firewall') {
        const hw = o.w * 0.5;
        const hh = o.h * 0.5;
        ctx.shadowColor = '#ff2e63';
        ctx.shadowBlur = 16;

        // Laser core bar
        ctx.fillStyle = 'rgba(255, 46, 99, 0.32)';
        ctx.fillRect(-hw, -hh, o.w, o.h);

        ctx.fillStyle = '#ff2e63';
        ctx.fillRect(-hw + 6, -3.5, o.w - 12, 7);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-hw + 8, -1.5, o.w - 16, 3);

        // Metallic cyber end-pylons
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#181e36';
        ctx.strokeStyle = '#ff6b94';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-hw, -hh, 10, o.h);
        ctx.strokeRect(-hw, -hh, 10, o.h);
        ctx.fillRect(hw - 10, -hh, 10, o.h);
        ctx.strokeRect(hw - 10, -hh, 10, o.h);
      } else if (o.type === 'drone') {
        // Sweeping hexagonal hunter drone
        const pulse = 1 + 0.08 * Math.sin(o.phase);
        ctx.scale(pulse, pulse);
        ctx.shadowColor = '#ff9e00';
        ctx.shadowBlur = 16;

        ctx.fillStyle = '#1d1226';
        ctx.strokeStyle = '#ff9e00';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + t * 1.6;
          const r = 18;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing cyclops sensor
        ctx.fillStyle = '#ff2e63';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (o.type === 'interceptor') {
        // Armored Rogue Cyber-Cruiser
        ctx.shadowColor = o.color;
        ctx.shadowBlur = 14;

        // Telegraph lane-shift arrow before shifting
        if (o.willShift && !o.shifted) {
          const dir = o.targetX > o.x ? 1 : -1;
          const blink = Math.sin(t * 22) > 0;
          if (blink) {
            ctx.fillStyle = '#ffd43b';
            ctx.beginPath();
            ctx.moveTo(dir * 32, 0);
            ctx.lineTo(dir * 22, -8);
            ctx.lineTo(dir * 22, 8);
            ctx.closePath();
            ctx.fill();
          }
        }

        // Cruiser chassis (pointing downward toward player)
        ctx.fillStyle = '#12162e';
        ctx.strokeStyle = o.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 32);
        ctx.lineTo(17, 12);
        ctx.lineTo(15, -26);
        ctx.lineTo(6, -32);
        ctx.lineTo(-6, -32);
        ctx.lineTo(-15, -26);
        ctx.lineTo(-17, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Windshield visor
        ctx.fillStyle = '#ff2e63';
        ctx.fillRect(-9, 2, 18, 9);

        // Twin headlights
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-11, 22, 5, 5);
        ctx.fillRect(6, 22, 5, 5);
      }

      ctx.restore();
    }
  }

  function drawTrails() {
    if (trails.length < 2) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i < trails.length; i++) {
      const a = trails[i - 1];
      const b = trails[i];
      const alpha = (b.life / b.maxLife) * 0.72;
      const w = (b.life / b.maxLife) * (b.phase ? 9 : 5);
      const col = b.phase ? `rgba(255, 212, 59, ${alpha})` : `rgba(0, 245, 255, ${alpha})`;
      const col2 = b.phase ? `rgba(255, 30, 142, ${alpha * 0.85})` : `rgba(255, 30, 142, ${alpha * 0.45})`;

      // Dual neon thruster ribbons
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(a.x - 6, a.y);
      ctx.lineTo(b.x - 6, b.y);
      ctx.moveTo(a.x + 6, a.y);
      ctx.lineTo(b.x + 6, b.y);
      ctx.stroke();

      ctx.strokeStyle = col2;
      ctx.lineWidth = w * 1.9;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlayer(t) {
    // Phase-Dash holographic afterimages
    for (const ai of player.afterimages) {
      ctx.save();
      ctx.translate(ai.x, ai.y);
      ctx.rotate(ai.tilt);
      ctx.globalAlpha = (ai.life / ai.maxLife) * 0.48;
      drawBikeGeometry(true, t);
      ctx.restore();
    }

    // Invulnerability blink after shield break
    if (player.invulnTimer > 0 && player.phaseTimer <= 0 && Math.floor(t * 24) % 2 === 0) {
      return;
    }

    ctx.save();
    ctx.translate(player.x, player.y);

    // Subtle Aegis Shield Hex Halo
    if (player.shield) {
      ctx.save();
      ctx.strokeStyle = `rgba(57, 255, 158, ${0.32 + 0.14 * Math.sin(t * 5)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 32, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Phase-Dash Aura Ring
    if (player.phaseTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#ffd43b';
      ctx.shadowColor = '#00f5ff';
      ctx.shadowBlur = 22;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 28, 38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.rotate(player.tilt);
    drawBikeGeometry(player.phaseTimer > 0, t);
    ctx.restore();
  }

  function drawBikeGeometry(isPhase, t) {
    const primary = isPhase ? '#ffd43b' : '#00f5ff';
    const trim = isPhase ? '#ffffff' : '#ff1e8e';

    ctx.shadowColor = primary;
    ctx.shadowBlur = isPhase ? 24 : 16;

    // Thruster flame
    const flameLen = (isPhase ? 28 : 16) + Math.sin(t * 48) * 5;
    ctx.fillStyle = isPhase ? '#ffffff' : '#ff1e8e';
    ctx.beginPath();
    ctx.moveTo(-6, 18);
    ctx.lineTo(0, 18 + flameLen);
    ctx.lineTo(6, 18);
    ctx.closePath();
    ctx.fill();

    // Cyber Hover-Bike sleek delta hull
    ctx.fillStyle = isPhase ? '#1c1938' : '#0a122a';
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(13, -2);
    ctx.lineTo(16, 14);
    ctx.lineTo(8, 20);
    ctx.lineTo(-8, 20);
    ctx.lineTo(-16, 14);
    ctx.lineTo(-13, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner glowing canopy & spine
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(5, 3);
    ctx.lineTo(0, 11);
    ctx.lineTo(-5, 3);
    ctx.closePath();
    ctx.fill();

    // Wingtip neon accents
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-14, 8, 3, 7);
    ctx.fillRect(11, 8, 3, 7);
  }

  function drawShockwaves() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const sw of shockwaves) {
      const a = clamp(sw.life / sw.maxLife, 0, 1);
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = a * 0.85;
      ctx.lineWidth = sw.lw * a;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawParticles() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawSpeedLines(palette) {
    if (gameState !== STATE.PLAYING || !player) return;
    const intensity = player.phaseTimer > 0 ? 1 : clamp((baseSpeed - 560) / 360, 0, 0.45);
    if (intensity <= 0.05) return;

    ctx.save();
    ctx.strokeStyle = player.phaseTimer > 0 ? 'rgba(255, 230, 120, 0.35)' : palette.primary + '30';
    ctx.lineWidth = player.phaseTimer > 0 ? 2 : 1.2;
    const count = Math.floor(10 + intensity * 18);
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const sx = side === -1 ? rand(roadLeft - 30, roadLeft + 40) : rand(roadRight - 40, roadRight + 30);
      const sy = rand(0, H);
      const len = rand(38, 105) * (0.6 + intensity);
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy + len);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawRain(palette) {
    ctx.save();
    ctx.strokeStyle = palette.primary;
    ctx.lineWidth = 1;
    for (const r of rain) {
      ctx.globalAlpha = r.alpha;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - 3, r.y + r.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPopups() {
    ctx.save();
    ctx.textAlign = 'center';
    for (const pop of popups) {
      const a = clamp(pop.life / pop.maxLife, 0, 1);
      ctx.globalAlpha = a;
      const sz = Math.round(14 * pop.scale);
      ctx.font = `900 ${sz}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.shadowColor = pop.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }

  function drawSectorBanner() {
    if (sectorBanner.timer <= 0 || gameState !== STATE.PLAYING) return;
    const t = sectorBanner.timer;
    const alpha = t > 1.9 ? (2.3 - t) / 0.4 : (t < 0.5 ? t / 0.5 : 1);
    const palette = SECTORS[(sector - 1) % SECTORS.length];

    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    const cy = H * 0.34;

    ctx.fillStyle = 'rgba(6, 12, 28, 0.72)';
    ctx.fillRect(roadLeft, cy - 34, roadWidth, 68);

    ctx.strokeStyle = palette.primary;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(roadLeft, cy - 34);
    ctx.lineTo(roadRight, cy - 34);
    ctx.moveTo(roadLeft, cy + 34);
    ctx.lineTo(roadRight, cy + 34);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.shadowColor = palette.primary;
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(sectorBanner.text, W * 0.5, cy - 4);

    ctx.shadowColor = palette.accent;
    ctx.fillStyle = palette.primary;
    ctx.font = '700 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(`// ${sectorBanner.sub} //`, W * 0.5, cy + 18);
    ctx.restore();
  }

  /* =========================================================================
     INPUT HANDLING (Keyboard + Touch Drag + Swipe + On-Screen Buttons)
     ========================================================================= */
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (code === 'KeyM') {
      updateMuteUI(audio.toggleMute());
      return;
    }

    if (gameState === STATE.MENU) {
      if (code === 'Space' || code === 'Enter') {
        e.preventDefault();
        startGame();
      }
      return;
    }

    if (gameState === STATE.GAMEOVER) {
      if (code === 'Space' || code === 'Enter' || code === 'KeyR') {
        e.preventDefault();
        startGame();
      }
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      e.preventDefault();
      togglePause();
      return;
    }

    if (gameState !== STATE.PLAYING) return;

    audio.init();
    if (code === 'ArrowLeft' || code === 'KeyA') {
      e.preventDefault();
      input.left = true;
      input.pointerActive = false;
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      e.preventDefault();
      input.right = true;
      input.pointerActive = false;
    } else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || code === 'ShiftLeft' || code === 'ShiftRight') {
      e.preventDefault();
      triggerPhaseDash();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = false;
  });

  // Direct Canvas Touch / Pointer Drag + Swipe-Up / Double-Tap Phase-Dash
  canvas.addEventListener('pointerdown', (e) => {
    if (gameState !== STATE.PLAYING) return;
    audio.init();
    input.pointerActive = true;
    input.pointerTargetX = e.clientX;
    input.pointerStartY = e.clientY;

    const now = performance.now();
    if (now - input.lastTapTime < 280) {
      triggerPhaseDash();
      input.lastTapTime = 0;
    } else {
      input.lastTapTime = now;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!input.pointerActive || gameState !== STATE.PLAYING) return;
    input.pointerTargetX = e.clientX;
    if (input.pointerStartY - e.clientY > 52) {
      triggerPhaseDash();
      input.pointerStartY = e.clientY;
    }
  });

  function clearPointer() { input.pointerActive = false; }
  canvas.addEventListener('pointerup', clearPointer);
  canvas.addEventListener('pointercancel', clearPointer);

  // On-Screen Touch Buttons
  function bindHoldButton(btn, prop) {
    const down = (e) => {
      e.preventDefault();
      e.stopPropagation();
      audio.init();
      input.pointerActive = false;
      input[prop] = true;
      btn.classList.add('pressed');
    };
    const up = (e) => {
      e.preventDefault();
      e.stopPropagation();
      input[prop] = false;
      btn.classList.remove('pressed');
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('pointercancel', up);
  }

  bindHoldButton(ui.touchLeft, 'left');
  bindHoldButton(ui.touchRight, 'right');

  ui.touchPhase.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.init();
    ui.touchPhase.classList.add('pressed');
    triggerPhaseDash();
  });
  ui.touchPhase.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    ui.touchPhase.classList.remove('pressed');
  });
  ui.touchPhase.addEventListener('pointercancel', () => ui.touchPhase.classList.remove('pressed'));

  // UI Buttons
  ui.startBtn.addEventListener('click', (e) => { e.stopPropagation(); startGame(); });
  ui.restartBtn.addEventListener('click', (e) => { e.stopPropagation(); startGame(); });
  ui.resumeBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePause(); });
  ui.pauseBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePause(); });

  function updateMuteUI(muted) {
    ui.muteBtn.classList.toggle('muted', muted);
    ui.iconSoundOn.style.display = muted ? 'none' : 'block';
    ui.iconSoundOff.style.display = muted ? 'block' : 'none';
    ui.muteLabel.textContent = muted ? 'MUTED' : 'SFX ON';
  }

  ui.muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    updateMuteUI(audio.toggleMute());
  });

  // Auto-pause if tab loses visibility during a run
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && gameState === STATE.PLAYING) {
      togglePause();
    }
  });

  window.addEventListener('resize', resize);

  /* =========================================================================
     MAIN LOOP BOOTSTRAP
     ========================================================================= */
  resize();
  initRain();
  resetPlayer();

  let lastFrame = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    update(dt);
    render(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
