(() => {
  'use strict';

  const {
    ELEMENTS, DIE_FACES, CARD_RARITY_META, NODE_TYPE_META,
    DROP_RATE_TABLES, POTION_DB, COMBAT_POTION_IDS, SHOP_SERVICES,
    PLINKO_BALLS, ALL_PLINKO_BALL_IDS,
    CLASS_DB, CARD_DB, ALL_CARD_IDS, NON_CURSE_CARD_IDS, CARDS_BY_RARITY,
    RELIC_DB, ALL_RELIC_IDS, BOSS_RELIC_IDS, NORMAL_RELIC_IDS, MONSTER_TEMPLATES,
    ENCHANT_DB, ALL_ENCHANT_IDS, SHARD_REWARDS, TALENT_BRANCHES, TALENT_NODES, ALL_TALENT_IDS, ACHIEVEMENTS
  } = window.ARCANE_DATA;

  const SAVE_KEY = 'dicey_elementalist_v2_save';
  const META_KEY = 'dicey_elementalist_v2_meta';
  const TALENTS_KEY = 'dicey_meta_talents_v1';
  const SOUND_MUTE_KEY = 'dicey_sound_muted';
  const APP_VERSION = 'v13';
  const TOTAL_ACTS = 3;
  const MAP_ROWS = 7;

  let isMuted = false;
  try {
    isMuted = localStorage.getItem(SOUND_MUTE_KEY) === 'true';
  } catch (_) {
    isMuted = false;
  }

  /* =========================================================
     0. DUO-SAFE AMBIENT & CELEBRATION PARTICLE ENGINE (CANVAS)
        - Tavern floating dust & hearth embers
        - Class selection golden aura burst
        - Sanctuary glowing door motes
        - Victory golden confetti / stardust shower
        - Zero shadowBlur per particle, DPR <= 1.5, strict caps
     ========================================================= */
  const ambientFx = (() => {
    const canvas = document.getElementById('dustCanvas');
    if (!canvas) {
      return { burstClassAura() {}, victoryGoldShower() {} };
    }
    const ctx = canvas.getContext('2d');
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const MAX_AMBIENT = reducedMotion ? 14 : 34;
    const MAX_BURST = reducedMotion ? 20 : 56;
    const ambient = [];
    const bursts = [];
    let w = window.innerWidth, h = window.innerHeight, dpr = 1;
    let frameCount = 0;
    let victoryTimer = 0;
    let doorRectsCache = [];
    let lastDoorCacheMs = 0;

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    function currentMode() {
      if (document.body.classList.contains('in-battle')) return 'battle';
      const sel = document.getElementById('viewSelect');
      if (sel && sel.classList.contains('active')) return 'tavern';
      const dr = document.getElementById('viewDoors');
      if (dr && dr.classList.contains('active')) return 'doors';
      return 'other';
    }

    function spawnTavernParticle(initial = false) {
      const isEmber = Math.random() < 0.36;
      const emberColors = ['#ff8c2b', '#ff5a1f', '#ffd25a', '#ffae42'];
      const dustColors = ['#fff3b0', '#f7d89c', '#e6c88a'];
      return {
        kind: isEmber ? 'ember' : 'dust',
        x: isEmber ? (w * 0.22 + Math.random() * w * 0.56) : Math.random() * w,
        y: initial ? Math.random() * h : (isEmber ? h * (0.55 + Math.random() * 0.45) : h + 8),
        r: isEmber ? (1.2 + Math.random() * 1.9) : (1.0 + Math.random() * 1.6),
        vx: (Math.random() - 0.5) * (isEmber ? 0.42 : 0.22),
        vy: isEmber ? (-0.45 - Math.random() * 0.65) : (-0.12 - Math.random() * 0.24),
        phase: Math.random() * Math.PI * 2,
        color: isEmber ? emberColors[(Math.random() * emberColors.length) | 0] : dustColors[(Math.random() * dustColors.length) | 0],
        alpha: isEmber ? (0.45 + Math.random() * 0.45) : (0.18 + Math.random() * 0.34),
        life: 1,
        decay: isEmber ? (0.0045 + Math.random() * 0.004) : (0.0018 + Math.random() * 0.0015)
      };
    }

    const DOOR_COLORS = {
      monster: ['#fb7185', '#ff4d00', '#fda4af'],
      elite:   ['#f43f5e', '#ffb800', '#fb7185'],
      boss:    ['#ef4444', '#ffd84d', '#f97316'],
      event:   ['#c084fc', '#a855f7', '#e9d5ff'],
      shop:    ['#ffd84d', '#ffb800', '#fff3b0'],
      chest:   ['#38bdf8', '#7dd3fc', '#fff3b0'],
      camp:    ['#34d399', '#fbbf24', '#a7f3d0']
    };

    function refreshDoorRects(now) {
      if (now - lastDoorCacheMs < 420) return;
      lastDoorCacheMs = now;
      const doors = document.querySelectorAll('#roomDoors .room-door');
      doorRectsCache = [];
      doors.forEach(d => {
        const r = d.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        let dtype = 'monster';
        for (const k of Object.keys(DOOR_COLORS)) {
          if (d.classList.contains(`door-type-${k}`)) { dtype = k; break; }
        }
        doorRectsCache.push({ x: r.left, y: r.top, w: r.width, h: r.height, dtype });
      });
    }

    function spawnDoorMote() {
      if (!doorRectsCache.length) return null;
      const d = doorRectsCache[(Math.random() * doorRectsCache.length) | 0];
      const pal = DOOR_COLORS[d.dtype] || DOOR_COLORS.monster;
      return {
        kind: 'door',
        x: d.x + d.w * (0.18 + Math.random() * 0.64),
        y: d.y + d.h * (0.35 + Math.random() * 0.55),
        r: 1.3 + Math.random() * 1.9,
        vx: (Math.random() - 0.5) * 0.28,
        vy: -0.35 - Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        color: pal[(Math.random() * pal.length) | 0],
        alpha: 0.42 + Math.random() * 0.42,
        life: 1,
        decay: 0.011 + Math.random() * 0.008
      };
    }

    for (let i = 0; i < MAX_AMBIENT; i++) ambient.push(spawnTavernParticle(true));

    function burstClassAura(el) {
      if (!el || reducedMotion) return;
      const r = el.getBoundingClientRect();
      if (!r || r.width <= 0) return;
      const colors = ['#ffd84d', '#fff3b0', '#ffb800', '#38bdf8'];
      const count = 18;
      for (let i = 0; i < count; i++) {
        if (bursts.length >= MAX_BURST) bursts.shift();
        const edge = i % 4;
        let x, y;
        if (edge === 0) { x = r.left + Math.random() * r.width; y = r.top + 4; }
        else if (edge === 1) { x = r.left + Math.random() * r.width; y = r.bottom - 4; }
        else if (edge === 2) { x = r.left + 4; y = r.top + Math.random() * r.height; }
        else { x = r.right - 4; y = r.top + Math.random() * r.height; }
        bursts.push({
          kind: 'aura',
          x, y,
          vx: (x - (r.left + r.width * 0.5)) * 0.012 + (Math.random() - 0.5) * 0.55,
          vy: -0.7 - Math.random() * 1.25,
          r: 1.8 + Math.random() * 2.4,
          color: colors[i % colors.length],
          life: 1,
          decay: 0.022 + Math.random() * 0.014,
          spin: Math.random() * Math.PI * 2
        });
      }
    }

    function victoryGoldShower(isGrand = false) {
      if (reducedMotion) return;
      const colors = ['#ffd84d', '#fff3b0', '#ffb703', '#fde047', '#ff9e00'];
      const count = isGrand ? 50 : 34;
      victoryTimer = Math.max(victoryTimer, isGrand ? 220 : 150);
      document.body.classList.add('fx-victory-active');
      for (let i = 0; i < count; i++) {
        if (bursts.length >= MAX_BURST) bursts.shift();
        bursts.push({
          kind: 'gold',
          x: Math.random() * w,
          y: -12 - Math.random() * (h * 0.35),
          vx: (Math.random() - 0.5) * 1.15,
          vy: 1.3 + Math.random() * 2.1,
          r: 2.2 + Math.random() * 2.8,
          color: colors[i % colors.length],
          life: 1,
          decay: 0.006 + Math.random() * 0.005,
          spin: Math.random() * Math.PI * 2,
          spinSpd: (Math.random() - 0.5) * 0.16
        });
      }
    }

    function drawSoftGlowDot(x, y, r, color, alpha) {
      ctx.globalAlpha = alpha * 0.28;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    function tick(now) {
      requestAnimationFrame(tick);
      if (document.hidden) return;
      frameCount++;
      const mode = currentMode();
      ctx.clearRect(0, 0, w, h);

      if (mode === 'tavern') {
        while (ambient.length < MAX_AMBIENT) ambient.push(spawnTavernParticle(false));
        for (let i = ambient.length - 1; i >= 0; i--) {
          const p = ambient[i];
          if (p.kind === 'door') { ambient.splice(i, 1); continue; }
          p.phase += 0.035;
          p.x += p.vx + Math.sin(p.phase) * (p.kind === 'ember' ? 0.28 : 0.12);
          p.y += p.vy;
          p.life -= p.decay;
          if (p.life <= 0 || p.y < -12 || p.x < -12 || p.x > w + 12) {
            ambient[i] = spawnTavernParticle(false);
            continue;
          }
          const flicker = p.kind === 'ember' ? (0.72 + 0.28 * Math.sin(p.phase * 2.8)) : 1;
          const a = p.alpha * Math.min(1, p.life * 2.2) * flicker;
          drawSoftGlowDot(p.x, p.y, p.r, p.color, a);
        }
      } else if (mode === 'doors') {
        refreshDoorRects(now || performance.now());
        const targetCount = reducedMotion ? 10 : 22;
        if (ambient.length < targetCount && frameCount % 3 === 0) {
          const m = spawnDoorMote();
          if (m) ambient.push(m);
        }
        for (let i = ambient.length - 1; i >= 0; i--) {
          const p = ambient[i];
          if (p.kind !== 'door') { ambient.splice(i, 1); continue; }
          p.phase += 0.06;
          p.x += p.vx + Math.sin(p.phase) * 0.22;
          p.y += p.vy;
          p.life -= p.decay;
          if (p.life <= 0) { ambient.splice(i, 1); continue; }
          const a = p.alpha * Math.sin(p.life * Math.PI);
          drawSoftGlowDot(p.x, p.y, p.r, p.color, a);
        }
      } else if (mode === 'other') {
        const maxOther = reducedMotion ? 8 : 16;
        if (ambient.length > maxOther) ambient.length = maxOther;
        while (ambient.length < maxOther) ambient.push(spawnTavernParticle(true));
        for (let i = ambient.length - 1; i >= 0; i--) {
          const p = ambient[i];
          if (p.kind === 'door') { ambient.splice(i, 1); continue; }
          p.x += p.vx * 0.7;
          p.y += p.vy * 0.65;
          p.life -= p.decay * 0.7;
          if (p.life <= 0 || p.y < -12) { ambient[i] = spawnTavernParticle(false); continue; }
          drawSoftGlowDot(p.x, p.y, p.r * 0.9, p.color, p.alpha * 0.65 * Math.min(1, p.life * 2));
        }
      }

      if (bursts.length > 0) {
        for (let i = bursts.length - 1; i >= 0; i--) {
          const b = bursts[i];
          b.x += b.vx;
          b.y += b.vy;
          b.life -= b.decay;
          if (b.kind === 'gold') {
            b.spin += b.spinSpd;
            b.vx += Math.sin(b.spin) * 0.03;
            if (b.y > h + 16 || b.life <= 0) { bursts.splice(i, 1); continue; }
            const a = Math.min(1, b.life * 1.8) * (0.65 + 0.35 * Math.abs(Math.cos(b.spin)));
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(b.spin);
            ctx.globalAlpha = a * 0.3;
            ctx.fillStyle = b.color;
            ctx.beginPath();
            ctx.arc(0, 0, b.r * 1.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = a;
            ctx.fillRect(-b.r, -b.r * 0.55, b.r * 2, b.r * 1.1);
            ctx.restore();
          } else {
            b.vx *= 0.96;
            b.vy *= 0.97;
            if (b.life <= 0) { bursts.splice(i, 1); continue; }
            drawSoftGlowDot(b.x, b.y, b.r * b.life, b.color, b.life * 0.95);
          }
        }
      }

      if (victoryTimer > 0) {
        victoryTimer--;
        if (victoryTimer === 0 && !bursts.some(b => b.kind === 'gold')) {
          document.body.classList.remove('fx-victory-active');
        }
      } else if (document.body.classList.contains('fx-victory-active') && !bursts.some(b => b.kind === 'gold')) {
        document.body.classList.remove('fx-victory-active');
      }
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(tick);

    return { burstClassAura, victoryGoldShower };
  })();

  /* =========================================================
     1. WEB AUDIO API SYNTHESIZER
     ========================================================= */
  class SoundEngine {
    constructor() { this.ctx = null; this.enabled = !isMuted; }
    ensureCtx() {
      if (isMuted || !this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    playDiceRoll() {
      const ctx = this.ensureCtx(); if (!ctx) return;
      const now = ctx.currentTime;
      for (let i = 0; i < 6; i++) {
        const t = now + i * 0.04 + Math.random() * 0.015;
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520 + Math.random() * 480, t);
        osc.frequency.exponentialRampToValueAtTime(160, t + 0.045);
        gain.gain.setValueAtTime(0.001, t); gain.gain.linearRampToValueAtTime(0.14, t + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.055);
      }
    }
    playLock(locked) {
      const ctx = this.ensureCtx(); if (!ctx) return;
      const now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(locked ? 660 : 520, now);
      osc.frequency.exponentialRampToValueAtTime(locked ? 990 : 390, now + 0.06);
      gain.gain.setValueAtTime(0.12, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.08);
    }
    playAttack(heavy = false) {
      const ctx = this.ensureCtx(); if (!ctx) return;
      const now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(heavy ? 260 : 340, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + (heavy ? 0.24 : 0.16));
      gain.gain.setValueAtTime(0.2, now); gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.25 : 0.17));
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.26);
    }
    playCrit() {
      const ctx = this.ensureCtx(); if (!ctx) return;
      const now = ctx.currentTime;
      [440, 880, 1320].forEach((freq, idx) => {
        const t = now + idx * 0.03, osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.45, t + 0.22);
        gain.gain.setValueAtTime(0.16, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.25);
      });
    }
    playShield() {
      const ctx = this.ensureCtx(); if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 987.77].forEach((freq, idx) => {
        const t = now + idx * 0.04, osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.11, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.24);
      });
    }
    playUtility() {
      const ctx = this.ensureCtx(); if (!ctx) return;
      const now = ctx.currentTime;
      [587.33, 783.99, 1046.5].forEach((freq, idx) => {
        const t = now + idx * 0.05, osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'triangle'; osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.12, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.2);
      });
    }
    playCoin() {
      const ctx = this.ensureCtx(); if (!ctx) return;
      const now = ctx.currentTime;
      [987.77, 1318.51].forEach((freq, idx) => {
        const t = now + idx * 0.065, osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.13, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.24);
      });
    }
    playFreeze() {
      const ctx = this.ensureCtx(); if (!ctx) return;
      const now = ctx.currentTime;
      [1046.5, 1396.9, 1760].forEach((freq, idx) => {
        const t = now + idx * 0.04, osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.09, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.18);
      });
    }
    playNope() {
      const ctx = this.ensureCtx(); if (!ctx) return;
      const now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(170, now); osc.frequency.setValueAtTime(135, now + 0.06);
      gain.gain.setValueAtTime(0.08, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.14);
    }
    playVictory() {
      const ctx = this.ensureCtx(); if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const t = now + i * 0.09, osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'triangle'; osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.14, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.36);
      });
    }
    playPegHit(combo = 0, pegType = 'normal') {
      const ctx = this.ensureCtx(); if (!ctx) return;
      const now = ctx.currentTime;
      const step = Math.min(20, combo);
      const base = pegType === 'coin' ? 780 : (pegType === 'heal' ? 620 : (pegType === 'armor' ? 540 : 420));
      const freq = base * Math.pow(1.05946, step);
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = pegType === 'coin' ? 'triangle' : (pegType === 'armor' ? 'square' : 'sine');
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.08);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(pegType === 'normal' ? 0.085 : (pegType === 'armor' ? 0.065 : 0.13), now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.14);
      if (pegType === 'coin' || pegType === 'armor') {
        const osc2 = ctx.createOscillator(), gain2 = ctx.createGain();
        osc2.type = 'sine'; osc2.frequency.setValueAtTime(freq * 1.5, now + 0.035);
        gain2.gain.setValueAtTime(0.08, now + 0.035); gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        osc2.connect(gain2); gain2.connect(ctx.destination);
        osc2.start(now + 0.035); osc2.stop(now + 0.18);
      }
    }
  }
  const sfx = new SoundEngine();

  /* =========================================================
     2. CUSTOM GLOWING ARCANE NEON SVG RUNES, PORTALS & ARTWORK
     ========================================================= */

  const VALID_DICE_ELS = new Set(['fire', 'ice', 'wind', 'earth', 'light', 'dark', 'wild']);
  const VALID_GEM_ELS = new Set(['fire', 'ice', 'wind', 'earth', 'light', 'dark', 'neutral']);

  function getElementSvg(el, cls = 'die-svg') {
    const isGem = cls && cls.includes('inline-rune');
    if (isGem) {
      const gemKey = VALID_GEM_ELS.has(el) ? el : (el === 'wild' ? 'light' : 'neutral');
      return `<img class="gem-img ${cls}" src="assets/gem-${gemKey}.png" alt="${el || ''}" draggable="false">`;
    }
    const dieKey = VALID_DICE_ELS.has(el) ? el : 'wild';
    return `<img class="die-img ${cls}" src="assets/die-${dieKey}.png" alt="${el || ''}" draggable="false">`;
  }

  // Registry of extra assets dropped from waninter batches
  const WANINTER_READY_ASSETS = new Set([
    'bg-victory.jpg', 'bg-defeat.jpg', 'ui-card-back.jpg', 'npc-shopkeeper.png', 'ui-logo.png',
    'status-burn.png', 'status-frozen.png', 'status-vuln.png', 'status-weak.png',
    'status-silence.png', 'status-overload.png', 'status-bomb.png', 'status-mirror.png', 'status-thorns.png',
    'ui-btn-speed.png', 'ui-btn-sound_on.png', 'ui-btn-sound_off.png', 'ui-btn-reset.png',
    'ui-btn-trophy.png', 'ui-btn-codex.png', 'ui-btn-talent.png', 'ui-btn-plinko.png', 'ui-btn-combat.png',
    'ball-normal.png', 'ball-split.png', 'ball-magnet.png', 'ball-heavy.png',
    'card-art-shield_wall.jpg', 'card-art-holy_heal.jpg', 'card-art-shadow_claw.jpg', 'card-art-bard_melody.jpg',
    'card-art-magitech_turret.jpg', 'card-art-alchemy_flask.jpg', 'card-art-blizzard_storm.jpg', 'card-art-meteor_flare.jpg',
    'talent-vital_spring.png', 'talent-start_shield.png', 'talent-elem_resonance.png', 'talent-heritage_chest.png',
    'talent-starter_gold.png', 'talent-tavern_vip.png', 'talent-slime_blessing.png', 'talent-high_insight.png',
    'talent-shard_harvest.png', 'talent-enchant_enlighten.png',
    'ach-first_paw.png', 'ach-paw_patrol_10.png', 'ach-paw_patrol_30.png',
    'ach-elite_scratcher.png', 'ach-elite_hunter.png', 'ach-boss_bopper.png',
    'ach-boss_bopper_5.png', 'ach-nine_lives.png', 'ach-home_hero.png',
    'ach-home_hero_3.png', 'ach-explorer_5.png', 'ach-explorer_15.png',
    'ach-card_collector.png', 'ach-card_master.png', 'ach-monster_spotter.png',
    'ach-monster_tamer.png', 'ach-treasure_cat.png', 'ach-treasure_hoard.png',
    'icon-heal-bandage.png', 'icon-rune-crystal.png', 'icon-forge-anvil.png', 'icon-blood-orb.png',
    'icon-casino-dice.png', 'icon-gold-pouch.png', 'icon-purge-broom.png', 'icon-camp-rest.png', 'icon-demon-pact.png',
    'door-boss.png', 'door-monster.png', 'door-elite.png', 'door-event.png', 'door-shop.png', 'door-chest.png', 'door-camp.png',
    'ui-shield.png', 'ui-gear.png', 'die-lock.png', 'potion-heal_potion_m.png'
  ]);
  function hasExtraAsset(filename) {
    return WANINTER_READY_ASSETS.has(filename);
  }
  function coinHtml(cls = 'coin-inline') {
    return `<img class="ui-icon-img ${cls}" src="assets/ui-coin.png" alt="金幣" draggable="false">`;
  }
  function shardIconHtml(cls = 'status-icon-img') {
    return `<img class="ui-icon-img ${cls}" src="assets/talent-shard_harvest.png" alt="貓掌碎片" draggable="false">`;
  }
  function serviceIconHtml(file, alt = '') {
    return `<img class="ui-icon-img service-icon" src="assets/${file}" alt="${alt}" draggable="false">`;
  }
  function extraOrEmoji(file, fallbackEmoji, cls = 'ui-icon-img status-icon-img') {
    return hasExtraAsset(file)
      ? `<img class="${cls}" src="assets/${file}" alt="" draggable="false">`
      : fallbackEmoji;
  }
  function cleanUiDescHtml(html) {
    if (!html) return '';
    return String(html)
      .replace(/✨/g, '<img class="ui-icon-img status-icon-img" src="assets/die-wild.png" alt="" draggable="false">')
      .replace(/💰/g, coinHtml())
      .replace(/💎/g, shardIconHtml());
  }
  function syncSystemUiIcons() {
    const setBtnPrefix = (id, file, fallback, label, cls = 'ui-icon-img') => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = `${extraOrEmoji(file, fallback, cls)}${label ? ` <span>${label}</span>` : ''}`;
    };
    const swapLeadingEmojiImg = (id, file) => {
      const el = document.getElementById(id);
      if (!el || !hasExtraAsset(file) || el.querySelector('img[data-ui-sys]')) return;
      if (el.firstChild && el.firstChild.nodeType === 3) {
        el.firstChild.textContent = el.firstChild.textContent.replace(/^\s*(?:✨|🏆|📚)\s*/, ' ');
      }
      const im = document.createElement('img');
      im.className = 'ui-icon-img';
      im.src = `assets/${file}`;
      im.alt = '';
      im.draggable = false;
      im.dataset.uiSys = '1';
      el.insertBefore(im, el.firstChild);
    };
    setBtnPrefix('btnRestart', 'ui-btn-reset.png', '🔄', '');
    setBtnPrefix('btnModalRestartRun', 'ui-btn-reset.png', '🔄', '重選職業');
    setBtnPrefix('btnOpenCodexFromSelect', 'ui-btn-codex.png', '📚', '圖鑑');
    setBtnPrefix('btnCodex', 'ui-btn-codex.png', '', '圖鑑');
    setBtnPrefix('btnHelp', 'ui-btn-codex.png', '📖', '規則');
    setBtnPrefix('btnResetTalents', 'ui-btn-reset.png', '🔄', '免費重置天賦');
    swapLeadingEmojiImg('btnTalentsTop', 'ui-btn-talent.png');
    swapLeadingEmojiImg('btnOpenTalentsFromSelect', 'ui-btn-talent.png');
    swapLeadingEmojiImg('btnOpenAchievementsFromSelect', 'ui-btn-trophy.png');
    swapLeadingEmojiImg('btnOpenAchievementsFromCodex', 'ui-btn-trophy.png');
    swapLeadingEmojiImg('btnOpenAchievementsFromTalent', 'ui-btn-trophy.png');
  }

  function getCardArtKey(card) {
    if (!card) return 'rainbow_dice';
    if (card.type === 'curse' || card.tag === '詛咒') return 'curse_chains';
    if (card.type === 'domain' || card.tag === '領域') return 'domain_circle';
    if (card.type === 'transform' || card.tag === '雙面') return 'fire_ice_dual';
    if (['吸血', '處決', '血祭'].includes(card.tag)) return 'blood_bite';
    if (['貪婪', '掠奪'].includes(card.tag) || (card.id && String(card.id).includes('gold'))) return 'gold_paw';
    if (['劇毒'].includes(card.tag)) return 'poison';
    if (['煉成', '催化'].includes(card.tag) && hasExtraAsset('card-art-alchemy_flask.jpg')) return 'alchemy_flask';
    if (['定時', '變骰'].includes(card.tag)) return 'time_bomb';
    if ((['成長'].includes(card.tag) || ['overload_thunder', 'overload_resonance', 'void_annihilation', 'cataclysm_quake', 'solar_supernova'].includes(card.id)) && hasExtraAsset('card-art-magitech_turret.jpg')) return 'magitech_turret';
    if (['過載'].includes(card.tag)) return 'time_bomb';
    if (card.theme === 'dark' && ['連擊', '暗傷', '沉默', '封印'].includes(card.tag) && hasExtraAsset('card-art-shadow_claw.jpg')) return 'shadow_claw';
    if (['連擊', '雙擊'].includes(card.tag)) {
      if (card.theme === 'ice' && hasExtraAsset('card-art-blizzard_storm.jpg')) return 'blizzard_storm';
      return 'double_strike';
    }
    if (['連鎖', '回響'].includes(card.tag) && hasExtraAsset('card-art-bard_melody.jpg')) return 'bard_melody';
    if (['回復', '淨化', '永生'].includes(card.tag) && hasExtraAsset('card-art-holy_heal.jpg')) return 'holy_heal';
    if (card.theme === 'ice' && ['冰凍', '控場'].includes(card.tag) && card.id !== 'ice_chip' && hasExtraAsset('card-art-blizzard_storm.jpg')) return 'blizzard_storm';
    if (card.theme === 'fire' && ['烈焰', '灼燒', '減益'].includes(card.tag) && card.id !== 'fire_strike' && hasExtraAsset('card-art-meteor_flare.jpg')) return 'meteor_flare';
    if (['重擊', '大招', '破甲', '狂戰', '終焉'].includes(card.tag)) {
      if (card.theme === 'fire' && hasExtraAsset('card-art-meteor_flare.jpg')) return 'meteor_flare';
      if (card.theme === 'ice' && hasExtraAsset('card-art-blizzard_storm.jpg')) return 'blizzard_storm';
      return 'heavy_hammer';
    }
    if (['骰運', '萬能', '逆轉', '劫持', '綜合'].includes(card.tag)) return 'rainbow_dice';
    if (['護盾', '防禦', '盾傷', '反彈'].includes(card.tag)) {
      return hasExtraAsset('card-art-shield_wall.jpg') ? 'shield_wall' : 'earth';
    }
    if (['fire', 'ice', 'wind', 'earth', 'light', 'dark'].includes(card.theme)) return card.theme;
    return 'rainbow_dice';
  }

  function getCardArtSvg(card) {
    const key = getCardArtKey(card);
    return `<img class="card-art-img" src="assets/card-art-${key}.jpg" alt="${card && card.name ? card.name : ''}" draggable="false">`;
  }

  function getCardBackSvg() {
    return `<div class="card-back-crest"><img class="ui-icon-img" src="assets/ui-deck-scroll.png" alt="已使用" draggable="false" style="width:22px;height:22px;"></div>`;
  }

  function getPortalRingSvgs() { return ''; }
  function getPortalCoreSvg() { return ''; }

  const MEOWNEY_CAT_ART = {
    dauntless: 'assets/cat-dauntless.png',
    oracle: 'assets/cat-oracle.png',
    alchemist: 'assets/cat-alchemist.png',
    rogue: 'assets/cat-rogue.png',
    bard: 'assets/cat-bard.png',
    potion_alchemist: 'assets/cat-potion_alchemist.png',
    forgemaster: 'assets/cat-forgemaster.png'
  };
  const MEOWNEY_CAT_BACK_ART = {
    dauntless: 'assets/cat-back-dauntless.png',
    oracle: 'assets/cat-back-oracle.png',
    alchemist: 'assets/cat-back-alchemist.png',
    rogue: 'assets/cat-back-rogue.png',
    bard: 'assets/cat-back-bard.png',
    potion_alchemist: 'assets/cat-back-potion_alchemist.png',
    forgemaster: 'assets/cat-back-forgemaster.png'
  };
  const MEOWNEY_MON_ART = {
    slime: 'assets/mon-slime.png',
    tiny_goblin: 'assets/mon-tiny_goblin.png',
    skeleton: 'assets/mon-skeleton.png',
    cave_bat: 'assets/mon-cave_bat.png',
    match_imp: 'assets/mon-match_imp.png',
    frost_sprite: 'assets/mon-frost_sprite.png',
    goblin_king: 'assets/mon-goblin_king.png',
    lava_larva: 'assets/mon-lava_larva.png',
    swamp_toad: 'assets/mon-swamp_toad.png',
    sandstone_beetle: 'assets/mon-sandstone_beetle.png',
    gale_pixie: 'assets/mon-gale_pixie.png',
    sunlight_sprout: 'assets/mon-sunlight_sprout.png',
    mimic_chest: 'assets/mon-mimic_chest.png',
    giant_slime_king: 'assets/mon-giant_slime_king.png',
    fire_goblin: 'assets/mon-fire_goblin.png',
    ice_mage: 'assets/mon-ice_mage.png',
    venom_spider: 'assets/mon-venom_spider.png',
    wind_blader: 'assets/mon-wind_blader.png',
    light_priest: 'assets/mon-light_priest.png',
    mad_alchemist: 'assets/mon-mad_alchemist.png',
    ice_lich: 'assets/mon-ice_lich.png',
    burst_fire_elem: 'assets/mon-burst_fire_elem.png',
    frost_wolf_hunter: 'assets/mon-frost_wolf_hunter.png',
    plague_doctor: 'assets/mon-plague_doctor.png',
    thunder_banshee: 'assets/mon-thunder_banshee.png',
    judgement_knight: 'assets/mon-judgement_knight.png',
    obsidian_guardian: 'assets/mon-obsidian_guardian.png',
    inferno_forge_god: 'assets/mon-inferno_forge_god.png',
    shadow_assassin: 'assets/mon-shadow_assassin.png',
    rock_golem: 'assets/mon-rock_golem.png',
    greedy_gambler: 'assets/mon-greedy_gambler.png',
    blood_count: 'assets/mon-blood_count.png',
    thunder_elemental: 'assets/mon-thunder_elemental.png',
    void_devourer: 'assets/mon-void_devourer.png',
    chaos_dice_lord: 'assets/mon-chaos_dice_lord.png',
    hellhound_cerberus: 'assets/mon-hellhound_cerberus.png',
    permafrost_empress: 'assets/mon-permafrost_empress.png',
    nether_necromancer: 'assets/mon-nether_necromancer.png',
    hurricane_titan: 'assets/mon-hurricane_titan.png',
    fallen_seraph: 'assets/mon-fallen_seraph.png',
    chaos_arcanist: 'assets/mon-chaos_arcanist.png',
    astral_devourer_dragon: 'assets/mon-astral_devourer_dragon.png'
  };

  // Verified per-sprite head-facing audit (all 7 cat-back sprites naturally face upper-right;
  // only monsters naturally facing/aiming right flip horizontally when placed upper-right)
  const MONSTER_FLIP_X = new Set([
    'frost_wolf_hunter',
    'goblin_king',
    'mimic_chest',
    'swamp_toad',
    'shadow_assassin',
    'fire_goblin',
    'rock_golem'
  ]);

  function meowneyImg(src, alt, extraCls = '') {
    const cls = extraCls ? `meowney-sprite ${extraCls}` : 'meowney-sprite';
    return `<img class="${cls}" src="${src}" alt="${alt || ''}" draggable="false">`;
  }

  function getHeroSvg(classId = 'dauntless', backView = false) {
    const map = backView ? MEOWNEY_CAT_BACK_ART : MEOWNEY_CAT_ART;
    return meowneyImg(map[classId] || map.dauntless, '貓咪勇者');
  }

  function getShopSvg() {
    return meowneyImg(hasExtraAsset('npc-shopkeeper.png') ? 'assets/npc-shopkeeper.png' : 'assets/mon-tiny_goblin.png', '紙箱怪老闆');
  }

  function getCampSvg() {
    return meowneyImg('assets/icon-camp-rest.png', '聖火營地');
  }

  function getEnemySvg(spriteId, applyFacingFlip = true) {
    const flipCls = (applyFacingFlip && MONSTER_FLIP_X.has(spriteId)) ? 'monster-flip-x' : '';
    return meowneyImg(MEOWNEY_MON_ART[spriteId] || 'assets/mon-slime.png', '怪物', flipCls);
  }

  function getArtifactSvg(id) {
    return `<img class="relic-sprite" src="assets/relic-${id}.png" alt="" draggable="false">`;
  }

  /* =========================================================
     3. CONDITION CHECKER (NON-CONSUMING, NO WILDCARDS)
     ========================================================= */
  function countDiceElements(diceList) {
    const counts = { fire: 0, ice: 0, wind: 0, earth: 0, light: 0, dark: 0, wild: 0 };
    diceList.forEach(d => {
      if (!d.frozen && counts[d.element] !== undefined) counts[d.element] += 1;
    });
    return counts;
  }

  function isConditionMet(diceList, condition) {
    if (!condition || condition.type === 'curse') return false;
    const counts = countDiceElements(diceList);
    const wildCount = counts.wild || 0;
    const normalVals = DIE_FACES.map(el => counts[el] || 0).filter(v => v > 0).sort((a, b) => b - a);
    const c1 = normalVals[0] || 0;
    const c2 = normalVals[1] || 0;
    const distinctNormal = normalVals.length;
    switch (condition.type) {
      case 'needs': {
        let deficit = 0;
        for (const [el, req] of Object.entries(condition.needs)) {
          deficit += Math.max(0, req - (counts[el] || 0));
        }
        return deficit <= wildCount;
      }
      case 'pair': return (c1 + wildCount) >= 2;
      case 'three': return (c1 + wildCount) >= 3;
      case 'four': return (c1 + wildCount) >= 4;
      case 'five': return (c1 + wildCount) >= 5;
      case 'twopair': return (Math.max(0, 2 - c1) + Math.max(0, 2 - c2)) <= wildCount;
      case 'fullhouse': return (Math.max(0, 3 - c1) + Math.max(0, 2 - c2)) <= wildCount;
      case 'threediff': return Math.min(6, distinctNormal + wildCount) >= 3;
      case 'fourdiff': return Math.min(6, distinctNormal + wildCount) >= 4;
      case 'fivediff': return Math.min(6, distinctNormal + wildCount) >= 5;
      default: return false;
    }
  }

  function getEffectiveCardCondition(baseCond, enchantment) {
    if (enchantment !== 'swift' || !baseCond) {
      return { condition: baseCond, isMinFloor: false, reducedText: '' };
    }
    if (baseCond.type === 'needs') {
      const entries = Object.entries(baseCond.needs || {});
      const totalReq = entries.reduce((sum, [, req]) => sum + req, 0);
      if (totalReq <= 1) {
        return { condition: baseCond, isMinFloor: true, reducedText: '' };
      }
      const nextNeeds = { ...baseCond.needs };
      let targetKey = entries[entries.length - 1][0];
      let bestCount = -1;
      entries.forEach(([el, req]) => {
        if (req > 1 && req > bestCount) { bestCount = req; targetKey = el; }
      });
      nextNeeds[targetKey] -= 1;
      if (nextNeeds[targetKey] <= 0) delete nextNeeds[targetKey];
      const nextEntries = Object.entries(nextNeeds);
      const nextLabel = nextEntries.length === 1
        ? `${nextEntries[0][1]}× ${ELEMENTS[nextEntries[0][0]].name}`
        : nextEntries.map(([el, r]) => `${r}×${ELEMENTS[el].short}`).join('+');
      return {
        condition: { type: 'needs', needs: nextNeeds, label: nextLabel },
        isMinFloor: false,
        reducedText: `${baseCond.label} → ${nextLabel}`
      };
    }
    const stepDownMap = {
      five:      { type: 'four',      label: '四同 (4同)' },
      fullhouse: { type: 'three',     label: '三條 (3同)' },
      fourdiff:  { type: 'threediff', label: '三異 (3不同)' },
      twopair:   { type: 'pair',      label: '一對 (2同)' },
      three:     { type: 'pair',      label: '一對 (2同)' }
    };
    const nextCond = stepDownMap[baseCond.type];
    if (!nextCond) {
      return { condition: baseCond, isMinFloor: true, reducedText: '' };
    }
    return {
      condition: nextCond,
      isMinFloor: false,
      reducedText: `${baseCond.label} → ${nextCond.label}`
    };
  }

  function rollRandomEnchants(count = 3, excludeId = null) {
    const pool = ALL_ENCHANT_IDS.filter(id => id !== excludeId);
    const chosen = [];
    const candidates = pool.length >= count ? pool.slice() : ALL_ENCHANT_IDS.slice();
    while (chosen.length < count && candidates.length > 0) {
      const totalW = candidates.reduce((s, id) => s + (ENCHANT_DB[id].weight || 1), 0);
      let roll = Math.random() * totalW;
      let pickIdx = 0;
      for (let i = 0; i < candidates.length; i++) {
        roll -= (ENCHANT_DB[candidates[i]].weight || 1);
        if (roll <= 0) { pickIdx = i; break; }
      }
      chosen.push(candidates[pickIdx]);
      candidates.splice(pickIdx, 1);
    }
    return chosen;
  }

  function renderConditionHtml(cond) {
    if (!cond) return '';
    if (cond.type === 'curse') return `<span class="cond-text" style="color:#FDA4AF;">${cond.label}</span>`;
    if (cond.type === 'needs') {
      const icons = [];
      Object.entries(cond.needs).forEach(([el, req]) => {
        for (let i = 0; i < req; i++) {
          icons.push(`<span class="cond-icon" title="${ELEMENTS[el].name}">${getElementSvg(el, 'inline-rune')}</span>`);
        }
      });
      return icons.join('');
    }
    return `<span class="cond-text">${cond.label}</span>`;
  }

  function getMaxPotionSlots() {
    const cid = state.phase === 'select' ? state.selectedClassId : state.classId;
    return cid === 'potion_alchemist' ? 4 : 3;
  }

  // Relic/artifact descriptions may contain simple <b> emphasis in data.
  // Escape everything, then restore ONLY <b>, </b> and <b class="up"> so
  // raw tags never show as text and no other markup can be injected.
  function escapeHtmlText(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function safeDescHtml(str) {
    return escapeHtmlText(str)
      .replace(/&lt;b class=&quot;up&quot;&gt;/g, '<b class="up">')
      .replace(/&lt;b&gt;/g, '<b>')
      .replace(/&lt;\/b&gt;/g, '</b>');
  }
  function stripTagsText(str) {
    return String(str == null ? '' : str).replace(/<[^>]+>/g, '');
  }

  function getCardFaceData(card, slot = null) {
    if (card && card.type === 'transform') {
      const useBack = !!(slot && slot.transformed);
      const face = useBack ? card.back : card.front;
      return {
        ...card,
        name: face.name || card.name,
        theme: face.theme || card.theme,
        tag: useBack ? '背面' : '正面',
        attackElements: face.attackElements || [],
        condition: face.condition || card.condition,
        getDesc: (up) => face.getDesc(up),
        execute: (ctx, up) => face.execute(ctx, up),
        isTransformFace: true,
        isBackFace: useBack
      };
    }
    return card;
  }

  function isCardElemental(card, effCond) {
    if (!card || card.type === 'curse') return false;
    if (card.theme && card.theme !== 'neutral') return true;
    if (Array.isArray(card.attackElements) && card.attackElements.length > 0) return true;
    return !!(effCond && effCond.condition && effCond.condition.type === 'needs');
  }

  /* =========================================================
     4. WEIGHTED DROPS, TALENT ECONOMY & MONSTER BUILDERS
     ========================================================= */
  let talentsState = { shards: 0, totalEarnedShards: 0, levels: {} };
  function loadTalents() {
    try {
      const raw = localStorage.getItem(TALENTS_KEY);
      const next = { shards: 0, totalEarnedShards: 0, levels: {} };
      ALL_TALENT_IDS.forEach(id => { next.levels[id] = 0; });
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          next.shards = Math.max(0, Math.floor(Number(p.shards) || 0));
          next.totalEarnedShards = Math.max(0, Math.floor(Number(p.totalEarnedShards) || 0));
          if (p.levels && typeof p.levels === 'object') {
            ALL_TALENT_IDS.forEach(id => {
              const rawLv = Math.floor(Number(p.levels[id]) || 0);
              next.levels[id] = Math.max(0, Math.min(TALENT_NODES[id].maxLv, rawLv));
            });
          }
        }
      }
      talentsState = next;
    } catch (_) {
      ALL_TALENT_IDS.forEach(id => { talentsState.levels[id] = 0; });
    }
  }
  function saveTalents() {
    try { localStorage.setItem(TALENTS_KEY, JSON.stringify(talentsState)); } catch (_) {}
  }
  function getTalentLevel(id) {
    return (talentsState.levels && talentsState.levels[id]) ? talentsState.levels[id] : 0;
  }
  function getBranchPoints(branchId, includeApex = false) {
    return ALL_TALENT_IDS.reduce((sum, id) => {
      const node = TALENT_NODES[id];
      if (node.branch !== branchId) return sum;
      if (!includeApex && node.isApex) return sum;
      return sum + getTalentLevel(id);
    }, 0);
  }
  function isTalentUnlocked(id) {
    const node = TALENT_NODES[id];
    if (!node || !node.requiresBranchPts) return true;
    return getBranchPoints(node.branch, false) >= node.requiresBranchPts;
  }
  function getTalentNextCost(id) {
    const node = TALENT_NODES[id];
    const lv = getTalentLevel(id);
    if (!node || lv >= node.maxLv) return 0;
    return node.costs[lv] || 0;
  }
  function getTalentTotalSpent() {
    return ALL_TALENT_IDS.reduce((sum, id) => {
      const node = TALENT_NODES[id];
      const lv = getTalentLevel(id);
      let s = 0;
      for (let i = 0; i < lv; i++) s += (node.costs[i] || 0);
      return sum + s;
    }, 0);
  }
  function syncShardBadges() {
    const shards = talentsState.shards || 0;
    const topEl = document.getElementById('topShardCount');
    const selEl = document.getElementById('selectShardCount');
    const modEl = document.getElementById('talentShardBalance');
    if (topEl) topEl.textContent = shards;
    if (selEl) selEl.textContent = shards;
    if (modEl) modEl.innerHTML = `${shardIconHtml()} ${shards} 貓掌碎片`;
    const achBal = document.getElementById('achievementShardBalance');
    if (achBal) achBal.innerHTML = `${shardIconHtml()} ${shards} 貓掌碎片`;
    const claimable = (typeof getClaimableAchievements === 'function') ? getClaimableAchievements().length : 0;
    document.querySelectorAll('.achievement-claim-badge').forEach(el => {
      el.textContent = claimable > 0 ? `（${claimable} 可領取）` : '';
    });
  }
  function grantRunShards(isVictory) {
    const nodes = Math.max(0, state.nodesCleared || 0);
    const elites = Math.max(0, state.elitesCleared || 0);
    const bosses = Math.max(0, state.bossesCleared || 0);
    const baseShards =
      nodes * SHARD_REWARDS.perNode +
      elites * SHARD_REWARDS.perElite +
      bosses * SHARD_REWARDS.perBoss +
      (isVictory ? SHARD_REWARDS.victoryBonus : 0);
    const harvestLv = getTalentLevel('shard_harvest');
    const mult = 1 + harvestLv * 0.15;
    const totalEarned = Math.round(baseShards * mult);
    if (!state.shardsGrantedForRun && totalEarned > 0) {
      state.shardsGrantedForRun = true;
      talentsState.shards += totalEarned;
      talentsState.totalEarnedShards += totalEarned;
      saveTalents();
      syncShardBadges();
    } else if (!state.shardsGrantedForRun) {
      state.shardsGrantedForRun = true;
    }
    return { nodes, elites, bosses, baseShards, harvestLv, totalEarned, balance: talentsState.shards };
  }
  function buildShardSettlementHtml(info, isVictory) {
    const lines = [
      `<li>通過屋企地圖節點 (${info.nodes} 關 × ${SHARD_REWARDS.perNode})：<strong>+${info.nodes * SHARD_REWARDS.perNode}</strong></li>`,
      info.elites > 0 ? `<li>擊敗精英強敵 (${info.elites} × ${SHARD_REWARDS.perElite})：<strong>+${info.elites * SHARD_REWARDS.perElite}</strong></li>` : '',
      info.bosses > 0 ? `<li>擊敗守關 Boss (${info.bosses} × ${SHARD_REWARDS.perBoss})：<strong>+${info.bosses * SHARD_REWARDS.perBoss}</strong></li>` : '',
      isVictory ? `<li>通關全層勝利賞金：<strong>+${SHARD_REWARDS.victoryBonus}</strong></li>` : '',
      info.harvestLv > 0 ? `<li style="color:#E9D5FF;">碎片收割天賦 (${info.harvestLv} 級)：<strong>+${info.harvestLv * 15}% 總量加成</strong></li>` : ''
    ].filter(Boolean).join('');
    return `
      <div class="shard-settlement-box">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <strong class="service-title-row" style="color:#FFF3B0; font-size:0.96rem;">${extraOrEmoji('ui-btn-talent.png', '💎', 'ui-icon-img')} 冒險貓掌碎片結算</strong>
          <span class="shard-pill">本局獲得 +${info.totalEarned} ｜ 總持有 ${info.balance}</span>
        </div>
        <ul style="margin:2px 0 0; padding-left:18px; font-size:0.8rem; color:#E2E8F0; line-height:1.55;">${lines}</ul>
        ${buildMetaLoopProgressHtml()}
      </div>
    `;
  }

  /* ---- Meta loop: achievements -> paw shards -> talent tree ---- */
  function getAchievementProgress(ach) {
    switch (ach.metric) {
      case 'battleWins': return Math.max(meta.battleWins || 0, meta.wins > 0 ? 1 : 0);
      case 'eliteWins': return meta.eliteWins || 0;
      case 'bossWins': return Math.max(meta.bossWins || 0, meta.wins || 0);
      case 'deaths': return meta.deaths || 0;
      case 'wins': return meta.wins || 0;
      case 'runs': return meta.runs || 0;
      case 'cardsSeen': return meta.seenCards.length;
      case 'monstersSeen': return meta.seenMonsters.length;
      case 'monstersDefeated': return (meta.defeatedMonsters || []).length;
      case 'relicsSeen': return meta.seenRelics.length;
      default: return 0;
    }
  }
  function isAchievementClaimed(id) { return (meta.claimedAchievements || []).includes(id); }
  function getClaimableAchievements() {
    return ACHIEVEMENTS.filter(a => !isAchievementClaimed(a.id) && getAchievementProgress(a) >= a.target);
  }
  function claimAchievement(id) {
    const ach = ACHIEVEMENTS.find(a => a.id === id);
    if (!ach || isAchievementClaimed(id) || getAchievementProgress(ach) < ach.target) return false;
    meta.claimedAchievements.push(id);
    talentsState.shards += ach.reward;
    talentsState.totalEarnedShards += ach.reward;
    saveMeta(); saveTalents(); syncShardBadges();
    sfx.playVictory();
    return true;
  }
  function getCollectionProgress() {
    const pct = (n, d) => d > 0 ? Math.round((n / d) * 100) : 0;
    return [
      { icon: extraOrEmoji('ui-btn-codex.png', '🃏', 'ui-icon-img status-icon-img'), label: '卡牌收集', n: meta.seenCards.length, d: ALL_CARD_IDS.length, pct: pct(meta.seenCards.length, ALL_CARD_IDS.length) },
      { icon: extraOrEmoji('ui-btn-trophy.png', '🏺', 'ui-icon-img status-icon-img'), label: '貓咪寶物收集', n: meta.seenRelics.length, d: ALL_RELIC_IDS.length, pct: pct(meta.seenRelics.length, ALL_RELIC_IDS.length) },
      { icon: extraOrEmoji('ui-btn-combat.png', '👾', 'ui-icon-img status-icon-img'), label: '怪物遭遇', n: meta.seenMonsters.length, d: MONSTER_TEMPLATES.length, pct: pct(meta.seenMonsters.length, MONSTER_TEMPLATES.length) },
      { icon: extraOrEmoji('status-thorns.png', '🐾', 'ui-icon-img status-icon-img'), label: '怪物擊敗', n: (meta.defeatedMonsters || []).length, d: MONSTER_TEMPLATES.length, pct: pct((meta.defeatedMonsters || []).length, MONSTER_TEMPLATES.length) }
    ];
  }
  function buildCollectionProgressHtml() {
    return `<div class="collection-progress">${getCollectionProgress().map(c => `
      <div class="collection-row">
        <span class="collection-label">${c.icon} ${c.label}</span>
        <span class="collection-bar"><span class="collection-fill" style="width:${c.pct}%"></span></span>
        <span class="collection-num">${c.n}/${c.d} · ${c.pct}%</span>
      </div>`).join('')}</div>`;
  }
  function getNextTalentGoal() {
    let best = null;
    ALL_TALENT_IDS.forEach(id => {
      const node = TALENT_NODES[id];
      if (getTalentLevel(id) >= node.maxLv || !isTalentUnlocked(id)) return;
      const cost = getTalentNextCost(id);
      if (!best || cost < best.cost) best = { node, cost, shortBy: Math.max(0, cost - (talentsState.shards || 0)) };
    });
    return best;
  }
  function getNextAchievementGoal() {
    let best = null;
    ACHIEVEMENTS.forEach(a => {
      if (isAchievementClaimed(a.id)) return;
      const cur = getAchievementProgress(a);
      if (cur >= a.target) return;
      const remain = a.target - cur;
      const ratio = cur / a.target;
      if (!best || ratio > best.ratio) best = { ach: a, cur, remain, ratio };
    });
    return best;
  }
  function buildMetaLoopProgressHtml() {
    const claimable = getClaimableAchievements();
    const nextAch = getNextAchievementGoal();
    const nextTalent = getNextTalentGoal();
    const claimedCount = (meta.claimedAchievements || []).length;
    const rows = [];
    if (claimable.length) {
      rows.push(`<li>${extraOrEmoji('ui-btn-trophy.png', '', 'ui-icon-img status-icon-img')} 有 <strong>${claimable.length} 個成就可領取</strong>（${claimable.map(a => `${a.name} +${a.reward}`).join('、')}）——去「貓貓成就」領貓掌碎片！</li>`);
    }
    if (nextAch) {
      rows.push(`<li>${extraOrEmoji(`ach-${nextAch.ach.id}.png`, '', 'ui-icon-img status-icon-img')} 下一個成就【${nextAch.ach.name}】：${nextAch.cur}/${nextAch.ach.target}，仲差 ${nextAch.remain}（獎勵 +${nextAch.ach.reward} 碎片）</li>`);
    }
    if (nextTalent) {
      const tIco = extraOrEmoji(`talent-${nextTalent.node.id}.png`, '', 'ui-icon-img status-icon-img');
      rows.push(nextTalent.shortBy > 0
        ? `<li>${tIco} 下一個天賦【${nextTalent.node.name}】需 ${nextTalent.cost} 碎片，仲差 ${nextTalent.shortBy}（現有 ${talentsState.shards}）</li>`
        : `<li>${tIco} 碎片夠升天賦【${nextTalent.node.name}】（${nextTalent.cost} 碎片）——去貓咖啡天賦樹升級！</li>`);
    } else {
      rows.push(`<li>${extraOrEmoji('ui-btn-talent.png', '', 'ui-icon-img status-icon-img')} 天賦樹已全部點滿，勁！</li>`);
    }
    rows.push(`<li>${extraOrEmoji('ui-btn-codex.png', '', 'ui-icon-img status-icon-img')} 成就已領取 ${claimedCount}/${ACHIEVEMENTS.length} · 收集進度見圖鑑／成就頁</li>`);
    return `<div class="meta-loop-box"><strong class="service-title-row" style="color:#FFF3B0;">${extraOrEmoji('ui-btn-trophy.png', '', 'ui-icon-img status-icon-img')} 局外養成進度（死咗都有進度）</strong>
      <ul style="margin:2px 0 0; padding-left:18px; font-size:0.8rem; color:#E2E8F0; line-height:1.55;">${rows.join('')}</ul></div>`;
  }
  function renderAchievementModal() {
    syncShardBadges();
    const collEl = document.getElementById('achievementCollection');
    if (collEl) collEl.innerHTML = buildCollectionProgressHtml();
    const grid = document.getElementById('achievementGrid');
    if (!grid) return;
    grid.innerHTML = '';
    const sorted = ACHIEVEMENTS.slice().sort((a, b) => {
      const rank = x => isAchievementClaimed(x.id) ? 2 : (getAchievementProgress(x) >= x.target ? 0 : 1);
      const d = rank(a) - rank(b);
      if (d) return d;
      return (getAchievementProgress(b) / b.target) - (getAchievementProgress(a) / a.target);
    });
    sorted.forEach(ach => {
      const cur = Math.min(getAchievementProgress(ach), ach.target);
      const claimed = isAchievementClaimed(ach.id);
      const claimable = !claimed && getAchievementProgress(ach) >= ach.target;
      const pct = Math.round((cur / ach.target) * 100);
      const card = document.createElement('div');
      card.className = 'achievement-card' + (claimable ? ' claimable' : '') + (claimed ? ' claimed' : '');
      card.innerHTML = `
        <div class="ach-medal-well">
          <span class="achievement-icon">${extraOrEmoji(`ach-${ach.id}.png`, ach.icon, 'ui-icon-img service-icon')}</span>
        </div>
        <div class="ach-parchment-body">
          <div class="achievement-head">
            <div class="achievement-text">
              <div class="achievement-name">${ach.name}</div>
              <div class="achievement-desc">${ach.desc}</div>
            </div>
            <span class="achievement-reward">${shardIconHtml()} +${ach.reward}</span>
          </div>
          <div class="collection-row">
            <span class="collection-bar"><span class="collection-fill" style="width:${pct}%"></span></span>
            <span class="collection-num">${cur}/${ach.target}</span>
          </div>
        </div>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = claimable ? 'btn-gold achievement-claim-btn' : 'btn-chip achievement-claim-btn';
      btn.dataset.achievementId = ach.id;
      btn.disabled = !claimable;
      btn.textContent = claimed ? '✓ 已領取' : (claimable ? `領取 +${ach.reward} 碎片` : `進度 ${cur}/${ach.target}`);
      btn.addEventListener('click', () => {
        if (claimAchievement(ach.id)) {
          renderAchievementModal();
          if (state.phase === 'select') renderClassSelect();
          renderHudAndRelics();
        }
      });
      card.querySelector('.ach-parchment-body').appendChild(btn);
      grid.appendChild(card);
    });
  }
  function openAchievementModal() {
    renderAchievementModal();
    document.getElementById('achievementModal').classList.add('open');
  }

  function rollWeightedCards(act, count, excludeIds = []) {
    const basePairs = DROP_RATE_TABLES[act] || DROP_RATE_TABLES[1];
    const weightsObj = { common: 0, rare: 0, epic: 0, legendary: 0 };
    basePairs.forEach(([r, w]) => { weightsObj[r] = w; });
    const bonusHigh = getTalentLevel('high_insight') * 0.05;
    if (bonusHigh > 0) {
      if (act === 1) {
        const shift = Math.min(weightsObj.common, bonusHigh);
        weightsObj.common -= shift;
        weightsObj.rare += shift;
      } else if (act === 2) {
        let rem = bonusHigh;
        const fromCommon = Math.min(weightsObj.common, rem);
        weightsObj.common -= fromCommon; rem -= fromCommon;
        const fromRare = Math.min(weightsObj.rare, rem);
        weightsObj.rare -= fromRare;
        const totalShift = fromCommon + fromRare;
        weightsObj.epic += totalShift * 0.65;
        weightsObj.legendary += totalShift * 0.35;
      } else {
        let rem = bonusHigh;
        const fromRare = Math.min(weightsObj.rare, rem);
        weightsObj.rare -= fromRare; rem -= fromRare;
        const fromEpic = Math.min(weightsObj.epic, rem);
        weightsObj.epic -= fromEpic;
        weightsObj.legendary += fromRare + fromEpic;
      }
    }
    const weights = Object.entries(weightsObj).filter(([, w]) => w > 0);
    const picked = [];
    const used = new Set(excludeIds);
    for (let i = 0; i < count; i++) {
      let chosenId = null;
      for (let attempt = 0; attempt < 25; attempt++) {
        let roll = Math.random(), rarity = weights[0][0];
        for (const [r, w] of weights) {
          if (roll < w) { rarity = r; break; }
          roll -= w;
        }
        const candidates = CARDS_BY_RARITY[rarity].filter(id => !used.has(id));
        if (candidates.length > 0) {
          chosenId = candidates[Math.floor(Math.random() * candidates.length)];
          break;
        }
      }
      if (!chosenId) {
        const rest = NON_CURSE_CARD_IDS.filter(id => !used.has(id));
        const pool = rest.length ? rest : NON_CURSE_CARD_IDS;
        chosenId = pool[Math.floor(Math.random() * pool.length)];
      }
      used.add(chosenId);
      picked.push(chosenId);
    }
    return picked;
  }

  function createMonsterInstance(tpl, act, row, isElite, isBoss) {
    const tierRanges = { 1: [22, 42], 2: [55, 95], 3: [110, 175] };
    let hp = tpl.baseHp;
    if (!isBoss) {
      const [minHp, maxHp] = tierRanges[act] || tierRanges[1];
      const rowBump = row * (act === 1 ? 1.5 : (act === 2 ? 3 : 4));
      const eliteMult = (isElite && !tpl.isElite) ? 1.24 : 1;
      hp = Math.min(maxHp, Math.max(minHp, Math.round((tpl.baseHp + rowBump) * eliteMult)));
    }
    return {
      id: tpl.id, name: isElite && !tpl.isElite ? `${tpl.name}・精英` : tpl.name, sprite: tpl.sprite,
      dungeonTier: tpl.dungeonTier || act,
      maxRerolls: tpl.passiveId === 'swift_speed' ? 3 : ((act === 1 && !isBoss) ? 1 : 2),
      element: tpl.element, weakness: tpl.weakness,
      passiveId: tpl.passiveId, passiveName: tpl.passiveName,
      passiveShort: tpl.passiveShort, passiveDesc: tpl.passiveDesc,
      maxHp: hp, isElite: !!isElite, isBoss: !!isBoss,
      cardIds: tpl.cards.slice()
    };
  }

  /* =========================================================
     8. STATE, LOCALSTORAGE AUTO-SAVE & META CODEX
     ========================================================= */
  let meta = {
    wins: 0, runs: 0, seenCards: [], seenMonsters: [], seenRelics: [],
    battleWins: 0, eliteWins: 0, bossWins: 0, deaths: 0,
    defeatedMonsters: [], claimedAchievements: []
  };
  function loadMeta() {
    try {
      const raw = localStorage.getItem(META_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        const validMonsters = new Set(MONSTER_TEMPLATES.map(m => m.id));
        const num = v => Math.max(0, Math.floor(Number(v) || 0));
        meta = {
          wins: num(p.wins),
          runs: num(p.runs),
          seenCards: Array.isArray(p.seenCards) ? p.seenCards.filter(id => !!CARD_DB[id]) : [],
          seenMonsters: Array.isArray(p.seenMonsters) ? p.seenMonsters.filter(id => validMonsters.has(id)) : [],
          seenRelics: Array.isArray(p.seenRelics) ? p.seenRelics.filter(id => !!RELIC_DB[id]) : [],
          // New meta-loop counters: old saves simply start these at 0
          // (wins/runs/seen collections above are carried over as-is).
          battleWins: num(p.battleWins),
          eliteWins: num(p.eliteWins),
          bossWins: num(p.bossWins),
          deaths: num(p.deaths),
          defeatedMonsters: Array.isArray(p.defeatedMonsters) ? p.defeatedMonsters.filter(id => validMonsters.has(id)) : [],
          claimedAchievements: Array.isArray(p.claimedAchievements)
            ? p.claimedAchievements.filter(id => ACHIEVEMENTS.some(a => a.id === id)) : []
        };
      }
    } catch (_) {}
  }
  function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (_) {} }
  function recordSeen(kind, id) {
    const k = kind === 'card' ? 'seenCards' : (kind === 'monster' ? 'seenMonsters' : 'seenRelics');
    if (!meta[k].includes(id)) { meta[k].push(id); saveMeta(); }
  }

  const state = {
    view: 'select',
    returnViewFromCodex: 'select',
    codexTab: 'cards',
    codexShowUpgraded: false,
    selectedClassId: 'dauntless',
    classId: 'dauntless',
    act: 1,
    floor: 1,
    mapRow: -1,
    currentNodeId: null,
    mapGraph: null,
    navMode: 'direct', // default: glowing doors, tap to enter; plinko is opt-in
    lastChestReward: null,
    gold: 40,
    relics: [],
    pendingPlinkoBlock: 0,
    plinkoNormalHits: 0,
    phoenixUsed: false,
    nodesCleared: 0,
    elitesCleared: 0,
    bossesCleared: 0,
    shardsGrantedForRun: false,
    eventType: 'casino',
    shopFreeRefreshLeft: 0,
    deck: [],
    reserveDeck: [], // 備用卡包
    reserveSelectedActiveIdx: null,
    player: {
      hp: 70, maxHp: 70, block: 0, thorns: 0, vulnerable: 0, weak: 0, poison: 0,
      doubleNextAtk: false, echoNextCard: false, ccShieldLeft: 0, mirrorTurns: 0,
      forceAllLitTurn: false, rerollPenaltyNext: 0, timeBombs: [], skillCds: [0, 0],
      rogueCombo: 0, bardNextTurnDmgBonus: 0, bardTurnDmgBonus: 0,
      bardLastSlotIdx: -1, bardChordCount: 0, bardChordBroken: false, alchemyElemCount: 0
    },
    enemy: {
      id: 'slime', name: '', sprite: 'slime', element: 'wind', weakness: 'fire',
      dungeonTier: 1, maxRerolls: 1, hasRolledOnce: false, noRerollNextTurn: false,
      passiveId: '', passiveName: '', passiveShort: '', passiveDesc: '',
      hp: 24, maxHp: 24, block: 0, thorns: 0, vulnerable: 0, weak: 0, poison: 0,
      immuneFirstHitLeft: 0, comboBonus: 0, cardsPlayedThisTurn: 0, echoNextCard: false,
      forceAllLitTurn: false, mirrorTurns: 0, timeBombs: [],
      isElite: false, isBoss: false, dice: [], hand: []
    },
    playerDice: [],
    playerHand: [],
    potions: [],
    targetingWildSource: null,
    rerollsLeft: 2,
    turn: 1,
    cardsPlayedThisTurn: 0,
    themesPlayedThisTurn: [],
    prismaticUsedThisTurn: false,
    conductorCountThisTurn: 0,
    galeBootsTriggeredThisTurn: false,
    pairAmuletUsedThisTurn: false,
    totalTurns: 0,
    totalDamageDealt: 0,
    phase: 'select',
    pendingArtifactChoices: null,
    pendingReward: null,
    pendingReplaceCardId: null,
    replaceContext: null,
    eventRolled: false,
    eventSubState: null,
    unlockedBalls: ['normal'],
    activeBallId: 'normal',
    customCards: {},
    shopStock: [],
    shopUpgradedUsed: false,
    shopHealedUsed: false,
    shopExorciseUsed: false,
    shopOfferBallId: null,
    shopBallUsed: false,
    shopRelics: [], // Up to 2 Artifacts per shop
    battleSpeed: 1,
    nextUid: 1
  };

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function rollSingleElement() { return DIE_FACES[Math.floor(Math.random() * DIE_FACES.length)]; }
  function waitMs(ms) { return Math.max(25, Math.round(ms * (state.battleSpeed === 2 ? 0.36 : 1))); }
  function hasRelic(id) { return state.relics.includes(id); }
  function getShopPrice(base) {
    let mul = 1;
    if (hasRelic('goblin_vip')) mul *= 0.8;
    if (hasRelic('greed_crown')) mul *= 1.25;
    const vipDiscount = getTalentLevel('tavern_vip') * 0.05;
    if (vipDiscount > 0) mul *= Math.max(0.5, 1 - vipDiscount);
    return Math.round(base * mul);
  }
  function flashRelic(id) {
    document.querySelectorAll(`[data-relic-id="${id}"]`).forEach(el => {
      el.classList.remove('relic-flash'); void el.offsetWidth; el.classList.add('relic-flash');
    });
  }
  function renderBattleSpeedBtn() {
    const viewBattle = document.getElementById('viewBattle');
    const is2x = state.battleSpeed === 2;
    const speedIcon = extraOrEmoji('ui-btn-speed.png', '⚡', 'ui-icon-img');
    ['btnBattleSpeed', 'btnBattleSpeedArena', 'btnModalSpeedToggle'].forEach(bid => {
      const b = document.getElementById(bid);
      if (b) {
        b.innerHTML = `${speedIcon} ${is2x ? '2×' : '1×'}`;
        b.classList.toggle('is-2x', is2x);
      }
    });
    if (viewBattle) viewBattle.classList.toggle('speed-2x', is2x);
  }
  function toggleBattleSpeed() {
    state.battleSpeed = state.battleSpeed === 2 ? 1 : 2;
    sfx.playLock(state.battleSpeed === 2);
    renderBattleSpeedBtn();
    saveGameToStorage();
  }

  function saveGameToStorage() {
    if (['select', 'gameover', 'victory'].includes(state.phase)) return;
    try {
      const payload = { ...state, view: state.view === 'codex' ? state.returnViewFromCodex : state.view };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      const el = document.getElementById('hudSave');
      if (el) el.textContent = '已自動存檔';
    } catch (_) {}
  }
  function clearRunSave() { try { localStorage.removeItem(SAVE_KEY); } catch (_) {} }

  function buildScaledProxyCtx(ctx, scale = 0.85) {
    return {
      ...ctx,
      dealDamage(atk, tgt, amt, mode = '', els = []) {
        return ctx.dealDamage(atk, tgt, Math.max(1, Math.round(amt * scale)), mode, els);
      },
      gainBlock(s, amt) {
        return ctx.gainBlock(s, Math.max(1, Math.round(amt * scale)));
      }
    };
  }

  function scaleDescNumbers(html, scale = 0.85) {
    return (html || '').replace(/(<b[^>]*>)\s*(\d+)\s*(<\/b>)/g, (_, o, n, c) => `${o}${Math.max(1, Math.round(Number(n) * scale))}${c}`);
  }

  function hydrateCustomCardRecipe(recipe) {
    if (!recipe || !recipe.id) return null;
    const scale = recipe.scaleFactor || 0.85;
    const defA = CARD_DB[recipe.sourceIdA];
    const defB = CARD_DB[recipe.sourceIdB];
    return {
      id: recipe.id,
      name: recipe.name,
      rarity: recipe.rarity || 'epic',
      theme: recipe.theme || 'neutral',
      tag: recipe.tag || '融合',
      multiHit: !!(defA && defA.multiHit) || !!(defB && defB.multiHit),
      attackElements: Array.from(new Set([...(recipe.attackElements || [])])),
      overload: !!(recipe.overload),
      grantsEcho: !!(recipe.grantsEcho),
      shopPrice: recipe.shopPrice || 64,
      condition: recipe.condition || { type: 'pair', label: '一對 (2同)' },
      extraEnchantment: recipe.extraEnchantment || null,
      sourceIdA: recipe.sourceIdA,
      sourceIdB: recipe.sourceIdB,
      getDesc(up, slot, previewCtx) {
        const a = CARD_DB[recipe.sourceIdA];
        const b = CARD_DB[recipe.sourceIdB];
        const dA = a ? scaleDescNumbers(a.getDesc(up, slot, previewCtx), scale) : '';
        const dB = b ? scaleDescNumbers(b.getDesc(up, slot, previewCtx), scale) : '';
        const merged = [dA, dB].filter(Boolean).join(' ＋ ');
        const extraE = recipe.extraEnchantment && ENCHANT_DB[recipe.extraEnchantment]
          ? ` <span style="color:#FFF3B0;">${ENCHANT_DB[recipe.extraEnchantment].badge}</span>` : '';
        return (merged || recipe.fallbackDesc || '融合雙卡奧術效果。') + extraE;
      },
      execute(ctx, up) {
        const pCtx = buildScaledProxyCtx(ctx, scale);
        const a = CARD_DB[recipe.sourceIdA];
        const b = CARD_DB[recipe.sourceIdB];
        if (a) {
          const faceA = getCardFaceData(a, null);
          faceA.execute(pCtx, up);
        }
        if (b && ctx.getHp(ctx.foe) > 0 && ctx.getHp(ctx.side) > 0) {
          const faceB = getCardFaceData(b, null);
          faceB.execute(pCtx, up);
        }
      }
    };
  }

  function registerCustomCardsFromMap(customMap) {
    if (!customMap || typeof customMap !== 'object') return;
    const entries = Object.values(customMap);
    // Two-pass registration cleanly resolves nested fusions of fused cards
    for (let pass = 0; pass < 3; pass++) {
      entries.forEach(r => {
        if (r && r.id) CARD_DB[r.id] = hydrateCustomCardRecipe(r);
      });
    }
  }

  function clearCustomCardsFromDb() {
    Object.keys(CARD_DB).forEach(cid => {
      if (cid.startsWith('fused_')) delete CARD_DB[cid];
    });
  }

  function unlockRandomSpecialBall() {
    if (!Array.isArray(state.unlockedBalls)) state.unlockedBalls = ['normal'];
    const locked = ALL_PLINKO_BALL_IDS.filter(id => !state.unlockedBalls.includes(id));
    if (!locked.length) return null;
    const pick = locked[Math.floor(Math.random() * locked.length)];
    state.unlockedBalls.push(pick);
    return pick;
  }

  function tryLoadRunFromStorage() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const p = JSON.parse(raw);
      clearCustomCardsFromDb();
      if (p && p.customCards && typeof p.customCards === 'object') {
        registerCustomCardsFromMap(p.customCards);
      }
      if (!p || !p.classId || !CLASS_DB[p.classId] || !Array.isArray(p.deck) || p.deck.length < 1 || p.deck.length > 6) return false;
      if (!p.deck.every(c => c && CARD_DB[c.id])) return false;
      if (Array.isArray(p.playerHand) && p.playerHand.some(c => !c || !CARD_DB[c.id])) return false;
      if (p.enemy && Array.isArray(p.enemy.hand) && p.enemy.hand.some(c => !c || !CARD_DB[c.id])) return false;
      if (Array.isArray(p.shopStock) && p.shopStock.some(i => !i || !CARD_DB[i.id])) return false;
      if (p.pendingReward && Array.isArray(p.pendingReward.choices) && p.pendingReward.choices.some(id => !CARD_DB[id])) return false;
      Object.assign(state, p);
      state.relics = Array.isArray(p.relics) ? p.relics.filter(id => !!RELIC_DB[id]) : [];
      state.deck = state.deck.map(c => ({ ...c, enchantment: (c.enchantment && ENCHANT_DB[c.enchantment]) ? c.enchantment : null }));
      state.reserveDeck = Array.isArray(state.reserveDeck)
        ? state.reserveDeck.filter(c => c && CARD_DB[c.id]).map(c => ({ ...c, enchantment: (c.enchantment && ENCHANT_DB[c.enchantment]) ? c.enchantment : null }))
        : [];
      if (Array.isArray(state.playerHand)) {
        state.playerHand = state.playerHand.map(c => ({
          ...c,
          enchantment: (c.enchantment && ENCHANT_DB[c.enchantment]) ? c.enchantment : null,
          enchantFirstUsed: !!c.enchantFirstUsed
        }));
      }
      if (!Array.isArray(state.shopRelics)) state.shopRelics = [];
      if (typeof state.pendingPlinkoBlock !== 'number') state.pendingPlinkoBlock = 0;
      if (typeof state.plinkoNormalHits !== 'number') state.plinkoNormalHits = 0;
      state.phoenixUsed = !!state.phoenixUsed;
      if (typeof state.nodesCleared !== 'number') state.nodesCleared = 0;
      if (typeof state.elitesCleared !== 'number') state.elitesCleared = 0;
      if (typeof state.bossesCleared !== 'number') state.bossesCleared = 0;
      state.shardsGrantedForRun = !!state.shardsGrantedForRun;
      // Legacy saves may carry removed event types ('gamble'/'pact').
      // Those fell through to the altar UI whose roll button then did
      // nothing — normalize them to the casino duel instead.
      if (!['altar', 'casino', 'fusion', 'blood_altar'].includes(state.eventType)) {
        state.eventType = 'casino';
        state.eventRolled = false;
        state.eventSubState = {};
      }
      state.eventRolling = false;
      if (typeof state.shopFreeRefreshLeft !== 'number') state.shopFreeRefreshLeft = 0;
      state.shopExorciseUsed = !!p.shopExorciseUsed;
      state.shopBallUsed = !!p.shopBallUsed;
      state.customCards = (p.customCards && typeof p.customCards === 'object') ? p.customCards : {};
      state.unlockedBalls = Array.isArray(p.unlockedBalls) ? p.unlockedBalls.filter(id => !!PLINKO_BALLS[id]) : ['normal'];
      if (!state.unlockedBalls.includes('normal')) state.unlockedBalls.unshift('normal');
      state.activeBallId = state.unlockedBalls.includes(p.activeBallId) ? p.activeBallId : 'normal';
      const validPotionIds = new Set(POTION_DB.map(pt => pt.id));
      const maxSlotsForLoad = p.classId === 'potion_alchemist' ? 4 : 3;
      state.potions = Array.isArray(p.potions) ? p.potions.filter(pid => validPotionIds.has(pid)).slice(0, maxSlotsForLoad) : [];
      state.targetingWildSource = null;
      if (!Array.isArray(state.themesPlayedThisTurn)) state.themesPlayedThisTurn = [];
      state.prismaticUsedThisTurn = !!state.prismaticUsedThisTurn;
      if (typeof state.conductorCountThisTurn !== 'number') state.conductorCountThisTurn = 0;
      if (typeof state.player.thorns !== 'number') state.player.thorns = 0;
      if (typeof state.player.echoNextCard !== 'boolean') state.player.echoNextCard = false;
      if (typeof state.player.mirrorTurns !== 'number') state.player.mirrorTurns = 0;
      state.player.forceAllLitTurn = !!state.player.forceAllLitTurn;
      if (typeof state.player.rerollPenaltyNext !== 'number') state.player.rerollPenaltyNext = 0;
      if (!Array.isArray(state.player.timeBombs)) state.player.timeBombs = [];
      if (typeof state.player.rogueCombo !== 'number') state.player.rogueCombo = 0;
      if (typeof state.player.bardNextTurnDmgBonus !== 'number') state.player.bardNextTurnDmgBonus = 0;
      if (typeof state.player.bardTurnDmgBonus !== 'number') state.player.bardTurnDmgBonus = 0;
      if (typeof state.player.bardLastSlotIdx !== 'number') state.player.bardLastSlotIdx = -1;
      if (typeof state.player.bardChordCount !== 'number') state.player.bardChordCount = 0;
      state.player.bardChordBroken = !!state.player.bardChordBroken;
      if (typeof state.player.alchemyElemCount !== 'number') state.player.alchemyElemCount = 0;
      if (state.enemy) {
        state.enemy.forceAllLitTurn = !!state.enemy.forceAllLitTurn;
        state.enemy.hasRolledOnce = !!state.enemy.hasRolledOnce;
        state.enemy.noRerollNextTurn = !!state.enemy.noRerollNextTurn;
        if (typeof state.enemy.mirrorTurns !== 'number') state.enemy.mirrorTurns = 0;
        if (!Array.isArray(state.enemy.timeBombs)) state.enemy.timeBombs = [];
      }
      if (state.battleSpeed !== 1 && state.battleSpeed !== 2) state.battleSpeed = 1;
      if (state.act !== 1 && state.act !== 2 && state.act !== 3) state.act = 1;
      state.navMode = 'direct'; // route choice always starts as direct doors; plinko is opt-in per choice
      const hasInvalidMapCard = state.mapGraph && Array.isArray(state.mapGraph.rows) &&
        state.mapGraph.rows.some(row => row.some(n => n.monster && n.monster.cardIds.some(cid => !CARD_DB[cid])));
      if (!state.mapGraph || !Array.isArray(state.mapGraph.rows) || state.mapGraph.rows.length !== MAP_ROWS || hasInvalidMapCard) {
        state.mapGraph = generateActMap(state.act);
        state.currentNodeId = null;
        state.mapRow = -1;
      }
      if (state.phase === 'enemy') state.phase = 'player';
      if (state.pendingArtifactChoices && state.pendingArtifactChoices.length > 0) {
        closeBattleIntroImmediate(); switchView('battle'); renderBattle(); openArtifactChoiceModal();
      } else if (state.phase === 'reward' && state.pendingReward) {
        closeBattleIntroImmediate(); switchView('battle'); renderBattle(); openRewardModalFromPending();
      } else if (state.view === 'battle' && state.phase === 'player') {
        closeBattleIntroImmediate(); switchView('battle'); renderBattle(); setBanner('已從自動存檔繼續戰鬥！');
      } else if (state.view === 'shop' && state.phase === 'shop') {
        renderShop(); switchView('shop');
      } else if (state.view === 'camp' && state.phase === 'camp') {
        openCamp(true);
      } else if (state.view === 'event' && state.phase === 'event') {
        openEvent(true);
      } else if (state.view === 'chest' && state.phase === 'chest') {
        openChest(true);
      } else {
        state.phase = 'doors'; renderDoors(); switchView('doors');
      }
      return true;
    } catch (_) { return false; }
  }

  function centerStarMapScroll() {
    const scrollBox = document.getElementById('starMapScroll');
    const rowsEl = document.getElementById('starMapRows');
    if (!scrollBox || !rowsEl) return;
    const focusEl = rowsEl.querySelector('.map-node-btn.available')
      || rowsEl.querySelector('.map-node-btn.current')
      || document.getElementById('mapStartAnchor');
    if (focusEl && scrollBox.clientHeight > 0) {
      const relTop = focusEl.getBoundingClientRect().top - scrollBox.getBoundingClientRect().top + scrollBox.scrollTop;
      const targetTop = relTop - scrollBox.clientHeight * 0.52 + (focusEl.offsetHeight || 60) * 0.5;
      scrollBox.scrollTop = Math.max(0, targetTop);
    }
  }

  // Display only: scene palette follows act; boss/elite vignette; phase
  // classes drive enemy hand/dice reveal (hidden on player turn).
  function syncBattleDisplayClasses() {
    const isBattle = state.view === 'battle';
    [1, 2, 3].forEach(a => document.body.classList.toggle('act-' + a, state.act === a));
    document.body.classList.toggle('battle-boss', isBattle && !!(state.enemy && state.enemy.isBoss));
    document.body.classList.toggle('is-boss-fight', isBattle && !!(state.enemy && state.enemy.isBoss));
    document.body.classList.toggle('battle-elite', isBattle && !!(state.enemy && state.enemy.isElite && !state.enemy.isBoss));
    document.body.classList.toggle('phase-enemy', isBattle && state.phase === 'enemy');
    document.body.classList.toggle('phase-player', isBattle && state.phase === 'player');
  }

  function switchView(viewName) {
    state.view = viewName;
    const isBattle = viewName === 'battle';
    const isSelect = viewName === 'select';
    document.documentElement.classList.toggle('in-battle', isBattle);
    document.body.classList.toggle('in-battle', isBattle);
    syncBattleDisplayClasses();
    document.body.classList.toggle('in-select', isSelect);
    if (typeof hideEnemyCardTooltip === 'function') hideEnemyCardTooltip();
    if (typeof hideStatusInspectPopover === 'function') hideStatusInspectPopover();
    if (!isBattle && typeof cancelDiceRollAnim === 'function') cancelDiceRollAnim(false);
    if (!isBattle && typeof closeBattleIntroImmediate === 'function') closeBattleIntroImmediate();
    ['viewSelect', 'viewDoors', 'viewBattle', 'viewEvent', 'viewShop', 'viewCamp', 'viewChest', 'viewCodex'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.remove('active');
    });
    const map = { select: 'viewSelect', doors: 'viewDoors', battle: 'viewBattle', event: 'viewEvent', shop: 'viewShop', camp: 'viewCamp', chest: 'viewChest', codex: 'viewCodex' };
    document.getElementById(map[viewName]).classList.add('active');
    document.getElementById('relicsBar').classList.toggle('hidden', isSelect || viewName === 'codex');
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    renderBattleSpeedBtn();
    renderHudAndRelics();
    if (viewName === 'doors') {
      requestAnimationFrame(() => {
        centerStarMapScroll();
        drawStarMapEdges();
      });
      plinko.syncLoop();
    } else {
      plinko.stopLoop();
      requestAnimationFrame(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      });
    }
  }

  /* =========================================================
     9. CLASS SELECT, 7-STEP ARCANE STAR MAP & PLINKO PATHFINDER
     ========================================================= */
  function openClassSelect() {
    clearRunSave();
    plinko.stopLoop();
    state.phase = 'select';
    state.pendingReward = null;
    state.pendingArtifactChoices = null;
    closeAllModals();
    renderClassSelect();
    switchView('select');
  }

  function renderClassSelect() {
    syncShardBadges();
    const logoBanner = document.getElementById('tavernBrandBanner');
    if (logoBanner && hasExtraAsset('ui-logo.png')) {
      logoBanner.classList.add('has-logo');
      logoBanner.innerHTML = '<img class="tavern-logo-img" src="assets/ui-logo.png" alt="喵喵勇者骰 Meowney Dice" draggable="false">';
    }
    const hpBonus = getTalentLevel('vital_spring') * 6;
    const goldBonus = getTalentLevel('starter_gold') * 20;
    const grid = document.getElementById('classGrid');
    grid.innerHTML = '';
    Object.values(CLASS_DB).forEach(cls => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'class-card' + (state.selectedClassId === cls.id ? ' selected' : '');
      const pills = cls.starterDeck.map(id => {
        const cDef = CARD_DB[id];
        return `<span class="mini-card-pill" title="${cDef.condition.label}｜${cDef.getDesc(false).replace(/<[^>]+>/g, '')}">${cDef.name}</span>`;
      }).join('');
      const skillLines = cls.skills.map(sk =>
        `<div class="class-skill-line"><img class="class-skill-icon" src="assets/skill-${cls.id}-${sk.id}.png" alt="${sk.name}"><div><span class="class-skill-name">${sk.name}</span><span class="class-skill-cd">CD ${sk.maxCd}</span>：${cleanUiDescHtml(sk.desc)}</div></div>`
      ).join('');
      const baseDice = cls.baseDiceCount || 5;
      btn.innerHTML = `
        <div class="class-arch-stage">
          <div class="class-scroll-badges">
            <span class="class-hp-tag">HP ${cls.maxHp + hpBonus}${hpBonus > 0 ? `+${hpBonus}` : ''}</span>
            <span class="class-dice-tag">${serviceIconHtml('icon-casino-dice.png').replace('service-icon','status-icon-img')} ${baseDice}骰</span>
          </div>
          <div class="class-hero-portrait">${getHeroSvg(cls.id)}</div>
          <div class="class-title-plate">
            <div class="class-name">${cls.name}</div>
            <div class="class-archetype">${cls.archetype}</div>
          </div>
        </div>
        <div class="class-parchment-panel">
          <div class="class-passive-box"><strong class="class-passive-title">被動【${cls.passiveName}】</strong>${cleanUiDescHtml(cls.passiveDesc)}</div>
          <div class="class-skills-box">${skillLines}</div>
          <div class="class-deck-wrap">
            <div class="class-deck-label">起手 4 白卡</div>
            <div class="class-deck-preview">${pills}</div>
          </div>
        </div>`;
      btn.addEventListener('click', () => { state.selectedClassId = cls.id; sfx.playLock(true); renderClassSelect(); const selEl = document.querySelector('#classGrid .class-card.selected'); if (selEl) ambientFx.burstClassAura(selEl); });
      grid.appendChild(btn);
    });
    const cur = CLASS_DB[state.selectedClassId];
    const extraTxt = (hpBonus > 0 || goldBonus > 0) ? ` · 天賦加成 +${hpBonus}HP / +${goldBonus} 金幣` : '';
    document.getElementById('selectedClassSummary').textContent = `已選定職業：【${cur.name}】（${cur.archetype}）${extraTxt}`;
  }

  function startNewRun() {
    clearCustomCardsFromDb();
    const cls = CLASS_DB[state.selectedClassId];
    const hpBonus = getTalentLevel('vital_spring') * 6;
    const goldBonus = getTalentLevel('starter_gold') * 20;
    const maxHp = cls.maxHp + hpBonus;
    state.classId = cls.id;
    state.act = 1;
    state.navMode = 'direct';
    state.mapRow = -1;
    state.currentNodeId = null;
    state.floor = 1;
    state.lastChestReward = null;
    state.gold = 40 + goldBonus;
    state.relics = [];
    state.unlockedBalls = ['normal'];
    state.activeBallId = 'normal';
    state.customCards = {};
    state.pendingPlinkoBlock = 0;
    state.plinkoNormalHits = 0;
    state.phoenixUsed = false;
    state.nodesCleared = 0;
    state.elitesCleared = 0;
    state.bossesCleared = 0;
    state.shardsGrantedForRun = false;
    state.eventType = 'casino';
    state.eventSubState = null;
    state.shopFreeRefreshLeft = 0;
    state.shopExorciseUsed = false;
    state.shopOfferBallId = null;
    state.shopBallUsed = false;
    state.potions = [];
    state.targetingWildSource = null;
    state.reserveDeck = [];
    state.totalTurns = 0;
    state.totalDamageDealt = 0;
    state.pendingReward = null;
    state.pendingArtifactChoices = null;
    state.player = {
      hp: maxHp, maxHp, block: 0, thorns: 0, vulnerable: 0, weak: 0, poison: 0,
      doubleNextAtk: false, echoNextCard: false, ccShieldLeft: 0,
      mirrorTurns: 0, forceAllLitTurn: false, rerollPenaltyNext: 0, timeBombs: [],
      skillCds: [0, 0],
      rogueCombo: 0, bardNextTurnDmgBonus: 0, bardTurnDmgBonus: 0,
      bardLastSlotIdx: -1, bardChordCount: 0, bardChordBroken: false, alchemyElemCount: 0
    };
    state.deck = cls.starterDeck.map(id => { recordSeen('card', id); return { uid: state.nextUid++, id, upgraded: false, enchantment: null }; });

    if (getTalentLevel('heritage_chest') > 0) {
      const commonRelics = NORMAL_RELIC_IDS.filter(id => RELIC_DB[id].rarity === 'common' && !state.relics.includes(id));
      if (commonRelics.length > 0) {
        const pickedRelic = commonRelics[Math.floor(Math.random() * commonRelics.length)];
        state.relics.push(pickedRelic);
        recordSeen('relic', pickedRelic);
      }
    }
    if (getTalentLevel('enchant_enlighten') > 0 && state.deck.length > 0) {
      const targetCard = state.deck[Math.floor(Math.random() * state.deck.length)];
      const [randEnch] = rollRandomEnchants(1);
      if (targetCard && randEnch) targetCard.enchantment = randEnch;
    }

    meta.runs += 1; saveMeta();
    state.mapGraph = generateActMap(1);
    state.phase = 'doors';
    closeAllModals();
    renderDoors();
    switchView('doors');
    saveGameToStorage();
  }

  function createActBoss(act) {
    const actBossPools = {
      1: ['goblin_king', 'giant_slime_king'],
      2: ['ice_lich', 'inferno_forge_god'],
      3: ['chaos_dice_lord', 'astral_devourer_dragon']
    };
    const candidates = actBossPools[act] || actBossPools[1];
    const bossId = candidates[Math.floor(Math.random() * candidates.length)];
    const tpl = MONSTER_TEMPLATES.find(m => m.id === bossId) || MONSTER_TEMPLATES.find(m => m.isBoss);
    return createMonsterInstance(tpl, act, 6, false, true);
  }

  function makeMapNode(act, row, col, type) {
    const id = `a${act}_r${row}_c${col}`;
    const base = { id, row, col, type, visited: false, nextIds: [], color: NODE_TYPE_META[type].color };

    if (type === 'boss') {
      const boss = createActBoss(act);
      return { ...base, title: boss.name, sub: `守關 Boss · HP ${boss.maxHp}`, monster: boss };
    }
    if (type === 'elite') {
      const actElites = MONSTER_TEMPLATES.filter(m => m.isElite && m.dungeonTier === act);
      const actNormals = MONSTER_TEMPLATES.filter(m => !m.isBoss && m.dungeonTier === act);
      const pool = actElites.length ? actElites : (actNormals.length ? actNormals.slice(-3) : MONSTER_TEMPLATES.filter(m => !m.isBoss));
      const tpl = pool[Math.floor(Math.random() * pool.length)];
      const m = createMonsterInstance(tpl, act, row, true, false);
      return { ...base, title: m.name, sub: `精英 HP ${m.maxHp} · 必掉貓咪寶物`, monster: m };
    }
    if (type === 'monster') {
      const normalPool = MONSTER_TEMPLATES.filter(m => !m.isElite && !m.isBoss && m.dungeonTier === act);
      const fallback = MONSTER_TEMPLATES.filter(m => !m.isElite && !m.isBoss);
      const pool = normalPool.length ? normalPool : fallback;
      const tpl = pool[Math.floor(Math.random() * pool.length)];
      const m = createMonsterInstance(tpl, act, row, false, false);
      return { ...base, title: m.name, sub: `HP ${m.maxHp} · ${m.cardIds.length}牌`, monster: m };
    }
    if (type === 'shop') return { ...base, title: '紙箱商店', sub: '買卡·升級·2件貓咪寶物' };
    if (type === 'event') return { ...base, title: '神秘奇遇', sub: '骰子賭桌·稀有貓咪寶物' };
    if (type === 'camp') return { ...base, title: '聖火營地', sub: '回血40% 或 強化卡牌' };
    return { ...base, title: '奧術寶箱', sub: '金幣與隨機貓咪寶物!' };
  }

  function generateActMap(act) {
    const presets = [
      () => shuffle(['monster', 'monster', Math.random() < 0.55 ? 'event' : 'chest']),
      () => shuffle(['monster', Math.random() < 0.5 ? 'shop' : 'event', Math.random() < 0.5 ? 'monster' : 'chest']),
      () => Math.random() < 0.45 ? shuffle(['monster', 'elite']) : shuffle(['monster', 'elite', Math.random() < 0.5 ? 'camp' : 'event']),
      () => shuffle(['monster', 'chest', Math.random() < 0.55 ? 'shop' : 'event']),
      () => Math.random() < 0.45 ? shuffle(['elite', 'camp']) : shuffle(['elite', 'monster', Math.random() < 0.5 ? 'camp' : 'chest']),
      () => shuffle(['camp', 'shop', Math.random() < 0.65 ? 'elite' : 'chest']),
      () => ['boss']
    ];

    const rows = presets.map((fn, r) => fn().map((type, c) => makeMapNode(act, r, c, type)));

    for (let r = 0; r < MAP_ROWS - 1; r++) {
      const cur = rows[r];
      const nxt = rows[r + 1];
      if (r === MAP_ROWS - 2) {
        cur.forEach(n => { n.nextIds = [nxt[0].id]; });
        continue;
      }
      const a = cur.length, b = nxt.length;
      if (a === 2 && b === 2) {
        cur[0].nextIds = [nxt[0].id, nxt[1].id];
        cur[1].nextIds = [nxt[0].id, nxt[1].id];
      } else if (a === 2 && b === 3) {
        cur[0].nextIds = [nxt[0].id, nxt[1].id];
        cur[1].nextIds = [nxt[1].id, nxt[2].id];
      } else if (a === 3 && b === 3) {
        cur[0].nextIds = [nxt[0].id, nxt[1].id];
        cur[1].nextIds = Math.random() < 0.5 ? [nxt[0].id, nxt[1].id, nxt[2].id] : [nxt[0].id, nxt[2].id];
        cur[2].nextIds = [nxt[1].id, nxt[2].id];
      } else if (a === 3 && b === 2) {
        cur[0].nextIds = [nxt[0].id, nxt[1].id];
        cur[1].nextIds = [nxt[0].id, nxt[1].id];
        cur[2].nextIds = [nxt[0].id, nxt[1].id];
      } else {
        cur.forEach(n => { n.nextIds = nxt.map(x => x.id); });
      }
    }

    return { act, rows };
  }

  function findMapNode(nodeId) {
    if (!state.mapGraph || !nodeId) return null;
    for (const row of state.mapGraph.rows) {
      const found = row.find(n => n.id === nodeId);
      if (found) return found;
    }
    return null;
  }

  function getAvailableNextNodes() {
    if (!state.mapGraph) return [];
    if (state.mapRow < 0 || !state.currentNodeId) return state.mapGraph.rows[0] || [];
    const cur = findMapNode(state.currentNodeId);
    if (!cur || !cur.nextIds || !cur.nextIds.length) return [];
    return cur.nextIds.map(id => findMapNode(id)).filter(Boolean);
  }

  function showMapNodePreview(node) {
    const box = document.getElementById('mapNodePreview');
    if (!box || !node) return;
    const doorIco = (type) => `<img class="ui-icon-img status-icon-img" src="assets/door-${type}.png" alt="" draggable="false">`;
    const mysteryText = {
      monster: { icon: doorIco('monster'), label: '紅角怪物門', desc: '門後潛伏著未知的地牢魔物，準備好你的骰組！' },
      elite:   { icon: doorIco('elite'),   label: '尖刺精英門', desc: '強大精英守衛鎮守於此，勝利必得高階獎勵！' },
      boss:    { icon: doorIco('boss'),    label: '龍翼首領大門', desc: '本大層的最終守關 Boss 就在門後，全力應戰！' },
      event:   { icon: doorIco('event'),   label: '紫晶奇遇門', desc: '充滿未知變數的奧術奇遇或祭壇正等著你！' },
      shop:    { icon: doorIco('shop'),    label: '金木商店門', desc: '可購買卡牌、升級強化、鑲嵌符文或補給藥水。' },
      chest:   { icon: doorIco('chest'),   label: '藍金寶箱門', desc: '開啟未知寶藏箱，有機會獲得貓咪寶物與金幣！' },
      camp:    { icon: doorIco('camp'),    label: '暖木營地門', desc: '生火休整恢復生命，或淨化詛咒與升級卡牌。' }
    };
    const info = mysteryText[node.type] || { icon: doorIco('monster'), label: '神秘之門', desc: '點擊大門讓貓貓勇者行過去探索！' };
    box.innerHTML = `<span style="color:#fdecc8;font-size:0.78rem;font-weight:700;">${info.icon} <strong>${info.label}</strong> — ${info.desc}</span>`;
  }

  function drawStarMapEdges() {
    const wrap = document.getElementById('starMapCanvasWrap');
    const svg = document.getElementById('mapEdgesSvg');
    if (!wrap || !svg || !state.mapGraph) return;

    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    if (!w || !h) return;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const wrapRect = wrap.getBoundingClientRect();
    const availIds = new Set(getAvailableNextNodes().map(n => n.id));
    const lines = [];

    const centerOf = (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left - wrapRect.left + r.width / 2, y: r.top - wrapRect.top + r.height / 2 };
    };

    // Draw lines from Start Anchor to Row 0 nodes
    const anchor = document.getElementById('mapStartAnchor');
    if (anchor) {
      const p1 = centerOf(anchor);
      (state.mapGraph.rows[0] || []).forEach(n => {
        const el2 = wrap.querySelector(`[data-node-id="${n.id}"]`);
        if (!el2) return;
        const p2 = centerOf(el2);
        const cls = state.mapRow < 0 ? 'available' : (n.visited ? 'visited' : 'dim');
        const midY = (p1.y + p2.y) / 2;
        lines.push(`<path class="map-edge-line ${cls}" d="M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} C ${p1.x.toFixed(1)} ${midY.toFixed(1)}, ${p2.x.toFixed(1)} ${midY.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}" />`);
      });
    }

    for (let r = 0; r < MAP_ROWS - 1; r++) {
      state.mapGraph.rows[r].forEach(node => {
        const el1 = wrap.querySelector(`[data-node-id="${node.id}"]`);
        if (!el1) return;
        const p1 = centerOf(el1);
        node.nextIds.forEach(nid => {
          const targetNode = findMapNode(nid);
          const el2 = wrap.querySelector(`[data-node-id="${nid}"]`);
          if (!el2 || !targetNode) return;
          const p2 = centerOf(el2);
          let cls = 'dim';
          if (node.id === state.currentNodeId && availIds.has(nid)) cls = 'available';
          else if (node.visited && targetNode.visited) cls = 'visited';
          const midY = (p1.y + p2.y) / 2;
          lines.push(`<path class="map-edge-line ${cls}" d="M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} C ${p1.x.toFixed(1)} ${midY.toFixed(1)}, ${p2.x.toFixed(1)} ${midY.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}" />`);
        });
      });
    }

    svg.innerHTML = lines.join('');
  }

  function syncMapNavHint(availCount) {
    const hint = document.getElementById('mapNavHint');
    if (!hint) return;
    if (availCount === 1) {
      hint.innerHTML = `${extraOrEmoji('door-boss.png', '', 'ui-icon-img status-icon-img')} Boss 大門：撳發光嘅首領門就直接開戰！`;
    } else if (state.navMode === 'direct') {
      hint.innerHTML = `${extraOrEmoji('door-monster.png', '', 'ui-icon-img status-icon-img')} 面前嘅發光門就係出口，撳一道門入去下一間房。想用毛線球彈珠揀路，撳「${extraOrEmoji('ui-btn-plinko.png', '', 'ui-icon-img status-icon-img')} 開彈珠選路」。`;
    } else {
      hint.innerHTML = `${extraOrEmoji('ui-btn-plinko.png', '', 'ui-icon-img status-icon-img')} 彈珠選路已開：發射毛線球決定行邊道門（撳門只係預覽）。想自己揀，撳「${extraOrEmoji('ui-btn-reset.png', '', 'ui-icon-img status-icon-img')} 返直接選路」。`;
    }
  }

  // Direct doors are the default; the plinko board only appears when
  // the player explicitly opens it with the toggle button.
  function syncNavModeUi() {
    const plinkoMode = state.navMode === 'plinko';
    const card = document.getElementById('plinkoCard');
    if (card) card.style.display = plinkoMode ? '' : 'none';
    const layout = document.querySelector('.map-plinko-layout');
    if (layout) layout.classList.toggle('plinko-open', plinkoMode);
    const modeBtn = document.getElementById('btnToggleNavMode');
    if (modeBtn) {
      modeBtn.innerHTML = plinkoMode
        ? `${extraOrEmoji('ui-btn-reset.png', '', 'ui-icon-img')} 返直接選路`
        : `${extraOrEmoji('ui-btn-plinko.png', '', 'ui-icon-img')} 開彈珠選路`;
      modeBtn.classList.toggle('direct-mode', !plinkoMode);
      modeBtn.setAttribute('aria-pressed', plinkoMode ? 'true' : 'false');
    }
    syncMapNavHint(getAvailableNextNodes().length);
  }

  function renderDoors() {
    if (!state.mapGraph) state.mapGraph = generateActMap(state.act);
    const actNames = { 1: '第一大層 · 外圍地牢', 2: '第二大層 · 深層迴廊', 3: '第三大層 · 奧術核心' };
    const stepDisplay = Math.max(1, state.mapRow + 1);
    document.getElementById('doorsTitle').textContent = `揀一道門 · ${actNames[state.act]}`;
    document.getElementById('doorsSub').textContent = state.mapRow < 0
      ? (state.act > 1
        ? `已穿過 Boss 大門，嚟到新區域「${actNames[state.act]}」——撳發光嘅門出發！`
        : '撳發光嘅門就直接出發，前往第 1 步！')
      : `目前位於第 ${stepDisplay}/${MAP_ROWS} 步 · 共 3 大層，每層 7 步通往守關 Boss 大門！`;

    // Top progress track: ● normal row, ◆ row with an elite, Boss icon,
    // then the gate to the next region (or the final crown).
    const track = document.getElementById('floorTrack');
    track.innerHTML = '';
    for (let s = 0; s < MAP_ROWS; s++) {
      const rowNodes = (state.mapGraph.rows[s] || []);
      const isBossRow = rowNodes.some(n => n.type === 'boss');
      const hasElite = rowNodes.some(n => n.type === 'elite');
      const kind = isBossRow ? 'boss' : (hasElite ? 'elite' : 'normal');
      const div = document.createElement('div');
      const done = s <= state.mapRow;
      const now = s === state.mapRow + 1;
      div.className = `track-step track-${kind}` + (done ? ' done' : (now ? ' now' : ''));
      if (isBossRow) {
        div.innerHTML = '<img class="track-step-icon" src="assets/door-boss.png" alt="Boss" draggable="false">';
      } else {
        div.textContent = hasElite ? '◆' : '●';
      }
      div.title = `第 ${s + 1} 步：${isBossRow ? 'Boss' : (hasElite ? '有精英怪' : '普通')}${done ? '（已通過）' : (now ? '（下一站）' : '')}`;
      div.setAttribute('aria-label', div.title);
      track.appendChild(div);
      if (s < MAP_ROWS - 1) {
        const link = document.createElement('span');
        link.className = 'track-link' + (done ? ' done' : '');
        track.appendChild(link);
      }
    }
    const gate = document.createElement('div');
    gate.className = 'track-step track-gate';
    gate.innerHTML = state.act < TOTAL_ACTS
      ? '<img class="track-step-icon" src="assets/door-event.png" alt="新區域" draggable="false">'
      : '<img class="track-step-icon" src="assets/ui-btn-trophy.png" alt="通關" draggable="false">';
    gate.title = state.act < TOTAL_ACTS ? '打贏 Boss 後開啟新區域大門' : '打贏最終 Boss 通關';
    gate.setAttribute('aria-label', gate.title);
    track.appendChild(gate);
    const legend = document.createElement('span');
    legend.className = 'track-legend';
    legend.innerHTML = '● 普通　◆ 精英　<img class="ui-icon-img status-icon-img" src="assets/door-boss.png" alt="" draggable="false"> Boss';
    track.appendChild(legend);

    const availNodes = getAvailableNextNodes();

    // Original-style room scene: only the doors in front of the player
    // are shown (2-3 exits, or the single Boss gate). No full map.
    const scene = document.getElementById('roomScene');
    if (scene) scene.className = 'room-scene act-bg-' + state.act +
      (availNodes.length === 1 && availNodes[0].type === 'boss' ? ' boss-room' : '');
    let gateSign = document.getElementById('regionGateSign');
    if (state.mapRow < 0 && state.act > 1) {
      if (!gateSign) {
        gateSign = document.createElement('div');
        gateSign.id = 'regionGateSign';
        gateSign.className = 'region-gate-sign';
        scene.appendChild(gateSign);
      }
      gateSign.textContent = '新區域大門 · 第 ' + state.act + ' 大層';
      gateSign.style.display = '';
    } else if (gateSign) gateSign.style.display = 'none';
    const heroEl = document.getElementById('roomHero');
    let doorWalkBusy = false;
    if (heroEl) {
      heroEl.innerHTML = getHeroSvg(state.classId, true);
      heroEl.classList.remove('walking', 'face-left', 'face-right');
      heroEl.style.left = '50%';
      heroEl.style.top = '66%';
      heroEl.style.transform = 'translate(-50%, -50%) scale(1)';
    }
    const doorsEl = document.getElementById('roomDoors');
    doorsEl.innerHTML = '';
    doorsEl.className = 'room-doors doors-' + Math.max(1, availNodes.length);

    const doorFace = {
      monster: { label: '紅角怪物門', tag: '怪物' },
      elite:   { label: '尖刺精英門', tag: '精英' },
      shop:    { label: '金木商店門', tag: '商店' },
      camp:    { label: '暖木營地門', tag: '營地' },
      chest:   { label: '藍金寶箱門', tag: '寶箱' },
      event:   { label: '紫晶奇遇門', tag: '奇遇' },
      boss:    { label: '龍翼 Boss 大門', tag: 'Boss' }
    };
    const slotClasses = availNodes.length === 1
      ? ['door-pos-top']
      : (availNodes.length === 2
        ? ['door-pos-left', 'door-pos-right']
        : ['door-pos-left', 'door-pos-top', 'door-pos-right']);
    const walkCoords = {
      'door-pos-left':  { left: '24%', top: '48%', flip: 'face-left',  scale: 0.84 },
      'door-pos-top':   { left: '50%', top: '39%', flip: '',           scale: 0.78 },
      'door-pos-right': { left: '76%', top: '48%', flip: 'face-right', scale: 0.84 }
    };

    function walkHeroToDoorAndEnter(doorBtn, node, slotCls) {
      if (doorWalkBusy || state.phase !== 'doors') return;
      doorWalkBusy = true;
      sfx.playLock(true);
      if (doorBtn) doorBtn.classList.add('door-opening');
      const target = walkCoords[slotCls] || walkCoords['door-pos-top'];
      if (heroEl) {
        heroEl.classList.add('walking');
        if (target.flip) heroEl.classList.add(target.flip);
        heroEl.style.left = target.left;
        heroEl.style.top = target.top;
        heroEl.style.transform = `translate(-50%, -50%) scale(${target.scale})`;
      }
      setTimeout(() => {
        doorWalkBusy = false;
        enterMapNode(node);
      }, 420);
    }

    availNodes.forEach((node, idx) => {
      const face = doorFace[node.type] || { label: '神秘之門' };
      const slotCls = slotClasses[idx % slotClasses.length];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.nodeId = node.id;
      btn.dataset.slotPos = slotCls;
      btn.className = `room-door ${slotCls} door-type-${node.type}` + (node.type === 'boss' ? ' door-boss' : '');
      btn.title = face.label;
      btn.setAttribute('aria-label',
        `${face.label}${state.navMode === 'direct' || availNodes.length === 1 ? '，點擊行過去開門' : '，彈珠選路中，只可預覽'}`);
      const doorAssetMap = { monster: 'monster', elite: 'elite', shop: 'shop', chest: 'chest', event: 'event', camp: 'camp', boss: 'boss' };
      const doorAsset = doorAssetMap[node.type] || 'monster';
      btn.innerHTML = `<img class="door-arch-img" src="assets/door-${doorAsset}.png" alt="${face.label}" draggable="false"><span class="door-mini-label">${face.tag || '探索'}</span>`;
      btn.addEventListener('mouseenter', () => showMapNodePreview(node));
      btn.addEventListener('focus', () => showMapNodePreview(node));
      btn.addEventListener('click', () => {
        showMapNodePreview(node);
        if (availNodes.length === 1 || state.navMode === 'direct') {
          walkHeroToDoorAndEnter(btn, node, slotCls);
        } else {
          const msg = '目前為「彈珠選路」模式：請點下方「發射」讓彈珠決定路線，或點右上「返直接選路」手動進門。';
          const pStatus = document.getElementById('plinkoStatus');
          if (pStatus) pStatus.textContent = msg;
          const previewEl = document.getElementById('mapNodePreview');
          if (previewEl) previewEl.textContent = msg;
          const launchBtn = document.getElementById('btnLaunchPlinko');
          if (launchBtn) launchBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
          syncMapNavHint(availNodes.length);
          sfx.playNope();
        }
      });
      doorsEl.appendChild(btn);
    });

    if (availNodes.length > 0) showMapNodePreview(availNodes[0]);

    syncNavModeUi();

    plinko.setupForChoices(availNodes);

    const legendEl = document.getElementById('plinkoLegend');
    if (legendEl) {
      const bless = getTalentLevel('slime_blessing');
      const cAmt = hasRelic('magnet_slime_core') ? 4 : 2;
      legendEl.innerHTML = `
        <span><i class="leg-dot peg-norm"></i>普通釘</span>
        <span><i class="leg-dot peg-coin"></i>金幣釘 +${cAmt} ${coinHtml()} (×${3 + bless})</span>
        <span><i class="leg-dot peg-heal"></i>治癒釘 +${cAmt} ${extraOrEmoji('icon-heal-bandage.png', '', 'ui-icon-img status-icon-img')} (×${2 + bless})</span>
        ${hasRelic('charged_peg_array') ? `<span><i class="leg-dot peg-armor"></i>護甲釘 +3 ${extraOrEmoji('ui-shield.png', '', 'ui-icon-img status-icon-img')} (×4)</span>` : ''}
      `;
    }

    // Center scroll near active area & draw SVG connecting lines.
    // Also bring the route panel itself into the page viewport so the
    // glowing doors are visible without hunting below the HUD.
    requestAnimationFrame(() => {
      if (state.view === 'doors') {
        const panel = document.querySelector('.map-plinko-panel');
        if (panel) {
          const top = panel.getBoundingClientRect().top + window.scrollY - 6;
          window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
        }
      }
    });
  }

  function enterMapNode(node) {
    if (!node || state.phase !== 'doors') return;
    plinko.stopLoop();
    node.visited = true;
    state.currentNodeId = node.id;
    state.mapRow = node.row;
    state.floor = (state.act - 1) * MAP_ROWS + node.row + 1;
    sfx.playLock(true);

    if (node.type === 'monster' || node.type === 'elite' || node.type === 'boss') {
      startCombat(node.monster);
    } else {
      state.nodesCleared = (state.nodesCleared || 0) + 1;
      if (node.type === 'event') openEvent(false);
      else if (node.type === 'shop') openShop();
      else if (node.type === 'camp') openCamp(false);
      else if (node.type === 'chest') openChest(false);
    }
  }

  function openChest(fromSave) {
    state.phase = 'chest';
    if (!fromSave || !state.lastChestReward) {
      let goldGain = 35 + Math.floor(Math.random() * 16);
      if (hasRelic('cornucopia')) { goldGain = Math.round(goldGain * 1.4); flashRelic('cornucopia'); }
      state.gold += goldGain;

      const unowned = NORMAL_RELIC_IDS.filter(id => !state.relics.includes(id));
      let gainedRelicId = null;
      let extraGold = 0;
      if (unowned.length > 0) {
        gainedRelicId = unowned[Math.floor(Math.random() * unowned.length)];
        state.relics.push(gainedRelicId);
        recordSeen('relic', gainedRelicId);
      } else {
        extraGold = 35;
        state.gold += extraGold;
      }
      let unlockedBallId = null;
      if (Math.random() < 0.45) {
        unlockedBallId = unlockRandomSpecialBall();
      }
      state.lastChestReward = { goldGain, gainedRelicId, extraGold, unlockedBallId };
      sfx.playVictory();
    }

    const rInfo = state.lastChestReward;
    const box = document.getElementById('chestRewardBox');
    let relicHtml = '';
    if (rInfo.gainedRelicId && RELIC_DB[rInfo.gainedRelicId]) {
      const art = RELIC_DB[rInfo.gainedRelicId];
      relicHtml = `
        <div class="artifact-choice-card rarity-${art.rarity}" style="max-width:380px;width:100%;cursor:default;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="artifact-icon-ring lg" style="color:${art.color};">${getArtifactSvg(art.id, art.color)}</span>
            <div>
              <div style="font-weight:900;font-size:1rem;color:#FFF;">${art.name}</div>
              <span class="rarity-tag ${art.rarity}">${art.rarityLabel}貓咪寶物</span>
            </div>
          </div>
          <div style="font-size:0.84rem;color:#E2E8F0;line-height:1.45;">${safeDescHtml(art.desc)}</div>
        </div>`;
    } else {
      relicHtml = `<div style="color:#FFB800;font-weight:800;">你已集齊所有貓咪寶物，寶箱額外轉化為 +${rInfo.extraGold} 金幣！</div>`;
    }
    const ballUnlockHtml = (rInfo.unlockedBallId && PLINKO_BALLS[rInfo.unlockedBallId])
      ? `<div style="padding:8px 12px;border-radius:10px;background:rgba(0,240,255,0.12);border:1px solid ${PLINKO_BALLS[rInfo.unlockedBallId].color};color:#FFF3B0;font-size:0.84rem;font-weight:800;max-width:380px;width:100%;">
          ${extraOrEmoji(`ball-${rInfo.unlockedBallId}.png`, '', 'ui-icon-img plinko-ball-img')} 解鎖特殊彈珠【${PLINKO_BALLS[rInfo.unlockedBallId].name}】！可於地圖彈珠台切換使用！
        </div>`
      : '';
    box.innerHTML = `
      <div style="font-size:1.15rem;font-weight:900;color:#FFB800;">${coinHtml()} 獲得 +${rInfo.goldGain} 金幣！</div>
      ${relicHtml}
      ${ballUnlockHtml}
    `;
    renderHudAndRelics();
    switchView('chest');
    if (!fromSave) saveGameToStorage();
  }

  function advanceToNextFloor() {
    if (state.mapRow >= MAP_ROWS - 1) {
      if (state.act < TOTAL_ACTS) {
        state.act += 1;
        state.navMode = 'direct';
        state.mapRow = -1;
        state.currentNodeId = null;
        state.floor = (state.act - 1) * MAP_ROWS + 1;
        state.mapGraph = generateActMap(state.act);
      } else {
        return;
      }
    }
    state.lastChestReward = null;
    state.phase = 'doors';
    renderDoors();
    switchView('doors');
    saveGameToStorage();
  }

  /* ---- Plinko Pegboard Physics Engine (Canvas 2D · 4 Special Slime Balls) ---- */
  const plinko = (() => {
    const W = 420, H = 470;
    const SLOT_TOP = 392, SLOT_FLOOR = 456, CEIL_Y = 34;
    const BALL_R = 11, PEG_R = 6.5;

    let canvas = null, ctx = null;
    let rafId = null, lastTs = 0;
    let choices = [];
    let pegs = [];
    let popups = [];
    let aimX = W / 2;
    let running = false;
    let routeSelected = false;
    let settlingIdx = -1;
    let elapsed = 0, pegCombo = 0, magnetPulse = 0;
    let balls = [];

    function makeBall(x, y, vx, vy, hasSplit = false) {
      return { x, y, vx, vy, squish: 0.25, squishAngle: Math.PI / 2, trail: [], hasSplit, lowSpeedTime: 0, settled: false };
    }
    function getActiveBallDef() {
      const bid = (state.unlockedBalls && state.unlockedBalls.includes(state.activeBallId)) ? state.activeBallId : 'normal';
      return PLINKO_BALLS[bid] || PLINKO_BALLS.normal;
    }

    function ensureCanvas() {
      if (!canvas) {
        canvas = document.getElementById('plinkoCanvas');
        ctx = canvas ? canvas.getContext('2d') : null;
      }
      return !!(canvas && ctx);
    }

    function buildPegs() {
      pegs = [];
      const rowYStart = 84, rowYStep = 50;
      const rows = 6;
      const middleIndices = [];
      for (let r = 0; r < rows; r++) {
        const y = rowYStart + r * rowYStep;
        const count = r % 2 === 0 ? 6 : 7;
        const span = (count - 1) * 56;
        const startX = W / 2 - span / 2;
        for (let c = 0; c < count; c++) {
          const x = startX + c * 56;
          if (x < 34 || x > W - 34) continue;
          const idx = pegs.length;
          pegs.push({ x, y, kind: 'normal', hitFlash: 0, triggered: false });
          if (r >= 1 && r <= rows - 1) middleIndices.push(idx);
        }
      }
      const picked = shuffle(middleIndices);
      const blessingLv = getTalentLevel('slime_blessing');
      const coinCount = 3 + blessingLv;
      const healCount = 2 + blessingLv;
      let cursor = 0;
      for (let i = 0; i < coinCount && cursor < picked.length; i++) pegs[picked[cursor++]].kind = 'coin';
      for (let i = 0; i < healCount && cursor < picked.length; i++) pegs[picked[cursor++]].kind = 'heal';
      if (hasRelic('charged_peg_array')) {
        for (let i = 0; i < 4 && cursor < picked.length; i++) pegs[picked[cursor++]].kind = 'armor';
        flashRelic('charged_peg_array');
      }
    }

    function resetBall() {
      running = false;
      routeSelected = false;
      settlingIdx = -1;
      elapsed = 0;
      pegCombo = 0;
      balls = [makeBall(aimX, CEIL_Y, 0, 0, false)];
    }

    function renderBallSwitcher() {
      const bar = document.getElementById('plinkoBallBar');
      if (!bar) return;
      if (!Array.isArray(state.unlockedBalls) || !state.unlockedBalls.length) state.unlockedBalls = ['normal'];
      bar.innerHTML = '';
      ALL_PLINKO_BALL_IDS.forEach(bid => {
        const def = PLINKO_BALLS[bid];
        const unlocked = state.unlockedBalls.includes(bid);
        const active = (state.activeBallId === bid) && unlocked;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ball-chip-btn' + (active ? ' active' : '') + (!unlocked ? ' locked' : '');
        btn.style.setProperty('--ball-color', def.color);
        btn.disabled = !unlocked || running || routeSelected;
        btn.title = unlocked ? `${def.name}：${def.desc}` : `【尚未解鎖】${def.name}（可於紙箱商店、奧術寶箱或精英怪獲取）`;
        const bIcon = extraOrEmoji(`ball-${def.id}.png`, def.icon, 'ui-icon-img plinko-ball-img');
        btn.innerHTML = unlocked ? `${bIcon} ${def.name.replace('普通奧術史萊姆','普通').replace('史萊姆','')}` : `${bIcon} 未解鎖`;
        if (unlocked) {
          btn.addEventListener('click', () => {
            if (running || routeSelected) return;
            state.activeBallId = bid;
            sfx.playLock(true);
            renderBallSwitcher();
            updateOverlayAndControls();
            draw();
            saveGameToStorage();
          });
        }
        bar.appendChild(btn);
      });
    }

    function updateOverlayAndControls() {
      const overlay = document.getElementById('plinkoOverlay');
      const launchBtn = document.getElementById('btnLaunchPlinko');
      const statusEl = document.getElementById('plinkoStatus');
      renderBallSwitcher();
      if (!overlay || !launchBtn || !statusEl) return;

      if (choices.length === 1) {
        const bossNode = choices[0];
        overlay.classList.add('active');
        overlay.innerHTML = `
          <div><img src="assets/door-boss.png" alt="Boss" style="width:44px;height:44px;object-fit:contain;" draggable="false"></div>
          <div style="font-weight:900;font-size:1.05rem;color:#FFF3B0;">單行直通決戰：${bossNode.title}</div>
          <div style="font-size:0.8rem;color:#CBD5F5;">僅餘單一通道前往本層守關 Boss，無需彈珠選路！</div>
          <button type="button" class="btn-gold" id="btnDirectBossEnter">${extraOrEmoji('ui-btn-combat.png', '', 'ui-icon-img status-icon-img')} 立即迎戰守關 Boss ›</button>
        `;
        document.getElementById('btnDirectBossEnter').addEventListener('click', () => enterMapNode(bossNode));
        launchBtn.disabled = true;
        launchBtn.innerHTML = `${extraOrEmoji('door-boss.png', '', 'ui-icon-img status-icon-img')} 撳上方按鈕或 Boss 大門開戰`;
        statusEl.textContent = '已抵達最終路口，準備迎戰守關 Boss！';
        return;
      }

      if (state.navMode === 'direct') {
        overlay.classList.add('active');
        overlay.innerHTML = `
          <div><img src="assets/door-monster.png" alt="" style="width:40px;height:40px;object-fit:contain;" draggable="false"></div>
          <div style="font-weight:900;font-size:1rem;color:#00F0FF;">已切換為「直接點選模式」</div>
          <div style="font-size:0.82rem;color:#CBD5F5;">請直接撳面前發光嘅大門前進！</div>
        `;
        launchBtn.disabled = true;
        launchBtn.textContent = '請直接撳發光嘅門';
        statusEl.textContent = '直接點選模式：撳面前一道發光門即可進入。';
        return;
      }

      const bDef = getActiveBallDef();
      const bIconHtml = extraOrEmoji(`ball-${bDef.id}.png`, '', 'ui-icon-img plinko-ball-img');
      overlay.classList.remove('active');
      overlay.innerHTML = '';
      launchBtn.disabled = running || settlingIdx >= 0;
      launchBtn.innerHTML = running ? `${bIconHtml} 彈珠墜落選路中...` : `${bIconHtml} 發射【${bDef.name}】！`;
      if (!running && settlingIdx < 0) {
        const extras = [];
        if (hasRelic('charged_peg_array') || (state.pendingPlinkoBlock || 0) > 0) extras.push(`${extraOrEmoji('ui-shield.png', '', 'ui-icon-img status-icon-img')} 充能護甲：+${state.pendingPlinkoBlock || 0}`);
        if (hasRelic('lucky_prism_mirror')) extras.push(`${extraOrEmoji('icon-rune-crystal.png', '', 'ui-icon-img status-icon-img')} 折射鏡：${(state.plinkoNormalHits || 0) % 8}/8 釘`);
        statusEl.innerHTML = `${bIconHtml} ${bDef.name}：${bDef.desc}` + (extras.length ? ` （${extras.join(' ｜ ')}）` : '');
      }
    }

    function setupForChoices(availNodes) {
      choices = availNodes || [];
      popups = [];
      buildPegs();
      aimX = W / 2;
      resetBall();
      updateOverlayAndControls();
      draw();
      syncLoop();
    }

    function clientToCanvasX(clientX) {
      if (!ensureCanvas()) return W / 2;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return W / 2;
      const x = ((clientX - rect.left) / rect.width) * W;
      return Math.max(36, Math.min(W - 36, x));
    }

    function setAimClientX(clientX) {
      if (running || settlingIdx >= 0 || choices.length <= 1 || state.navMode !== 'plinko') return;
      aimX = clientToCanvasX(clientX);
      if (balls[0]) {
        balls[0].x = aimX;
        balls[0].y = CEIL_Y;
      }
    }

    function launch() {
      if (state.view !== 'doors' || state.phase !== 'doors') return;
      if (state.navMode !== 'plinko' || choices.length <= 1 || running || settlingIdx >= 0) return;
      const bDef = getActiveBallDef();
      running = true;
      routeSelected = false;
      elapsed = 0;
      pegCombo = 0;
      const initVx = bDef.id === 'heavy' ? (Math.random() - 0.5) * 8 : (Math.random() - 0.5) * 40;
      balls = [makeBall(aimX, CEIL_Y, initVx, bDef.id === 'heavy' ? 190 : 135, false)];
      sfx.playLock(true);
      updateOverlayAndControls();
    }

    function triggerPegReward(peg) {
      pegCombo += 1;
      const prevFlash = peg.hitFlash;
      peg.hitFlash = 1;
      sfx.playPegHit(pegCombo, peg.kind);
      if (peg.kind === 'coin' && !peg.triggered) {
        peg.triggered = true;
        const coinGain = hasRelic('magnet_slime_core') ? 4 : 2;
        if (hasRelic('magnet_slime_core')) flashRelic('magnet_slime_core');
        state.gold += coinGain;
        popups.push({ x: peg.x, y: peg.y - 8, text: `+${coinGain} 金幣`, color: '#FFB800', life: 1 });
        renderHudAndRelics();
        saveGameToStorage();
      } else if (peg.kind === 'heal' && !peg.triggered) {
        peg.triggered = true;
        let healAmt = hasRelic('magnet_slime_core') ? 4 : 2;
        if (hasRelic('magnet_slime_core')) flashRelic('magnet_slime_core');
        if (hasRelic('vampire_chalice')) { healAmt = Math.round(healAmt * 1.35); flashRelic('vampire_chalice'); }
        const before = state.player.hp;
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + healAmt);
        const gained = state.player.hp - before;
        popups.push({ x: peg.x, y: peg.y - 8, text: gained > 0 ? `+${gained} 生命` : '生命已滿', color: '#00FF9D', life: 1 });
        renderHudAndRelics();
        saveGameToStorage();
      } else if (peg.kind === 'armor' && !peg.triggered) {
        peg.triggered = true;
        state.pendingPlinkoBlock = (state.pendingPlinkoBlock || 0) + 3;
        flashRelic('charged_peg_array');
        popups.push({ x: peg.x, y: peg.y - 8, text: '充能 +3 甲', color: '#B026FF', life: 1 });
        renderHudAndRelics();
        saveGameToStorage();
      } else if (peg.kind === 'normal' && hasRelic('lucky_prism_mirror') && prevFlash < 0.35) {
        state.plinkoNormalHits = (state.plinkoNormalHits || 0) + 1;
        if (state.plinkoNormalHits >= 8) {
          state.plinkoNormalHits -= 8;
          flashRelic('lucky_prism_mirror');
          if (Math.random() < 0.5) {
            state.gold += 5;
            sfx.playCoin();
            popups.push({ x: peg.x, y: peg.y - 12, text: '折射鏡 +5💰!', color: '#FFF3B0', life: 1.35 });
          } else {
            const pRoll = Math.floor(Math.random() * 3);
            if (pRoll === 0 && state.player.hp < state.player.maxHp) {
              const healVal = hasRelic('vampire_chalice') ? 16 : 12;
              const before = state.player.hp;
              state.player.hp = Math.min(state.player.maxHp, state.player.hp + healVal);
              popups.push({ x: peg.x, y: peg.y - 12, text: `幸運藥水 +${state.player.hp - before}❤️`, color: '#00FF9D', life: 1.35 });
            } else if (pRoll === 1) {
              state.player.maxHp += 3;
              state.player.hp += 3;
              popups.push({ x: peg.x, y: peg.y - 12, text: '魔力藥水 +3最大HP', color: '#00F0FF', life: 1.35 });
            } else {
              state.pendingPlinkoBlock = (state.pendingPlinkoBlock || 0) + 8;
              popups.push({ x: peg.x, y: peg.y - 12, text: '秘銀藥水 +8下戰甲', color: '#B026FF', life: 1.35 });
            }
            sfx.playUtility();
          }
          renderHudAndRelics();
          saveGameToStorage();
        }
      }
    }

    function collideCircle(b, cx, cy, cr, isRewardPeg, pegRef, bounceScale = 1.0, heavyMode = false) {
      const dx = b.x - cx, dy = b.y - cy;
      const minDist = BALL_R + cr;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist || distSq === 0) return false;
      const dist = Math.sqrt(distSq);
      let nx = dx / dist, ny = dy / dist;
      b.x = cx + nx * (minDist + 0.4);
      b.y = cy + ny * (minDist + 0.4);

      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const restitution = 0.68 * bounceScale;
        b.vx -= (1 + restitution) * vn * nx;
        b.vy -= (1 + restitution) * vn * ny;
        // Prevent dead-center vertical balance on peg top
        if (Math.abs(nx) < 0.08 && ny < 0) {
          b.vx += (Math.random() < 0.5 ? -1 : 1) * (heavyMode ? 26 : 58);
        }
        b.squish = heavyMode ? 0.14 : 0.34;
        b.squishAngle = Math.atan2(ny, nx);
        if (isRewardPeg && pegRef) triggerPegReward(pegRef);
        else sfx.playPegHit(pegCombo, 'normal');
      }
      return true;
    }

    function finalizeSlot(slotIdx, winningBall) {
      if (routeSelected || settlingIdx >= 0 || !choices[slotIdx]) return;
      routeSelected = true;
      settlingIdx = slotIdx;
      const chosenNode = choices[slotIdx];
      const slotW = (W - 24) / choices.length;
      if (winningBall) {
        winningBall.settled = true;
        winningBall.x = 12 + slotW * (slotIdx + 0.5);
        winningBall.y = SLOT_FLOOR - BALL_R - 2;
        winningBall.vx = 0;
        winningBall.vy = 0;
      }
      sfx.playVictory();
      const statusEl = document.getElementById('plinkoStatus');
      if (statusEl) statusEl.textContent = `🎯 彈珠落入【${chosenNode.title}】！正在開啟路線...`;
      updateOverlayAndControls();
      setTimeout(() => {
        running = false;
        if (state.view === 'doors' && state.phase === 'doors') {
          settlingIdx = -1;
          enterMapNode(chosenNode);
        }
      }, 300);
    }

    function stepPhysics(dt) {
      if (!running || choices.length <= 1) return;
      elapsed += dt;
      magnetPulse += dt * 4.5;
      const bDef = getActiveBallDef();
      const g = 1750 * (bDef.gravityScale || 1.0);
      const bounceScale = bDef.bounceScale || 1.0;
      const heavyMode = bDef.id === 'heavy';
      const magnetR = bDef.magnetRadius || 0;
      const substeps = 2;
      const h = dt / substeps;
      const slotCount = choices.length;
      const slotW = (W - 24) / slotCount;
      const newlySpawned = [];

      for (let bi = 0; bi < balls.length; bi++) {
        const b = balls[bi];
        if (b.settled) continue;

        for (let s = 0; s < substeps; s++) {
          b.vy += g * h;
          b.vx *= heavyMode ? 0.996 : 0.999;
          b.vy *= 0.999;
          b.x += b.vx * h;
          b.y += b.vy * h;

          // Split Slime Ball: split into two at half height!
          if (bDef.splitHalf && !b.hasSplit && b.y >= H * 0.44) {
            b.hasSplit = true;
            const spread = Math.max(52, Math.abs(b.vx) + 55);
            b.vx = -spread;
            newlySpawned.push(makeBall(Math.min(W - 26, b.x + 8), b.y, spread, b.vy * 0.94, true));
            popups.push({ x: b.x, y: b.y - 12, text: '🟣 分裂×2!', color: '#B026FF', life: 1.15 });
            sfx.playLock(true);
          }

          // Left / Right side walls
          if (b.x - BALL_R < 14) {
            b.x = 14 + BALL_R;
            b.vx = Math.abs(b.vx) * 0.68 * bounceScale + 18;
            b.squish = 0.25; b.squishAngle = 0;
          } else if (b.x + BALL_R > W - 14) {
            b.x = W - 14 - BALL_R;
            b.vx = -Math.abs(b.vx) * 0.68 * bounceScale - 18;
            b.squish = 0.25; b.squishAngle = Math.PI;
          }
          if (b.y - BALL_R < 10) {
            b.y = 10 + BALL_R;
            b.vy = Math.abs(b.vy) * 0.6;
          }

          // Peg collisions & Magnet aura attraction trigger
          for (const peg of pegs) {
            if (magnetR > 0 && (peg.kind === 'coin' || peg.kind === 'heal' || peg.kind === 'armor') && !peg.triggered) {
              const md = Math.hypot(b.x - peg.x, b.y - peg.y);
              if (md <= PEG_R + BALL_R + magnetR) {
                triggerPegReward(peg);
              }
            }
            collideCircle(b, peg.x, peg.y, PEG_R, true, peg, bounceScale, heavyMode);
          }

          // Slot divider posts & walls
          for (let i = 1; i < slotCount; i++) {
            const divX = 12 + i * slotW;
            collideCircle(b, divX, SLOT_TOP, 7, false, null, bounceScale, heavyMode);
            if (b.y > SLOT_TOP && Math.abs(b.x - divX) < BALL_R + 3) {
              if (b.x < divX) {
                b.x = divX - BALL_R - 3;
                b.vx = -Math.abs(b.vx) * 0.55;
              } else {
                b.x = divX + BALL_R + 3;
                b.vx = Math.abs(b.vx) * 0.55;
              }
            }
          }
        }

        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 14) b.trail.shift();
        b.squish *= Math.pow(0.06, dt);

        // Anti-stuck watchdog per ball
        const speed = Math.hypot(b.vx, b.vy);
        if (speed < 75 && b.y < SLOT_TOP) {
          b.lowSpeedTime += dt;
          if (b.lowSpeedTime > 0.18) {
            b.vx += (Math.random() < 0.5 ? -1 : 1) * 180;
            b.vy = Math.max(b.vy, 110);
            b.lowSpeedTime = 0;
          }
        } else {
          b.lowSpeedTime = 0;
        }
        if (elapsed > 4.2 && b.y < SLOT_TOP) {
          b.vy = 420;
        }

        // Bottom exit slot landing: ONLY first ball sets routeSelected & opens node!
        if (b.y + BALL_R >= SLOT_FLOOR - 6) {
          const rawIdx = Math.floor((b.x - 12) / slotW);
          const clampedIdx = Math.max(0, Math.min(slotCount - 1, rawIdx));
          b.settled = true;
          b.x = 12 + slotW * (clampedIdx + 0.5);
          b.y = SLOT_FLOOR - BALL_R - 2;
          b.vx = 0; b.vy = 0;
          if (!routeSelected) {
            finalizeSlot(clampedIdx, b);
          }
        }
      }

      if (newlySpawned.length) {
        balls.push(...newlySpawned);
      }
      if (routeSelected && balls.every(b => b.settled)) {
        running = false;
      }
    }

    function draw() {
      if (!ensureCanvas()) return;
      ctx.clearRect(0, 0, W, H);

      // Subtle background grid
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let gx = 42; gx < W; gx += 54) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, SLOT_TOP); ctx.stroke();
      }

      // Draw aim guide if idle
      if (!running && settlingIdx < 0 && choices.length > 1 && state.navMode === 'plinko') {
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 255, 157, 0.38)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(aimX, CEIL_Y + 12);
        ctx.lineTo(aimX, SLOT_TOP - 14);
        ctx.stroke();
        ctx.restore();
      }

      // Draw Bottom Exit Slots
      if (choices.length > 0) {
        const slotW = (W - 24) / choices.length;
        choices.forEach((node, idx) => {
          const sx = 12 + idx * slotW;
          const isWin = settlingIdx === idx;
          const col = node.color || '#00F0FF';
          ctx.save();
          ctx.fillStyle = isWin ? 'rgba(245, 180, 48, 0.34)' : 'rgba(42, 25, 12, 0.92)';
          ctx.strokeStyle = isWin ? '#ffd866' : col;
          ctx.lineWidth = isWin ? 2.5 : 1.5;
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(sx + 3, SLOT_TOP, slotW - 6, SLOT_FLOOR - SLOT_TOP + 6, 10);
          } else {
            ctx.rect(sx + 3, SLOT_TOP, slotW - 6, SLOT_FLOOR - SLOT_TOP + 6);
          }
          ctx.fill();
          ctx.stroke();

          const metaInfo = NODE_TYPE_META[node.type] || { icon: '✦' };
          ctx.fillStyle = '#FFF8E7';
          ctx.font = '700 15px "Noto Sans TC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(metaInfo.icon, sx + slotW / 2, SLOT_TOP + 24);

          ctx.fillStyle = isWin ? '#FFF3B0' : col;
          ctx.font = '800 11px "Noto Sans TC", sans-serif';
          const shortTitle = node.title.length > 7 ? node.title.slice(0, 7) + '…' : node.title;
          ctx.fillText(shortTitle, sx + slotW / 2, SLOT_TOP + 43);

          ctx.fillStyle = '#e7cfa8';
          ctx.font = '600 10px "Noto Sans TC", sans-serif';
          const subLabel = node.monster ? `${ELEMENTS[node.monster.element].name} · HP ${node.monster.maxHp}` : NODE_TYPE_META[node.type].short;
          ctx.fillText(subLabel, sx + slotW / 2, SLOT_TOP + 58);
          ctx.restore();
        });

        // Draw divider posts
        for (let i = 1; i < choices.length; i++) {
          const divX = 12 + i * slotW;
          ctx.save();
          ctx.fillStyle = '#d4a24e';
          ctx.shadowColor = '#f5c452';
          ctx.shadowBlur = 7;
          ctx.beginPath();
          ctx.arc(divX, SLOT_TOP, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Draw Pegs
      for (const p of pegs) {
        p.hitFlash = Math.max(0, p.hitFlash - 0.06);
        const activeCoin = p.kind === 'coin' && !p.triggered;
        const activeHeal = p.kind === 'heal' && !p.triggered;
        const activeArmor = p.kind === 'armor' && !p.triggered;
        const fill = activeCoin ? '#FFB800' : (activeHeal ? '#4ade80' : (activeArmor ? '#c084fc' : (p.hitFlash > 0.1 ? '#FFF8D6' : '#e5c17b')));
        ctx.save();
        ctx.fillStyle = fill;
        ctx.shadowColor = fill;
        ctx.shadowBlur = (activeCoin || activeHeal || activeArmor) ? 14 : (5 + p.hitFlash * 10);
        ctx.beginPath();
        ctx.arc(p.x, p.y, PEG_R + p.hitFlash * 2.5, 0, Math.PI * 2);
        ctx.fill();
        if (activeCoin || activeHeal) {
          ctx.fillStyle = '#090A0F';
          ctx.font = '900 8px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(activeCoin ? '$' : '+', p.x, p.y + 0.5);
        } else if (activeArmor) {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 3.6);
          ctx.lineTo(p.x + 3.2, p.y - 1.8);
          ctx.lineTo(p.x + 2.4, p.y + 1.8);
          ctx.lineTo(p.x, p.y + 3.9);
          ctx.lineTo(p.x - 2.4, p.y + 1.8);
          ctx.lineTo(p.x - 3.2, p.y - 1.8);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw Slime Ball(s) & Trails (Custom visuals per ball type)
      const bDef = getActiveBallDef();
      for (const b of balls) {
        for (let i = 0; i < b.trail.length; i++) {
          const t = b.trail[i];
          const frac = (i + 1) / b.trail.length;
          ctx.save();
          ctx.globalAlpha = frac * 0.36;
          ctx.fillStyle = bDef.color;
          ctx.beginPath();
          ctx.arc(t.x, t.y, BALL_R * frac * 0.88, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if ((bDef.magnetRadius || 0) > 0 && !b.settled) {
          ctx.save();
          const pulseR = BALL_R + bDef.magnetRadius * (0.76 + 0.14 * Math.sin(magnetPulse));
          ctx.strokeStyle = 'rgba(0, 240, 255, 0.42)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(b.x, b.y, pulseR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.squishAngle);
        const sx = 1 - b.squish * 0.55;
        const sy = 1 + b.squish * 0.48;
        ctx.scale(sx, sy);
        ctx.rotate(-b.squishAngle);

        const customBallFile = `ball-${bDef.id}.png`;
        if (hasExtraAsset(customBallFile)) {
          if (!plinko._ballImgs) plinko._ballImgs = {};
          if (!plinko._ballImgs[bDef.id]) {
            const im = new Image();
            im.src = `assets/${customBallFile}`;
            plinko._ballImgs[bDef.id] = im;
          }
          const ballImg = plinko._ballImgs[bDef.id];
          if (ballImg && ballImg.complete && ballImg.naturalWidth > 0) {
            ctx.save();
            ctx.rotate((b.x * 0.08 + b.y * 0.04) % (Math.PI * 2));
            ctx.shadowColor = bDef.color;
            ctx.shadowBlur = 12;
            ctx.drawImage(ballImg, -BALL_R - 2, -BALL_R - 2, (BALL_R + 2) * 2, (BALL_R + 2) * 2);
            ctx.restore();
            ctx.restore();
            continue;
          }
        }

        const grad = ctx.createRadialGradient(-3, -4, 2, 0, 0, BALL_R + 2);
        if (bDef.id === 'split') {
          grad.addColorStop(0, '#F3E8FF');
          grad.addColorStop(0.5, '#B026FF');
          grad.addColorStop(1, '#581C87');
        } else if (bDef.id === 'magnet') {
          grad.addColorStop(0, '#E0FAFF');
          grad.addColorStop(0.5, '#00F0FF');
          grad.addColorStop(1, '#1D4ED8');
        } else if (bDef.id === 'heavy') {
          grad.addColorStop(0, '#FFF3B0');
          grad.addColorStop(0.45, '#64748B');
          grad.addColorStop(1, '#1E293B');
        } else {
          grad.addColorStop(0, '#D1FAE5');
          grad.addColorStop(0.5, '#00FF9D');
          grad.addColorStop(1, '#00B8D9');
        }
        ctx.shadowColor = bDef.color;
        ctx.shadowBlur = 16;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        if (bDef.id === 'heavy') {
          ctx.strokeStyle = '#FFB800';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, BALL_R - 1.5, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#FFF3B0';
          ctx.beginPath(); ctx.arc(-4, 0, 1.5, 0, Math.PI * 2); ctx.arc(4, 0, 1.5, 0, Math.PI * 2); ctx.fill();
        } else {
          // Subtle yarn wrap highlight arcs + cute eyes
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(-1, -1, BALL_R * 0.68, -0.6, 1.1); ctx.stroke();
          ctx.beginPath(); ctx.arc(1, 2, BALL_R * 0.56, 2.2, 3.8); ctx.stroke();
          ctx.fillStyle = '#090A0F';
          ctx.beginPath();
          ctx.arc(-3.5, -1, 1.7, 0, Math.PI * 2);
          ctx.arc(3.5, -1, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Floating Popups on Canvas
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 0.7;
        pop.life -= 0.024;
        if (pop.life <= 0) { popups.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.life);
        ctx.font = '900 13px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = pop.color;
        ctx.shadowColor = '#000';
        ctx.shadowBlur = 5;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }
    }

    function frame(ts) {
      if (state.view !== 'doors' || state.navMode !== 'plinko' || choices.length <= 1) {
        rafId = null;
        return;
      }
      const dt = lastTs ? Math.min(0.032, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      stepPhysics(dt);
      draw();
      rafId = requestAnimationFrame(frame);
    }

    function syncLoop() {
      if (state.view === 'doors' && state.navMode === 'plinko' && choices.length > 1) {
        if (!rafId) {
          lastTs = 0;
          rafId = requestAnimationFrame(frame);
        }
      } else {
        stopLoop();
        draw();
      }
    }

    function stopLoop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    return { setupForChoices, setAimClientX, launch, syncLoop, stopLoop, updateOverlayAndControls };
  })();

  /* =========================================================
     10. VISUAL GAME JUICE FX & COMBAT ENGINE
     ========================================================= */
  const battleVfx = (() => {
    const slashes = [];
    const particles = [];
    const rings = [];
    let rafId = null;

    function syncSize(canvas) {
      const arena = document.getElementById('battleArena');
      if (!arena || !canvas) return;
      const w = arena.clientWidth || 390;
      const h = arena.clientHeight || 340;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    }

    function getTargetCoords(targetId) {
      const canvas = document.getElementById('battleVfxCanvas');
      const target = document.getElementById(targetId);
      if (!canvas || !target) return { x: 195, y: 120 };
      const cr = canvas.getBoundingClientRect();
      const tr = target.getBoundingClientRect();
      return {
        x: (tr.left - cr.left) + tr.width * 0.5,
        y: (tr.top - cr.top) + tr.height * 0.45
      };
    }

    function tick() {
      const canvas = document.getElementById('battleVfxCanvas');
      if (!canvas) { rafId = null; return; }
      syncSize(canvas);
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = slashes.length - 1; i >= 0; i--) {
        const s = slashes[i];
        s.t += 0.065;
        if (s.t < 0) continue;
        if (s.t >= 1) { slashes.splice(i, 1); continue; }
        const alpha = Math.sin(s.t * Math.PI);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, alpha * 1.1);
        // Outer luminous slash arc
        ctx.strokeStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 18;
        ctx.lineWidth = (1 - s.t * 0.5) * 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const startA = -Math.PI * 0.65;
        const endA = startA + Math.PI * 1.2 * Math.min(1, s.t * 1.6);
        ctx.arc(0, 0, s.radius, startA, endA);
        ctx.stroke();
        // Crisp white inner core
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = (1 - s.t * 0.6) * 5;
        ctx.beginPath();
        ctx.arc(0, 0, s.radius, startA + 0.1, endA);
        ctx.stroke();
        // Star flare at impact tip
        const tipX = Math.cos(endA) * s.radius;
        const tipY = Math.sin(endA) * s.radius;
        ctx.fillStyle = '#ffffff';
        const starR = 14 * alpha;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY - starR);
        ctx.lineTo(tipX + starR * 0.25, tipY - starR * 0.25);
        ctx.lineTo(tipX + starR, tipY);
        ctx.lineTo(tipX + starR * 0.25, tipY + starR * 0.25);
        ctx.lineTo(tipX, tipY + starR);
        ctx.lineTo(tipX - starR * 0.25, tipY + starR * 0.25);
        ctx.lineTo(tipX - starR, tipY);
        ctx.lineTo(tipX - starR * 0.25, tipY - starR * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (p.kind === 'wind') {
          p.phase = (p.phase || 0) + 0.25;
          p.vx += Math.cos(p.phase) * 0.22;
          p.vy += Math.sin(p.phase) * 0.14 - 0.08;
        } else if (p.kind === 'fire') {
          p.vy -= 0.16;
        } else if (p.kind === 'ice') {
          p.vy += 0.05;
        } else if (p.kind === 'earth') {
          p.vy += 0.24;
        } else if (p.kind === 'dark') {
          p.phase = (p.phase || 0) + 0.18;
          p.vx += Math.sin(p.phase) * 0.18;
          p.vy -= 0.06;
        }
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= (p.decay || 0.045);
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        const rad = Math.max(0.8, p.r * p.life);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life * 0.28;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad * 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = p.life;
        if (p.shape === 'diamond') {
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-rad, -rad, rad * 2, rad * 2);
        } else if (p.shape === 'star') {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - rad * 1.9);
          ctx.lineTo(p.x + rad * 0.45, p.y - rad * 0.45);
          ctx.lineTo(p.x + rad * 1.9, p.y);
          ctx.lineTo(p.x + rad * 0.45, p.y + rad * 0.45);
          ctx.lineTo(p.x, p.y + rad * 1.9);
          ctx.lineTo(p.x - rad * 0.45, p.y + rad * 0.45);
          ctx.lineTo(p.x - rad * 1.9, p.y);
          ctx.lineTo(p.x - rad * 0.45, p.y - rad * 0.45);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'streak') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.2, rad * 0.9);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 3.2, p.y - p.vy * 3.2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.t += 0.065;
        if (rg.t >= 1) { rings.splice(i, 1); continue; }
        const rad = rg.r0 + (rg.r1 - rg.r0) * (1 - Math.pow(1 - rg.t, 2));
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - rg.t) * 0.72;
        ctx.strokeStyle = rg.color;
        ctx.shadowColor = rg.color;
        ctx.shadowBlur = 12;
        ctx.lineWidth = Math.max(1.2, (1 - rg.t) * 5);
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (slashes.length > 0 || particles.length > 0 || rings.length > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    }

    function ensureLoop() {
      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    function burst(targetId, color) {
      const { x, y } = getTargetCoords(targetId);
      const col = color || '#38bdf8';
      const baseAngle = (Math.random() - 0.5) * 1.1;
      slashes.push({
        x, y,
        color: col,
        angle: baseAngle,
        radius: 36 + Math.random() * 14,
        t: 0
      });
      // Subtle counter-slash arc for crisp Point-Heroes impact feel
      slashes.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        color: '#fff3d1',
        angle: baseAngle + (Math.random() < 0.5 ? 1.15 : -1.15),
        radius: 26 + Math.random() * 10,
        t: -0.14
      });
      rings.push({ x, y, r0: 14, r1: 58, color: col, t: 0 });
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 2.4 + Math.random() * 5.6;
        particles.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 2.5 + Math.random() * 3.8,
          color: i % 3 === 0 ? '#ffffff' : col,
          life: 1
        });
      }
      ensureLoop();
    }

    const ELEM_FX = {
      fire:    { colors: ['#ff4d00', '#ff9e00', '#fff3b0'], shape: 'circle',  count: 20, ring: '#ff6b00' },
      ice:     { colors: ['#00f0ff', '#bae6fd', '#ffffff'], shape: 'diamond', count: 18, ring: '#38bdf8' },
      wind:    { colors: ['#00ff9d', '#6ee7b7', '#d1fae5'], shape: 'streak',  count: 18, ring: '#34d399' },
      earth:   { colors: ['#ffb800', '#d97706', '#fef08a'], shape: 'diamond', count: 18, ring: '#f59e0b' },
      light:   { colors: ['#fff3b0', '#ffd84d', '#ffffff'], shape: 'star',    count: 16, ring: '#fde047' },
      dark:    { colors: ['#b026ff', '#e879f9', '#7c3aed'], shape: 'circle',  count: 20, ring: '#c084fc' },
      neutral: { colors: ['#ffd84d', '#f8fafc', '#38bdf8'], shape: 'circle',  count: 14, ring: '#ffd84d' }
    };

    function elementCast(elKey, targetId) {
      const cfg = ELEM_FX[elKey] || ELEM_FX.neutral;
      const { x, y } = getTargetCoords(targetId || 'enemyCard');
      rings.push({ x, y, r0: 10, r1: 52, color: cfg.ring, t: 0 });
      const cap = 56;
      for (let i = 0; i < cfg.count; i++) {
        if (particles.length >= cap) particles.shift();
        const a = Math.random() * Math.PI * 2;
        const spd = 1.8 + Math.random() * 4.6;
        particles.push({
          x: x + (Math.random() - 0.5) * 16,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - (elKey === 'fire' ? 1.4 : (elKey === 'earth' ? 2.2 : 0.4)),
          r: 2.2 + Math.random() * 2.8,
          color: cfg.colors[i % cfg.colors.length],
          kind: elKey || 'neutral',
          shape: cfg.shape,
          phase: Math.random() * Math.PI * 2,
          decay: 0.032 + Math.random() * 0.02,
          life: 1
        });
      }
      ensureLoop();
    }

    return { burst, elementCast };
  })();

  function spawnShockwave(targetCardId, color) {
    battleVfx.burst(targetCardId, color);
    const card = document.getElementById(targetCardId); if (!card) return;
    const ring = document.createElement('div');
    ring.className = 'shockwave-ring';
    ring.style.setProperty('--shock-color', color || '#38bdf8');
    card.appendChild(ring);
    setTimeout(() => ring.remove(), 540);
  }

  function spawnEnergyBolt(fromEl, toEl, color) {
    if (!fromEl || !toEl) return;
    if (toEl.id === 'enemyCard') {
      const heroStage = document.getElementById('playerCard');
      if (heroStage) {
        heroStage.classList.remove('hero-lunge');
        void heroStage.offsetWidth;
        heroStage.classList.add('hero-lunge');
        setTimeout(() => heroStage.classList.remove('hero-lunge'), 220);
      }
    }
    battleVfx.burst(toEl.id || 'enemyCard', color);
    const r1 = fromEl.getBoundingClientRect(), r2 = toEl.getBoundingClientRect();
    const bolt = document.createElement('div');
    bolt.className = 'energy-bolt';
    bolt.style.setProperty('--bolt-color', color || '#38bdf8');
    bolt.style.left = `${r1.left + r1.width / 2}px`;
    bolt.style.top = `${r1.top + r1.height / 2}px`;
    document.body.appendChild(bolt);
    requestAnimationFrame(() => {
      bolt.style.left = `${r2.left + r2.width / 2}px`;
      bolt.style.top = `${r2.top + r2.height / 2}px`;
      bolt.style.transform = 'translate(-50%, -50%) scale(1.65)';
      bolt.style.opacity = '0.2';
    });
    setTimeout(() => bolt.remove(), 320);
  }

  function cleanseOneEnemyDebuff(enemy) {
    if (!enemy) return false;
    if (enemy.poison > 0) {
      enemy.poison -= 1;
      spawnFloat('enemyFloat', '🛡️ 聖甲清毒 -1', '#FFF3B0');
      return true;
    }
    if (enemy.weak > 0) {
      enemy.weak -= 1;
      spawnFloat('enemyFloat', '🛡️ 聖甲清虛弱', '#FFF3B0');
      return true;
    }
    if (enemy.vulnerable > 0) {
      enemy.vulnerable -= 1;
      spawnFloat('enemyFloat', '🛡️ 聖甲清易傷', '#FFF3B0');
      return true;
    }
    const burnCard = enemy.hand.find(c => c.burning);
    if (burnCard) {
      burnCard.burning = false;
      spawnFloat('enemyFloat', '🛡️ 聖甲熄火', '#FFF3B0');
      return true;
    }
    const silCard = enemy.hand.find(c => c.silenced || (c.silenceTurns || 0) > 0);
    if (silCard) {
      silCard.silenced = false;
      silCard.silenceTurns = 0;
      spawnFloat('enemyFloat', '🛡️ 聖甲解封', '#FFF3B0');
      return true;
    }
    return false;
  }

  function tryTriggerSlimeSplit() {
    const e = state.enemy;
    if (!e || e.passiveId !== 'slime_split_regen' || e.slimeSplitUsed) return;
    if (e.hp <= 0 || e.hp >= e.maxHp * 0.5) return;
    e.slimeSplitUsed = true;
    const before = e.hp;
    e.hp = Math.min(e.maxHp, e.hp + 15);
    e.block += 10;
    const healed = e.hp - before;
    spawnShockwave('enemyCard', '#00FF9D');
    sfx.playShield();
    spawnFloat('enemyFloat', `👑 分裂重組 +${healed}血/+10甲!`, '#00FF9D', true);
  }

  function startCombat(monster) {
    recordSeen('monster', monster.id);
    state.turn = 1;
    state.phase = 'player';
    state.targetingWildSource = null;
    state.player.block = 0;
    state.player.thorns = 0;
    state.player.vulnerable = 0;
    state.player.weak = 0;
    state.player.poison = 0;
    state.player.doubleNextAtk = false;
    state.player.echoNextCard = false;
    state.player.ccShieldLeft = hasRelic('cc_immunity') ? 1 : 0;
    state.player.mirrorTurns = 0;
    state.player.forceAllLitTurn = false;
    state.player.rerollPenaltyNext = 0;
    state.player.timeBombs = [];
    state.player.skillCds = [0, 0];
    state.player.rogueCombo = 0;
    state.player.bardNextTurnDmgBonus = 0;
    state.player.bardTurnDmgBonus = 0;
    state.player.bardLastSlotIdx = -1;
    state.player.bardChordCount = 0;
    state.player.bardChordBroken = false;
    state.player.alchemyElemCount = 0;
    state.themesPlayedThisTurn = [];
    state.prismaticUsedThisTurn = false;
    state.conductorCountThisTurn = 0;

    state.playerHand = state.deck.map(c => ({
      uid: state.nextUid++, deckUid: c.uid, id: c.id, upgraded: c.upgraded,
      enchantment: (c.enchantment && ENCHANT_DB[c.enchantment]) ? c.enchantment : null,
      enchantFirstUsed: false,
      domainActive: false, transformed: false,
      forgeBonus: 0, used: false, silenced: false, burning: false, overloadNext: false, overloaded: false
    }));
    const cls = CLASS_DB[state.classId];
    const baseDiceCount = (cls && typeof cls.baseDiceCount === 'number') ? cls.baseDiceCount : 5;
    const dieCount = baseDiceCount + (hasRelic('sixth_demon_die') ? 1 : 0);
    state.playerDice = Array.from({ length: dieCount }, () => ({
      uid: state.nextUid++, element: rollSingleElement(), locked: false, frozen: false, frozenNext: false, rolling: false
    }));

    state.enemy = {
      id: monster.id, name: monster.name, sprite: monster.sprite,
      dungeonTier: monster.dungeonTier || state.act,
      maxRerolls: monster.maxRerolls || 2,
      hasRolledOnce: false, noRerollNextTurn: false,
      element: monster.element, weakness: monster.weakness,
      passiveId: monster.passiveId, passiveName: monster.passiveName,
      passiveShort: monster.passiveShort, passiveDesc: monster.passiveDesc,
      hp: monster.maxHp, maxHp: monster.maxHp, block: 0, thorns: 0, vulnerable: 0, weak: 0, poison: 0,
      immuneFirstHitLeft: monster.passiveId === 'immune_first_hit' ? 1 : 0,
      comboBonus: 0, cardsPlayedThisTurn: 0, echoNextCard: false,
      slimeSplitUsed: false, dragonBonus: 0, seraphBonus: 0, firstAtkBonusUsed: false,
      forceAllLitTurn: false, mirrorTurns: 0, timeBombs: [],
      isElite: monster.isElite, isBoss: monster.isBoss,
      dice: Array.from({ length: 5 }, () => ({ uid: state.nextUid++, element: rollSingleElement(), locked: false, frozen: false, frozenNext: false, rolling: false })),
      hand: monster.cardIds.map(cid => ({ uid: state.nextUid++, id: cid, used: false, silenced: false, silenceTurns: 0, burning: false, overloadNext: false, overloaded: false, playing: false }))
    };

    if (state.enemy.passiveId === 'bone_armor') {
      state.enemy.block += 5;
    } else if (state.enemy.passiveId === 'hard_shell') {
      state.enemy.block += 10;
    }

    ['enemyHpFill', 'enemyHpTrail'].forEach(id => {
      const bar = document.getElementById(id);
      if (bar) {
        bar.style.transition = 'none';
        bar.style.width = '100%';
        void bar.offsetWidth;
        bar.style.transition = '';
      }
    });

    switchView('battle');
    renderBattle();
    renderHudAndRelics();
    openBattleIntro(monster);
  }

  /* =========================================================
     V11 PRE-BATTLE FULL-SCREEN INTRO, TAP-TO-INSPECT POPUPS & SEQUENTIAL DICE ROLL
     ========================================================= */
  let pendingBattleIntroStart = false;

  function closeBattleIntroImmediate() {
    pendingBattleIntroStart = false;
    const ov = document.getElementById('battleIntroOverlay');
    if (ov) {
      ov.classList.remove('open');
      ov.setAttribute('aria-hidden', 'true');
    }
  }

  function openBattleIntro(monster) {
    const ov = document.getElementById('battleIntroOverlay');
    const e = state.enemy;
    if (!ov || !e) {
      beginPlayerTurn(true);
      return;
    }
    pendingBattleIntroStart = true;
    const tierEl = document.getElementById('battleIntroTier');
    const avEl = document.getElementById('battleIntroAvatar');
    const nameEl = document.getElementById('battleIntroName');
    const weakEl = document.getElementById('battleIntroWeakness');
    const pNameEl = document.getElementById('battleIntroPassiveName');
    const pDescEl = document.getElementById('battleIntroPassiveDesc');
    const intentsEl = document.getElementById('battleIntroIntents');

    const tierLabel = e.isBoss ? '首領決戰' : (e.isElite ? '菁英強敵' : '遭遇戰');
    if (tierEl) tierEl.textContent = `第 ${state.act} 層 · 第 ${Math.max(1, state.mapRow + 1)} 步 · ${tierLabel}`;
    if (avEl) avEl.innerHTML = getEnemySvg(e.sprite, true);
    if (nameEl) nameEl.textContent = e.name;
    const weak = ELEMENTS[e.weakness];
    const critMultStr = (1.5 + getTalentLevel('elem_resonance') * 0.1).toFixed(1);
    if (weakEl && weak) {
      weakEl.innerHTML = `<span>弱點</span>${getElementSvg(e.weakness, 'inline-rune')}<strong>${weak.name} ×${critMultStr}</strong>`;
    }
    if (pNameEl) pNameEl.textContent = e.passiveName || '無特殊被動';
    if (pDescEl) pDescEl.textContent = e.passiveDesc || '本敵人無額外被動效果。';
    if (intentsEl) {
      intentsEl.innerHTML = (e.hand || []).slice(0, 4).map(slot => {
        const card = CARD_DB[slot.id];
        if (!card) return '';
        return `<div class="intro-intent-chip" data-theme="${card.theme || 'neutral'}">
          <div class="intro-intent-top">
            <span class="intro-intent-name">${card.name}</span>
            <span class="intro-intent-cond">${renderConditionHtml(card.condition)}</span>
          </div>
          <div class="intro-intent-desc">${cleanUiDescHtml(card.getDesc(false))}</div>
        </div>`;
      }).join('');
    }
    ov.classList.add('open');
    ov.setAttribute('aria-hidden', 'false');
    const startBtn = document.getElementById('btnBattleIntroStart');
    if (startBtn) {
      startBtn.disabled = false;
      try { startBtn.focus({ preventScroll: true }); } catch (_) {}
    }
    sfx.playUtility();
  }

  function dismissBattleIntroAndStart() {
    if (!pendingBattleIntroStart) return;
    closeBattleIntroImmediate();
    beginPlayerTurn(true);
  }

  function openMonsterInspectModal() {
    const e = state.enemy;
    if (!e || state.view !== 'battle') return;
    hideStatusInspectPopover();
    const weak = ELEMENTS[e.weakness];
    const critMultStr = (1.5 + getTalentLevel('elem_resonance') * 0.1).toFixed(1);
    const tierLabel = e.isBoss ? '首領 Boss' : (e.isElite ? '菁英怪' : '普通怪');
    const intentsHtml = (e.hand || []).map(slot => {
      const card = CARD_DB[slot.id];
      if (!card) return '';
      const flags = [];
      if (slot.burning) flags.push('灼燒');
      if (slot.silenced) flags.push('沉默');
      if (slot.overloaded) flags.push('過載');
      return `<div class="monster-inspect-card" data-theme="${card.theme || 'neutral'}">
        <div class="monster-inspect-card-head">
          <strong>${card.name}${flags.length ? ` <small>(${flags.join('/')})</small>` : ''}</strong>
          <span class="monster-inspect-cond">${renderConditionHtml(card.condition)}</span>
        </div>
        <div class="monster-inspect-card-desc">${cleanUiDescHtml(card.getDesc(false))}</div>
      </div>`;
    }).join('');
    openInfoModal(
      `${e.name}（${tierLabel}）`,
      `<div class="monster-inspect-wrap">
        <div class="monster-inspect-header">
          <div class="monster-inspect-avatar">${getEnemySvg(e.sprite, true)}</div>
          <div class="monster-inspect-meta">
            <div class="monster-inspect-stat">HP：<strong>${e.hp} / ${e.maxHp}</strong>${e.block > 0 ? ` · 護盾 <strong>${e.block}</strong>` : ''}</div>
            <div class="monster-inspect-weak">弱點：${getElementSvg(e.weakness, 'inline-rune')} <strong>${weak ? weak.name : ''} ×${critMultStr}</strong></div>
            <div class="monster-inspect-passive">
              <div class="monster-inspect-passive-title">被動：${e.passiveName}</div>
              <div class="monster-inspect-passive-desc">${e.passiveDesc}</div>
            </div>
          </div>
        </div>
        <div class="monster-inspect-intents-title">敵方招式組（回合湊齊骰面即點亮打出）</div>
        <div class="monster-inspect-intents">${intentsHtml}</div>
      </div>`
    );
  }

  function buildStatusIconPillHtml({ icon, count, tone = 'status-double', title, desc }) {
    const safeTitle = escapeHtmlText(title || '');
    const safeVal = escapeHtmlText(String(count));
    const safeDesc = escapeHtmlText(desc || '');
    const safeIcon = escapeHtmlText(icon || 'ui-shield.png');
    return `<button type="button" class="status-icon-pill ${tone}" data-st-title="${safeTitle}" data-st-val="${safeVal}" data-st-desc="${safeDesc}" data-st-icon="${safeIcon}" aria-label="${safeTitle} ${safeVal}">
      <img src="assets/${safeIcon}" alt="" draggable="false">
      <span class="status-icon-count">${safeVal}</span>
    </button>`;
  }

  function hideStatusInspectPopover() {
    const pop = document.getElementById('statusInspectPopover');
    if (pop) {
      pop.classList.remove('open');
      pop.setAttribute('aria-hidden', 'true');
    }
  }

  function showStatusInspectPopover(anchorEl) {
    const pop = document.getElementById('statusInspectPopover');
    if (!pop || !anchorEl) return;
    const title = anchorEl.dataset.stTitle || '狀態';
    const val = anchorEl.dataset.stVal || '';
    const desc = anchorEl.dataset.stDesc || '';
    const icon = anchorEl.dataset.stIcon || 'ui-shield.png';
    pop.innerHTML = `
      <div class="status-pop-head">
        <img src="assets/${icon}" alt="" draggable="false">
        <span class="status-pop-title">${escapeHtmlText(title)}</span>
        <span class="status-pop-val">${escapeHtmlText(val)}</span>
      </div>
      <div class="status-pop-desc">${escapeHtmlText(desc)}</div>
    `;
    pop.classList.add('open');
    pop.setAttribute('aria-hidden', 'false');
    const host = document.getElementById('viewBattle');
    const hostRect = host ? host.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    const rect = anchorEl.getBoundingClientRect();
    const popW = Math.min(230, hostRect.width - 20);
    pop.style.width = `${popW}px`;
    const popH = pop.offsetHeight || 74;
    let left = (rect.left - hostRect.left) + rect.width / 2 - popW / 2;
    left = Math.max(8, Math.min(hostRect.width - popW - 8, left));
    let top = (rect.top - hostRect.top) - popH - 8;
    if (top < 8) top = (rect.bottom - hostRect.top) + 8;
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
    sfx.playLock(true);
  }

  // Sequential Bouncing & Tumbling Dice Roll Sequencer
  // Locked & frozen dice stay completely motionless; unlocked dice hop/tumble inside trough and stop one-by-one with element glow.
  let diceRollAnimTimers = [];
  let diceRollCycleTimer = null;
  const DIE_GLOW_MAP = {
    fire: '#ff6b2b',
    ice: '#38bdf8',
    wind: '#34d399',
    earth: '#f59e0b',
    light: '#fde047',
    dark: '#c084fc',
    wild: '#fbbf24'
  };

  function playDieSettleClick(stepIdx) {
    if (!sfx || !sfx.enabled) return;
    try {
      const ctx = sfx.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = 260 + stepIdx * 42;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 0.055);
      gain.gain.setValueAtTime(0.065, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    } catch (_) {}
  }

  function cancelDiceRollAnim(snapVisual = true) {
    diceRollAnimTimers.forEach(t => clearTimeout(t));
    diceRollAnimTimers = [];
    if (diceRollCycleTimer) {
      clearInterval(diceRollCycleTimer);
      diceRollCycleTimer = null;
    }
    if (Array.isArray(state.playerDice)) {
      state.playerDice.forEach(d => { d.rolling = false; d.justLanded = false; });
    }
    if (snapVisual && state.view === 'battle') {
      renderDice();
    }
  }

  function triggerPlayerDiceRollAnim(targetUids) {
    cancelDiceRollAnim(false);
    const uidSet = new Set(targetUids || []);
    const orderedTargets = state.playerDice.filter(d => uidSet.has(d.uid) && !d.locked && !d.frozen);
    if (!orderedTargets.length) {
      renderDice();
      return;
    }
    orderedTargets.forEach((d, idx) => {
      d.rolling = true;
      d.justLanded = false;
      d.rollOrder = idx;
    });
    renderDice();

    // Rapidly cycle preview faces ONLY on unlocked rolling dice (locked dice never move)
    diceRollCycleTimer = setInterval(() => {
      const tray = document.getElementById('diceTray');
      if (!tray) return;
      orderedTargets.forEach(d => {
        if (!d.rolling) return;
        const btn = tray.querySelector(`.die-btn[data-die-uid="${d.uid}"]`);
        if (!btn) return;
        const img = btn.querySelector('.die-img');
        if (!img) return;
        const rndEl = DIE_FACES[Math.floor(Math.random() * DIE_FACES.length)];
        img.src = `assets/die-${rndEl}.png`;
      });
    }, waitMs(56));

    // Stop each unlocked die sequentially from left to right with landing bounce + element light-up
    let lastLandMs = 0;
    orderedTargets.forEach((die, seqIdx) => {
      const landMs = waitMs(230 + seqIdx * 125);
      lastLandMs = Math.max(lastLandMs, landMs);
      const tLand = setTimeout(() => {
        die.rolling = false;
        die.justLanded = true;
        const tray = document.getElementById('diceTray');
        const btn = tray ? tray.querySelector(`.die-btn[data-die-uid="${die.uid}"]`) : null;
        if (btn) {
          btn.classList.remove('rolling', 'rolling-bounce');
          btn.dataset.element = die.element;
          btn.style.setProperty('--die-burst', DIE_GLOW_MAP[die.element] || '#ffd84d');
          const img = btn.querySelector('.die-img');
          if (img) {
            const dieKey = VALID_DICE_ELS.has(die.element) ? die.element : 'wild';
            img.src = `assets/die-${dieKey}.png`;
          }
          void btn.offsetWidth;
          btn.classList.add('die-landed');
        }
        playDieSettleClick(seqIdx);

        const tClear = setTimeout(() => {
          die.justLanded = false;
          const b2 = document.querySelector(`#diceTray .die-btn[data-die-uid="${die.uid}"]`);
          if (b2) b2.classList.remove('die-landed');
        }, waitMs(460));
        diceRollAnimTimers.push(tClear);
      }, landMs);
      diceRollAnimTimers.push(tLand);
    });

    const tFinish = setTimeout(() => {
      if (diceRollCycleTimer) {
        clearInterval(diceRollCycleTimer);
        diceRollCycleTimer = null;
      }
      if (state.view === 'battle') {
        renderHand();
        syncLitDiceVisuals();
      }
    }, lastLandMs + waitMs(35));
    diceRollAnimTimers.push(tFinish);
  }

  function getDeckMostFrequentElement() {
    const counts = { fire: 0, ice: 0, wind: 0, earth: 0, light: 0, dark: 0 };
    state.deck.forEach(c => {
      const def = CARD_DB[c.id];
      if (def.condition.type === 'needs') {
        Object.entries(def.condition.needs).forEach(([el, req]) => { if (counts[el] !== undefined) counts[el] += req; });
      } else if (counts[def.theme] !== undefined) {
        counts[def.theme] += 1;
      }
    });
    let bestEl = 'fire', bestC = -1;
    Object.entries(counts).forEach(([el, v]) => { if (v > bestC) { bestC = v; bestEl = el; } });
    return bestEl;
  }

  function checkPairAmuletOnRoll() {
    if (!hasRelic('pair_amulet') || state.pairAmuletUsedThisTurn) return;
    if (isConditionMet(state.playerDice, { type: 'three' }) || isConditionMet(state.playerDice, { type: 'fullhouse' })) {
      state.pairAmuletUsedThisTurn = true;
      const amt = hasRelic('vampire_chalice') ? 5 : 4;
      const before = state.player.hp;
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + amt);
      spawnFloat('playerFloat', `護符 +${state.player.hp - before} HP`, '#00FF9D');
      flashRelic('pair_amulet');
      if (hasRelic('vampire_chalice')) flashRelic('vampire_chalice');
    }
  }

  function tryTriggerPhoenixRevive() {
    if (state.player.hp > 0) return false;
    if (!hasRelic('phoenix_feather') || state.phoenixUsed) return false;
    state.phoenixUsed = true;
    state.player.hp = Math.max(1, Math.round(state.player.maxHp * 0.35));
    state.player.poison = 0;
    state.player.vulnerable = 0;
    state.player.weak = 0;
    state.enemy.hand.forEach(c => { c.burning = true; });
    flashRelic('phoenix_feather');
    sfx.playVictory();
    spawnShockwave('playerCard', '#FF4D00');
    spawnFloat('playerFloat', `🔥 不死鳥浴火重生 +${state.player.hp} HP!`, '#FF4D00', true);
    spawnFloat('enemyFloat', '🔥 敵方全牌灼燒!', '#FF4D00', true);
    setBanner('🔥【不死鳥之羽】發動！抵擋致命一擊、回復 35% 最大生命並灼燒敵人全部手牌！', 'alert');
    renderBattle();
    renderHudAndRelics();
    saveGameToStorage();
    return true;
  }

  function estimateCardDamageScore(cardId) {
    const def = CARD_DB[cardId];
    if (!def || def.type === 'curse') return -1;
    const raw = (def.getDesc ? def.getDesc(false) : '').replace(/<[^>]+>/g, '');
    let score = 0;
    const multiMatch = raw.match(/連續.*?(\d+)\s*次.*?造成\s*(\d+)/);
    if (multiMatch) score += Number(multiMatch[1]) * Number(multiMatch[2]);
    else {
      const dmgMatches = [...raw.matchAll(/(?:造成|打)\s*(\d+)\s*(?:點|全屬|烈焰|貫穿|暗|物理)?傷/g)];
      dmgMatches.forEach(m => { score += Number(m[1]) || 0; });
    }
    if (cardId === 'shield_slam') score = Math.max(score, 12);
    if (def.attackElements && def.attackElements.length > 0 && score === 0) score = 8;
    return score;
  }

  function grantRogueCombo(amount) {
    if (state.classId !== 'rogue' || amount <= 0 || state.enemy.hp <= 0) return;
    state.player.rogueCombo = (state.player.rogueCombo || 0) + amount;
    while (state.player.rogueCombo >= 3 && state.enemy.hp > 0) {
      state.player.rogueCombo -= 3;
      spawnFloat('playerFloat', '🗡️ 連擊滿層!', '#00FF9D', true);
      createCombatCtx('player', state.cardsPlayedThisTurn).dealDamage('player', 'enemy', 5, 'pierce', []);
      spawnFloat('enemyFloat', '🗡️ 3連擊刺擊!', '#B026FF', true);
    }
  }

  function fireMagitechSlot(triggerLabel = '自動魔導') {
    const slot = state.playerHand[0];
    if (!slot) return null;
    const card = CARD_DB[slot.id];
    if (!card || card.type === 'curse') return null;
    const face = getCardFaceData(card, slot);
    const ctx = createCombatCtx('player', state.cardsPlayedThisTurn, slot);
    const effCond = getEffectiveCardCondition(face.condition, slot.enchantment);
    if (card.type === 'domain') {
      if (!slot.domainActive) {
        slot.domainActive = true;
        slot.used = false;
        card.execute(ctx, slot.upgraded);
      } else if (card.id === 'inferno_domain') {
        const burns = ctx.getBurningCount('enemy');
        const per = slot.upgraded ? 8 : 5;
        ctx.dealDamage('player', 'enemy', Math.max(per, burns * per), 'pierce', ['fire']);
      } else if (card.id === 'glacial_sanctuary') {
        ctx.gainBlock('player', slot.upgraded ? 8 : 5);
        ctx.dealDamage('player', 'enemy', slot.upgraded ? 6 : 4, '', ['ice']);
      } else if (card.id === 'astral_domain') {
        ctx.convertToWild('player', 1, null);
      }
      spawnFloat('playerFloat', `⚙️ ${triggerLabel}【${card.name}】!`, '#00F0FF', true);
      return `⚙️ ${triggerLabel}：觸發 1 號魔導槽【${card.name}】！`;
    }
    const slotEl = document.querySelector(`[data-hand-uid="${slot.uid}"]`);
    if (face.attackElements && face.attackElements.length > 0 && slotEl) {
      spawnEnergyBolt(slotEl, document.getElementById('enemyCard'), ELEMENTS[face.theme]?.color || '#00F0FF');
    }
    slot._swiftPlus4Left = effCond.isMinFloor ? 4 : 0;
    face.execute(ctx, slot.upgraded);
    slot._swiftPlus4Left = 0;
    triggerCardEnchantment(slot, ctx);
    delete slot._swiftPlus4Left;
    spawnFloat('playerFloat', `⚙️ ${triggerLabel}【${face.name}】!`, '#00F0FF', true);
    return `⚙️ ${triggerLabel}：免費觸發 1 號魔導槽【${face.name}${slot.upgraded ? '+' : ''}】！`;
  }

  function createCombatCtx(side, cardsPlayedBefore = 0, cardSlot = null) {
    const foe = side === 'player' ? 'enemy' : 'player';
    const getUnit = s => (s === 'player' ? state.player : state.enemy);
    const getDice = s => (s === 'player' ? state.playerDice : state.enemy.dice);
    const getHand = s => (s === 'player' ? state.playerHand : state.enemy.hand);
    const floatId = s => (s === 'player' ? 'playerFloat' : 'enemyFloat');
    const cardDomId = s => (s === 'player' ? 'playerCard' : 'enemyCard');

    return {
      side, foe,
      getBlock: s => getUnit(s).block,
      getHp: s => getUnit(s).hp,
      getPoison: s => getUnit(s).poison || 0,
      getHpRatio: s => { const u = getUnit(s); return u.maxHp > 0 ? u.hp / u.maxHp : 1; },
      getBurningCount: s => getHand(s).filter(c => c.burning).length,
      getCardsPlayedBefore: () => cardsPlayedBefore,
      getForgeBonus: () => (cardSlot && cardSlot.forgeBonus) ? cardSlot.forgeBonus : 0,
      getMissingHp: s => { const u = getUnit(s); return Math.max(0, u.maxHp - u.hp); },
      hasAnyDebuff(targetSide) {
        const u = getUnit(targetSide);
        return (u.poison > 0) || (u.weak > 0) || (u.vulnerable > 0) ||
          (Array.isArray(u.timeBombs) && u.timeBombs.length > 0) ||
          getDice(targetSide).some(d => d.frozen || d.frozenNext) ||
          getHand(targetSide).some(c => c.burning || c.silenced);
      },
      playSfx(kind, arg) {
        if (kind === 'attack') sfx.playAttack(!!arg);
        else if (kind === 'crit') sfx.playCrit();
        else if (kind === 'shield') sfx.playShield();
        else if (kind === 'utility') sfx.playUtility();
        else if (kind === 'freeze') sfx.playFreeze();
        else if (kind === 'coin') sfx.playCoin();
        else if (kind === 'nope') sfx.playNope();
        else if (kind === 'victory' || kind === 'levelup') sfx.playVictory();
      },
      spawnFloat(targetSide, text, color, isCrit = false) {
        const layer = (targetSide === 'player' || targetSide === 'enemy') ? floatId(targetSide) : targetSide;
        spawnFloat(layer, text, color, isCrit);
      },
      dealDamage(attackerSide, targetSide, baseAmt, mode = '', elements = []) {
        const atk = getUnit(attackerSide);
        const tgt = getUnit(targetSide);

        // Enemy Shadow Assassin passive: Immune to 1st hit each turn
        if (targetSide === 'enemy' && state.enemy.immuneFirstHitLeft > 0) {
          state.enemy.immuneFirstHitLeft -= 1;
          spawnFloat('enemyFloat', '幻影免疫!', '#B026FF');
          sfx.playNope();
          return { dealt: 0, blocked: 0, killed: false };
        }

        let dmg = baseAmt;
        if (attackerSide === 'player' && cardSlot && cardSlot._swiftPlus4Left > 0) {
          dmg += cardSlot._swiftPlus4Left;
          cardSlot._swiftPlus4Left = 0;
        }
        if (attackerSide === 'player' && cardSlot && cardSlot._bardChordDmgLeft > 0) {
          dmg += cardSlot._bardChordDmgLeft;
          cardSlot._bardChordDmgLeft = 0;
        }
        if (attackerSide === 'player' && (state.player.bardTurnDmgBonus || 0) > 0) {
          dmg += state.player.bardTurnDmgBonus;
        }
        if (attackerSide === 'enemy') {
          if (state.enemy.passiveId === 'combo_blade') {
            dmg += (state.enemy.comboBonus || 0);
          }
          if (state.enemy.passiveId === 'lightweight_hit' && !state.enemy.firstAtkBonusUsed) {
            state.enemy.firstAtkBonusUsed = true;
            dmg += 2;
          }
          dmg += (state.enemy.dragonBonus || 0) + (state.enemy.seraphBonus || 0);
          if (state.enemy.passiveId === 'prey_on_frozen' && state.playerDice.some(d => d.frozen || d.frozenNext)) {
            dmg += 3;
          }
          if (state.enemy.passiveId === 'savage_bite' && cardSlot && CARD_DB[cardSlot.id] && CARD_DB[cardSlot.id].multiHit) {
            dmg += 2;
          }
        }
        if (atk.weak > 0) dmg = Math.round(dmg * 0.75);
        if (atk.doubleNextAtk) { dmg *= 2; atk.doubleNextAtk = false; }

        // Shadow Pendant Artifact (+25% dmg when enemy is Vulnerable or Weak)
        if (attackerSide === 'player' && targetSide === 'enemy' && hasRelic('shadow_pendant') && (tgt.vulnerable > 0 || tgt.weak > 0)) {
          dmg = Math.round(dmg * 1.25);
          flashRelic('shadow_pendant');
        }
        if (tgt.vulnerable > 0) dmg = Math.round(dmg * 1.4);

        const critMult = 1.5 + getTalentLevel('elem_resonance') * 0.1;
        const isCrit = (attackerSide === 'player' && targetSide === 'enemy' && elements.includes(state.enemy.weakness));
        if (isCrit) dmg = Math.round(dmg * critMult);

        const hadBlockBeforeHit = tgt.block > 0;
        let blocked = 0;
        if (mode !== 'pierce' && tgt.block > 0) {
          blocked = Math.min(tgt.block, dmg);
          tgt.block -= blocked;
          dmg -= blocked;
        }
        const wasAlive = tgt.hp > 0;
        if (dmg > 0) {
          tgt.hp = Math.max(0, tgt.hp - dmg);
          if (attackerSide === 'player') state.totalDamageDealt += dmg;
          if (targetSide === 'enemy' && state.enemy.hp > 0) tryTriggerSlimeSplit();
        }

        const primaryEl = elements[0] || 'neutral';
        const shockColor = isCrit ? '#FFB800' : (ELEMENTS[primaryEl]?.color || '#00F0FF');
        spawnShockwave(cardDomId(targetSide), shockColor);

        if (isCrit) {
          sfx.playCrit();
          triggerCardAnim(cardDomId(targetSide), 'crit-shake');
          triggerCardAnim('appShell', 'screen-crit');
        } else {
          sfx.playAttack(dmg >= 14);
          triggerCardAnim(cardDomId(targetSide), 'hit-shake');
          triggerCardAnim('appShell', 'screen-hit');
        }

        if (dmg > 0) {
          const pierceTag = mode === 'pierce' ? '貫穿 ' : '';
          spawnFloat(floatId(targetSide), isCrit ? `克制 ×${critMult.toFixed(1)}! -${dmg}` : `${pierceTag}-${dmg}`, isCrit ? '#FFB800' : shockColor, isCrit);
        } else {
          spawnFloat(floatId(targetSide), `格擋 (${blocked})`, '#00F0FF');
        }

        if (targetSide === 'player' && tgt.hp <= 0) {
          tryTriggerPhoenixRevive();
        }

        const killed = wasAlive && tgt.hp <= 0;

        // Card-granted Thorns retaliation
        if ((dmg > 0 || blocked > 0) && tgt.thorns > 0 && atk.hp > 0) {
          let th = tgt.thorns;
          if (atk.block > 0) {
            const tb = Math.min(atk.block, th);
            atk.block -= tb; th -= tb;
          }
          if (th > 0) {
            atk.hp = Math.max(0, atk.hp - th);
            if (targetSide === 'player') state.totalDamageDealt += th;
          }
          spawnFloat(floatId(attackerSide), `荊棘 -${tgt.thorns}`, '#FFB800');
          if (attackerSide === 'player' && atk.hp <= 0) tryTriggerPhoenixRevive();
        }

        // Player Artifact: Venom Dagger (+1 Poison on damage)
        if (attackerSide === 'player' && targetSide === 'enemy' && (dmg > 0 || blocked > 0) && hasRelic('venom_dagger') && state.enemy.hp > 0) {
          state.enemy.poison += 1;
          spawnFloat('enemyFloat', '毒刃 +1中毒', '#00FF9D');
          flashRelic('venom_dagger');
        }

        // Player Artifact: Elemental Conductor (+4 Block & +1 Vuln on weakness crit, max 2/turn)
        if (isCrit && attackerSide === 'player' && targetSide === 'enemy' && (dmg > 0 || blocked > 0) && hasRelic('elemental_conductor') && (state.conductorCountThisTurn || 0) < 2) {
          state.conductorCountThisTurn = (state.conductorCountThisTurn || 0) + 1;
          this.gainBlock('player', 4);
          if (state.enemy.hp > 0) this.applyVulnerable('enemy', 1);
          flashRelic('elemental_conductor');
        }

        // Player Artifact: Thorns Armor (3 dmg back when hit by enemy)
        if (attackerSide === 'enemy' && targetSide === 'player' && (dmg > 0 || blocked > 0) && hasRelic('thorns_armor') && state.enemy.hp > 0) {
          let tDmg = 3;
          if (state.enemy.block > 0) {
            const tb = Math.min(state.enemy.block, tDmg);
            state.enemy.block -= tb; tDmg -= tb;
          }
          if (tDmg > 0) { state.enemy.hp = Math.max(0, state.enemy.hp - tDmg); state.totalDamageDealt += tDmg; }
          spawnFloat('enemyFloat', '荊棘護甲 -3', '#FF4D00');
          flashRelic('thorns_armor');
          if (state.enemy.hp > 0) tryTriggerSlimeSplit();
        }

        // Enemy Lifesteal & Drain Passives
        if (attackerSide === 'enemy' && targetSide === 'player' && state.enemy.hp > 0) {
          if (dmg > 0) {
            if (state.enemy.passiveId === 'minor_lifesteal') {
              const before = state.enemy.hp;
              state.enemy.hp = Math.min(state.enemy.maxHp, state.enemy.hp + 2);
              if (state.enemy.hp > before) spawnFloat('enemyFloat', `吸血 +${state.enemy.hp - before}`, '#00FF9D');
            } else if (state.enemy.passiveId === 'crimson_drain') {
              const before = state.enemy.hp;
              state.enemy.hp = Math.min(state.enemy.maxHp, state.enemy.hp + 4);
              if (state.enemy.hp > before) spawnFloat('enemyFloat', `血族 +${state.enemy.hp - before}`, '#00FF9D');
              this.applyVulnerable('player', 1);
            }
          }
          if (state.enemy.passiveId === 'mimic_greed' && (dmg > 0 || blocked > 0) && state.player.hp > 0) {
            this.applyVulnerable('player', 1);
          }
        }

        // Enemy on-hit Passives
        if (attackerSide === 'player' && targetSide === 'enemy' && (dmg > 0 || blocked > 0) && state.enemy.hp > 0) {
          if (state.enemy.passiveId === 'burn_on_hit' && Math.random() < 0.3) {
            this.applyBurnCards('player', 1);
            spawnFloat('playerFloat', '餘燼反撲!', '#FF4D00');
          } else if (state.enemy.passiveId === 'warm_embers' && Math.random() < 0.25) {
            this.applyBurnCards('player', 1);
            spawnFloat('playerFloat', '熔岩餘溫!', '#FF4D00');
          }
          if (state.enemy.passiveId === 'poison_on_hit') {
            this.applyPoison('player', 1);
          }
          if (state.enemy.passiveId === 'obsidian_spikes' && hadBlockBeforeHit && atk.hp > 0) {
            let obDmg = 3;
            if (atk.block > 0) {
              const ob = Math.min(atk.block, obDmg);
              atk.block -= ob; obDmg -= ob;
            }
            if (obDmg > 0) atk.hp = Math.max(0, atk.hp - obDmg);
            spawnFloat('playerFloat', '🪨 黑曜尖刺 -3', '#B026FF');
            if (atk.hp <= 0) tryTriggerPhoenixRevive();
          }
        }
        return { dealt: dmg, blocked, killed };
      },
      gainBlock(s, amt) {
        let total = amt;
        if (s === 'player' && cardSlot && cardSlot._swiftPlus4Left > 0) {
          total += cardSlot._swiftPlus4Left;
          cardSlot._swiftPlus4Left = 0;
        }
        if (s === 'player' && cardSlot && cardSlot._bardChordBlkLeft > 0) {
          total += cardSlot._bardChordBlkLeft;
          cardSlot._bardChordBlkLeft = 0;
        }
        getUnit(s).block += total;
        triggerCardAnim(cardDomId(s), 'shield-flash');
        spawnShockwave(cardDomId(s), '#00F0FF');
        spawnFloat(floatId(s), `+${total} 護盾`, '#00F0FF');
      },
      addThorns(s, amt) {
        getUnit(s).thorns = (getUnit(s).thorns || 0) + amt;
        spawnFloat(floatId(s), `+${amt} 荊棘`, '#FFB800');
      },
      shatterBlock(targetSide) {
        const u = getUnit(targetSide);
        if (u.block > 0) {
          u.block = 0;
          spawnFloat(floatId(targetSide), '破甲碎盾!', '#FFB800', true);
          triggerCardAnim(cardDomId(targetSide), 'hit-shake');
        }
      },
      heal(s, amt) {
        const u = getUnit(s), before = u.hp;
        let healAmt = amt;
        if (s === 'player' && cardSlot && cardSlot._swiftPlus4Left > 0) {
          healAmt += cardSlot._swiftPlus4Left;
          cardSlot._swiftPlus4Left = 0;
        }
        if (s === 'player' && hasRelic('vampire_chalice')) {
          healAmt = Math.round(healAmt * 1.35);
          flashRelic('vampire_chalice');
        }
        const rawNext = u.hp + healAmt;
        const overflow = Math.max(0, rawNext - u.maxHp);
        u.hp = Math.min(u.maxHp, rawNext);
        if (u.hp > before) spawnFloat(floatId(s), `+${u.hp - before} HP`, '#00FF9D');
        if (s === 'player' && hasRelic('vampire_chalice') && overflow > 0) {
          u.block += overflow;
          spawnFloat('playerFloat', `聖杯溢流 +${overflow} 護甲`, '#00F0FF');
          triggerCardAnim('playerCard', 'shield-flash');
        }
      },
      gainMaxHp(s, amt) {
        const u = getUnit(s);
        u.maxHp += amt;
        u.hp = Math.min(u.maxHp, u.hp + amt);
        spawnFloat(floatId(s), `靈魂收割 +${amt} 最大生命!`, '#B026FF', true);
        sfx.playVictory();
      },
      addForgeBonus(step) {
        if (cardSlot) {
          cardSlot.forgeBonus = (cardSlot.forgeBonus || 0) + step;
          spawnFloat(floatId(side), `奧術鍛造 +${step}傷`, '#FF4D00');
        }
      },
      selfDamage(s, amt) {
        const u = getUnit(s);
        const lost = Math.min(Math.max(0, u.hp - 1), amt);
        u.hp -= lost;
        spawnFloat(floatId(s), `血祭 -${lost} HP`, '#FF4D00');
        triggerCardAnim(cardDomId(s), 'hit-shake');
      },
      applyVulnerable(targetSide, turns, fromMirror = false) {
        if (!fromMirror && getUnit(targetSide).mirrorTurns > 0) {
          const backTarget = targetSide === 'player' ? 'enemy' : 'player';
          spawnFloat(floatId(targetSide), '🪞 鏡像反彈!', '#FFF3B0', true);
          sfx.playUtility();
          this.applyVulnerable(backTarget, turns, true);
          return;
        }
        getUnit(targetSide).vulnerable += turns;
        spawnFloat(floatId(targetSide), `易傷 +${turns}`, '#FF4D00');
      },
      applyWeak(targetSide, turns, fromMirror = false) {
        if (!fromMirror && getUnit(targetSide).mirrorTurns > 0) {
          const backTarget = targetSide === 'player' ? 'enemy' : 'player';
          spawnFloat(floatId(targetSide), '🪞 鏡像反彈!', '#FFF3B0', true);
          sfx.playUtility();
          this.applyWeak(backTarget, turns, true);
          return;
        }
        getUnit(targetSide).weak += turns;
        spawnFloat(floatId(targetSide), `虛弱 +${turns}`, '#A0AEC0');
      },
      applyPoison(targetSide, stacks, fromMirror = false) {
        if (!fromMirror && getUnit(targetSide).mirrorTurns > 0) {
          const backTarget = targetSide === 'player' ? 'enemy' : 'player';
          spawnFloat(floatId(targetSide), '🪞 鏡像反彈!', '#FFF3B0', true);
          sfx.playUtility();
          this.applyPoison(backTarget, stacks, true);
          return;
        }
        getUnit(targetSide).poison += stacks;
        spawnFloat(floatId(targetSide), `中毒 +${stacks}`, '#B026FF');
      },
      doublePoison(targetSide, extraStacks) {
        const u = getUnit(targetSide);
        const doubled = u.poison;
        u.poison = u.poison * 2 + extraStacks;
        spawnFloat(floatId(targetSide), doubled > 0 ? `毒霧翻倍! ->${u.poison}` : `中毒 +${extraStacks}`, '#B026FF', doubled > 0);
      },
      cleanseSelf(targetSide) {
        const u = getUnit(targetSide);
        u.poison = 0; u.weak = 0; u.vulnerable = 0;
        getHand(targetSide).forEach(c => { c.burning = false; c.silenced = false; });
        spawnFloat(floatId(targetSide), '淨化驅散!', '#FFF3B0');
      },
      purifyAndCount(targetSide) {
        const u = getUnit(targetSide);
        const hand = getHand(targetSide);
        const cleared = (u.poison || 0) + (u.weak || 0) + (u.vulnerable || 0) +
          hand.filter(c => c.burning || c.silenced).length;
        u.poison = 0; u.weak = 0; u.vulnerable = 0;
        hand.forEach(c => { c.burning = false; c.silenced = false; });
        spawnFloat(floatId(targetSide), cleared > 0 ? `✦ 逆境淨化 ×${cleared}!` : '✦ 奧術淨化!', '#FFF3B0', cleared > 0);
        return cleared;
      },
      applyFreeze(targetSide, count, fromMirror = false) {
        if (!fromMirror && getUnit(targetSide).mirrorTurns > 0) {
          const backTarget = targetSide === 'player' ? 'enemy' : 'player';
          spawnFloat(floatId(targetSide), '🪞 鏡像反彈!', '#FFF3B0', true);
          sfx.playUtility();
          this.applyFreeze(backTarget, count, true);
          return;
        }
        const dice = getDice(targetSide); let applied = 0;
        for (let n = 0; n < count; n++) {
          if (targetSide === 'player' && state.player.ccShieldLeft > 0) {
            state.player.ccShieldLeft -= 1;
            spawnFloat('playerFloat', '免控抵消冰凍!', '#00F0FF');
            flashRelic('cc_immunity');
            continue;
          }
          const candidates = dice.filter(d => !d.frozenNext);
          if (!candidates.length) break;
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          pick.frozenNext = true;
          if (targetSide === 'enemy') pick.frozen = true;
          applied++;
        }
        if (applied > 0) {
          spawnFloat(floatId(targetSide), `冰凍 ${applied}骰`, '#00F0FF');
          if (targetSide === 'enemy' && hasRelic('absolute_zero_core') && state.enemy.hp > 0) {
            this.gainBlock('player', 4);
            this.dealDamage('player', 'enemy', 4, '', ['ice']);
            flashRelic('absolute_zero_core');
          }
          if (targetSide === 'enemy' && state.enemy.hp > 0) {
            state.playerHand.forEach(s => {
              if (s.domainActive && s.id === 'glacial_sanctuary' && state.enemy.hp > 0) {
                for (let f = 0; f < applied && state.enemy.hp > 0; f++) {
                  this.gainBlock('player', s.upgraded ? 8 : 5);
                  this.dealDamage('player', 'enemy', s.upgraded ? 6 : 4, '', ['ice']);
                  spawnFloat('playerFloat', '❄️ 極寒結界!', '#00F0FF');
                }
              }
            });
          }
        }
      },
      applySilence(targetSide, count, fromMirror = false) {
        if (!fromMirror && getUnit(targetSide).mirrorTurns > 0) {
          const backTarget = targetSide === 'player' ? 'enemy' : 'player';
          spawnFloat(floatId(targetSide), '🪞 鏡像反彈!', '#FFF3B0', true);
          sfx.playUtility();
          this.applySilence(backTarget, count, true);
          return;
        }
        const hand = getHand(targetSide); let applied = 0;
        for (let n = 0; n < count; n++) {
          if (targetSide === 'player' && state.player.ccShieldLeft > 0) {
            state.player.ccShieldLeft -= 1;
            spawnFloat('playerFloat', '免控抵消沉默!', '#00F0FF');
            flashRelic('cc_immunity');
            continue;
          }
          const candidates = hand.filter(c => !c.silenced && !c.used && !c.domainActive && CARD_DB[c.id].type !== 'curse');
          if (!candidates.length) break;
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          pick.silenced = true;
          pick.silenceTurns = Math.max(pick.silenceTurns || 0, 1);
          applied++;
        }
        if (applied > 0) spawnFloat(floatId(targetSide), `沉默 ${applied}牌`, '#B026FF');
      },
      applyBurnCards(targetSide, count, fromMirror = false) {
        if (!fromMirror && getUnit(targetSide).mirrorTurns > 0) {
          const backTarget = targetSide === 'player' ? 'enemy' : 'player';
          spawnFloat(floatId(targetSide), '🪞 鏡像反彈!', '#FFF3B0', true);
          sfx.playUtility();
          this.applyBurnCards(backTarget, count, true);
          return;
        }
        const hand = getHand(targetSide); let applied = 0;
        for (let n = 0; n < count; n++) {
          const candidates = hand.filter(c => !c.burning && !c.domainActive && CARD_DB[c.id].type !== 'curse');
          if (!candidates.length) break;
          candidates[Math.floor(Math.random() * candidates.length)].burning = true;
          applied++;
        }
        if (applied > 0) spawnFloat(floatId(targetSide), `灼燒 ${applied}牌`, '#FF4D00');
      },
      plantTimeBomb(targetSide, turns, dmg) {
        const u = getUnit(targetSide);
        if (!Array.isArray(u.timeBombs)) u.timeBombs = [];
        u.timeBombs.push({ turns, dmg });
        spawnFloat(floatId(targetSide), `💣 定時彈 (${turns}回合/${dmg}傷)`, '#B026FF');
        sfx.playUtility();
      },
      triggerAllBombsAndPoison(targetSide) {
        const u = getUnit(targetSide);
        if (Array.isArray(u.timeBombs) && u.timeBombs.length > 0 && u.hp > 0) {
          const totalBomb = u.timeBombs.reduce((sum, b) => sum + b.dmg, 0);
          u.timeBombs = [];
          this.dealDamage(side, targetSide, totalBomb, 'pierce', ['dark']);
          spawnFloat(floatId(targetSide), `💥 終焉引爆 -${totalBomb}!`, '#B026FF', true);
        }
        if (u.poison > 0 && u.hp > 0) {
          const bagBonus = (targetSide === 'enemy' && hasRelic('alchemist_bag')) ? 2 : 0;
          const pDmg = u.poison + bagBonus;
          this.dealDamage(side, targetSide, pDmg, 'pierce', ['dark']);
          spawnFloat(floatId(targetSide), `☠️ 毒霧共振 -${pDmg}`, '#00FF9D', true);
        }
      },
      grantMirror(s, turns) {
        const u = getUnit(s);
        u.mirrorTurns = (u.mirrorTurns || 0) + turns;
        spawnFloat(floatId(s), `🪞 鏡像結界 ${turns}回合`, '#FFF3B0', true);
      },
      forceAllLitTurn() {
        getUnit(side).forceAllLitTurn = true;
        spawnFloat(floatId(side), '⚡ 超載共鳴：全牌點亮!', '#00FF9D', true);
      },
      adjustNextTurnRerolls(s, delta) {
        if (s === 'player' && delta < 0) {
          state.player.rerollPenaltyNext = (state.player.rerollPenaltyNext || 0) + (-delta);
          spawnFloat('playerFloat', `下回合重擲 ${delta}`, '#00F0FF');
        }
      },
      convertBlockToGold(s, maxConsume, ratio = 1, minGold = 3) {
        const u = getUnit(s);
        const consumed = Math.min(u.block || 0, maxConsume);
        u.block -= consumed;
        if (s === 'player') {
          const goldGain = Math.max(minGold, Math.ceil(consumed * ratio));
          state.gold += goldGain;
          sfx.playCoin();
          spawnFloat('playerFloat', `點甲成金 +${goldGain}💰`, '#FFB800', true);
          return { consumed, goldGain };
        }
        return { consumed, goldGain: 0 };
      },
      unifyAllDice(s) {
        const dice = getDice(s);
        const active = dice.filter(d => !d.frozen && d.element !== 'wild');
        if (!active.length) return;
        const counts = countDiceElements(active);
        const deckHint = s === 'player' ? getDeckMostFrequentElement() : (state.enemy.element || 'fire');
        let targetEl = deckHint, bestScore = -1;
        DIE_FACES.forEach(el => {
          const score = (counts[el] || 0) * 10 + (el === deckHint ? 1 : 0);
          if (score > bestScore) { bestScore = score; targetEl = el; }
        });
        active.forEach(d => { d.element = targetEl; d.rolling = true; });
        spawnFloat(floatId(s), `萬象歸一 → ${ELEMENTS[targetEl].name}!`, ELEMENTS[targetEl].color, true);
        setTimeout(() => { dice.forEach(d => { d.rolling = false; }); renderBattle(); }, 360);
      },
      grantDoubleAttack() { state.player.doubleNextAtk = true; spawnFloat('playerFloat', '衝鋒 ×2!', '#FFB800'); },
      grantEcho(s) { getUnit(s).echoNextCard = true; spawnFloat(floatId(s), '回響準備 ×2!', '#FFF3B0'); },
      stealGold(s, amt) {
        if (s === 'player') {
          state.gold += amt;
          sfx.playCoin();
          spawnFloat('playerFloat', `+${amt} 金幣`, '#FFB800');
        } else {
          const stolen = Math.min(state.gold, Math.max(4, Math.floor(amt * 0.5)));
          state.gold -= stolen;
          state.enemy.block += 5;
          spawnFloat('enemyFloat', stolen > 0 ? `劫財 -${stolen}💰` : '+5 護甲', '#FFB800');
        }
      },
      grantReroll(n) {
        if (side === 'player') { state.rerollsLeft += n; spawnFloat('playerFloat', `+${n} 重擲`, '#00F0FF'); }
        else { state.enemy.block += n * 3; spawnFloat('enemyFloat', `+${n * 3} 護甲`, '#00F0FF'); }
      },
      transmuteDice(s, mode, count = 1) {
        const dice = getDice(s);
        const counts = countDiceElements(dice);
        let majorityEl = s === 'player' ? getDeckMostFrequentElement() : (state.enemy.element || 'fire');
        let bestC = -1;
        DIE_FACES.forEach(el => { const c = counts[el] || 0; if (c > bestC) { bestC = c; majorityEl = el; } });
        const pool = dice.filter(d => !d.frozen && !d.locked && d.element !== 'wild' && d.element !== majorityEl);
        const fallback = dice.filter(d => !d.frozen && d.element !== 'wild' && d.element !== majorityEl);
        const targets = pool.length ? pool : fallback;
        if (!targets.length) return;
        if (mode === 'all_minority') {
          const minorityEl = targets[0].element;
          targets.forEach(d => { if (d.element === minorityEl) { d.element = majorityEl; d.rolling = true; } });
          spawnFloat(floatId(s), `煉成→${ELEMENTS[majorityEl].name}!`, '#FFF3B0');
        } else {
          for (let i = 0; i < count && i < targets.length; i++) {
            targets[i].element = majorityEl;
            targets[i].rolling = true;
          }
          spawnFloat(floatId(s), `變換→${ELEMENTS[majorityEl].name}`, '#00F0FF');
        }
        sfx.playUtility();
        setTimeout(() => { dice.forEach(d => { d.rolling = false; }); renderBattle(); }, 340);
      },
      alignOneDie() {
        const counts = countDiceElements(state.playerDice);
        const deckHint = getDeckMostFrequentElement();
        let bestEl = deckHint, bestScore = -1;
        DIE_FACES.forEach(el => {
          const score = (counts[el] || 0) * 10 + (el === deckHint ? 1 : 0);
          if (score > bestScore) { bestScore = score; bestEl = el; }
        });
        const avail = state.playerDice.filter(d => !d.frozen && !d.locked && d.element !== 'wild' && d.element !== bestEl);
        const fallback = state.playerDice.filter(d => !d.frozen && d.element !== 'wild' && d.element !== bestEl);
        const pool = avail.length ? avail : fallback;
        if (!pool.length) {
          spawnFloat('playerFloat', '場上骰子已全數同調！', '#00F0FF');
          return;
        }
        const targetDie = pool[0];
        targetDie.element = bestEl;
        targetDie.rolling = true;
        spawnFloat('playerFloat', `同調 → ${ELEMENTS[bestEl].name}!`, ELEMENTS[bestEl].color, true);
        setTimeout(() => { targetDie.rolling = false; renderBattle(); }, 340);
      },
      convertToWild(s, count = 1, targetDieUid = null) {
        const dice = getDice(s);
        let converted = 0;
        const isValid = d => !d.frozen && d.element !== 'wild';
        if (targetDieUid !== null && targetDieUid !== undefined) {
          const picked = dice.find(d => d.uid === targetDieUid && isValid(d));
          if (picked) {
            picked.element = 'wild';
            picked.locked = true;
            picked.rolling = true;
            converted += 1;
          }
        }
        while (converted < count) {
          const unlocked = dice.filter(d => isValid(d) && !d.locked);
          const anyValid = dice.filter(isValid);
          const pool = unlocked.length ? unlocked : anyValid;
          if (!pool.length) break;
          const pick = pool[Math.floor(Math.random() * pool.length)];
          pick.element = 'wild';
          pick.locked = true;
          pick.rolling = true;
          converted += 1;
        }
        if (converted > 0) {
          sfx.playVictory();
          spawnFloat(floatId(s), `✨ 轉化 ${converted} 粒萬能骰!`, '#FFF3B0', true);
          setTimeout(() => { dice.forEach(d => { d.rolling = false; }); renderBattle(); }, 380);
        }
        return converted;
      },
      cleanseOneStack(targetSide) {
        const u = getUnit(targetSide);
        const hand = getHand(targetSide);
        if (u.poison > 0) { u.poison -= 1; spawnFloat(floatId(targetSide), '淨化 -1 中毒', '#FFF3B0'); return 1; }
        if (u.vulnerable > 0) { u.vulnerable -= 1; spawnFloat(floatId(targetSide), '淨化 -1 易傷', '#FFF3B0'); return 1; }
        if (u.weak > 0) { u.weak -= 1; spawnFloat(floatId(targetSide), '淨化 -1 虛弱', '#FFF3B0'); return 1; }
        const burnCard = hand.find(c => c.burning);
        if (burnCard) { burnCard.burning = false; spawnFloat(floatId(targetSide), '熄滅灼燒!', '#FFF3B0'); return 1; }
        const silCard = hand.find(c => c.silenced);
        if (silCard) { silCard.silenced = false; silCard.silenceTurns = 0; spawnFloat(floatId(targetSide), '解除沉默!', '#FFF3B0'); return 1; }
        const frzDie = getDice(targetSide).find(d => d.frozenNext);
        if (frzDie) { frzDie.frozenNext = false; spawnFloat(floatId(targetSide), '融解冰封!', '#00F0FF'); return 1; }
        return 0;
      },
      activateDomain(cardId) {
        if (cardSlot) cardSlot.domainActive = true;
        const cName = CARD_DB[cardId] ? CARD_DB[cardId].name : '奧術領域';
        spawnFloat(floatId(side), `🌌 領域展開：${cName}!`, '#00F0FF', true);
      },
      silenceHighestDamageCard(targetSide, turns = 2) {
        if (getUnit(targetSide).mirrorTurns > 0) {
          spawnFloat(floatId(targetSide), '🪞 鏡像反彈!', '#FFF3B0', true);
          sfx.playUtility();
          this.silenceHighestDamageCard(targetSide === 'player' ? 'enemy' : 'player', turns);
          return;
        }
        const hand = getHand(targetSide).filter(c => !c.domainActive && CARD_DB[c.id].type !== 'curse');
        if (!hand.length) return;
        const ranked = hand.slice().sort((a, b) => {
          const sa = (a.silenced ? -1000 : 0) + estimateCardDamageScore(a.id);
          const sb = (b.silenced ? -1000 : 0) + estimateCardDamageScore(b.id);
          return sb - sa;
        });
        const pick = ranked[0];
        pick.silenced = true;
        pick.silenceTurns = Math.max(pick.silenceTurns || 0, turns);
        spawnFloat(floatId(targetSide), `🤫 強制封印【${CARD_DB[pick.id].name}】(${turns}回合)`, '#B026FF', true);
      },
      lockEnemyNextRerolls() {
        state.enemy.noRerollNextTurn = true;
        spawnFloat('enemyFloat', '🚫 命運劫持：下回合禁重擲!', '#FFF3B0', true);
        sfx.playUtility();
      },
      swapDiceWithEnemy(fallbackBlock = 6) {
        const pTargets = state.playerDice.filter(d => !d.frozen && !d.locked && d.element !== 'wild');
        const eTargets = (state.enemy && Array.isArray(state.enemy.dice))
          ? state.enemy.dice.filter(d => !d.frozen && DIE_FACES.includes(d.element))
          : [];
        if (!state.enemy.hasRolledOnce || !pTargets.length || !eTargets.length) {
          const rerollPool = state.playerDice.filter(d => !d.frozen && !d.locked);
          rerollPool.forEach(d => { d.element = rollSingleElement(); });
          this.gainBlock('player', fallbackBlock);
          sfx.playDiceRoll();
          checkPairAmuletOnRoll();
          spawnFloat('playerFloat', `逆轉重擲全骰＋${fallbackBlock}甲`, '#00FF9D', true);
          renderBattle();
          triggerPlayerDiceRollAnim(rerollPool.map(d => d.uid));
          return;
        }
        const count = Math.min(pTargets.length, eTargets.length);
        for (let i = 0; i < count; i++) {
          const tmp = pTargets[i].element;
          pTargets[i].element = eTargets[i].element;
          eTargets[i].element = tmp;
          pTargets[i].rolling = true;
          eTargets[i].rolling = true;
        }
        sfx.playUtility();
        checkPairAmuletOnRoll();
        spawnFloat('playerFloat', `🌪️ 元素逆轉：互換 ${count} 粒骰!`, '#00FF9D', true);
        setTimeout(() => {
          state.playerDice.forEach(d => { d.rolling = false; });
          state.enemy.dice.forEach(d => { d.rolling = false; });
          renderBattle();
        }, 380);
      },
      addRogueCombo(amt) {
        grantRogueCombo(amt);
      },
      stealAndCastEnemyCard() {
        const pool = (state.enemy && Array.isArray(state.enemy.hand))
          ? state.enemy.hand.filter(c => CARD_DB[c.id] && CARD_DB[c.id].type !== 'curse')
          : [];
        if (!pool.length) {
          this.dealDamage('player', 'enemy', 5, '', []);
          return '發動【巧手竊取】：敵方無可用卡牌，改為疾刺造成 5 點傷害！';
        }
        const picked = pool[Math.floor(Math.random() * pool.length)];
        const card = getCardFaceData(CARD_DB[picked.id], null);
        if (card.attackElements && card.attackElements.length > 0) {
          spawnEnergyBolt(document.getElementById('playerCard'), document.getElementById('enemyCard'), ELEMENTS[card.theme]?.color || '#00F0FF');
        }
        if (card.type === 'domain') {
          this.dealDamage('player', 'enemy', 8, 'pierce', [card.theme || 'fire']);
        } else {
          card.execute(createCombatCtx('player', state.cardsPlayedThisTurn), false);
        }
        spawnFloat('playerFloat', `🗡️ 竊取發動【${card.name}】!`, '#B026FF', true);
        return `發動【巧手竊取】：複製敵方【${card.name}】並免費發動一次！`;
      },
      tuneOneDieToMajority() {
        const counts = countDiceElements(state.playerDice);
        let bestEl = 'fire', bestC = -1;
        DIE_FACES.forEach(el => {
          const c = counts[el] || 0;
          if (c > bestC) { bestC = c; bestEl = el; }
        });
        const unlocked = state.playerDice.filter(d => !d.frozen && !d.locked && d.element !== 'wild' && d.element !== bestEl);
        const lockedDiff = state.playerDice.filter(d => !d.frozen && d.element !== 'wild' && d.element !== bestEl);
        const pool = unlocked.length ? unlocked : lockedDiff;
        if (!pool.length) return false;
        pool[0].element = bestEl;
        pool[0].rolling = true;
        spawnFloat('playerFloat', `🎵 定音 → ${ELEMENTS[bestEl].name}!`, ELEMENTS[bestEl].color, true);
        setTimeout(() => { pool[0].rolling = false; renderDice(); }, 340);
        return true;
      },
      grantRandomBattlePotion() {
        if ((state.potions || []).length >= getMaxPotionSlots()) {
          return '貓草藥水欄已滿！';
        }
        const pid = COMBAT_POTION_IDS[Math.floor(Math.random() * COMBAT_POTION_IDS.length)];
        const pDef = POTION_DB.find(pt => pt.id === pid);
        acquirePotion(pid);
        sfx.playVictory();
        spawnFloat('playerFloat', `⚗️ 萃取 ${pDef ? pDef.icon + pDef.name : '藥水'}!`, '#00FF9D', true);
        return `發動【緊急萃取】：免費合成【${pDef ? pDef.icon + ' ' + pDef.name : '戰鬥貓草藥水'}】！`;
      },
      triggerMagitechSlot(label = '核心過載') {
        const res = fireMagitechSlot(label);
        sfx.playVictory();
        return res || '1 號魔導槽目前無可觸發的卡牌！';
      }
    };
  }

  function beginPlayerTurn(isFirstTurnOfBattle = false) {
    state.phase = 'player';
    state.player.thorns = 0;
    state.player.doubleNextAtk = false;
    state.player.echoNextCard = false;
    state.player.forceAllLitTurn = false;
    state.player.rogueCombo = 0;
    state.player.bardTurnDmgBonus = isFirstTurnOfBattle ? 0 : (state.player.bardNextTurnDmgBonus || 0);
    state.player.bardNextTurnDmgBonus = 0;
    state.player.bardLastSlotIdx = -1;
    state.player.bardChordCount = 0;
    state.player.bardChordBroken = false;
    if (!isFirstTurnOfBattle && state.player.mirrorTurns > 0) state.player.mirrorTurns -= 1;
    state.cardsPlayedThisTurn = 0;
    state.themesPlayedThisTurn = [];
    state.prismaticUsedThisTurn = false;
    state.conductorCountThisTurn = 0;
    state.galeBootsTriggeredThisTurn = false;
    state.pairAmuletUsedThisTurn = false;

    let rerolls = 2 + (hasRelic('lucky_clover') ? 1 : 0) + (state.classId === 'oracle' ? 1 : 0) - (state.player.rerollPenaltyNext || 0);
    state.player.rerollPenaltyNext = 0;
    if (hasRelic('sixth_demon_die')) {
      rerolls = Math.min(1, rerolls);
      flashRelic('sixth_demon_die');
    }
    state.rerollsLeft = Math.max(0, rerolls);

    // Bastion Wall Artifact: retain up to 10 Block across turns
    if (!isFirstTurnOfBattle && hasRelic('bastion_wall') && state.player.block > 0) {
      state.player.block = Math.min(10, state.player.block);
      flashRelic('bastion_wall');
    } else {
      state.player.block = 0;
    }

    if (!isFirstTurnOfBattle) {
      state.player.skillCds = state.player.skillCds.map(cd => Math.max(0, cd - 1));
    }
    if (state.enemy.passiveId === 'immune_first_hit') state.enemy.immuneFirstHitLeft = 1;

    state.playerHand.forEach(c => {
      c.used = false;
      c.transformed = false;
      c.silenced = false;
      if (c.domainActive) {
        c.burning = false;
        c.overloaded = false;
        c.overloadNext = false;
      } else {
        c.overloaded = c.overloadNext;
        c.overloadNext = false;
      }
    });
    state.playerDice.forEach(d => {
      d.frozen = d.frozenNext; d.frozenNext = false; d.locked = false; d.rolling = false; d.justLanded = false;
      if (!d.frozen) { d.element = rollSingleElement(); }
    });

    if (state.classId === 'dauntless') {
      state.player.block += 3;
      spawnFloat('playerFloat', '+3 護盾', '#00F0FF');
    }
    if (isFirstTurnOfBattle) {
      const ctx = createCombatCtx('player', 0);
      if (state.classId === 'alchemist') ctx.applyBurnCards('enemy', 1);
      const startShieldLv = getTalentLevel('start_shield');
      if (startShieldLv > 0) {
        const tBlk = startShieldLv * 4;
        state.player.block += tBlk;
        spawnFloat('playerFloat', `天賦護盾 +${tBlk}`, '#00F0FF');
      }
      if (hasRelic('charged_peg_array') || (state.pendingPlinkoBlock || 0) > 0) {
        const pBlk = state.pendingPlinkoBlock || 0;
        if (pBlk > 0) {
          state.pendingPlinkoBlock = 0;
          state.player.block += pBlk;
          spawnFloat('playerFloat', `充能釘陣 +${pBlk} 護盾`, '#B026FF', true);
          flashRelic('charged_peg_array');
        }
      }
      if (hasRelic('alchemist_bag')) {
        ctx.applyPoison('enemy', 3);
        ctx.applyWeak('enemy', 1);
        flashRelic('alchemist_bag');
      }
      if (hasRelic('astral_cube') && state.playerDice[0] && !state.playerDice[0].frozen) {
        state.playerDice[0].element = 'wild';
        state.playerDice[0].locked = true;
        flashRelic('astral_cube');
        spawnFloat('playerFloat', '🧊 星界魔方：萬能骰!', '#FFF3B0', true);
      }
      if (hasRelic('arcane_prism')) {
        const prismDie = state.playerDice.find(d => !d.frozen && d.element !== 'wild');
        if (prismDie) {
          prismDie.element = getDeckMostFrequentElement();
          flashRelic('arcane_prism');
        }
      }
      state.enemy.dice.forEach(d => { d.element = rollSingleElement(); });
    }
    state.targetingWildSource = null;
    state.playerHand.forEach(s => {
      if (s.domainActive && s.id === 'astral_domain') {
        const hasWildAlready = state.playerDice.some(d => !d.frozen && d.element === 'wild');
        if (!hasWildAlready && Math.random() < (s.upgraded ? 0.85 : 0.5)) {
          createCombatCtx('player', 0).convertToWild('player', 1, null);
          spawnFloat('playerFloat', '🌟 星界領域：萬能化!', '#FFF3B0', true);
        }
      }
    });
    if (hasRelic('lucky_clover') && !hasRelic('sixth_demon_die')) flashRelic('lucky_clover');

    // Boss Artifact: Berserk Hourglass (-2 HP at every turn start)
    if (hasRelic('berserk_hourglass')) {
      const hLoss = Math.min(state.player.hp, 2);
      state.player.hp = Math.max(0, state.player.hp - hLoss);
      flashRelic('berserk_hourglass');
      spawnFloat('playerFloat', `狂暴沙漏 -${hLoss} HP`, '#FF4D00');
      if (state.player.hp <= 0 && !tryTriggerPhoenixRevive()) {
        renderBattle();
        setTimeout(handleDefeat, 400);
        return;
      }
    }

    sfx.playDiceRoll();
    checkPairAmuletOnRoll();
    const frozenCount = state.playerDice.filter(d => d.frozen).length;
    setBanner(
      frozenCount > 0
        ? `第 ${state.turn} 回合：你有 ${frozenCount} 粒骰子被冰凍！點亮卡牌皆可打出，出牌不消耗骰子！`
        : `第 ${state.turn} 回合開始！所有滿足條件的卡牌皆已點亮，出牌「不會」消耗骰子！`
    );
    document.getElementById('enemyDiceState').textContent = '待機中';
    renderBattle();
    saveGameToStorage();
    const rolledUids = state.playerDice.filter(d => !d.frozen && !d.locked).map(d => d.uid);
    triggerPlayerDiceRollAnim(rolledUids);
  }

  function acquirePotion(potionId) {
    if (!Array.isArray(state.potions)) state.potions = [];
    if (state.potions.length >= getMaxPotionSlots()) return false;
    state.potions.push(potionId);
    renderHudAndRelics();
    saveGameToStorage();
    return true;
  }

  function usePotion(idx) {
    if (!Array.isArray(state.potions) || !state.potions[idx]) return;
    const pid = state.potions[idx];
    const p = POTION_DB.find(pt => pt.id === pid);
    if (!p) return;

    if (pid === 'explosive_potion') {
      if (state.phase !== 'player') {
        sfx.playNope();
        if (state.view === 'battle') setBanner('請於玩家回合內使用【💥爆裂煉金劑】！');
        else openInfoModal('爆裂煉金劑', '<p class="modal-sub">請於戰鬥中的自己回合點擊貓草藥水欄使用，對敵人造成 16 點無視護甲爆發傷並灼燒 1 張牌！</p>');
        return;
      }
      state.potions.splice(idx, 1);
      const ctx = createCombatCtx('player', state.cardsPlayedThisTurn);
      ctx.dealDamage('player', 'enemy', p.dmg || 16, 'pierce', ['fire']);
      if (state.enemy.hp > 0) ctx.applyBurnCards('enemy', 1);
      sfx.playAttack(true);
      setBanner('💥 已投擲【爆裂煉金劑】：造成 16 點無視護甲爆發傷並灼燒敵方 1 張牌！');
      renderBattle(); renderHudAndRelics();
      if (state.enemy.hp <= 0) handleCombatVictory();
      else saveGameToStorage();
      return;
    }

    if (pid === 'frost_bomb_potion') {
      if (state.phase !== 'player') {
        sfx.playNope();
        if (state.view === 'battle') setBanner('請於玩家回合內使用【❄️急凍凝膠瓶】！');
        else openInfoModal('急凍凝膠瓶', '<p class="modal-sub">請於戰鬥中的自己回合點擊貓草藥水欄使用，冰凍敵方 2 粒骰子並獲得 8 點護盾！</p>');
        return;
      }
      state.potions.splice(idx, 1);
      const ctx = createCombatCtx('player', state.cardsPlayedThisTurn);
      ctx.gainBlock('player', p.blockAmt || 8);
      ctx.applyFreeze('enemy', p.freezeCount || 2);
      sfx.playFreeze();
      setBanner('❄️ 已開啟【急凍凝膠瓶】：冰凍敵方 2 粒骰子並獲得 8 點護盾！');
      renderBattle(); renderHudAndRelics();
      if (state.enemy.hp <= 0) handleCombatVictory();
      else saveGameToStorage();
      return;
    }

    if (pid === 'heal_potion_m') {
      if (state.player.hp >= state.player.maxHp && !hasRelic('vampire_chalice')) {
        sfx.playNope();
        if (state.view === 'battle') setBanner('生命值已滿，暫無需使用回復藥水！');
        return;
      }
      state.potions.splice(idx, 1);
      const baseHeal = p.healAmt || 22;
      if (state.view === 'battle' && ['player', 'enemy'].includes(state.phase)) {
        createCombatCtx('player').heal('player', baseHeal);
        renderBattle();
      } else {
        const healAmt = hasRelic('vampire_chalice') ? Math.round(baseHeal * 1.35) : baseHeal;
        if (hasRelic('vampire_chalice')) flashRelic('vampire_chalice');
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + healAmt);
      }
      sfx.playUtility();
      renderHudAndRelics();
      if (state.view === 'shop') renderShop();
      saveGameToStorage();
      return;
    }

    if (pid === 'wild_stardust_potion') {
      if (state.phase !== 'player') {
        sfx.playNope();
        if (state.view === 'battle') setBanner('請於玩家回合內使用【🌟萬能星塵瓶】！');
        else openInfoModal('萬能星塵瓶', '<p class="modal-sub">請於戰鬥中的自己回合點擊貓草藥水欄使用，即可即時將 1 粒普通骰子轉化為【萬能骰】！</p>');
        return;
      }
      const candidates = state.playerDice.filter(d => !d.frozen && d.element !== 'wild');
      if (!candidates.length) {
        sfx.playNope();
        setBanner('場上目前無可轉化的普通未冰凍骰！');
        return;
      }
      const alreadySame = state.targetingWildSource && state.targetingWildSource.type === 'potion' && state.targetingWildSource.idx === idx;
      if (alreadySame || candidates.length === 1) {
        state.targetingWildSource = null;
        state.potions.splice(idx, 1);
        createCombatCtx('player').convertToWild('player', 1, candidates.length === 1 ? candidates[0].uid : null);
        setBanner('🌟 已飲用【萬能星塵瓶】：獲得 1 粒【✨萬能骰】（自動鎖定）！');
        renderBattle();
        renderHudAndRelics();
        saveGameToStorage();
      } else {
        state.targetingWildSource = { type: 'potion', idx };
        sfx.playLock(true);
        setBanner('🌟 請點擊欲轉化為萬能骰的普通骰（或再次點擊藥水圖示隨機轉化）！');
        renderBattle();
      }
    }
  }

  function toggleLockDie(uid) {
    if (state.phase !== 'player') return;
    const die = state.playerDice.find(d => d.uid === uid);
    if (!die || die.frozen) return;

    if (state.targetingWildSource) {
      if (die.element === 'wild') {
        sfx.playNope();
        setBanner('該粒骰子已經係【✨萬能骰】！請選擇其他普通骰。');
        return;
      }
      const src = state.targetingWildSource;
      state.targetingWildSource = null;
      if (src.type === 'skill') {
        const cls = CLASS_DB[state.classId];
        const sk = cls.skills[src.idx];
        const msg = sk.use(createCombatCtx('player', state.cardsPlayedThisTurn), uid);
        state.player.skillCds[src.idx] = sk.maxCd;
        setBanner(msg);
      } else if (src.type === 'potion' && state.potions[src.idx] === 'wild_stardust_potion') {
        state.potions.splice(src.idx, 1);
        createCombatCtx('player').convertToWild('player', 1, uid);
        setBanner('🌟 已使用【萬能星塵瓶】：指定骰子已轉化為【✨萬能骰】！');
      }
      renderBattle();
      renderHudAndRelics();
      if (state.enemy.hp <= 0) handleCombatVictory();
      else saveGameToStorage();
      return;
    }

    cancelDiceRollAnim(false);
    die.locked = !die.locked;
    sfx.playLock(die.locked);
    renderDice();
    saveGameToStorage();
  }

  function rerollPlayerDice() {
    if (state.phase !== 'player' || state.rerollsLeft <= 0) return;
    hideStatusInspectPopover();
    state.targetingWildSource = null;
    const targets = state.playerDice.filter(d => !d.frozen && !d.locked);
    if (!targets.length) {
      sfx.playNope();
      setBanner('所有可用骰子均已鎖定，請先解鎖部分骰子或出牌！');
      return;
    }
    state.rerollsLeft -= 1;
    targets.forEach(d => { d.element = rollSingleElement(); });
    sfx.playDiceRoll();
    checkPairAmuletOnRoll();

    // Greedy Gambler Passive: Gains 3 Armor per player reroll!
    if (state.enemy.passiveId === 'gambler_armor') {
      state.enemy.block += 3;
      spawnFloat('enemyFloat', '千王 +3 護甲', '#A0AEC0');
    }

    setBanner(`重擲了 ${targets.length} 粒骰子！剩餘 ${state.rerollsLeft} 次重擲`);
    renderBattle();
    saveGameToStorage();
    triggerPlayerDiceRollAnim(targets.map(d => d.uid));
  }

  function useClassSkill(idx) {
    if (state.phase !== 'player' || state.player.skillCds[idx] > 0) { sfx.playNope(); return; }
    const cls = CLASS_DB[state.classId];
    const sk = cls.skills[idx];
    if (sk.requiresFreePotionSlot && (state.potions || []).length >= getMaxPotionSlots()) {
      sfx.playNope();
      setBanner('貓草藥水欄已滿，無法發動【緊急萃取】（未進入冷卻）！');
      return;
    }
    if (sk.requiresSlotOne) {
      const slot1 = state.playerHand[0];
      if (!slot1 || CARD_DB[slot1.id].type === 'curse') {
        sfx.playNope();
        setBanner('1 號自動魔導槽目前無可觸發的有效卡牌（未進入冷卻）！');
        return;
      }
    }
    if (sk.targetsWildDie) {
      const candidates = state.playerDice.filter(d => !d.frozen && d.element !== 'wild');
      if (!candidates.length) {
        sfx.playNope();
        setBanner('場上目前沒有可轉化為萬能骰的普通未冰凍骰！');
        return;
      }
      const sameSkill = state.targetingWildSource && state.targetingWildSource.type === 'skill' && state.targetingWildSource.idx === idx;
      if (!sameSkill && candidates.length > 1) {
        state.targetingWildSource = { type: 'skill', idx };
        sfx.playLock(true);
        setBanner(`✨ 請點擊 1 粒普通骰子轉化為萬能骰（或再點擊【${sk.name}】隨機轉化）！`);
        renderBattle();
        return;
      }
      state.targetingWildSource = null;
      const msg = sk.use(createCombatCtx('player', state.cardsPlayedThisTurn), candidates.length === 1 ? candidates[0].uid : null);
      sk && (state.player.skillCds[idx] = sk.maxCd);
      setBanner(msg);
      renderBattle(); renderHudAndRelics();
      if (state.enemy.hp <= 0) handleCombatVictory();
      else saveGameToStorage();
      return;
    }
    state.targetingWildSource = null;
    const msg = sk.use(createCombatCtx('player', state.cardsPlayedThisTurn));
    state.player.skillCds[idx] = sk.maxCd;
    setBanner(msg);
    renderBattle(); renderHudAndRelics();
    if (state.enemy.hp <= 0) handleCombatVictory();
    else saveGameToStorage();
  }

  function applySingleEnchantmentEffect(eid, slot, ctx) {
    if (!eid || !ENCHANT_DB[eid] || state.player.hp <= 0) return;
    if (eid === 'lifesteal') {
      ctx.heal('player', 3);
      spawnFloat('playerFloat', '🩸 嗜血 +3 HP', '#FF4D6D');
    } else if (eid === 'fortify') {
      ctx.gainBlock('player', 4);
    } else if (eid === 'venom') {
      if (state.enemy.hp > 0) ctx.applyPoison('enemy', 2);
    } else if (eid === 'ember') {
      if (state.enemy.hp > 0) ctx.applyBurnCards('enemy', 1);
    } else if (eid === 'frost') {
      if (state.enemy.hp > 0 && Math.random() < 0.5) ctx.applyFreeze('enemy', 1);
    } else if (eid === 'energize') {
      if (!slot.enchantFirstUsed) {
        slot.enchantFirstUsed = true;
        ctx.grantReroll(1);
      }
    } else if (eid === 'treasure') {
      if (!slot.enchantFirstUsed) {
        slot.enchantFirstUsed = true;
        state.gold += 5;
        sfx.playCoin();
        spawnFloat('playerFloat', '🪙 聚財 +5金幣', '#FFB800', true);
      }
    }
  }

  function triggerCardEnchantment(slot, ctx) {
    if (!slot) return;
    if (slot.enchantment) applySingleEnchantmentEffect(slot.enchantment, slot, ctx);
    const def = CARD_DB[slot.id];
    if (def && def.extraEnchantment && def.extraEnchantment !== slot.enchantment) {
      applySingleEnchantmentEffect(def.extraEnchantment, slot, ctx);
    }
  }

  function playPlayerCard(handUid) {
    if (state.phase !== 'player') return;
    state.targetingWildSource = null;
    const slotIdx = state.playerHand.findIndex(c => c.uid === handUid);
    const slot = slotIdx >= 0 ? state.playerHand[slotIdx] : null;
    if (!slot || slot.used || slot.silenced || slot.overloaded || slot.domainActive) { sfx.playNope(); return; }
    const card = CARD_DB[slot.id];
    if (card.type === 'curse') {
      sfx.playNope();
      setBanner(`【${card.name}】為詛咒牌，無法點亮打出！請於營地或商店淨化移除。`);
      return;
    }
    const face = getCardFaceData(card, slot);
    const effCond = getEffectiveCardCondition(face.condition, slot.enchantment);
    const cardEl = document.querySelector(`[data-hand-uid="${handUid}"]`);
    if (!state.player.forceAllLitTurn && !isConditionMet(state.playerDice, effCond.condition)) {
      sfx.playNope();
      if (cardEl) { cardEl.classList.remove('nope-shake'); void cardEl.offsetWidth; cardEl.classList.add('nope-shake'); }
      setBanner(`骰子組合尚未滿足【${face.name}】（需要：${effCond.condition.label}）`);
      return;
    }

    const castElKey = (face.theme && face.theme !== 'neutral')
      ? face.theme
      : ((face.attackElements && face.attackElements[0]) || 'neutral');
    if (face.attackElements.length > 0 && cardEl) {
      spawnEnergyBolt(cardEl, document.getElementById('enemyCard'), ELEMENTS[castElKey]?.color || '#00F0FF');
      battleVfx.elementCast(castElKey, 'enemyCard');
    } else {
      battleVfx.elementCast(castElKey, 'playerCard');
    }

    let triggeredChord = false;
    if (state.classId === 'bard') {
      if (!state.player.bardChordBroken && slotIdx > (state.player.bardLastSlotIdx ?? -1)) {
        state.player.bardLastSlotIdx = slotIdx;
        state.player.bardChordCount = (state.player.bardChordCount || 0) + 1;
        if (state.player.bardChordCount >= 3) triggeredChord = true;
      } else {
        state.player.bardChordBroken = true;
      }
    }

    const cardsPlayedBefore = state.cardsPlayedThisTurn;
    const useEcho = !card.grantsEcho && state.player.echoNextCard;
    if (useEcho) state.player.echoNextCard = false;

    let justTransformed = false;
    if (card.type === 'domain') {
      slot.domainActive = true;
      slot.used = false;
    } else if (card.type === 'transform' && !slot.transformed) {
      slot.transformed = true;
      slot.used = false;
      justTransformed = true;
    } else {
      slot.used = true;
    }

    state.cardsPlayedThisTurn += 1;
    if (card.overload) {
      if (hasRelic('berserk_hourglass')) flashRelic('berserk_hourglass');
      else slot.overloadNext = true;
    }
    recordSeen('card', slot.id);

    if (slot.burning) {
      slot.burning = false;
      state.player.hp = Math.max(0, state.player.hp - 3);
      spawnFloat('playerFloat', '灼燒 -3 HP', '#FF4D00');
      triggerCardAnim('playerCard', 'hit-shake');
      if (state.player.hp <= 0) tryTriggerPhoenixRevive();
      if (state.enemy.passiveId === 'detonate_burn' && state.player.hp > 0) {
        state.player.hp = Math.max(0, state.player.hp - 3);
        spawnFloat('playerFloat', '🔥 引爆額外 -3 HP!', '#FF4D00', true);
        if (state.player.hp <= 0) tryTriggerPhoenixRevive();
      }
    }

    const ctx = createCombatCtx('player', cardsPlayedBefore, slot);
    if (state.player.hp > 0) {
      slot._swiftPlus4Left = effCond.isMinFloor ? 4 : 0;
      slot._bardChordDmgLeft = triggeredChord ? 3 : 0;
      slot._bardChordBlkLeft = triggeredChord ? 3 : 0;
      if (triggeredChord) spawnFloat('playerFloat', '🎵 順序和弦 +3!', '#B026FF');
      face.execute(ctx, slot.upgraded);
      slot._swiftPlus4Left = 0;
      slot._bardChordDmgLeft = 0;
      slot._bardChordBlkLeft = 0;
      triggerCardEnchantment(slot, ctx);
      if (useEcho && state.enemy.hp > 0 && state.player.hp > 0) {
        spawnFloat('playerFloat', '奧術回響 ×2!', '#FFF3B0');
        slot._swiftPlus4Left = effCond.isMinFloor ? 4 : 0;
        slot._bardChordDmgLeft = triggeredChord ? 3 : 0;
        slot._bardChordBlkLeft = triggeredChord ? 3 : 0;
        face.execute(ctx, slot.upgraded);
        slot._swiftPlus4Left = 0;
        slot._bardChordBlkLeft = 0;
        slot._bardChordDmgLeft = 0;
        triggerCardEnchantment(slot, ctx);
      }
      delete slot._swiftPlus4Left;
      delete slot._bardChordDmgLeft;
      delete slot._bardChordBlkLeft;
    }

    if (state.player.hp > 0 && state.classId === 'rogue') {
      grantRogueCombo(1);
    }
    if (state.player.hp > 0 && state.classId === 'potion_alchemist' && isCardElemental(face, effCond)) {
      state.player.alchemyElemCount = (state.player.alchemyElemCount || 0) + 1;
      if (state.player.alchemyElemCount >= 4) {
        state.player.alchemyElemCount -= 4;
        if ((state.potions || []).length < getMaxPotionSlots()) {
          const pid = COMBAT_POTION_IDS[Math.floor(Math.random() * COMBAT_POTION_IDS.length)];
          const pDef = POTION_DB.find(pt => pt.id === pid);
          acquirePotion(pid);
          sfx.playVictory();
          spawnFloat('playerFloat', `⚗️ 元素煉成：${pDef ? pDef.icon + pDef.name : '藥水'}!`, '#00FF9D', true);
        } else {
          spawnFloat('playerFloat', '⚗️ 貓草藥水欄已滿', '#94A3B8');
        }
      }
    }

    // Element Artifacts Hooks
    if (hasRelic('lava_core') && (face.theme === 'fire' || face.attackElements.includes('fire')) && state.enemy.hp > 0) {
      ctx.applyBurnCards('enemy', 1);
      flashRelic('lava_core');
    }
    if (hasRelic('permafrost_crystal') && (face.theme === 'ice' || face.attackElements.includes('ice'))) {
      ctx.gainBlock('player', 3);
      flashRelic('permafrost_crystal');
    }
    if (hasRelic('gale_boots') && state.cardsPlayedThisTurn >= 4 && !state.galeBootsTriggeredThisTurn) {
      state.galeBootsTriggeredThisTurn = true;
      ctx.gainBlock('player', 6);
      if (state.enemy.hp > 0) ctx.dealDamage('player', 'enemy', 6, '', ['wind']);
      flashRelic('gale_boots');
    }
    if (hasRelic('prismatic_prism') && !state.prismaticUsedThisTurn && state.player.hp > 0) {
      const trackEl = (face.theme && face.theme !== 'neutral')
        ? face.theme
        : (face.attackElements && face.attackElements[0] ? face.attackElements[0] : null);
      if (trackEl && !state.themesPlayedThisTurn.includes(trackEl)) {
        state.themesPlayedThisTurn.push(trackEl);
      }
      if (state.themesPlayedThisTurn.length >= 3) {
        state.prismaticUsedThisTurn = true;
        ctx.grantReroll(1);
        if (state.enemy.hp > 0) ctx.dealDamage('player', 'enemy', 8, '', ['fire', 'ice', 'wind', 'earth', 'light', 'dark']);
        flashRelic('prismatic_prism');
        spawnFloat('playerFloat', '五彩稜鏡 共鳴!', '#FFF3B0', true);
      }
    }

    if (justTransformed) {
      setBanner(`⇄ 【${card.name}】變身為背面【${card.back.name}】！滿足條件本回合可再打一次！`);
    } else if (card.type === 'domain') {
      setBanner(`🌌 【${card.name}】領域啟動！將持續整場戰鬥發光生效！`);
    } else {
      setBanner(`打出【${face.name}${slot.upgraded ? '+' : ''}】${useEcho ? '（回響發動 ×2！）' : ''}！（骰子保留，可續出其他牌）`);
    }
    renderBattle(); renderHudAndRelics();
    if (justTransformed) {
      const flippedEl = document.querySelector(`[data-hand-uid="${handUid}"]`);
      if (flippedEl) {
        flippedEl.classList.add('transform-flip');
        setTimeout(() => flippedEl.classList.remove('transform-flip'), 380);
      }
    }

    if (state.player.hp <= 0 && !tryTriggerPhoenixRevive()) { setTimeout(handleDefeat, 450); return; }
    if (state.enemy.hp <= 0) { handleCombatVictory(); return; }
    saveGameToStorage();
  }

  /* =========================================================
     11. ENEMY ANIMATED TURN & STATUS EFFECTS
     ========================================================= */
  function endPlayerTurn() {
    if (state.phase !== 'player') return;
    cancelDiceRollAnim(false);
    hideStatusInspectPopover();
    state.targetingWildSource = null;
    state.phase = 'enemy';
    state.totalTurns += 1;

    if (state.classId === 'forgemaster' && state.playerHand[0] && CARD_DB[state.playerHand[0].id].type !== 'curse') {
      fireMagitechSlot('魔導核心');
      if (state.enemy.hp <= 0) {
        renderBattle(); renderHudAndRelics();
        handleCombatVictory();
        return;
      }
    }

    if (state.enemy.hp > 0) {
      state.playerHand.forEach(s => {
        if (s.domainActive && s.id === 'inferno_domain' && state.enemy.hp > 0) {
          const dCtx = createCombatCtx('player', state.cardsPlayedThisTurn, s);
          const burns = dCtx.getBurningCount('enemy');
          if (burns > 0) {
            const perDmg = s.upgraded ? 8 : 5;
            dCtx.dealDamage('player', 'enemy', burns * perDmg, 'pierce', ['fire']);
            spawnFloat('enemyFloat', `🔥 烈焰領域 -${burns * perDmg}`, '#FF4D00', true);
          }
        }
      });
      if (state.enemy.hp <= 0) {
        renderBattle(); renderHudAndRelics();
        handleCombatVictory();
        return;
      }
    }

    if (state.classId === 'bard' && state.rerollsLeft > 0) {
      const unusedR = state.rerollsLeft;
      const armorGain = unusedR * 4;
      const dmgBuff = unusedR * 2;
      state.player.bardNextTurnDmgBonus = (state.player.bardNextTurnDmgBonus || 0) + dmgBuff;
      createCombatCtx('player').gainBlock('player', armorGain);
      spawnFloat('playerFloat', `🎵 餘音 +${armorGain}甲 / 下回全傷+${dmgBuff}`, '#FFF3B0', true);
    }

    for (const s of state.playerHand) {
      if (s.id === 'corrosive_whispers') {
        state.player.hp = Math.max(0, state.player.hp - 2);
        spawnFloat('playerFloat', '☠️ 腐蝕低語 -2 HP', '#F43F5E');
        triggerCardAnim('playerCard', 'hit-shake');
        if (state.player.hp <= 0 && !tryTriggerPhoenixRevive()) { renderBattle(); setTimeout(handleDefeat, 450); return; }
      }
    }

    state.playerHand.forEach(c => { c.burning = false; c.silenced = false; });

    // Player Poison tick at end of player turn
    if (state.player.poison > 0) {
      const p = state.player.poison;
      state.player.hp = Math.max(0, state.player.hp - p);
      state.player.poison = Math.max(0, p - 1);
      spawnFloat('playerFloat', `中毒 -${p}`, '#B026FF');
      if (state.player.hp <= 0 && !tryTriggerPhoenixRevive()) { renderBattle(); setTimeout(handleDefeat, 450); return; }
    }
    if (Array.isArray(state.player.timeBombs) && state.player.timeBombs.length > 0) {
      const remain = [];
      let bombDmg = 0;
      state.player.timeBombs.forEach(b => {
        if (b.turns - 1 <= 0) bombDmg += b.dmg;
        else remain.push({ turns: b.turns - 1, dmg: b.dmg });
      });
      state.player.timeBombs = remain;
      if (bombDmg > 0) {
        state.player.hp = Math.max(0, state.player.hp - bombDmg);
        spawnFloat('playerFloat', `💥 定時引爆 -${bombDmg}`, '#B026FF', true);
        if (state.player.hp <= 0 && !tryTriggerPhoenixRevive()) { renderBattle(); setTimeout(handleDefeat, 450); return; }
      }
    }
    if (state.player.vulnerable > 0) state.player.vulnerable -= 1;
    if (state.player.weak > 0) state.player.weak -= 1;

    renderBattle();
    runEnemyTurnSequence();
  }

  function canEverMeetCondition(unfrozenCount, condition) {
    switch (condition.type) {
      case 'needs': {
        const totalReq = Object.values(condition.needs).reduce((s, v) => s + v, 0);
        return unfrozenCount >= totalReq;
      }
      case 'pair': return unfrozenCount >= 2;
      case 'threediff':
      case 'three': return unfrozenCount >= 3;
      case 'four':
      case 'twopair':
      case 'fourdiff': return unfrozenCount >= 4;
      case 'fullhouse':
      case 'fivediff':
      case 'five': return unfrozenCount >= 5;
      default: return false;
    }
  }

  function chooseEnemySmartLocks(dice, hand) {
    const unfrozenIndices = [];
    dice.forEach((d, idx) => {
      d.locked = false;
      if (!d.frozen) unfrozenIndices.push(idx);
    });
    const availCards = hand.filter(c => !c.used && !c.silenced && !c.overloaded);
    const unlitCards = availCards.filter(c => !isConditionMet(dice, CARD_DB[c.id].condition));
    const n = unfrozenIndices.length;
    if (!n || !unlitCards.length) return [];

    const hasAchievableUnlit = unlitCards.some(c => canEverMeetCondition(n, CARD_DB[c.id].condition));
    if (!hasAchievableUnlit) return [];

    let bestMask = 0;
    let bestScore = -Infinity;

    for (let mask = 0; mask < (1 << n); mask++) {
      const keptCounts = { fire: 0, ice: 0, wind: 0, earth: 0, light: 0, dark: 0 };
      let lockedCount = 0;
      for (let b = 0; b < n; b++) {
        if (mask & (1 << b)) {
          keptCounts[dice[unfrozenIndices[b]].element] += 1;
          lockedCount += 1;
        }
      }
      const r = n - lockedCount;
      const vals = Object.values(keptCounts).filter(v => v > 0).sort((a, b) => b - a);
      const v1 = vals[0] || 0;
      const v2 = vals[1] || 0;
      const distinct = vals.length;
      const pairCount = vals.filter(v => v >= 2).length;

      let score = 0;
      for (let ci = 0; ci < availCards.length; ci++) {
        const cond = CARD_DB[availCards[ci].id].condition;
        let missing = 0;
        if (cond.type === 'needs') {
          Object.entries(cond.needs).forEach(([el, req]) => {
            missing += Math.max(0, req - (keptCounts[el] || 0));
          });
        } else if (cond.type === 'pair') {
          missing = Math.max(0, 2 - v1);
        } else if (cond.type === 'three') {
          missing = Math.max(0, 3 - v1);
        } else if (cond.type === 'four') {
          missing = Math.max(0, 4 - v1);
        } else if (cond.type === 'five') {
          missing = Math.max(0, 5 - v1);
        } else if (cond.type === 'twopair') {
          missing = v1 >= 4 ? 0 : Math.max(0, 2 - v1) + Math.max(0, 2 - v2);
        } else if (cond.type === 'fullhouse') {
          missing = Math.max(0, 3 - v1) + Math.max(0, 2 - v2);
        } else if (cond.type === 'threediff') {
          missing = Math.max(0, 3 - distinct);
        } else if (cond.type === 'fourdiff') {
          missing = Math.max(0, 4 - distinct);
        } else if (cond.type === 'fivediff') {
          missing = Math.max(0, 5 - distinct);
        }

        if (missing === 0) {
          score += 120;
        } else if (missing <= r) {
          if (cond.type === 'pair') {
            score += v1 === 1
              ? 58 * (1 + 0.14 * (r - 1))
              : 34 * (1 + 0.08 * Math.max(0, r - 2));
          } else {
            score += 92 * Math.pow(0.32, missing) * (1 + 0.14 * (r - missing));
          }
        }
      }

      if (r === 0) score -= 40;
      score -= lockedCount * 0.02;

      if (score > bestScore) {
        bestScore = score;
        bestMask = mask;
      }
    }

    const lockedElements = [];
    for (let b = 0; b < n; b++) {
      if (bestMask & (1 << b)) {
        const die = dice[unfrozenIndices[b]];
        die.locked = true;
        lockedElements.push(ELEMENTS[die.element].short);
      }
    }
    return lockedElements;
  }

  function runEnemyTurnSequence() {
    const enemy = state.enemy;
    const lockedReroll = !!enemy.noRerollNextTurn;
    const maxRerolls = lockedReroll ? 0 : (enemy.maxRerolls || 2);
    enemy.noRerollNextTurn = false;
    enemy.hasRolledOnce = true;
    hideEnemyCardTooltip();

    // Enemy Poison tick at start of enemy turn
    if (enemy.poison > 0) {
      const p = enemy.poison;
      const bagBonus = hasRelic('alchemist_bag') ? 2 : 0;
      const dmg = p + bagBonus;
      enemy.hp = Math.max(0, enemy.hp - dmg);
      enemy.poison = Math.max(0, p - 1);
      spawnFloat('enemyFloat', bagBonus ? `煉金劇毒 -${dmg}` : `中毒 -${p}`, '#B026FF');
      if (bagBonus) flashRelic('alchemist_bag');
      renderBattle();
      if (enemy.hp <= 0) { setTimeout(handleCombatVictory, waitMs(450)); return; }
      tryTriggerSlimeSplit();
    }

    // Enemy Void Time Bombs tick at start of enemy turn
    if (Array.isArray(enemy.timeBombs) && enemy.timeBombs.length > 0 && enemy.hp > 0) {
      const remainBombs = [];
      let explodeDmg = 0;
      enemy.timeBombs.forEach(b => {
        if (b.turns - 1 <= 0) explodeDmg += b.dmg;
        else remainBombs.push({ turns: b.turns - 1, dmg: b.dmg });
      });
      enemy.timeBombs = remainBombs;
      if (explodeDmg > 0) {
        enemy.hp = Math.max(0, enemy.hp - explodeDmg);
        state.totalDamageDealt += explodeDmg;
        spawnShockwave('enemyCard', '#B026FF');
        sfx.playCrit();
        triggerCardAnim('enemyCard', 'crit-shake');
        spawnFloat('enemyFloat', `💥 虛空引爆 -${explodeDmg}!`, '#B026FF', true);
        if (enemy.hp > 0) tryTriggerSlimeSplit();
        renderBattle();
        if (enemy.hp <= 0) { setTimeout(handleCombatVictory, waitMs(450)); return; }
      }
    }

    // Rock Golem passive: keep 50% Block instead of clearing to 0!
    enemy.block = enemy.passiveId === 'keep_half_block' ? Math.floor(enemy.block * 0.5) : 0;
    enemy.thorns = 0;
    enemy.comboBonus = 0;
    enemy.cardsPlayedThisTurn = 0;
    enemy.firstAtkBonusUsed = false;
    enemy.echoNextCard = false;
    enemy.forceAllLitTurn = false;
    if (enemy.mirrorTurns > 0) enemy.mirrorTurns -= 1;

    const eCtx = createCombatCtx('enemy', 0);
    // Turn-start Enemy Passives across Tiers 1-3 & Bosses
    if (enemy.passiveId === 'acid_coat') eCtx.gainBlock('enemy', 3);
    else if (enemy.passiveId === 'goblin_greed') {
      eCtx.gainBlock('enemy', 4);
      if (Math.random() < 0.5) eCtx.applyBurnCards('player', 1);
    } else if (enemy.passiveId === 'lich_frost') {
      eCtx.gainBlock('enemy', 5);
      if (state.turn % 2 === 0) eCtx.applyFreeze('player', 1);
    } else if (enemy.passiveId === 'auto_freeze_2' && state.turn % 2 === 0) {
      eCtx.applyFreeze('player', 1);
    } else if (enemy.passiveId === 'chill_aura' && state.turn % 3 === 0) {
      eCtx.applyFreeze('player', 1);
    } else if (enemy.passiveId === 'random_debuff') {
      const r = Math.random();
      if (r < 0.34) eCtx.applyPoison('player', 2);
      else if (r < 0.67) eCtx.applyWeak('player', 1);
      else eCtx.applyBurnCards('player', 1);
    } else if (enemy.passiveId === 'storm_surge') {
      eCtx.dealDamage('enemy', 'player', 3, '', ['light']);
      if (state.player.hp <= 0 && !tryTriggerPhoenixRevive()) { renderBattle(); setTimeout(handleDefeat, waitMs(450)); return; }
    } else if (enemy.passiveId === 'void_siphon' && state.turn % 2 === 1) {
      const stolenBlk = Math.min(state.player.block, 6);
      if (stolenBlk > 0) {
        state.player.block -= stolenBlk;
        eCtx.gainBlock('enemy', stolenBlk);
      }
      eCtx.applySilence('player', 1);
    } else if (enemy.passiveId === 'holy_armor') {
      cleanseOneEnemyDebuff(enemy);
      eCtx.gainBlock('enemy', 4);
    } else if (enemy.passiveId === 'furnace_overheat') {
      eCtx.applyBurnCards('player', 1);
    } else if (enemy.passiveId === 'absolute_frost_domain') {
      eCtx.applyFreeze('player', 1);
      const frozenCnt = state.playerDice.filter(d => d.frozen || d.frozenNext).length;
      if (frozenCnt > 0) eCtx.gainBlock('enemy', frozenCnt * 4);
    } else if (enemy.passiveId === 'chaotic_magic') {
      const r = Math.random();
      if (r < 0.34) eCtx.applyVulnerable('player', 1);
      else if (r < 0.67) eCtx.applyWeak('player', 1);
      else eCtx.applyPoison('player', 2);
    }

    enemy.hand.forEach(c => { c.used = false; c.playing = false; });
    enemy.dice.forEach(d => {
      d.frozen = !!(d.frozenNext || d.frozen);
      d.frozenNext = false;
      d.locked = false;
      d.rolling = false;
      if (!d.frozen) { d.element = rollSingleElement(); d.rolling = true; }
    });

    const frozenCount = enemy.dice.filter(d => d.frozen).length;
    const totalEnemyDice = enemy.dice.length;
    document.getElementById('enemyDiceState').textContent = lockedReroll
      ? '🚫 本回合禁止重擲'
      : (frozenCount > 0 ? `擲骰中 (${totalEnemyDice - frozenCount}/${totalEnemyDice} 粒可用)` : '敵方擲骰中...');
    setBanner(
      lockedReroll
        ? `🚫【命運劫持】生效！【${enemy.name}】本回合僅能擲骰 1 次，無法重擲！`
        : (frozenCount > 0
          ? `輪到【${enemy.name}】回合：${frozenCount} 粒骰子已被冰封，其餘 ${totalEnemyDice - frozenCount} 粒擲骰中...`
          : `輪到【${enemy.name}】回合：敵人正在擲元素骰...`)
    );
    sfx.playDiceRoll();
    renderBattle();

    setTimeout(() => {
      enemy.dice.forEach(d => { d.rolling = false; });
      renderEnemyPanel();

      const getAvailCards = () => enemy.hand.filter(c => !c.used && !c.silenced && !c.overloaded);
      const getLitCards = () => getAvailCards().filter(c => enemy.forceAllLitTurn || isConditionMet(enemy.dice, CARD_DB[c.id].condition));
      const allAvailLit = () => {
        const avail = getAvailCards();
        return avail.length > 0 && avail.every(c => enemy.forceAllLitTurn || isConditionMet(enemy.dice, CARD_DB[c.id].condition));
      };

      const performEnemyReroll = (rerollStep, onDone) => {
        const avail = getAvailCards();
        const unfrozenCount = enemy.dice.filter(d => !d.frozen).length;
        const anyAchievableUnlit = avail.some(c => !isConditionMet(enemy.dice, CARD_DB[c.id].condition) && canEverMeetCondition(unfrozenCount, CARD_DB[c.id].condition));

        if (rerollStep >= maxRerolls || allAvailLit() || !anyAchievableUnlit) {
          if (allAvailLit()) {
            document.getElementById('enemyDiceState').textContent = '全牌點亮！停止重擲';
          }
          onDone();
          return;
        }

        const lockedShorts = chooseEnemySmartLocks(enemy.dice, enemy.hand);
        const unlocked = enemy.dice.filter(d => !d.frozen && !d.locked);
        if (!unlocked.length) { onDone(); return; }

        document.getElementById('enemyDiceState').textContent = '怪物擲骰中...';
        setBanner(
          lockedShorts.length
            ? `【${enemy.name}】回合：怪物擲骰中...`
            : `【${enemy.name}】未發現可用關鍵骰，全數重擲 (${rerollStep + 1}/${maxRerolls})...`
        );
        if (lockedShorts.length) sfx.playLock(true);
        renderEnemyPanel();

        setTimeout(() => {
          document.getElementById('enemyDiceState').textContent = '怪物擲骰中...';
          unlocked.forEach(d => { d.element = rollSingleElement(); d.rolling = true; });
          sfx.playDiceRoll();
          renderEnemyPanel();

          setTimeout(() => {
            enemy.dice.forEach(d => { d.rolling = false; });
            renderEnemyPanel();
            setTimeout(() => performEnemyReroll(rerollStep + 1, onDone), waitMs(280));
          }, waitMs(400));
        }, waitMs(380));
      };

      setTimeout(() => {
        performEnemyReroll(0, () => {
          const playableCards = getLitCards();
          renderEnemyPanel();
          document.getElementById('enemyDiceState').textContent = playableCards.length ? `點亮 ${playableCards.length} 張牌` : '手氣欠佳 (0 張)';

          if (!playableCards.length) {
            setBanner('敵人手氣欠佳，無法出牌！', 'alert');
            spawnFloat('enemyFloat', '手氣欠佳!', '#A0AEC0');
            sfx.playNope();
            setTimeout(finishEnemyTurn, waitMs(820));
            return;
          }

          setBanner(`【${enemy.name}】點亮了 ${playableCards.length} 張牌，準備依序出牌！`);
          let idx = 0;
          function playNextEnemyCard() {
            if (idx >= playableCards.length || state.player.hp <= 0 || state.enemy.hp <= 0) {
              setTimeout(finishEnemyTurn, waitMs(480));
              return;
            }
            const slot = playableCards[idx++], card = CARD_DB[slot.id];
            slot.playing = true;
            renderEnemyPanel();

            setTimeout(() => {
              slot.playing = false;
              slot.used = true;
              if (card.overload) slot.overloadNext = true;

              const playedBefore = enemy.cardsPlayedThisTurn;
              const isStormThird = enemy.passiveId === 'storm_core' && playedBefore === 2;
              const useEcho = (!card.grantsEcho && enemy.echoNextCard) || isStormThird;
              if (!card.grantsEcho && enemy.echoNextCard) enemy.echoNextCard = false;
              enemy.cardsPlayedThisTurn += 1;

              if (slot.burning) {
                slot.burning = false;
                state.enemy.hp = Math.max(0, state.enemy.hp - 3);
                spawnFloat('enemyFloat', '灼燒反傷 -3 HP', '#FF4D00');
                triggerCardAnim('enemyCard', 'hit-shake');
                sfx.playAttack(false);
                if (state.enemy.hp > 0) tryTriggerSlimeSplit();
              }
              if (state.enemy.hp > 0) {
                if (card.attackElements.length > 0) {
                  spawnEnergyBolt(document.getElementById('enemyCard'), document.getElementById('playerCard'), ELEMENTS[card.theme]?.color || '#FF4D00');
                }
                const eCardCtx = createCombatCtx('enemy', playedBefore, slot);
                card.execute(eCardCtx, false);
                if (useEcho && state.player.hp > 0 && state.enemy.hp > 0) {
                  spawnFloat('enemyFloat', isStormThird ? '🌀 風暴核心 ×2!' : '敵方回響 ×2!', isStormThird ? '#00FF9D' : '#FFF3B0', true);
                  card.execute(eCardCtx, false);
                }
                if (enemy.passiveId === 'combo_blade') enemy.comboBonus += 1;
                setBanner(`【${enemy.name}】飛出結算【${card.name}】${useEcho ? (isStormThird ? '（風暴核心 ×2）' : '（回響 ×2）') : ''}！`);
              }

              renderBattle();
              renderHudAndRelics();
              if (state.player.hp <= 0 && !tryTriggerPhoenixRevive()) { setTimeout(handleDefeat, waitMs(500)); return; }
              if (state.enemy.hp <= 0) { setTimeout(handleCombatVictory, waitMs(450)); return; }
              setTimeout(playNextEnemyCard, waitMs(600));
            }, waitMs(260));
          }
          setTimeout(playNextEnemyCard, waitMs(340));
        });
      }, waitMs(320));
    }, waitMs(460));
  }

  function finishEnemyTurn() {
    if (state.player.hp <= 0 && !tryTriggerPhoenixRevive()) { handleDefeat(); return; }
    if (state.enemy.hp <= 0) { handleCombatVictory(); return; }

    // Turn-end Enemy Passives
    if (state.enemy.passiveId === 'regen_4') {
      const before = state.enemy.hp;
      state.enemy.hp = Math.min(state.enemy.maxHp, state.enemy.hp + 4);
      spawnFloat('enemyFloat', `庇護 +${state.enemy.hp - before} HP`, '#FFF3B0');
    } else if (state.enemy.passiveId === 'nimble_dodge') {
      createCombatCtx('enemy').gainBlock('enemy', 2);
    } else if (state.enemy.passiveId === 'spark_burn' && Math.random() < 0.45) {
      createCombatCtx('enemy').applyBurnCards('player', 1);
    } else if (state.enemy.passiveId === 'boss_inferno') {
      createCombatCtx('enemy').applyBurnCards('player', 1);
    } else if (state.enemy.passiveId === 'chaos_lord') {
      const c = createCombatCtx('enemy');
      c.gainBlock('enemy', 6);
      c.applyBurnCards('player', 1);
    } else if (state.enemy.passiveId === 'toxic_mucus') {
      createCombatCtx('enemy').applyPoison('player', 1);
    } else if (state.enemy.passiveId === 'photosynthesis') {
      const before = state.enemy.hp;
      state.enemy.hp = Math.min(state.enemy.maxHp, state.enemy.hp + 2);
      if (state.enemy.hp > before) spawnFloat('enemyFloat', `光合 +${state.enemy.hp - before} HP`, '#FFF3B0');
    } else if (state.enemy.passiveId === 'poison_leech') {
      const leech = Math.min(6, state.player.poison || 0);
      if (leech > 0) {
        const before = state.enemy.hp;
        state.enemy.hp = Math.min(state.enemy.maxHp, state.enemy.hp + leech);
        if (state.enemy.hp > before) spawnFloat('enemyFloat', `☣️ 吸毒 +${state.enemy.hp - before} HP`, '#00FF9D');
      }
    } else if (state.enemy.passiveId === 'withering_drain') {
      const drained = Math.min(state.player.hp, 4);
      if (drained > 0) {
        state.player.hp = Math.max(0, state.player.hp - drained);
        const before = state.enemy.hp;
        state.enemy.hp = Math.min(state.enemy.maxHp, state.enemy.hp + drained);
        spawnFloat('playerFloat', `💀 凋零汲取 -${drained}`, '#B026FF');
        if (state.enemy.hp > before) spawnFloat('enemyFloat', `汲取 +${state.enemy.hp - before} HP`, '#00FF9D');
        if (state.player.hp <= 0 && !tryTriggerPhoenixRevive()) { renderBattle(); handleDefeat(); return; }
      }
    } else if (state.enemy.passiveId === 'blazing_wings') {
      const before = state.enemy.hp;
      state.enemy.hp = Math.min(state.enemy.maxHp, state.enemy.hp + 6);
      state.enemy.seraphBonus = (state.enemy.seraphBonus || 0) + 1;
      spawnFloat('enemyFloat', `🕊️ 熾翼 +${state.enemy.hp - before}血 / 攻+1`, '#FFF3B0');
    } else if (state.enemy.passiveId === 'dragon_might_growth') {
      state.enemy.dragonBonus = (state.enemy.dragonBonus || 0) + 2;
      spawnFloat('enemyFloat', `🐉 龍威成長 攻+${state.enemy.dragonBonus}`, '#B026FF', true);
    }

    state.enemy.hand.forEach(c => {
      c.used = false;
      c.playing = false;
      c.silenceTurns = Math.max(0, (c.silenceTurns || 0) - 1);
      c.silenced = c.silenceTurns > 0;
      c.burning = false;
      c.overloaded = !!c.overloadNext;
      c.overloadNext = false;
    });
    state.enemy.dice.forEach(d => {
      d.locked = false;
      d.rolling = false;
      d.frozen = !!d.frozenNext;
    });
    if (state.enemy.vulnerable > 0) state.enemy.vulnerable -= 1;
    if (state.enemy.weak > 0) state.enemy.weak -= 1;
    state.turn += 1;
    beginPlayerTurn(false);
  }

  /* =========================================================
     12. VICTORY, ARTIFACT 3-CHOOSE-1, RESERVE PACK & 6-CARD REPLACE
     ========================================================= */
  function handleCombatVictory() {
    if (['reward', 'victory'].includes(state.phase)) return;
    sfx.playVictory();
    ambientFx.victoryGoldShower(!!(state.enemy && state.enemy.isBoss && state.act >= TOTAL_ACTS));
    state.nodesCleared = (state.nodesCleared || 0) + 1;
    if (state.enemy.isBoss) state.bossesCleared = (state.bossesCleared || 0) + 1;
    else if (state.enemy.isElite) state.elitesCleared = (state.elitesCleared || 0) + 1;
    // Meta-loop lifetime stats (achievements / collection)
    meta.battleWins = (meta.battleWins || 0) + 1;
    if (state.enemy.isBoss) meta.bossWins = (meta.bossWins || 0) + 1;
    else if (state.enemy.isElite) meta.eliteWins = (meta.eliteWins || 0) + 1;
    if (state.enemy.id && !(meta.defeatedMonsters || []).includes(state.enemy.id)) {
      meta.defeatedMonsters.push(state.enemy.id);
    }
    saveMeta(); syncShardBadges();

    if (hasRelic('vampire_fang')) {
      const healAmt = hasRelic('vampire_chalice') ? 11 : 8;
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + healAmt);
      flashRelic('vampire_fang');
      if (hasRelic('vampire_chalice')) flashRelic('vampire_chalice');
    }

    if (state.enemy.isBoss && state.act >= TOTAL_ACTS) {
      state.phase = 'victory';
      const shardInfo = grantRunShards(true);
      meta.wins += 1; saveMeta(); clearRunSave(); renderHudAndRelics();
      const cls = CLASS_DB[state.classId];
      const victoryBannerHtml = hasExtraAsset('bg-victory.jpg')
        ? `<div class="settlement-banner victory has-img"><img class="settlement-banner-img" src="assets/bg-victory.jpg" alt="凱旋通關"></div>`
        : `<div class="settlement-banner victory"><div class="settlement-banner-avatar">${getHeroSvg(state.classId, false)}</div><div><div class="settlement-banner-title">屋企王座 · 凱旋歸來！</div><div class="settlement-banner-sub">${cls.name} 徹底征服 3 大層並擊敗【${state.enemy.name}】</div></div></div>`;
      openInfoModal(
        `通關屋企地圖！擊敗${state.enemy.name}！`,
        `${victoryBannerHtml}
         <p class="modal-sub">你以 <strong>${cls.name}</strong> 成功征服全部 ${TOTAL_ACTS} 大層（21 步屋企地圖）！</p>
         <ul style="line-height:1.85; color:#E2E8F0; padding-left:20px;">
           <li>總戰鬥回合數：<strong>${state.totalTurns}</strong> 回合</li>
           <li>累計造成傷害：<strong>${state.totalDamageDealt}</strong> 點</li>
           <li>剩餘生命與金幣：<strong>${state.player.hp}/${state.player.maxHp} HP</strong> · <strong>${state.gold} 金幣</strong></li>
           <li>收集貓咪寶物：${state.relics.map(id => RELIC_DB[id].name).join('、') || '無'}</li>
         </ul>
         ${buildShardSettlementHtml(shardInfo, true)}
         <div style="display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap; margin-top:12px;">
           <button class="btn-chip" id="btnWinOpenAchievements" type="button">${extraOrEmoji('ui-btn-trophy.png', '🏆', 'ui-icon-img')} 貓貓成就<span class="achievement-claim-badge"></span></button>
           <button class="btn-chip btn-talent-open" id="btnWinOpenTalents" type="button">${extraOrEmoji('ui-btn-talent.png', '✨', 'ui-icon-img')} 前往貓咖啡天賦樹</button>
           <button class="btn-primary" id="btnPlayAgain" type="button">選擇職業再玩一局</button>
         </div>`,
        { locked: true }
      );
      syncShardBadges();
      document.getElementById('btnWinOpenAchievements').addEventListener('click', () => { openClassSelect(); openAchievementModal(); });
      document.getElementById('btnWinOpenTalents').addEventListener('click', () => { openClassSelect(); openTalentModal(); });
      document.getElementById('btnPlayAgain').addEventListener('click', openClassSelect);
      return;
    }

    state.phase = 'reward';
    const isActBoss = state.enemy.isBoss && state.act < TOTAL_ACTS;
    let goldEarned = isActBoss
      ? 58
      : (state.enemy.isElite ? (40 + Math.floor(Math.random() * 10)) : (22 + Math.floor(Math.random() * 8)));
    if (state.enemy.passiveId === 'mimic_greed') goldEarned += 35;
    if (hasRelic('greed_crown')) { goldEarned = Math.round(goldEarned * 2); flashRelic('greed_crown'); }
    if (hasRelic('cornucopia')) { goldEarned = Math.round(goldEarned * 1.4); flashRelic('cornucopia'); }
    state.gold += goldEarned;
    if (isActBoss) state.player.hp = Math.min(state.player.maxHp, state.player.hp + 20);
    sfx.playCoin();

    const ownedIds = state.deck.map(c => c.id);
    const choices = rollWeightedCards(state.act, 3, ownedIds);
    let droppedPotionId = null;
    if ((state.potions || []).length < getMaxPotionSlots()) {
      const dropChance = (state.enemy.isElite || isActBoss) ? 0.42 : 0.25;
      if (Math.random() < dropChance) {
        droppedPotionId = COMBAT_POTION_IDS[Math.floor(Math.random() * COMBAT_POTION_IDS.length)];
        acquirePotion(droppedPotionId);
      }
    }
    let droppedBallId = null;
    if (state.enemy.isElite && Math.random() < 0.38) {
      droppedBallId = unlockRandomSpecialBall();
    }
    state.pendingReward = { goldEarned, choices, droppedPotionId, droppedBallId, isElite: !!state.enemy.isElite, isActBoss, enemyName: state.enemy.name };

    if (isActBoss) {
      const bossPool = BOSS_RELIC_IDS.filter(id => !state.relics.includes(id));
      const fallbackNormal = NORMAL_RELIC_IDS.filter(id => !state.relics.includes(id));
      const pool = bossPool.length > 0 ? bossPool : fallbackNormal;
      if (pool.length > 0) {
        state.pendingArtifactChoices = bossPool.length >= 3 ? bossPool.slice(0, 3) : shuffle(pool).slice(0, Math.min(3, pool.length));
        renderHudAndRelics(); saveGameToStorage();
        openArtifactChoiceModal();
        return;
      }
    } else if (state.enemy.isElite) {
      const unowned = NORMAL_RELIC_IDS.filter(id => !state.relics.includes(id));
      if (unowned.length > 0) {
        state.pendingArtifactChoices = shuffle(unowned).slice(0, Math.min(3, unowned.length));
        renderHudAndRelics(); saveGameToStorage();
        openArtifactChoiceModal();
        return;
      }
    }

    renderHudAndRelics(); saveGameToStorage(); openRewardModalFromPending();
  }

  function openArtifactChoiceModal() {
    const choices = state.pendingArtifactChoices;
    if (!choices || !choices.length) { openRewardModalFromPending(); return; }
    const isBloodAltar = state.phase === 'event';
    const isBossModal = !isBloodAltar && choices.some(id => RELIC_DB[id] && RELIC_DB[id].isBossOnly);
    const titleEl = document.getElementById('artifactModalTitle');
    const subEl = document.getElementById('artifactModalSub');
    const n = choices.length;
    const pickLabel = n > 1 ? `${n} 選 1` : '秘寶入手';
    if (titleEl) {
      titleEl.innerHTML = isBloodAltar
        ? `${extraOrEmoji('icon-blood-orb.png', '', 'ui-icon-img modal-title-icon')} 猩紅祭壇秘寶 — 傳說貓咪寶物 ${pickLabel}`
        : (isBossModal
          ? `${extraOrEmoji('door-boss.png', '', 'ui-icon-img modal-title-icon')} 守關 Boss 秘寶 — 雙刃傳說貓咪寶物 ${pickLabel}`
          : `${extraOrEmoji('ui-btn-trophy.png', '', 'ui-icon-img modal-title-icon')} 精英秘寶 — 貓咪寶物 ${pickLabel}`);
    }
    if (subEl) {
      subEl.textContent = isBloodAltar
        ? `以鮮血換取遠古神力！從以下 ${n} 件傳說貓咪寶物中挑選 1 件納入收藏：`
        : (isBossModal
          ? `擊敗守關 Boss！以下 ${n} 件為 Boss 專屬高風險高回報「雙刃傳說貓咪寶物」，請挑選 1 件納入收藏：`
          : `擊敗強敵！從以下 ${n} 件貓咪寶物中挑選 1 件納入收藏：`);
    }
    const grid = document.getElementById('artifactChoiceGrid');
    grid.innerHTML = '';
    choices.forEach(rid => {
      const r = RELIC_DB[rid];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `artifact-choice-card rarity-${r.rarity}`;
      btn.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;width:100%;">
          <span class="artifact-icon-ring lg" style="color:${r.color};">${getArtifactSvg(r.id, r.color)}</span>
          <div>
            <div style="font-weight:900;font-size:1rem;color:#FFF;">${r.name}</div>
            <span class="rarity-tag ${r.rarity}">${r.rarityLabel}</span>
          </div>
        </div>
        <div style="font-size:0.84rem;color:#E2E8F0;line-height:1.48;">${safeDescHtml(r.desc)}</div>
      `;
      btn.addEventListener('click', () => {
        if (!state.relics.includes(rid)) state.relics.push(rid);
        recordSeen('relic', rid);
        state.pendingArtifactChoices = null;
        sfx.playUtility();
        document.getElementById('artifactModal').classList.remove('open');
        renderHudAndRelics();
        saveGameToStorage();
        if (state.phase === 'reward') openRewardModalFromPending();
        else if (state.phase === 'event') openEvent(true);
      });
      grid.appendChild(btn);
    });
    document.getElementById('artifactModal').classList.add('open');
  }

  function openRewardModalFromPending() {
    const r = state.pendingReward;
    if (!r) return;
    const hasEmptySlot = state.deck.length < 6;
    document.getElementById('rewardTitle').textContent = r.isActBoss
      ? 'Boss 勝利！挑選新卡獎勵'
      : (r.isElite ? '精英勝利！挑選新卡獎勵' : '戰鬥勝利！戰利品獎勵');
    document.getElementById('rewardSub').innerHTML = hasEmptySlot
      ? `擊敗【${r.enemyName}】，獲得 <strong>+${r.goldEarned} 金幣</strong>！你目前出戰牌陣為 <strong>${state.deck.length}/6</strong>，挑選任意 1 張新卡將<strong>自動裝備至空卡槽</strong>，或放棄換取 +${SHOP_SERVICES.cardRewardSkipGold} 金幣：`
      : `擊敗【${r.enemyName}】，獲得 <strong>+${r.goldEarned} 金幣</strong>！挑選 1 張新卡（將進入牌陣替換或存入備用卡包），或放棄換取 +${SHOP_SERVICES.cardRewardSkipGold} 金幣：`;
    const skipBtn = document.getElementById('btnSkipReward');
    if (skipBtn) skipBtn.textContent = `放棄新卡，換取 +${SHOP_SERVICES.cardRewardSkipGold} 金幣 ➔`;
    const relicArea = document.getElementById('rewardRelicArea');
    relicArea.innerHTML = '';
    const extraBanners = [];
    if (r.droppedPotionId) {
      const pDef = POTION_DB.find(pt => pt.id === r.droppedPotionId);
      if (pDef) {
        extraBanners.push(`<div class="service-title-row" style="padding:8px 12px;border-radius:10px;background:rgba(255,243,176,0.1);border:1px solid rgba(255,243,176,0.45);color:#FFF3B0;font-size:0.84rem;font-weight:700;margin-bottom:6px;">
          ${serviceIconHtml(`potion-${pDef.id}.png`, pDef.name)} <span>額外戰利品：獲得【${pDef.name}】（已放入頂部貓草藥水欄）！</span>
        </div>`);
      }
    }
    if (r.droppedBallId && PLINKO_BALLS[r.droppedBallId]) {
      const bDef = PLINKO_BALLS[r.droppedBallId];
      extraBanners.push(`<div class="service-title-row" style="padding:8px 12px;border-radius:10px;background:rgba(0,240,255,0.12);border:1px solid ${bDef.color};color:#BDF6FF;font-size:0.84rem;font-weight:800;margin-bottom:6px;">
        ${extraOrEmoji(`ball-${bDef.id}.png`, bDef.icon, 'ui-icon-img service-icon')} <span>解鎖特殊彈珠【${bDef.name}】！可於屋企地圖彈珠台自由切換使用！</span>
      </div>`);
    }
    relicArea.innerHTML = extraBanners.join('');

    const grid = document.getElementById('rewardGrid');
    grid.innerHTML = '';
    r.choices.forEach(cardId => {
      const card = CARD_DB[cardId];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-card playable';
      btn.dataset.theme = card.theme;
      btn.dataset.rarity = card.rarity || 'common';
      btn.innerHTML = renderCardInnerHtml(card, { upgraded: false });
      btn.addEventListener('click', () => {
        document.getElementById('rewardModal').classList.remove('open');
        if (state.deck.length < 6) {
          state.deck.push({ uid: state.nextUid++, id: cardId, upgraded: false, enchantment: null });
          recordSeen('card', cardId);
          sfx.playUtility();
          state.pendingReward = null;
          advanceToNextFloor();
        } else {
          openSixCardReplaceModal(cardId, 'reward');
        }
      });
      grid.appendChild(btn);
    });
    document.getElementById('rewardModal').classList.add('open');
  }

  function openSixCardReplaceModal(newCardId, context, onShopComplete = null) {
    state.pendingReplaceCardId = newCardId;
    state.replaceContext = context;
    const newCard = CARD_DB[newCardId];
    const replaceSub = document.getElementById('replaceSub');
    if (replaceSub) {
      replaceSub.innerHTML = context === 'shop'
        ? '你的出戰牌陣已滿 6 張！點擊下方舊卡之一進行替換（換落嚟嘅卡會入備用卡包），或將新卡<strong>直接存入備用卡包</strong>：'
        : `你的出戰牌陣已滿 6 張！點擊下方舊卡之一進行替換（換落嚟嘅卡會入備用卡包），或將新卡<strong>放入備用卡包並獲得 +${SHOP_SERVICES.replaceDepositGold} 金幣</strong>：`;
    }

    document.getElementById('replaceNewCardBox').innerHTML = `
      <div class="skill-card playable" data-theme="${newCard.theme}" data-rarity="${newCard.rarity || 'common'}" style="cursor:default; min-height:175px;">
        ${renderCardInnerHtml(newCard, { upgraded: false })}
      </div>`;

    const grid = document.getElementById('replaceDeckGrid');
    grid.innerHTML = '';
    state.deck.forEach((c, idx) => {
      const def = CARD_DB[c.id];
      const isCurse = def.type === 'curse';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-card ' + (isCurse ? 'curse-locked' : 'playable') + (c.upgraded ? ' upgraded' : '');
      btn.dataset.theme = def.theme;
      btn.dataset.rarity = def.rarity || 'common';
      btn.style.minHeight = '175px';
      btn.disabled = isCurse;
      btn.title = isCurse ? '🔒 詛咒卡不可隨意放回備用卡包，需於營地或商店淨化' : '';
      btn.innerHTML = renderCardInnerHtml(def, { upgraded: c.upgraded, enchantment: c.enchantment });
      if (!isCurse) {
        btn.addEventListener('click', () => {
          const oldCard = state.deck[idx];
          if (oldCard) state.reserveDeck.push(oldCard); // Replaced card goes to Reserve Pack!
          state.deck[idx] = { uid: state.nextUid++, id: newCardId, upgraded: false, enchantment: null };
          recordSeen('card', newCardId);
          sfx.playUtility();
          document.getElementById('replaceModal').classList.remove('open');
          state.pendingReplaceCardId = null;
          if (context === 'shop' && onShopComplete) onShopComplete(true);
          else { state.pendingReward = null; advanceToNextFloor(); }
        });
      }
      grid.appendChild(btn);
    });

    const cancelBtn = document.getElementById('btnCancelReplace');
    cancelBtn.textContent = context === 'shop' ? '直接存入備用卡包 ➔' : `放入備用卡包並獲得 +${SHOP_SERVICES.replaceDepositGold} 金幣 ➔`;
    cancelBtn.onclick = () => {
      state.reserveDeck.push({ uid: state.nextUid++, id: newCardId, upgraded: false, enchantment: null });
      recordSeen('card', newCardId);
      document.getElementById('replaceModal').classList.remove('open');
      state.pendingReplaceCardId = null;
      if (context === 'shop' && onShopComplete) {
        onShopComplete(true);
      } else {
        state.gold += SHOP_SERVICES.replaceDepositGold; state.pendingReward = null; sfx.playCoin(); advanceToNextFloor();
      }
    };
    document.getElementById('replaceModal').classList.add('open');
  }

  /* ---- 🎒 Reserve Card Pack Modal ---- */
  function openReserveModal() {
    if (state.phase === 'select') return;
    state.reserveSelectedActiveIdx = null;
    renderReserveModal();
    document.getElementById('reserveModal').classList.add('open');
  }

  function renderReserveModal() {
    const canSwap = !['player', 'enemy'].includes(state.phase);
    document.getElementById('reserveSub').textContent = canSwap
      ? '點選兩張「出戰牌陣」可調整左右順序（呼嚕歌頌喵／1 號魔導槽適用）；或點選「出戰牌陣」＋「備用卡包」互換（詛咒卡不可放回備用卡包）。'
      : '戰鬥進行中無法調整牌陣，僅供檢視；請於戰後或屋企地圖選路前替換。';
    const reserveActiveTitle = document.getElementById('reserveActiveTitle');
    if (reserveActiveTitle) reserveActiveTitle.innerHTML = `${extraOrEmoji('ui-btn-combat.png', '', 'ui-icon-img status-icon-img')} 目前出戰牌陣 (${state.deck.length}/6)`;

    const activeGrid = document.getElementById('reserveActiveGrid');
    activeGrid.innerHTML = '';
    state.deck.forEach((c, idx) => {
      const def = CARD_DB[c.id];
      const isCurse = def.type === 'curse';
      const isTurret = state.classId === 'forgemaster' && idx === 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-card' +
        (c.upgraded ? ' upgraded' : '') +
        (isTurret ? ' magitech-slot' : '') +
        (state.reserveSelectedActiveIdx === idx ? ' reserve-selected' : '');
      btn.dataset.theme = def.theme;
      btn.dataset.rarity = def.rarity || 'common';
      btn.style.minHeight = '165px';
      btn.disabled = !canSwap;
      btn.innerHTML = renderCardInnerHtml(def, { upgraded: c.upgraded, enchantment: c.enchantment, isMagitechSlot: isTurret });
      btn.addEventListener('click', () => {
        if (!canSwap) return;
        if (state.reserveSelectedActiveIdx !== null && state.reserveSelectedActiveIdx !== idx) {
          const aIdx = state.reserveSelectedActiveIdx;
          const tmp = state.deck[aIdx];
          state.deck[aIdx] = state.deck[idx];
          state.deck[idx] = tmp;
          state.reserveSelectedActiveIdx = null;
          sfx.playUtility();
          renderReserveModal();
          renderHudAndRelics();
          saveGameToStorage();
          return;
        }
        state.reserveSelectedActiveIdx = (state.reserveSelectedActiveIdx === idx) ? null : idx;
        sfx.playLock(true);
        renderReserveModal();
      });
      activeGrid.appendChild(btn);
    });

    const bagGrid = document.getElementById('reserveBagGrid');
    bagGrid.innerHTML = '';
    if (state.reserveDeck.length === 0) {
      bagGrid.innerHTML = `<div style="grid-column:1/-1; color:#9AA8C7; font-size:0.86rem; padding:10px;">目前備用卡包為空（當滿 6 張牌後獲得或替換下來的卡牌會自動存放在此處）。</div>`;
      return;
    }
    const selDeckCard = state.reserveSelectedActiveIdx !== null ? state.deck[state.reserveSelectedActiveIdx] : null;
    const selIsCurse = !!(selDeckCard && CARD_DB[selDeckCard.id] && CARD_DB[selDeckCard.id].type === 'curse');
    state.reserveDeck.forEach((c, rIdx) => {
      const def = CARD_DB[c.id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-card' + (c.upgraded ? ' upgraded' : '') + (state.reserveSelectedActiveIdx !== null && !selIsCurse ? ' playable' : '');
      btn.dataset.theme = def.theme;
      btn.dataset.rarity = def.rarity || 'common';
      btn.style.minHeight = '165px';
      btn.disabled = !canSwap || selIsCurse;
      btn.innerHTML = renderCardInnerHtml(def, { upgraded: c.upgraded, enchantment: c.enchantment });
      btn.addEventListener('click', () => {
        if (!canSwap) return;
        if (state.reserveSelectedActiveIdx === null) { sfx.playNope(); return; }
        const aIdx = state.reserveSelectedActiveIdx;
        if (CARD_DB[state.deck[aIdx].id].type === 'curse') {
          sfx.playNope();
          return;
        }
        const temp = state.deck[aIdx];
        state.deck[aIdx] = state.reserveDeck[rIdx];
        state.reserveDeck[rIdx] = temp;
        state.reserveSelectedActiveIdx = null;
        sfx.playUtility();
        renderReserveModal();
        renderHudAndRelics();
        saveGameToStorage();
      });
      bagGrid.appendChild(btn);
    });
  }

  /* ---- ❗ Blue Encounter: Casino Duel / Card Fusion Forge / Scarlet Blood Altar / Enchant Altar ---- */
  const ELEMENT_POKER_ORDER = { fire: 6, light: 5, ice: 4, dark: 3, wind: 2, earth: 1 };

  function evalCasinoThreeDice(diceEls) {
    const counts = {};
    diceEls.forEach(el => { counts[el] = (counts[el] || 0) + 1; });
    const entries = Object.entries(counts).sort((a, b) => (b[1] - a[1]) || (ELEMENT_POKER_ORDER[b[0]] - ELEMENT_POKER_ORDER[a[0]]));
    if (entries[0][1] === 3) {
      const el = entries[0][0];
      return { rank: 3, label: `三條 · ${ELEMENTS[el].name}`, tieScore: ELEMENT_POKER_ORDER[el] * 100 };
    }
    if (entries[0][1] === 2) {
      const pEl = entries[0][0], kEl = entries[1][0];
      return { rank: 2, label: `一對 · ${ELEMENTS[pEl].name}`, tieScore: ELEMENT_POKER_ORDER[pEl] * 20 + ELEMENT_POKER_ORDER[kEl] };
    }
    const sorted = entries.map(([el]) => ELEMENT_POKER_ORDER[el]).sort((a, b) => b - a);
    return { rank: 1, label: '雜色散牌', tieScore: sorted[0] * 100 + sorted[1] * 10 + sorted[2] };
  }

  function getConditionThresholdRank(cond) {
    if (!cond) return 99;
    switch (cond.type) {
      case 'needs': return Object.values(cond.needs || {}).reduce((s, v) => s + v, 0) * 2 - 1;
      case 'pair': return 2;
      case 'threediff': return 4;
      case 'twopair': return 5;
      case 'three': return 6;
      case 'four': return 8;
      case 'fourdiff': return 9;
      case 'fullhouse': return 10;
      case 'five': return 12;
      default: return 8;
    }
  }

  function fuseCardNames(a, b) {
    const cleanA = (a || '奧術').replace(/[·✦]/g, '').slice(0, 2);
    const cleanB = (b || '融合').replace(/[·✦]/g, '');
    const tailB = cleanB.slice(Math.max(0, cleanB.length - 2));
    return `${cleanA}${tailB}✦`;
  }

  function syncEventLeaveBtn() {
    const leaveBtn = document.getElementById('btnEventLeave');
    if (!leaveBtn) return;
    if (state.eventRolling) {
      leaveBtn.disabled = true;
      leaveBtn.className = 'btn-chip';
      leaveBtn.textContent = '擲骰結算中…';
    } else if (state.eventRolled) {
      leaveBtn.disabled = false;
      leaveBtn.className = 'btn-primary';
      leaveBtn.textContent = '繼續前進（前往下一關）›';
    } else if (state.eventType === 'blood_altar') {
      leaveBtn.disabled = true;
      leaveBtn.className = 'btn-chip';
      leaveBtn.textContent = '請先從上方 3 項祭壇抉擇擇一';
    } else {
      leaveBtn.disabled = false;
      leaveBtn.className = 'btn-chip';
      leaveBtn.textContent = '略過此奇遇（直接離開）';
    }
  }

  function renderCasinoEvent() {
    syncEventLeaveBtn();
    const area = document.getElementById('eventInteractiveArea');
    const st = state.eventSubState || {};
    const pEls = st.playerDice || null;
    const gEls = st.goblinDice || null;
    const renderDiceBoxes = (els, rolling) => els
      ? els.map(el => `<div class="casino-die${rolling ? ' rolling' : ''}" title="${ELEMENTS[el].name}">${getElementSvg(el, '')}</div>`).join('')
      : `<div class="casino-die">?</div><div class="casino-die">?</div><div class="casino-die">?</div>`;

    const betDisabled20 = state.eventRolled || state.gold < 20;
    const betDisabled50 = state.eventRolled || state.gold < 50;
    area.innerHTML = `
      <div class="casino-panel">
        <div style="font-size:0.8rem;color:#CBD5F5;text-align:center;line-height:1.45;">
          比牌規則：<strong style="color:#FFF3B0;">三條 ＞ 一對 ＞ 雜色</strong>（同級比元素序 ${getElementSvg('fire','inline-el-icon')}&gt;${getElementSvg('light','inline-el-icon')}&gt;${getElementSvg('ice','inline-el-icon')}&gt;${getElementSvg('dark','inline-el-icon')}&gt;${getElementSvg('wind','inline-el-icon')}&gt;${getElementSvg('earth','inline-el-icon')}，完全相等退還注碼）<br>
          贏出獲 <strong style="color:#00FF9D;">2× 金幣</strong>（押 50 勝出額外 30% 送隨機貓咪寶物）！
        </div>
        <div class="casino-dice-arena">
          <div class="casino-side">
            <strong style="color:#00FF9D;font-size:0.85rem;">你的 3 粒元素骰</strong>
            <div class="casino-dice-row" id="casinoPlayerDice">${renderDiceBoxes(pEls, false)}</div>
            <span class="casino-rank-pill">${st.playerRankLabel || '待機押注'}</span>
          </div>
          <div class="casino-side">
            <strong style="color:#FF4D00;font-size:0.85rem;">紙箱怪莊家 3 粒骰</strong>
            <div class="casino-dice-row" id="casinoGoblinDice">${renderDiceBoxes(gEls, false)}</div>
            <span class="casino-rank-pill">${st.goblinRankLabel || '等待開局'}</span>
          </div>
        </div>
        ${(!state.eventRolled && state.gold < 20) ? `<div class="casino-hint">金幣不足（現有 ${state.gold}，最少押注 20）——可以撳下方「略過此奇遇」繼續前進，唔會扣錢。</div>` : ''}
        ${(!state.eventRolled && state.gold >= 20 && state.gold < 50) ? `<div class="casino-hint">金幣 ${state.gold}：可以押 20；押 50 需要 50 金幣。</div>` : ''}
        <div class="casino-bet-row">
          <button type="button" class="btn-gold casino-bet-btn" id="btnCasinoBet20" ${betDisabled20 ? 'disabled' : ''}>${serviceIconHtml('icon-casino-dice.png')} 擲骰比大小・押注 20 金幣</button>
          <button type="button" class="btn-primary casino-bet-btn" id="btnCasinoBet50" ${betDisabled50 ? 'disabled' : ''}>${serviceIconHtml('icon-gold-pouch.png')} 擲骰比大小・押注 50 金幣 (30%貓咪寶物)</button>
        </div>
      </div>`;

    const playBet = (bet) => {
      if (state.eventRolled || state.eventRolling || state.gold < bet) { sfx.playNope(); return; }
      state.eventRolled = true;
      state.eventRolling = true;
      state.gold -= bet;
      sfx.playDiceRoll();
      const pDice = [rollSingleElement(), rollSingleElement(), rollSingleElement()];
      const gDice = [rollSingleElement(), rollSingleElement(), rollSingleElement()];
      const pEval = evalCasinoThreeDice(pDice);
      const gEval = evalCasinoThreeDice(gDice);
      state.eventSubState = {
        bet, playerDice: pDice, goblinDice: gDice,
        playerRankLabel: pEval.label, goblinRankLabel: gEval.label
      };
      renderCasinoEvent();
      document.querySelectorAll('.casino-die').forEach(d => d.classList.add('rolling'));
      setTimeout(() => {
        document.querySelectorAll('.casino-die').forEach(d => d.classList.remove('rolling'));
        let msg = '';
        if (pEval.rank > gEval.rank || (pEval.rank === gEval.rank && pEval.tieScore > gEval.tieScore)) {
          state.gold += bet * 2;
          sfx.playVictory();
          msg = `大獲全勝！你贏得 +${bet * 2} 金幣（淨賺 +${bet} 金幣）`;
          if (bet >= 50 && Math.random() < 0.30) {
            const unowned = NORMAL_RELIC_IDS.filter(id => !state.relics.includes(id));
            if (unowned.length > 0) {
              const rPick = unowned[Math.floor(Math.random() * unowned.length)];
              state.relics.push(rPick);
              recordSeen('relic', rPick);
              msg += `，並爆賞${RELIC_DB[rPick].rarityLabel}貓咪寶物【${RELIC_DB[rPick].name}】！`;
            } else {
              const bUnlock = unlockRandomSpecialBall();
              if (bUnlock) msg += `，並解鎖特殊彈珠【${PLINKO_BALLS[bUnlock].name}】！`;
            }
          }
        } else if (pEval.rank === gEval.rank && pEval.tieScore === gEval.tieScore) {
          state.gold += bet;
          sfx.playCoin();
          msg = `平手和局！雙雙開出「${pEval.label}」，原數退回 ${bet} 金幣！`;
        } else {
          sfx.playNope();
          msg = `紙箱怪莊家勝出（「${gEval.label}」壓過「${pEval.label}」），損失 ${bet} 金幣。`;
        }
        state.eventRolling = false;
        document.getElementById('eventResultBanner').textContent = msg;
        syncEventLeaveBtn();
        renderHudAndRelics();
        saveGameToStorage();
      }, 420);
    };

    const b20 = document.getElementById('btnCasinoBet20');
    const b50 = document.getElementById('btnCasinoBet50');
    if (b20) b20.addEventListener('click', () => playBet(20));
    if (b50) b50.addEventListener('click', () => playBet(50));
  }

  function renderFusionEvent() {
    syncEventLeaveBtn();
    const area = document.getElementById('eventInteractiveArea');
    const st = state.eventSubState || {};
    if (state.eventRolled && st.fusedCardId && CARD_DB[st.fusedCardId]) {
      const fDef = CARD_DB[st.fusedCardId];
      const fSlot = [...state.deck, ...state.reserveDeck].find(c => c.id === st.fusedCardId);
      area.innerHTML = `
        <div class="fusion-panel" style="align-items:center;">
          <div class="service-title-row" style="color:#00FF9D;font-size:0.95rem;">${extraOrEmoji('icon-forge-anvil.png', '', 'ui-icon-img status-icon-img')} 奧術融合成功！全新混種卡牌誕生：</div>
          <div style="max-width:250px;width:100%;">
            <div class="skill-card preview-card-static" data-theme="${fDef.theme}" data-rarity="${fDef.rarity}" style="cursor:default;min-height:175px;">
              ${renderCardInnerHtml(fDef, { upgraded: fSlot ? fSlot.upgraded : false, enchantment: fSlot ? fSlot.enchantment : null })}
            </div>
          </div>
        </div>`;
      return;
    }

    const candidates = [
      ...state.deck.map((c, idx) => ({ key: `d_${idx}`, zone: 'deck', idx, card: c, def: CARD_DB[c.id] })),
      ...state.reserveDeck.map((c, idx) => ({ key: `r_${idx}`, zone: 'reserve', idx, card: c, def: CARD_DB[c.id] }))
    ].filter(x => x.def && x.def.type !== 'curse');

    const pickA = candidates.find(x => x.key === st.pickKeyA) || null;
    const pickB = candidates.find(x => x.key === st.pickKeyB) || null;

    let previewCondTxt = '選取 2 張素材卡後顯示';
    if (pickA && pickB) {
      const cA = getCardFaceData(pickA.def, null).condition;
      const cB = getCardFaceData(pickB.def, null).condition;
      const lowerCond = getConditionThresholdRank(cA) <= getConditionThresholdRank(cB) ? cA : cB;
      previewCondTxt = `融合名【${fuseCardNames(pickA.def.name, pickB.def.name)}】｜門檻：${lowerCond.label}｜數值 85%×合併雙效`;
    }

    area.innerHTML = `
      <div class="fusion-panel">
        <div class="fusion-slots-bar">
          <div class="fusion-slot-pill ${pickA ? 'filled' : ''}">
            <span>${pickA ? pickA.def.name : '素材卡 A'}</span>
            <span style="font-size:0.65rem;color:#9AA8C7;">${pickA ? pickA.def.condition.label : '點擊下方卡片選擇'}</span>
          </div>
          <span style="font-weight:900;color:#00F0FF;font-size:1.1rem;">＋</span>
          <div class="fusion-slot-pill ${pickB ? 'filled' : ''}">
            <span>${pickB ? pickB.def.name : '素材卡 B'}</span>
            <span style="font-size:0.65rem;color:#9AA8C7;">${pickB ? pickB.def.condition.label : '點擊下方卡片選擇'}</span>
          </div>
        </div>
        <div style="font-size:0.76rem;color:#FFF3B0;text-align:center;font-weight:700;">${previewCondTxt}</div>
        <div class="fusion-pick-grid" id="fusionPickGrid"></div>
        <div style="display:flex;justify-content:center;">
          <button type="button" class="btn-gold" id="btnConfirmFusion" ${(pickA && pickB) ? '' : 'disabled'}>${extraOrEmoji('icon-forge-anvil.png', '', 'ui-icon-img status-icon-img')} 確認融合成 1 張混種新卡（消耗 2 張素材）</button>
        </div>
      </div>`;

    const grid = document.getElementById('fusionPickGrid');
    candidates.forEach(item => {
      const isSelected = (item.key === st.pickKeyA) || (item.key === st.pickKeyB);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-card' + (isSelected ? ' reserve-selected playable' : '') + (item.card.upgraded ? ' upgraded' : '');
      btn.dataset.theme = item.def.theme;
      btn.dataset.rarity = item.def.rarity || 'common';
      btn.innerHTML = renderCardInnerHtml(item.def, { upgraded: item.card.upgraded, enchantment: item.card.enchantment });
      btn.addEventListener('click', () => {
        if (item.key === st.pickKeyA) st.pickKeyA = st.pickKeyB || null, st.pickKeyB = null;
        else if (item.key === st.pickKeyB) st.pickKeyB = null;
        else if (!st.pickKeyA) st.pickKeyA = item.key;
        else st.pickKeyB = item.key;
        state.eventSubState = st;
        sfx.playLock(true);
        renderFusionEvent();
      });
      grid.appendChild(btn);
    });

    const fuseBtn = document.getElementById('btnConfirmFusion');
    if (fuseBtn) {
      fuseBtn.addEventListener('click', () => {
        if (!pickA || !pickB || state.eventRolled) return;
        const defA = pickA.def, defB = pickB.def;
        const cA = getCardFaceData(defA, null).condition;
        const cB = getCardFaceData(defB, null).condition;
        const lowerCond = getConditionThresholdRank(cA) <= getConditionThresholdRank(cB) ? cA : cB;
        const rarityRank = { common: 1, rare: 2, epic: 3, legendary: 4 };
        const higherRarity = (rarityRank[defA.rarity] || 1) >= (rarityRank[defB.rarity] || 1) ? defA.rarity : defB.rarity;
        const enchA = pickA.card.enchantment || null;
        const enchB = pickB.card.enchantment || null;
        const extraEnch = (enchA && enchB && enchA !== enchB) ? enchB : (defA.extraEnchantment || defB.extraEnchantment || null);
        const fusedId = `fused_${state.nextUid++}`;
        const recipe = {
          id: fusedId,
          name: fuseCardNames(defA.name, defB.name),
          rarity: higherRarity === 'common' ? 'rare' : higherRarity,
          theme: defA.theme !== 'neutral' ? defA.theme : defB.theme,
          tag: '融合',
          attackElements: Array.from(new Set([...(defA.attackElements || []), ...(defB.attackElements || [])])),
          overload: !!(defA.overload && defB.overload),
          grantsEcho: !!(defA.grantsEcho || defB.grantsEcho),
          shopPrice: Math.min(78, Math.round(((defA.shopPrice || 30) + (defB.shopPrice || 30)) * 0.7)),
          condition: lowerCond,
          scaleFactor: 0.85,
          extraEnchantment: extraEnch,
          sourceIdA: defA.id,
          sourceIdB: defB.id
        };
        if (!state.customCards || typeof state.customCards !== 'object') state.customCards = {};
        state.customCards[fusedId] = recipe;
        CARD_DB[fusedId] = hydrateCustomCardRecipe(recipe);

        const newCardObj = {
          uid: state.nextUid++,
          id: fusedId,
          upgraded: !!(pickA.card.upgraded || pickB.card.upgraded),
          enchantment: enchA || enchB
        };

        // Remove BOTH materials in descending index order per container safely
        const remDeck = [pickA, pickB].filter(x => x.zone === 'deck').sort((x, y) => y.idx - x.idx);
        const remRes = [pickA, pickB].filter(x => x.zone === 'reserve').sort((x, y) => y.idx - x.idx);
        const insertDeckIdx = remDeck.length ? Math.min(...remDeck.map(x => x.idx)) : -1;
        remDeck.forEach(x => state.deck.splice(x.idx, 1));
        remRes.forEach(x => state.reserveDeck.splice(x.idx, 1));
        if (insertDeckIdx >= 0) {
          state.deck.splice(Math.min(insertDeckIdx, state.deck.length), 0, newCardObj);
        } else if (state.deck.length < 6) {
          state.deck.push(newCardObj);
        } else {
          state.reserveDeck.push(newCardObj);
        }

        state.eventRolled = true;
        state.eventSubState = { fusedCardId: fusedId };
        sfx.playVictory();
        document.getElementById('eventResultBanner').textContent = `成功熔鑄出混種卡【${recipe.name}】（數值 85% 合併雙效＋較低門檻 ${lowerCond.label}）！`;
        renderFusionEvent();
        renderHudAndRelics();
        saveGameToStorage();
      });
    }
  }

  function renderBloodAltarEvent() {
    syncEventLeaveBtn();
    const area = document.getElementById('eventInteractiveArea');
    const st = state.eventSubState || {};
    const canSacrificeHp = !state.eventRolled && state.player.maxHp > 13;
    const canTakeCurse = !state.eventRolled && (state.deck.some(c => CARD_DB[c.id] && CARD_DB[c.id].type !== 'curse') || state.deck.length < 6);
    const doneLeaveHeal = !state.eventRolled;
    const legPoolCount = NORMAL_RELIC_IDS.filter(id => RELIC_DB[id].rarity === 'legendary' && !state.relics.includes(id)).length;
    const fallbackCount = NORMAL_RELIC_IDS.filter(id => !state.relics.includes(id)).length;
    const altarChoiceCount = Math.min(3, legPoolCount >= 1 ? legPoolCount : fallbackCount);
    const altarChoiceText = altarChoiceCount > 1
      ? `開啟 <strong>傳說貓咪寶物 ${altarChoiceCount} 選 1</strong>！`
      : (altarChoiceCount === 1 ? '獲得 <strong>1 件傳說貓咪寶物</strong>！' : '寶物已集齊，改贈 <strong>+80 金幣</strong>！');

    if (state.eventRolled && st.gainedCardId && CARD_DB[st.gainedCardId]) {
      const cardDef = CARD_DB[st.gainedCardId];
      area.innerHTML = `
        <div class="casino-panel" style="align-items:center;">
          <div class="service-title-row" style="color:#FDA4AF;font-size:0.9rem;">${extraOrEmoji('icon-blood-orb.png', '', 'ui-icon-img status-icon-img')} 血契交換獎賞：獲得【${cardDef.name}】${st.cardLocationText || ''}</div>
          <div style="max-width:240px;width:100%;">
            <div class="skill-card preview-card-static" data-theme="${cardDef.theme}" data-rarity="${cardDef.rarity}" style="cursor:default;min-height:170px;">
              ${renderCardInnerHtml(cardDef, { upgraded: false })}
            </div>
          </div>
        </div>`;
      return;
    }

    const lowHpWarn = (state.player.hp <= 45 || state.player.maxHp <= 58)
      ? `<div class="scarlet-warn-pill">注意：血量／上限偏低，獻祭後打精英或 Boss 會非常危險</div>`
      : '';

    area.innerHTML = `
      <div class="scarlet-altar-grid">
        <button type="button" class="scarlet-opt-card" id="btnBloodOptRelic" ${canSacrificeHp ? '' : 'disabled'}>
          <strong class="service-title-row" style="color:#FDA4AF;font-size:0.94rem;">${serviceIconHtml('icon-blood-orb.png')} 血肉獻祭</strong>
          <div style="font-size:0.78rem;color:#E2E8F0;line-height:1.45;">永久獻祭 <strong>12 點最大生命</strong>（當前 ${state.player.maxHp}），${altarChoiceText}</div>
          ${lowHpWarn}
        </button>
        <button type="button" class="scarlet-opt-card" id="btnBloodOptCurse" ${canTakeCurse ? '' : 'disabled'}>
          <strong class="service-title-row" style="color:#E9D5FF;font-size:0.94rem;">${serviceIconHtml('icon-demon-pact.png')} 惡魔交易</strong>
          <div style="font-size:0.78rem;color:#E2E8F0;line-height:1.45;">強制塞入 <strong>1 張隨機詛咒卡</strong>至出戰槽，立即獲 <strong>+100 金幣＋1 張史詩／傳說卡</strong>！</div>
        </button>
        <button type="button" class="scarlet-opt-card safe-opt" id="btnBloodOptLeave" ${doneLeaveHeal ? '' : 'disabled'}>
          <strong class="service-title-row" style="color:#00FF9D;font-size:0.94rem;">${serviceIconHtml('icon-heal-bandage.png')} 謹慎撤離</strong>
          <div style="font-size:0.78rem;color:#E2E8F0;line-height:1.45;">拒絕暗紅誘惑謹慎離開，立即回復 <strong>6 點生命值</strong>。</div>
        </button>
      </div>`;

    const opt1 = document.getElementById('btnBloodOptRelic');
    if (opt1) {
      opt1.addEventListener('click', () => {
        if (!canSacrificeHp) return;
        state.eventRolled = true;
        state.player.maxHp = Math.max(1, state.player.maxHp - 12);
        state.player.hp = Math.min(state.player.maxHp, state.player.hp);
        const legPool = NORMAL_RELIC_IDS.filter(id => RELIC_DB[id].rarity === 'legendary' && !state.relics.includes(id));
        const fallback = NORMAL_RELIC_IDS.filter(id => !state.relics.includes(id));
        const pool = legPool.length >= 1 ? legPool : fallback;
        sfx.playCrit();
        syncEventLeaveBtn();
        if (pool.length > 0) {
          state.pendingArtifactChoices = shuffle(pool).slice(0, Math.min(3, pool.length));
          document.getElementById('eventResultBanner').textContent = '你獻祭了 12 點最大生命，正在挑選傳說貓咪寶物！';
          renderHudAndRelics();
          saveGameToStorage();
          openArtifactChoiceModal();
        } else {
          state.gold += 80;
          document.getElementById('eventResultBanner').textContent = '你已集齊所有傳說貓咪寶物，祭壇改贈 +80 金幣！';
          renderBloodAltarEvent(); renderHudAndRelics(); saveGameToStorage();
        }
      });
    }

    const opt2 = document.getElementById('btnBloodOptCurse');
    if (opt2) {
      opt2.addEventListener('click', () => {
        if (!canTakeCurse) return;
        state.eventRolled = true;
        const curseId = Math.random() < 0.5 ? 'void_shackles' : 'corrosive_whispers';
        if (state.deck.length >= 6) {
          const nonCurseIdx = state.deck.findIndex(c => CARD_DB[c.id] && CARD_DB[c.id].type !== 'curse');
          if (nonCurseIdx >= 0) state.reserveDeck.push(state.deck.splice(nonCurseIdx, 1)[0]);
        }
        state.deck.push({ uid: state.nextUid++, id: curseId, upgraded: false, enchantment: null });
        recordSeen('card', curseId);
        state.gold += 100;
        const highPool = [...CARDS_BY_RARITY.epic, ...CARDS_BY_RARITY.legendary];
        const pickedCardId = highPool[Math.floor(Math.random() * highPool.length)];
        recordSeen('card', pickedCardId);
        let locTxt = '（已裝備入出戰牌陣）';
        if (state.deck.length < 6) {
          state.deck.push({ uid: state.nextUid++, id: pickedCardId, upgraded: false, enchantment: null });
        } else {
          state.reserveDeck.push({ uid: state.nextUid++, id: pickedCardId, upgraded: false, enchantment: null });
          locTxt = '（出戰已滿，已存入備用卡包）';
        }
        state.eventSubState = { gainedCardId: pickedCardId, cardLocationText: locTxt };
        sfx.playVictory();
        document.getElementById('eventResultBanner').textContent = `交易成立！獲得 +100 金幣＋【${CARD_DB[pickedCardId].name}】，同時將詛咒【${CARD_DB[curseId].name}】刻入牌陣！`;
        renderBloodAltarEvent();
        renderHudAndRelics();
        saveGameToStorage();
      });
    }

    const opt3 = document.getElementById('btnBloodOptLeave');
    if (opt3) {
      opt3.addEventListener('click', () => {
        if (state.eventRolled) return;
        state.eventRolled = true;
        const hAmt = hasRelic('vampire_chalice') ? Math.round(6 * 1.35) : 6;
        if (hasRelic('vampire_chalice')) flashRelic('vampire_chalice');
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + hAmt);
        sfx.playUtility();
        renderHudAndRelics();
        advanceToNextFloor();
      });
    }
  }

  function openEvent(fromSave) {
    state.phase = 'event';
    state.eventRolling = false;
    if (!['altar', 'casino', 'fusion', 'blood_altar'].includes(state.eventType)) {
      state.eventType = 'casino';
      state.eventRolled = false;
      state.eventSubState = {};
    }
    if (!fromSave) {
      state.eventRolled = false;
      state.eventSubState = {};
      const nonCurseTotal = state.deck.filter(c => CARD_DB[c.id] && CARD_DB[c.id].type !== 'curse').length +
        state.reserveDeck.filter(c => CARD_DB[c.id] && CARD_DB[c.id].type !== 'curse').length;
      const pool = ['casino', 'blood_altar', 'altar'];
      if (nonCurseTotal >= 2) pool.push('fusion');
      // Weighted toward the 3 interactive mini-games (~82%) while preserving Rune Altar (~18%)
      const r = Math.random();
      if (r < 0.30) state.eventType = 'casino';
      else if (r < 0.58 && nonCurseTotal >= 2) state.eventType = 'fusion';
      else if (r < 0.82) state.eventType = 'blood_altar';
      else state.eventType = 'altar';
    }

    const t = state.eventType;
    const gambleArena = document.getElementById('eventGambleArena');
    const altarBox = document.getElementById('eventAltarBox');
    const interArea = document.getElementById('eventInteractiveArea');
    const rollBtn = document.getElementById('btnEventRoll');
    gambleArena.style.display = 'none';
    altarBox.style.display = 'none';
    interArea.style.display = 'none';
    rollBtn.style.display = 'none';

    const heroBanner = document.getElementById('eventHeroBanner');
    const heroBadge = document.getElementById('eventBannerBadge');
    const avBox = document.getElementById('eventAvatar');
    if (t === 'casino') {
      if (heroBanner) heroBanner.src = 'assets/bg-event-casino.jpg';
      if (heroBadge) heroBadge.textContent = '奧術黑貓賭桌';
      avBox.innerHTML = meowneyImg('assets/icon-casino-dice.png', '賭場');
      document.getElementById('eventTitle').textContent = '地牢紙箱怪賭場 — 元素 3 骰對決';
      document.getElementById('eventSub').innerHTML = '紙箱怪莊家邀你押注對賭！比牌型大小（三條＞一對＞雜色），贏取 <strong>雙倍金幣</strong>，平手退回注碼！';
      interArea.style.display = 'flex';
      renderCasinoEvent();
      document.getElementById('eventResultBanner').textContent = state.eventRolled
        ? '本場賭局已結算完畢，可點擊下方離開賭場繼續前進。'
        : (state.gold < 20
          ? `金幣不足押注（現有 ${state.gold}，最少 20）——撳下方「唔賭離開」繼續，唔會扣錢。`
          : '撳「擲骰比大小・押注」掣即刻開局，或直接「唔賭離開」！');
    } else if (t === 'fusion') {
      if (heroBanner) heroBanner.src = 'assets/bg-event-card_fusion.jpg';
      if (heroBadge) heroBadge.textContent = '卡牌融合大鍋';
      avBox.innerHTML = meowneyImg('assets/icon-forge-anvil.png', '融合爐');
      document.getElementById('eventTitle').textContent = '奧術卡牌融合爐 — 混種鍛造';
      document.getElementById('eventSub').innerHTML = '從出戰陣或備用卡包挑選 <strong>2 張非詛咒卡</strong>融合成全新混種卡（85折相加威能＋合併特殊效果與符文＋較低門檻）！';
      interArea.style.display = 'flex';
      renderFusionEvent();
      document.getElementById('eventResultBanner').textContent = state.eventRolled
        ? '融合已完成，請帶上新卡繼續探索！'
        : '點擊上方任意 2 張素材卡牌即可預覽並融合成混種新卡！';
    } else if (t === 'blood_altar') {
      if (heroBanner) heroBanner.src = 'assets/bg-event-blood_altar.jpg';
      if (heroBadge) heroBadge.textContent = '猩紅深淵血祭壇';
      avBox.innerHTML = meowneyImg('assets/icon-blood-orb.png', '血祭壇');
      document.getElementById('eventTitle').textContent = '猩紅血祭壇 — 高風險深淵獻祭';
      document.getElementById('eventSub').innerHTML = '暗紅祭壇散發著誘人的古老魔力……以鮮血或靈魂換取傳奇力量，抑或謹慎撤離？';
      interArea.style.display = 'flex';
      renderBloodAltarEvent();
      document.getElementById('eventResultBanner').textContent = state.eventRolled
        ? '猩紅祭壇已完成交易，點擊繼續前進。'
        : '請謹慎選擇以上 3 項抉擇之一！';
    } else {
      if (heroBanner) heroBanner.src = 'assets/bg-event-enchant_altar.jpg';
      if (heroBadge) heroBadge.textContent = '古代符文稜鏡祭壇';
      avBox.innerHTML = meowneyImg('assets/icon-rune-crystal.png', '附魔祭壇');
      document.getElementById('eventTitle').textContent = '古代附魔祭壇 — 免費符文喚醒';
      document.getElementById('eventSub').innerHTML = '你在屋企地圖奇遇中發現一座共鳴祭壇！可免費為任意 1 張出戰卡牌進行 <strong>3 選 1 符文附魔</strong>（可覆蓋舊詞條）。';
      altarBox.style.display = 'flex';
      altarBox.innerHTML = `
        <div class="event-altar-glyph"><img class="meowney-sprite" src="assets/icon-rune-crystal.png" alt="符文結晶" style="width:48px;height:48px;"></div>
        <div style="font-weight:900; font-size:1.05rem; color:#F3E8FF;">古代附魔祭壇 · 符文共鳴</div>
        <div style="font-size:0.86rem; color:#CBD5F5; max-width:520px; line-height:1.5;">觸摸奧術結晶，為你牌陣中任意 1 張卡牌免費進行 3 選 1 符文詞條鍛造（可覆蓋舊詞條）！</div>`;
      rollBtn.style.display = 'inline-flex';
      rollBtn.innerHTML = `${extraOrEmoji('icon-rune-crystal.png', '', 'ui-icon-img status-icon-img')} 觸摸古代附魔祭壇（免費 3 選 1）`;
      rollBtn.disabled = state.eventRolled;
      document.getElementById('eventResultBanner').textContent = state.eventRolled
        ? '古代祭壇的符文能量已注入你的牌陣。'
        : '點擊上方按鈕選擇 1 張卡牌進行免費符文附魔，或略過離開！';
    }
    syncEventLeaveBtn();
    switchView('event');
    if (!fromSave) saveGameToStorage();
  }

  /* ---- 🛒 Goblin Shop (2 Random Artifacts + VIP + Rune Forge + Exorcise + Ball) ---- */
  function openShop() {
    state.phase = 'shop';
    state.shopUpgradedUsed = false;
    state.shopHealedUsed = false;
    state.shopExorciseUsed = false;
    state.shopBallUsed = false;
    const unownedBalls = ALL_PLINKO_BALL_IDS.filter(id => !(state.unlockedBalls || ['normal']).includes(id));
    state.shopOfferBallId = unownedBalls.length ? unownedBalls[Math.floor(Math.random() * unownedBalls.length)] : null;
    state.shopFreeRefreshLeft = getTalentLevel('tavern_vip') > 0 ? 1 : 0;
    state.shopStock = rollWeightedCards(state.act, 3, []).map(id => ({ id, sold: false, basePrice: CARD_DB[id].shopPrice }));
    const unownedRelics = shuffle(NORMAL_RELIC_IDS.filter(id => !state.relics.includes(id)));
    state.shopRelics = unownedRelics.slice(0, 2).map(id => ({ id, sold: false, basePrice: RELIC_DB[id].shopPrice }));
    renderShop(); switchView('shop'); saveGameToStorage();
  }

  function renderShop() {
    document.getElementById('shopAvatar').innerHTML = getShopSvg();
    document.getElementById('shopGoldText').innerHTML = `${coinHtml()} ${state.gold}`;
    const vipBadge = document.getElementById('shopVipBadge');
    const vipParts = [];
    if (hasRelic('goblin_vip')) vipParts.push('會員 8 折');
    if (getTalentLevel('tavern_vip') > 0) vipParts.push(`貓咖啡貴賓 -${getTalentLevel('tavern_vip') * 5}%`);
    if (hasRelic('greed_crown')) vipParts.push('貪婪王冠 +25% 漲價');
    vipBadge.style.display = vipParts.length ? 'inline-block' : 'none';
    vipBadge.textContent = vipParts.join(' · ');

    const refreshBtn = document.getElementById('btnShopRefresh');
    if (refreshBtn) {
      const unlockedRefresh = getTalentLevel('tavern_vip') > 0;
      refreshBtn.style.display = unlockedRefresh ? 'inline-flex' : 'none';
      refreshBtn.disabled = state.shopFreeRefreshLeft <= 0;
      refreshBtn.innerHTML = state.shopFreeRefreshLeft > 0 ? `${extraOrEmoji('ui-btn-reset.png', '', 'ui-icon-img status-icon-img')} 免費刷新 (${state.shopFreeRefreshLeft})` : '✓ 已使用免費刷新';
    }

    const grid = document.getElementById('shopCardsGrid');
    grid.innerHTML = '';
    state.shopStock.forEach(item => {
      const card = CARD_DB[item.id];
      const price = getShopPrice(item.basePrice);
      const wrap = document.createElement('div');
      wrap.className = 'shop-item-wrap';
      const cardEl = document.createElement('div');
      cardEl.className = 'skill-card';
      cardEl.dataset.theme = card.theme;
      cardEl.dataset.rarity = card.rarity || 'common';
      cardEl.style.cursor = 'default';
      cardEl.style.opacity = item.sold ? '0.35' : '1';
      cardEl.innerHTML = renderCardInnerHtml(card, { upgraded: false });

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button'; buyBtn.className = 'btn-gold';
      buyBtn.disabled = item.sold || state.gold < price;
      const canAutoEquip = state.deck.length < 6;
      buyBtn.innerHTML = item.sold ? '✓ 已售出' : (canAutoEquip ? `${coinHtml()} ${price} 買入` : `${coinHtml()} ${price} 替換`);
      buyBtn.addEventListener('click', () => {
        if (item.sold || state.gold < price) return;
        if (state.deck.length < 6) {
          state.gold -= price;
          item.sold = true;
          state.deck.push({ uid: state.nextUid++, id: item.id, upgraded: false, enchantment: null });
          recordSeen('card', item.id);
          sfx.playCoin();
          renderShop(); renderHudAndRelics(); saveGameToStorage();
        } else {
          openSixCardReplaceModal(item.id, 'shop', (bought) => {
            if (bought) {
              state.gold -= price; item.sold = true; sfx.playCoin();
              renderShop(); renderHudAndRelics(); saveGameToStorage();
            }
          });
        }
      });
      wrap.appendChild(cardEl); wrap.appendChild(buyBtn);
      grid.appendChild(wrap);
    });

    const upPrice = getShopPrice(SHOP_SERVICES.upgradePrice);
    const upBtn = document.getElementById('btnShopUpgrade');
    upBtn.disabled = !(!state.shopUpgradedUsed && state.gold >= upPrice && state.deck.some(c => !c.upgraded && CARD_DB[c.id].type !== 'curse'));
    upBtn.innerHTML = state.shopUpgradedUsed ? '✓ 已升級' : `${coinHtml()} ${upPrice} 升級`;

    const enchPrice = getShopPrice(SHOP_SERVICES.enchantPrice || 45);
    const enchBtn = document.getElementById('btnShopEnchant');
    if (enchBtn) {
      enchBtn.disabled = state.gold < enchPrice || !state.deck.some(c => CARD_DB[c.id].type !== 'curse');
      enchBtn.innerHTML = `${coinHtml()} ${enchPrice} 附魔`;
    }

    const healPotion = POTION_DB.find(p => p.id === SHOP_SERVICES.healPotionId) || POTION_DB[0];
    const healPrice = getShopPrice(healPotion.basePrice);
    const healBtn = document.getElementById('btnShopHeal');
    const potionBagFull = (state.potions || []).length >= getMaxPotionSlots();
    healBtn.disabled = state.shopHealedUsed || state.gold < healPrice || potionBagFull;
    healBtn.innerHTML = state.shopHealedUsed
      ? '✓ 已存入藥水格'
      : (potionBagFull ? '藥水格已滿（唔扣錢）' : `${coinHtml()} ${healPrice} 存入藥水格`);
    const potionHint = document.getElementById('shopPotionHint');
    if (potionHint) {
      potionHint.textContent = potionBagFull
        ? `藥水格已滿（${(state.potions || []).length}/${getMaxPotionSlots()}）——先用掉一支先買得，撳掣唔會扣錢。`
        : `藥水格 ${(state.potions || []).length}/${getMaxPotionSlots()}：買完會真正存入頂部藥水格，隨時撳嚟回復 22 HP（滿血都存得）。`;
    }

    const wildBtn = document.getElementById('btnShopWildPotion');
    if (wildBtn) {
      const wildPotion = POTION_DB.find(p => p.id === 'wild_stardust_potion') || POTION_DB[1];
      const wildPrice = getShopPrice(wildPotion.basePrice);
      wildBtn.disabled = potionBagFull || state.gold < wildPrice;
      wildBtn.innerHTML = potionBagFull ? '藥水格已滿（唔扣錢）' : `${coinHtml()} ${wildPrice} 存入藥水格`;
    }

    const exBtn = document.getElementById('btnShopExorcise');
    if (exBtn) {
      const exPrice = getShopPrice(SHOP_SERVICES.exorcisePrice || 35);
      const totalCards = state.deck.length + state.reserveDeck.length;
      exBtn.disabled = state.shopExorciseUsed || state.gold < exPrice || totalCards <= 1;
      exBtn.innerHTML = state.shopExorciseUsed ? '✓ 已驅魔' : (totalCards <= 1 ? '無法再精簡' : `${coinHtml()} ${exPrice} 驅魔`);
    }

    const ballCard = document.getElementById('shopBallServiceCard');
    const ballBtn = document.getElementById('btnShopBall');
    if (ballCard && ballBtn) {
      const offerBall = (state.shopOfferBallId && PLINKO_BALLS[state.shopOfferBallId]) ? PLINKO_BALLS[state.shopOfferBallId] : null;
      const alreadyHas = offerBall && (state.unlockedBalls || []).includes(offerBall.id);
      const bPrice = getShopPrice(SHOP_SERVICES.ballPrice || 45);
      if (offerBall) {
        document.getElementById('shopBallTitle').innerHTML = `${extraOrEmoji(`ball-${offerBall.id}.png`, offerBall.icon, 'ui-icon-img service-icon')} 特殊彈珠：${offerBall.name}`;
        document.getElementById('shopBallDesc').textContent = offerBall.desc;
        ballBtn.disabled = state.shopBallUsed || alreadyHas || state.gold < bPrice;
        ballBtn.innerHTML = (state.shopBallUsed || alreadyHas) ? '✓ 已解鎖' : `${coinHtml()} ${bPrice} 解鎖`;
      } else {
        document.getElementById('shopBallTitle').innerHTML = `${extraOrEmoji('ball-normal.png', '✨', 'ui-icon-img service-icon')} 特殊毛線球彈珠（已全收集）`;
        document.getElementById('shopBallDesc').textContent = '你已解鎖全部 4 種毛線球彈珠，可隨時於屋企地圖切換使用！';
        ballBtn.disabled = true;
        ballBtn.textContent = '✓ 已全解鎖';
      }
    }

    // Render 2 Shop Artifacts
    const artGrid = document.getElementById('shopArtifactsGrid');
    artGrid.innerHTML = '';
    if (!state.shopRelics.length) {
      artGrid.innerHTML = `<div style="color:#9AA8C7;font-size:0.85rem;">你已集齊所有商店貓咪寶物！</div>`;
      return;
    }
    state.shopRelics.forEach(item => {
      const r = RELIC_DB[item.id];
      const price = getShopPrice(item.basePrice);
      const box = document.createElement('div');
      box.className = 'service-card';
      box.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="artifact-icon-ring lg" style="color:${r.color};">${getArtifactSvg(r.id, r.color)}</span>
          <div>
            <div style="display:flex;align-items:center;gap:6px;">
              <strong style="color:#FFF3B0;">${r.name}</strong>
              <span class="rarity-tag ${r.rarity}">${r.rarityLabel}</span>
            </div>
            <div style="font-size:0.78rem;color:#CBD5F5;margin-top:3px;">${safeDescHtml(r.desc)}</div>
          </div>
        </div>
      `;
      const buyArtBtn = document.createElement('button');
      buyArtBtn.type = 'button'; buyArtBtn.className = 'btn-gold';
      buyArtBtn.disabled = item.sold || state.gold < price;
      buyArtBtn.innerHTML = item.sold ? '✓ 已售出' : `${coinHtml()} ${price} 購買貓咪寶物`;
      buyArtBtn.addEventListener('click', () => {
        if (item.sold || state.gold < price) return;
        state.gold -= price; item.sold = true;
        if (!state.relics.includes(item.id)) state.relics.push(item.id);
        recordSeen('relic', item.id);
        sfx.playCoin(); renderShop(); renderHudAndRelics(); saveGameToStorage();
      });
      box.appendChild(buyArtBtn);
      artGrid.appendChild(box);
    });
  }

  function openCamp(fromSave) {
    state.phase = 'camp';
    document.getElementById('campAvatar').innerHTML = getCampSvg();
    const restHeal = Math.round(state.player.maxHp * 0.4 * (hasRelic('vampire_chalice') ? 1.35 : 1));
    document.getElementById('campRestDesc').textContent = `回復 40% 最大生命值${hasRelic('vampire_chalice') ? '（吸血聖杯 +35%）' : ''}（+${restHeal} HP），目前 ${state.player.hp}/${state.player.maxHp}。`;
    document.getElementById('btnCampUpgrade').disabled = !state.deck.some(c => !c.upgraded && CARD_DB[c.id].type !== 'curse');
    const campEnchBtn = document.getElementById('btnCampEnchant');
    if (campEnchBtn) campEnchBtn.disabled = !state.deck.some(c => CARD_DB[c.id].type !== 'curse');
    const campPurgeBtn = document.getElementById('btnCampPurge');
    if (campPurgeBtn) campPurgeBtn.disabled = (state.deck.length + state.reserveDeck.length) <= 1;
    switchView('camp');
    if (!fromSave) saveGameToStorage();
  }

  function handleDefeat() {
    if (state.phase === 'gameover') return;
    if (tryTriggerPhoenixRevive()) return;
    state.phase = 'gameover';
    meta.deaths = (meta.deaths || 0) + 1; saveMeta();
    const shardInfo = grantRunShards(false);
    clearRunSave(); sfx.playNope(); renderHudAndRelics();
    const defeatBannerHtml = hasExtraAsset('bg-defeat.jpg')
      ? `<div class="settlement-banner defeat has-img"><img class="settlement-banner-img" src="assets/bg-defeat.jpg" alt="休整再戰"></div>`
      : `<div class="settlement-banner defeat"><div class="settlement-banner-avatar">${getHeroSvg(state.classId, false)}</div><div><div class="settlement-banner-title">貓有九命 · 營火重整</div><div class="settlement-banner-sub">於第 ${state.act} 大層惜敗於【${state.enemy.name}】，貓掌碎片已永久保留！</div></div></div>`;
    openInfoModal(
      '挑戰失敗',
      `${defeatBannerHtml}
       <p class="modal-sub">你在第 ${state.act} 大層 · 第 ${Math.max(1, state.mapRow + 1)} 步倒下了（對手：【${state.enemy.name}】）。</p>
       <p class="modal-sub">提示：出發前可懸停／點擊屋企地圖怪物節點預覽被動技能，並善用「貓咖啡天賦」強化永久屬性！</p>
       ${buildShardSettlementHtml(shardInfo, false)}
       <div style="display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap; margin-top:12px;">
         <button class="btn-chip" id="btnDefeatOpenAchievements" type="button">${extraOrEmoji('ui-btn-trophy.png', '🏆', 'ui-icon-img')} 貓貓成就<span class="achievement-claim-badge"></span></button>
         <button class="btn-chip btn-talent-open" id="btnDefeatOpenTalents" type="button">${extraOrEmoji('ui-btn-talent.png', '✨', 'ui-icon-img')} 前往貓咖啡天賦樹</button>
         <button class="btn-primary" id="btnRetryRun" type="button">選擇職業重開</button>
       </div>`,
      { locked: true }
    );
    syncShardBadges();
    document.getElementById('btnDefeatOpenAchievements').addEventListener('click', () => { openClassSelect(); openAchievementModal(); });
    document.getElementById('btnDefeatOpenTalents').addEventListener('click', () => { openClassSelect(); openTalentModal(); });
    document.getElementById('btnRetryRun').addEventListener('click', openClassSelect);
  }

  function openCodex() {
    if (state.view !== 'codex') state.returnViewFromCodex = state.view;
    renderCodex(); switchView('codex');
  }
  function renderCodex() {
    document.getElementById('codexMetaStats').textContent =
      `生涯戰績：${meta.wins} 通關 / ${meta.runs} 場 · 戰鬥勝利 ${meta.battleWins || 0} · Boss 擊敗 ${meta.bossWins || 0} · 成就已領 ${(meta.claimedAchievements || []).length}/${ACHIEVEMENTS.length}`;
    const codexColl = document.getElementById('codexCollection');
    if (codexColl) codexColl.innerHTML = buildCollectionProgressHtml();
    syncShardBadges();
    document.querySelectorAll('[data-codex-tab]').forEach(btn => {
      btn.classList.toggle('active-tab', btn.dataset.codexTab === state.codexTab);
      if (btn.dataset.codexTab === 'cards') btn.innerHTML = `${extraOrEmoji('ui-btn-codex.png', '🃏', 'ui-icon-img')} 卡牌圖鑑 (${ALL_CARD_IDS.length})`;
      else if (btn.dataset.codexTab === 'monsters') btn.innerHTML = `${extraOrEmoji('ui-btn-combat.png', '👾', 'ui-icon-img')} 怪物圖鑑 (${MONSTER_TEMPLATES.length})`;
      else if (btn.dataset.codexTab === 'relics') btn.innerHTML = `${extraOrEmoji('ui-btn-trophy.png', '🏺', 'ui-icon-img')} 貓咪寶物圖鑑 (${ALL_RELIC_IDS.length})`;
    });
    const toggleBtn = document.getElementById('btnToggleCodexUpgrade');
    toggleBtn.style.display = state.codexTab === 'cards' ? 'inline-flex' : 'none';
    toggleBtn.classList.toggle('active-tab', state.codexShowUpgraded);
    toggleBtn.innerHTML = `${extraOrEmoji('ui-btn-talent.png', '✨', 'ui-icon-img')} ${state.codexShowUpgraded ? '目前顯示：強化後 (+)' : '切換強化後 (+)'}`;

    const grid = document.getElementById('codexGrid');
    grid.innerHTML = '';
    if (state.codexTab === 'cards') {
      ALL_CARD_IDS.forEach(cid => {
        const card = CARD_DB[cid], seen = meta.seenCards.includes(cid);
        const div = document.createElement('div');
        div.className = 'skill-card' + (state.codexShowUpgraded ? ' upgraded' : '');
        div.dataset.theme = card.theme;
        div.dataset.rarity = card.rarity || 'common';
        div.style.cursor = 'default';
        div.innerHTML = `
          ${renderCardInnerHtml(card, { upgraded: state.codexShowUpgraded })}
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
            <span style="font-size:0.72rem;color:#FFB800;">商店價 ${card.shopPrice} 金幣</span>
            <span class="seen-badge ${seen ? '' : 'unseen'}">${seen ? '✓ 已使用過' : '未獲得'}</span>
          </div>`;
        grid.appendChild(div);
      });
    } else if (state.codexTab === 'monsters') {
      MONSTER_TEMPLATES.forEach(m => {
        const seen = meta.seenMonsters.includes(m.id), weak = ELEMENTS[m.weakness];
        const defeated = (meta.defeatedMonsters || []).includes(m.id);
        const div = document.createElement('div');
        div.className = 'codex-monster-card';
        div.innerHTML = `
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="avatar-box" style="width:60px;height:60px;">${getEnemySvg(m.sprite)}</div>
            <div style="flex:1;min-width:0;">
              <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
                <strong style="color:#FFF;">${m.name}</strong>
                <span class="seen-badge ${seen ? '' : 'unseen'}">${defeated ? `${extraOrEmoji('ui-btn-combat.png', '', 'ui-icon-img status-icon-img')} 已擊敗` : (seen ? '✓ 已遭遇' : '未遭遇')}</span>
              </div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:5px;">
                <span class="combatant-role">${m.tier}</span>
                <span class="combatant-role">HP ${m.baseHp}</span>
                <span class="weakness-pill">${getElementSvg(m.weakness, 'inline-rune')} 怕${weak.name}</span>
              </div>
            </div>
          </div>
          <div class="door-passive-tag">被動 · ${m.passiveName}：${m.passiveDesc}</div>
          <div style="font-size:0.75rem;color:#9AA8C7;">敵方牌陣 (${m.cards.length}張)：</div>
          <div style="display:flex;flex-wrap:wrap;gap:5px;">
            ${m.cards.map(cid => `<span class="mini-card-pill">${CARD_DB[cid].name} (${CARD_DB[cid].condition.label})</span>`).join('')}
          </div>`;
        grid.appendChild(div);
      });
    } else {
      ALL_RELIC_IDS.forEach(rid => {
        const r = RELIC_DB[rid], seen = meta.seenRelics.includes(rid);
        const div = document.createElement('div');
        div.className = 'codex-monster-card';
        div.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="artifact-icon-ring lg" style="color:${r.color};">${getArtifactSvg(r.id, r.color)}</span>
              <div>
                <strong style="color:#FFF3B0;">${r.name}</strong>
                <div><span class="rarity-tag ${r.rarity}">${r.rarityLabel}</span></div>
              </div>
            </div>
            <span class="seen-badge ${seen ? '' : 'unseen'}">${seen ? '✓ 已獲得' : '未獲得'}</span>
          </div>
          <div style="font-size:0.83rem;color:#E2E8F0;line-height:1.5;">${safeDescHtml(r.desc)}</div>`;
        grid.appendChild(div);
      });
    }
  }

  /* =========================================================
     13. RENDERING
     ========================================================= */
  function renderHudAndRelics() {
    syncShardBadges();
    const cls = CLASS_DB[state.phase === 'select' ? state.selectedClassId : state.classId];
    const selectMaxHp = cls.maxHp + getTalentLevel('vital_spring') * 6;
    const selectGold = 40 + getTalentLevel('starter_gold') * 20;
    document.getElementById('hudClass').textContent = cls.name;
    document.getElementById('hudFloor').textContent = state.phase === 'select'
      ? '選擇職業'
      : (state.view === 'battle'
          ? `${state.act}-${Math.max(1, state.mapRow + 1)}/${MAP_ROWS}步`
          : `第 ${state.act}/${TOTAL_ACTS} 層 · ${Math.max(1, state.mapRow + 1)}/${MAP_ROWS} 步`);
    const dispHp = state.phase === 'select' ? `${selectMaxHp} / ${selectMaxHp}` : `${state.player.hp} / ${state.player.maxHp}`;
    document.getElementById('hudHp').innerHTML = `${extraOrEmoji('icon-heal-bandage.png', '', 'ui-icon-img status-icon-img')} ${dispHp}`;
    document.getElementById('hudGold').innerHTML = `${coinHtml()} ${state.phase === 'select' ? selectGold : state.gold}`;

    const rCount = state.reserveDeck.length;
    const topR = document.getElementById('reserveCountTop');
    const doorR = document.getElementById('reserveCountDoors');
    const relicMapCount = document.getElementById('relicCountMap');
    if (topR) topR.textContent = rCount;
    if (doorR) doorR.textContent = rCount;
    if (relicMapCount) relicMapCount.textContent = state.relics.length;
    document.getElementById('btnReserve').disabled = (state.phase === 'select');

    if (!Array.isArray(state.potions)) state.potions = [];
    const maxPotSlots = getMaxPotionSlots();
    ['hudPotions', 'battlePotions'].forEach(potContainerId => {
      const potEl = document.getElementById(potContainerId);
      if (!potEl) return;
      potEl.innerHTML = '';
      for (let i = 0; i < maxPotSlots; i++) {
        const pid = state.potions[i];
        const btn = document.createElement('button');
        btn.type = 'button';
        if (pid) {
          const pDef = POTION_DB.find(pt => pt.id === pid);
          btn.className = 'potion-slot-btn';
          btn.disabled = (state.phase === 'select');
          if (pDef && pDef.color) btn.style.setProperty('--pot-color', pDef.color);
          btn.title = pDef ? `${pDef.name}：${pDef.desc}（點擊使用）` : '點擊使用藥水';
          btn.innerHTML = `<img src="assets/potion-${pid}.png" alt="${pDef ? pDef.name : '藥水'}" draggable="false"><span class="potion-slot-label">${pDef ? (pDef.short || pDef.name) : '藥水'}</span>`;
          btn.addEventListener('click', () => usePotion(i));
        } else {
          btn.className = 'potion-slot-btn empty';
          btn.disabled = true;
          btn.title = `空藥水格（最多攜帶 ${maxPotSlots} 瓶，戰鬥或商店取得）`;
          btn.innerHTML = `<span>·</span>`;
        }
        potEl.appendChild(btn);
      }
    });

    const expandRelicsBtn = document.getElementById('btnExpandRelics');
    if (expandRelicsBtn) expandRelicsBtn.innerHTML = `${extraOrEmoji('ui-btn-trophy.png', '', 'ui-icon-img status-icon-img')} (${state.relics.length})`;

    const relicList = document.getElementById('relicList');
    if (state.relics.length === 0) {
      relicList.innerHTML = `<span style="font-size:0.7rem;color:#64748B;">暫無貓咪寶物</span>`;
    } else {
      relicList.innerHTML = '';
      state.relics.forEach(rid => {
        const r = RELIC_DB[rid];
        if (!r) return;
        const consumedPhoenix = (rid === 'phoenix_feather' && state.phoenixUsed);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `relic-pill rarity-${r.rarity}`;
        btn.dataset.relicId = rid;
        if (consumedPhoenix) btn.style.opacity = '0.45';
        const usedTag = consumedPhoenix ? '（已消耗）' : '';
        btn.title = `【${r.rarityLabel}】${r.name}${usedTag}：${stripTagsText(r.desc)}`;
        btn.innerHTML = `<span class="artifact-icon-ring" style="color:${r.color};">${getArtifactSvg(r.id, r.color)}</span><span>${r.name}${usedTag}</span>`;
        btn.addEventListener('click', () => {
          openInfoModal(`${r.name}（${r.rarityLabel}貓咪寶物）${usedTag}`, `<div style="display:flex;align-items:center;gap:14px;"><span class="artifact-icon-ring lg" style="color:${r.color};">${getArtifactSvg(r.id, r.color)}</span><p class="modal-sub" style="margin:0;">${safeDescHtml(r.desc)}</p></div>`);
        });
        relicList.appendChild(btn);
      });
    }
  }

  function renderCardInnerHtml(card, opts = {}) {
    const face = getCardFaceData(card, opts.slot);
    const up = !!opts.upgraded;
    const hitsWeak = !!opts.hitsWeakness;
    const burning = !!opts.burning;
    const isCurse = card.type === 'curse';
    const isDomainActive = !!(opts.domainActive || (opts.slot && opts.slot.domainActive));
    const enchId = opts.enchantment || (opts.slot && opts.slot.enchantment) || null;
    const ench = (!isCurse && enchId && ENCHANT_DB[enchId]) ? ENCHANT_DB[enchId] : null;
    const effCond = getEffectiveCardCondition(face.condition, ench ? enchId : null);
    const critMultStr = (1.5 + getTalentLevel('elem_resonance') * 0.1).toFixed(1);
    const rMeta = CARD_RARITY_META[card.rarity || 'common'] || CARD_RARITY_META.common;
    let stamp = '';
    if (opts.silenced) stamp = `<div class="card-overlay-stamp"><span>${extraOrEmoji('status-silence.png', '🤫', 'ui-icon-img status-icon-img')} 沉默封印</span></div>`;
    else if (opts.overloaded) stamp = `<div class="card-overlay-stamp"><span style="border-color:#FFB800;color:#FFF3B0;">${extraOrEmoji('status-overload.png', '⚡', 'ui-icon-img status-icon-img')} 過載鎖定</span></div>`;

    const customBack = hasExtraAsset('ui-card-back.jpg');
    const backFace = (opts.used && !isDomainActive)
      ? `<div class="card-back-face${customBack ? ' has-custom-back' : ''}"${customBack ? ' style="background-image:url(\'assets/ui-card-back.jpg\')"' : ''}>${customBack ? '' : getCardBackSvg()}<span class="card-back-label">✓ 本回合已出</span></div>`
      : '';

    const badges = [
      opts.isMagitechSlot ? `<span class="kw-pill kw-magitech">${extraOrEmoji('ui-gear.png', '', 'ui-icon-img status-icon-img')} 魔導槽1</span>` : '',
      opts.isChordNext ? '<span class="kw-pill kw-chord">和弦+3</span>' : '',
      card.type === 'domain' ? `<span class="kw-pill kw-domain">${isDomainActive ? '領域生效' : '領域'}</span>` : '',
      card.type === 'transform' ? `<span class="kw-pill kw-transform">⇄ ${opts.slot ? (opts.slot.transformed ? '背面' : '正面') : '雙面'}</span>` : '',
      card.overload ? `<span class="kw-pill kw-overload">${extraOrEmoji('status-overload.png', '⚡', 'ui-icon-img status-icon-img')} 過載</span>` : '',
      burning ? `<span class="kw-pill kw-burn">${extraOrEmoji('status-burn.png', '🔥', 'ui-icon-img status-icon-img')} 灼燒 -3血</span>` : '',
      hitsWeak ? `<span class="kw-pill kw-crit">克制 ×${critMultStr}</span>` : ''
    ].filter(Boolean).join('');

    const enchantBadgeHtml = ench
      ? `<span class="card-enchant-badge" style="--ench-color:${ench.color};" title="${ench.desc}">${ench.badge}</span>`
      : '';
    const enchantNote = ench
      ? (ench.id === 'swift'
          ? (effCond.isMinFloor ? '已達最低門檻：本卡數值效果額外 +4' : `需求降階：${effCond.reducedText}`)
          : ench.desc)
      : '';
    const enchantWellHtml = ench
      ? `<div class="card-enchant-well" style="--ench-color:${ench.color};">${ench.badge} ${enchantNote}</div>`
      : '';

    return `
      <div class="card-front-content">
        <div class="card-top-bar">
          <div class="card-name ${up ? 'is-upgraded' : ''}">${face.name}${up && !isCurse ? '+' : ''}</div>
          <div class="card-top-badges">
            ${enchantBadgeHtml}
            <span class="card-rarity-badge ${rMeta.cls}">${rMeta.label}</span>
          </div>
        </div>
        ${badges ? `<div class="card-badges-inline">${badges}</div>` : ''}
        <div class="card-art-stage">${getCardArtSvg(face)}</div>
        <div class="card-desc-well">${cleanUiDescHtml(opts.slot ? face.getDesc(up, opts.slot, opts.previewCtx) : card.getDesc(up, opts.slot, opts.previewCtx))}</div>
        ${enchantWellHtml}
        <div class="card-footer-row">
          <div class="card-cond-pill">${renderConditionHtml(effCond.condition)}</div>
          <div style="display:inline-flex;align-items:center;gap:4px;">
            ${opts.showInspectBtn ? '<span role="button" tabindex="0" class="card-inspect-chip" data-inspect-card="1" title="點擊查看完整卡牌與附魔詳情">ℹ</span>' : ''}
            <span class="card-tag">${face.tag}</span>
          </div>
        </div>
      </div>
      ${stamp}
      ${backFace}
    `;
  }

  function renderPlayerPanel() {
    const cls = CLASS_DB[state.classId];
    const paEl = document.getElementById('playerAvatar');
    if (paEl) paEl.innerHTML = getHeroSvg(state.classId, false);
    const backEl = document.getElementById('playerBackAvatar');
    if (backEl) backEl.innerHTML = getHeroSvg(state.classId, true);
    const pnEl = document.getElementById('playerName');
    if (pnEl) pnEl.textContent = cls.name;
    const ptEl = document.getElementById('playerPassiveTag');
    if (ptEl) ptEl.textContent = cls.passiveName;

    const pct = Math.max(0, Math.min(100, (state.player.hp / state.player.maxHp) * 100));
    document.getElementById('playerHpFill').style.width = `${pct}%`;
    document.getElementById('playerHpTrail').style.width = `${pct}%`;
    document.getElementById('playerHpText').textContent = `${state.player.hp} / ${state.player.maxHp}`;

    // Slim Shield / Class Resource Sub-Bar directly beneath Hero's HP bar
    const rageFill = document.getElementById('playerRageFill');
    const rageText = document.getElementById('playerRageText');
    if (rageFill && rageText) {
      let barPct = Math.min(100, (state.player.block || 0) * 5);
      if (state.classId === 'rogue') {
        barPct = Math.min(100, ((state.player.rogueCombo || 0) / 3) * 100);
      } else if (state.classId === 'potion_alchemist') {
        barPct = Math.min(100, ((state.player.alchemyElemCount || 0) / 4) * 100);
      } else if (state.classId === 'bard') {
        barPct = Math.min(100, ((state.player.bardChordCount || 0) / 3) * 100);
      }
      rageFill.style.width = `${barPct}%`;
      rageText.textContent = '';
    }

    // Subtle Relic Cue on Hero Cat (tap cat to inspect equipped relics)
    const relicCue = document.getElementById('heroRelicCue');
    if (relicCue) {
      if (state.relics.length > 0) {
        relicCue.style.display = 'inline-flex';
        relicCue.innerHTML = `<img src="assets/ui-btn-trophy.png" alt="" draggable="false"><span>${state.relics.length}</span>`;
      } else {
        relicCue.style.display = 'none';
      }
    }

    // Floor Pips under Back-View Hero
    const pipsEl = document.getElementById('heroFloorPips');
    if (pipsEl) {
      const pipCount = Math.min(6, (state.player.block > 0 ? 1 : 0) + (state.cardsPlayedThisTurn || 0));
      pipsEl.innerHTML = Array.from({ length: pipCount }, () => '<span class="hero-pip-dot"></span>').join('');
    }

    // Status Badges: ICON + STACK COUNT ONLY (tap any badge for tooltip details)
    const st = [];
    if (state.player.block > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'ui-shield.png', count: state.player.block, tone: 'status-block',
        title: '護盾', desc: `可抵擋 ${state.player.block} 點敵人一般傷害。`
      }));
    }
    if (state.player.thorns > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'status-thorns.png', count: state.player.thorns, tone: 'status-double',
        title: '荊棘反傷', desc: `受到敵人攻擊時反彈 ${state.player.thorns} 點傷害。`
      }));
    }
    if (state.player.poison > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'ui-poison.png', count: state.player.poison, tone: 'status-poison',
        title: '劇毒', desc: `回合結束時受到 ${state.player.poison} 點無視護甲毒素傷害，並減少 1 層。`
      }));
    }
    if (state.player.weak > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'status-weak.png', count: state.player.weak, tone: 'status-weak',
        title: '虛弱', desc: `造成的傷害降低 25%，剩餘 ${state.player.weak} 回合。`
      }));
    }
    if (state.player.vulnerable > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'status-vuln.png', count: state.player.vulnerable, tone: 'status-vuln',
        title: '易傷', desc: `受到的傷害提高 50%，剩餘 ${state.player.vulnerable} 回合。`
      }));
    }
    if (state.player.doubleNextAtk) {
      st.push(buildStatusIconPillHtml({
        icon: 'status-overload.png', count: '×2', tone: 'status-double',
        title: '衝鋒', desc: '本回合下一張攻擊卡牌造成雙倍傷害！'
      }));
    }
    if (state.player.echoNextCard) {
      st.push(buildStatusIconPillHtml({
        icon: 'ui-btn-talent.png', count: '×2', tone: 'status-double',
        title: '奧術回響', desc: '本回合打出的下一張卡牌將額外重複發動一次！'
      }));
    }
    if (state.player.mirrorTurns > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'status-mirror.png', count: state.player.mirrorTurns, tone: 'status-double',
        title: '鏡像結界', desc: `鏡像反彈傷害生效中，剩餘 ${state.player.mirrorTurns} 回合。`
      }));
    }
    if (state.player.forceAllLitTurn) {
      st.push(buildStatusIconPillHtml({
        icon: 'status-overload.png', count: '全', tone: 'status-double',
        title: '全牌共鳴', desc: '本回合所有未被封印的手牌皆強制點亮！'
      }));
    }
    if (state.player.rerollPenaltyNext > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'status-weak.png', count: `-${state.player.rerollPenaltyNext}`, tone: 'status-weak',
        title: '重擲減益', desc: `下回合重擲次數減少 ${state.player.rerollPenaltyNext} 次。`
      }));
    }
    if (Array.isArray(state.player.timeBombs) && state.player.timeBombs.length > 0) {
      state.player.timeBombs.forEach(b => {
        st.push(buildStatusIconPillHtml({
          icon: 'status-bomb.png', count: b.turns, tone: 'status-vuln',
          title: '定時炸彈', desc: `${b.turns} 回合後引爆，造成 ${b.dmg} 點傷害！`
        }));
      });
    }
    if (state.player.ccShieldLeft > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'ui-shield.png', count: `免${state.player.ccShieldLeft}`, tone: 'status-block',
        title: '免控護盾', desc: `可抵擋 ${state.player.ccShieldLeft} 次冰凍、沉默等控制效果。`
      }));
    }
    if (state.classId === 'rogue' && (state.player.rogueCombo || 0) > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'ui-btn-combat.png', count: `${state.player.rogueCombo}/3`, tone: 'status-double',
        title: '暗影連擊', desc: `目前連擊 ${state.player.rogueCombo}/3，滿 3 層觸發額外爆發！`
      }));
    }
    if (state.classId === 'bard') {
      if ((state.player.bardTurnDmgBonus || 0) > 0) {
        st.push(buildStatusIconPillHtml({
          icon: 'ui-btn-talent.png', count: `+${state.player.bardTurnDmgBonus}`, tone: 'status-double',
          title: '餘音增傷', desc: `本回合所有傷害額外 +${state.player.bardTurnDmgBonus}。`
        }));
      }
      if (!state.player.bardChordBroken && (state.player.bardChordCount || 0) > 0) {
        st.push(buildStatusIconPillHtml({
          icon: 'status-overload.png', count: state.player.bardChordCount, tone: 'status-double',
          title: '和弦共鳴', desc: `已累積 ${state.player.bardChordCount} 層和弦，達 2 層起下一張牌效果 +3！`
        }));
      }
    }
    if (state.classId === 'potion_alchemist' && (state.player.alchemyElemCount || 0) > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'potion-heal_potion_m.png', count: `${state.player.alchemyElemCount}/4`, tone: 'status-block',
        title: '元素煉成', desc: `本戰已使用 ${state.player.alchemyElemCount}/4 種不同元素，集滿 4 種自動煉成藥水！`
      }));
    }
    if (state.classId === 'forgemaster') {
      st.push(buildStatusIconPillHtml({
        icon: 'ui-gear.png', count: '1', tone: 'status-block',
        title: '魔導炮台', desc: '1 號魔導槽卡牌於回合結束自動免費觸發一次。'
      }));
    }
    const pStatusesEl = document.getElementById('playerStatuses');
    if (pStatusesEl) {
      pStatusesEl.innerHTML = st.join('');
      pStatusesEl.style.display = st.length ? 'flex' : 'none';
    }

    const sRow = document.getElementById('playerSkillsRow');
    sRow.innerHTML = '';
    cls.skills.forEach((sk, idx) => {
      const cd = state.player.skillCds[idx] || 0;
      const isTargetingThis = !!(state.targetingWildSource && state.targetingWildSource.type === 'skill' && state.targetingWildSource.idx === idx);
      const isReady = state.phase === 'player' && cd <= 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-btn' + (isTargetingThis ? ' targeting' : '') + (isReady ? ' is-ready' : ' is-cooling');
      btn.dataset.skillId = sk.id;
      btn.disabled = state.phase !== 'player' || cd > 0;
      btn.title = `${sk.name}：${isTargetingThis ? '請點擊下方任一未冰凍普通骰轉化為萬能骰！' : sk.desc}`;
      const showPill = isTargetingThis || cd > 0;
      const badgeCls = isTargetingThis ? '' : 'cooling';
      const badgeTxt = isTargetingThis ? '選骰' : `${cd}`;
      btn.innerHTML = `
        <img class="skill-btn-icon" src="assets/skill-${state.classId}-${sk.id}.png" alt="${sk.name}" draggable="false">
        ${showPill ? `<span class="skill-cd-pill ${badgeCls}">${badgeTxt}</span>` : ''}`;
      btn.addEventListener('click', () => useClassSkill(idx));
      sRow.appendChild(btn);
    });
  }

  function renderEnemyPanel() {
    syncBattleDisplayClasses();
    const turnText = document.getElementById('enemyTurnText');
    if (turnText) turnText.textContent = `回合 ${state.turn}`;
    const e = state.enemy;
    document.getElementById('enemyAvatar').innerHTML = getEnemySvg(e.sprite, true);
    const enEl = document.getElementById('enemyName');
    if (enEl) enEl.textContent = e.name;
    const etEl = document.getElementById('enemyTier');
    if (etEl) etEl.textContent = `第 ${state.act} 層 · ${Math.max(1, state.mapRow + 1)} 步`;
    const weak = ELEMENTS[e.weakness];
    const critMultStr = (1.5 + getTalentLevel('elem_resonance') * 0.1).toFixed(1);
    const ewEl = document.getElementById('enemyWeakness');
    if (ewEl && weak) ewEl.innerHTML = `${getElementSvg(e.weakness, 'inline-rune')} 弱點 ${weak.name} ×${critMultStr}`;

    const passiveBtn = document.getElementById('enemyPassiveBadge');
    const passiveText = document.getElementById('enemyPassiveText');
    if (passiveText) passiveText.textContent = `被動：${e.passiveName}`;
    else if (passiveBtn) passiveBtn.textContent = `被動：${e.passiveName}`;
    if (passiveBtn) passiveBtn.title = `${e.passiveName}：${e.passiveDesc}`;

    const pct = Math.max(0, Math.min(100, (e.hp / e.maxHp) * 100));
    document.getElementById('enemyHpFill').style.width = `${pct}%`;
    document.getElementById('enemyHpTrail').style.width = `${pct}%`;
    document.getElementById('enemyHpText').textContent = `${e.hp} / ${e.maxHp}`;

    const shieldSub = document.getElementById('enemyShieldSubbar');
    const shieldFill = document.getElementById('enemyShieldFill');
    if (shieldSub && shieldFill) {
      if (e.block > 0) {
        shieldSub.style.display = 'block';
        shieldFill.style.width = `${Math.min(100, e.block * 5)}%`;
      } else {
        shieldSub.style.display = 'none';
        shieldFill.style.width = '0%';
      }
    }

    // Enemy Status Badges: ICON + STACK COUNT ONLY (tap for tooltip details)
    const st = [];
    if (e.block > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'ui-shield.png', count: e.block, tone: 'status-block',
        title: '敵方護盾', desc: `抵擋 ${e.block} 點一般攻擊傷害。`
      }));
    }
    if (e.poison > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'ui-poison.png', count: e.poison, tone: 'status-poison',
        title: '劇毒', desc: `敵方回合結束時受到 ${e.poison} 點無視護甲毒素傷害，並減 1 層。`
      }));
    }
    if (e.weak > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'status-weak.png', count: e.weak, tone: 'status-weak',
        title: '虛弱', desc: `敵人造成的傷害降低 25%，剩餘 ${e.weak} 回合。`
      }));
    }
    if (e.vulnerable > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'status-vuln.png', count: e.vulnerable, tone: 'status-vuln',
        title: '易傷', desc: `敵人受到的傷害提高 50%，剩餘 ${e.vulnerable} 回合。`
      }));
    }
    if (e.immuneFirstHitLeft > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'status-mirror.png', count: e.immuneFirstHitLeft, tone: 'status-poison',
        title: '幻影免傷', desc: `免疫本回合首次攻擊傷害（剩餘 ${e.immuneFirstHitLeft} 次）。`
      }));
    }
    if (e.mirrorTurns > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'status-mirror.png', count: e.mirrorTurns, tone: 'status-double',
        title: '鏡像反彈', desc: `反彈你造成的攻擊傷害，剩餘 ${e.mirrorTurns} 回合。`
      }));
    }
    if (e.forceAllLitTurn) {
      st.push(buildStatusIconPillHtml({
        icon: 'status-overload.png', count: '全', tone: 'status-double',
        title: '全牌點亮', desc: '敵人本回合所有手牌強制點亮！'
      }));
    }
    if (e.noRerollNextTurn) {
      st.push(buildStatusIconPillHtml({
        icon: 'status-silence.png', count: '禁', tone: 'status-vuln',
        title: '禁止重擲', desc: '敵人下回合無法重擲骰子。'
      }));
    }
    if (Array.isArray(e.timeBombs) && e.timeBombs.length > 0) {
      e.timeBombs.forEach(b => {
        st.push(buildStatusIconPillHtml({
          icon: 'status-bomb.png', count: b.turns, tone: 'status-vuln',
          title: '虛空定時', desc: `${b.turns} 回合後引爆，造成 ${b.dmg} 點傷害！`
        }));
      });
    }
    const frozenNextCount = e.dice.filter(d => d.frozenNext).length;
    if (frozenNextCount > 0) {
      st.push(buildStatusIconPillHtml({
        icon: 'status-frozen.png', count: frozenNextCount, tone: 'status-frozen',
        title: '冰凍骰子', desc: `敵人下回合有 ${frozenNextCount} 粒骰子被冰凍無法使用。`
      }));
    }
    const eStatusesEl = document.getElementById('enemyStatuses');
    if (eStatusesEl) {
      eStatusesEl.innerHTML = st.join('');
      eStatusesEl.style.display = st.length ? 'flex' : 'none';
    }

    const eTray = document.getElementById('enemyDiceTray');
    eTray.innerHTML = '';
    e.dice.forEach(d => {
      const div = document.createElement('div');
      div.className = 'enemy-die' + (d.frozen ? ' frozen' : '') + (d.locked ? ' locked' : '') + (d.rolling ? ' rolling' : '');
      div.dataset.element = d.element;
      div.title = `${ELEMENTS[d.element].name}元素骰${d.frozen ? '（已冰凍）' : ''}`;
      div.innerHTML = `${getElementSvg(d.element, '')}${d.locked && !d.frozen ? '<img class="die-lock-overlay" src="assets/die-lock.png" alt="鎖">' : ''}${d.frozen ? '<img class="die-frozen-overlay" src="assets/die-frozen.png" alt="凍">' : ''}`;
      eTray.appendChild(div);
    });

    hideEnemyCardTooltip();
    const eHand = document.getElementById('enemyHandGrid');
    eHand.innerHTML = '';
    e.hand.forEach(slot => {
      const card = CARD_DB[slot.id];
      const lit = state.phase === 'enemy' && !slot.used && !slot.silenced && !slot.overloaded && (e.forceAllLitTurn || isConditionMet(e.dice, card.condition));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'enemy-mini-card' +
        (slot.playing ? ' playing-now' : '') +
        (slot.used ? ' used' : (lit ? ' lit' : '')) +
        (slot.silenced ? ' silenced' : '') +
        (slot.overloaded ? ' overloaded' : '') +
        (slot.burning ? ' burning' : '');
      btn.dataset.theme = card.theme;
      btn.title = `【${card.name}】條件：${card.condition.label} ｜ ${card.getDesc(false)}（點擊／懸停看詳情）`;
      btn.innerHTML = `
        ${slot.burning ? '<span class="card-tag-badge badge-burn">灼燒</span>' : ''}
        ${slot.silenced ? '<span class="card-tag-badge badge-silence">沉默</span>' : ''}
        ${slot.overloaded ? '<span class="card-tag-badge badge-overload">過載</span>' : ''}
        <div class="mini-card-top"><span>${card.name}</span>${slot.used ? '<span class="enemy-mini-used-tag">已出</span>' : ''}</div>
        <div class="mini-cond">${renderConditionHtml(card.condition)}</div>
        <div class="mini-desc">${card.getDesc(false)}</div>
      `;
      btn.addEventListener('mouseenter', () => showEnemyCardTooltip(btn, card, slot));
      btn.addEventListener('focus', () => showEnemyCardTooltip(btn, card, slot));
      btn.addEventListener('mouseleave', hideEnemyCardTooltip);
      btn.addEventListener('blur', hideEnemyCardTooltip);
      btn.addEventListener('click', () => openEnemyCardModal(card, slot));
      eHand.appendChild(btn);
    });
  }

  function showEnemyCardTooltip(anchorEl, card, slot) {
    const tip = document.getElementById('enemyCardTooltip');
    if (!tip || !anchorEl) return;
    const notes = [];
    if (slot.burning) notes.push('灼燒：敵人打出時反傷自損 3 HP');
    if (slot.silenced) notes.push('沉默：本回合無法點亮使用');
    if (slot.overloaded) notes.push('過載：本回合處於過載鎖定');
    if (slot.used) notes.push('✓ 本回合已打出');
    tip.innerHTML = `
      <div class="skill-card preview-card-static" data-theme="${card.theme}" data-rarity="${card.rarity || 'common'}">
        ${renderCardInnerHtml(card, { upgraded: false, silenced: slot.silenced, overloaded: slot.overloaded, burning: slot.burning, used: slot.used })}
      </div>
      ${notes.length ? `<div class="enemy-card-tooltip-note">${notes.join(' ｜ ')}</div>` : ''}
    `;
    tip.classList.add('visible');
    const rect = anchorEl.getBoundingClientRect();
    const tipW = 240;
    const tipH = tip.offsetHeight || 220;
    let left = rect.left - tipW - 12;
    if (left < 10) left = Math.min(window.innerWidth - tipW - 10, rect.right + 12);
    let top = rect.top + rect.height / 2 - tipH / 2;
    top = Math.max(10, Math.min(window.innerHeight - tipH - 10, top));
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function hideEnemyCardTooltip() {
    const tip = document.getElementById('enemyCardTooltip');
    if (tip) {
      tip.classList.remove('visible');
      tip.innerHTML = '';
    }
  }

  function openEnemyCardModal(card, slot) {
    hideEnemyCardTooltip();
    const notes = [];
    if (slot.burning) notes.push('<strong>灼燒中</strong>：敵人打出此牌會即時自損 3 HP');
    if (slot.silenced) notes.push('<strong>已沉默</strong>：本回合無法被骰子點亮');
    if (slot.overloaded) notes.push('<strong>過載鎖定</strong>：本回合無法使用');
    if (slot.used) notes.push('✓ 本回合已打出結算');
    const noteHtml = notes.length
      ? `<p class="modal-sub" style="margin-top:10px;">${notes.join('<br>')}</p>`
      : `<p class="modal-sub" style="margin-top:10px;">敵人回合若 5 粒骰子湊齊「<strong>${card.condition.label}</strong>」，此牌將會點亮並打出（不消耗骰子）。</p>`;
    openInfoModal(
      `敵方卡牌詳情 — ${card.name}`,
      `<div style="max-width:260px;margin:0 auto;">
        <div class="skill-card preview-card-static" data-theme="${card.theme}" data-rarity="${card.rarity || 'common'}" style="pointer-events:none;filter:none;opacity:1;">
          ${renderCardInnerHtml(card, { upgraded: false, silenced: slot.silenced, overloaded: slot.overloaded, burning: slot.burning, used: slot.used })}
        </div>
      </div>${noteHtml}`
    );
  }

  function openPlayerCardModal(card, slot, face) {
    const isCurse = card.type === 'curse';
    const ench = (!isCurse && slot.enchantment && ENCHANT_DB[slot.enchantment]) ? ENCHANT_DB[slot.enchantment] : null;
    const effCond = getEffectiveCardCondition(face.condition, ench ? ench.id : null);
    const notes = [];
    notes.push(`點亮條件：<strong>${effCond.condition.label}</strong>（點亮可無限次觸發且不消耗骰子）`);
    if (ench) notes.push(`${ench.badge}：${ench.id === 'swift' ? (effCond.isMinFloor ? '已達最低門檻：本卡數值效果額外 +4' : `需求降階：${effCond.reducedText}`) : ench.desc}`);
    if (slot.burning) notes.push('<strong>灼燒中</strong>：打出時自己扣 3 HP');
    if (slot.silenced) notes.push('<strong>已被沉默</strong>：本回合無法使用');
    if (slot.overloaded) notes.push('<strong>過載鎖定</strong>：本回合冷卻無法使用');
    openInfoModal(
      `卡牌詳情 — ${face.name}${slot.upgraded && !isCurse ? '+' : ''}`,
      `<div style="max-width:260px;margin:0 auto;">
        <div class="skill-card preview-card-static${slot.upgraded ? ' upgraded' : ''}" data-theme="${face.theme}" data-rarity="${card.rarity || 'common'}" style="pointer-events:none;filter:none;opacity:1;">
          ${renderCardInnerHtml(card, {
            upgraded: slot.upgraded,
            silenced: slot.silenced,
            overloaded: slot.overloaded,
            burning: slot.burning,
            enchantment: slot.enchantment,
            slot,
            previewCtx: { missingHp: Math.max(0, state.player.maxHp - state.player.hp) }
          })}
        </div>
      </div>
      <p class="modal-sub" style="margin-top:10px;">${notes.join('<br>')}</p>`
    );
  }

  function getLitDiceUidSet() {
    const litUids = new Set();
    if (!state.player || state.phase !== 'player' || !Array.isArray(state.playerDice) || !Array.isArray(state.playerHand)) {
      return litUids;
    }
    const activeDice = state.playerDice.filter(d => !d.frozen && !d.rolling);
    if (!activeDice.length) return litUids;
    if (state.player.forceAllLitTurn) {
      activeDice.forEach(d => litUids.add(String(d.uid)));
      return litUids;
    }
    const counts = countDiceElements(state.playerDice);
    for (let i = 0; i < 6; i++) {
      const slot = state.playerHand[i];
      if (!slot || slot.used || slot.silenced || slot.overloaded || slot.domainActive) continue;
      const card = CARD_DB[slot.id];
      if (!card || card.type === 'curse') continue;
      const face = getCardFaceData(card, slot);
      const effCond = getEffectiveCardCondition(face.condition, slot.enchantment);
      const cond = effCond && effCond.condition;
      if (!cond || !isConditionMet(state.playerDice, cond)) continue;
      if (cond.type === 'needs' && cond.needs) {
        const neededEls = new Set(Object.keys(cond.needs));
        activeDice.forEach(d => {
          if (neededEls.has(d.element) || d.element === 'wild') litUids.add(String(d.uid));
        });
      } else if (cond.type === 'pair' || cond.type === 'three' || cond.type === 'four' || cond.type === 'five' || cond.type === 'twopair' || cond.type === 'fullhouse') {
        const minNeed = (cond.type === 'five') ? 4 : (cond.type === 'four') ? 3 : 2;
        activeDice.forEach(d => {
          if (d.element === 'wild' || (counts[d.element] || 0) >= Math.min(2, minNeed)) litUids.add(String(d.uid));
        });
      } else {
        activeDice.forEach(d => litUids.add(String(d.uid)));
      }
    }
    return litUids;
  }

  function syncLitDiceVisuals() {
    const tray = document.getElementById('diceTray');
    if (!tray) return;
    const litUids = getLitDiceUidSet();
    tray.querySelectorAll('.die-btn').forEach(btn => {
      const uid = String(btn.dataset.dieUid || '');
      const isLit = !btn.classList.contains('frozen') && !btn.classList.contains('rolling') && litUids.has(uid);
      btn.classList.toggle('die-elem-lit', isLit);
    });
  }

  function renderDice() {
    const tray = document.getElementById('diceTray');
    tray.innerHTML = '';
    const activeCount = state.playerDice.filter(d => !d.frozen).length;
    document.getElementById('diceAvailBadge').textContent = `可用: ${activeCount}/${state.playerDice.length}`;
    const isTargetingWild = !!(state.targetingWildSource && state.phase === 'player');
    const litUids = getLitDiceUidSet();

    state.playerDice.forEach((die, idx) => {
      const targetable = isTargetingWild && !die.frozen && die.element !== 'wild';
      const isElemLit = !die.frozen && !die.rolling && litUids.has(String(die.uid));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'die-btn'
        + (die.locked ? ' locked' : '')
        + (die.frozen ? ' frozen' : '')
        + (die.rolling ? ' rolling rolling-bounce' : '')
        + (die.justLanded ? ' die-landed' : '')
        + (isElemLit ? ' die-elem-lit' : '')
        + (targetable ? ' wild-targetable' : '');
      btn.dataset.element = die.element;
      btn.dataset.dieUid = die.uid;
      btn.style.setProperty('--die-burst', DIE_GLOW_MAP[die.element] || '#ffd84d');
      btn.style.setProperty('--die-idx', String(idx));
      btn.disabled = die.frozen || state.phase !== 'player' || (isTargetingWild && !targetable);
      const info = ELEMENTS[die.element];
      btn.setAttribute('aria-label', `${info.name}元素骰 ${die.frozen ? '已冰凍' : die.locked ? '已鎖定' : '未鎖定'}`);
      btn.innerHTML = `
        <span class="die-glow-ring" aria-hidden="true"></span>
        ${getElementSvg(die.element, 'die-svg')}
        ${die.locked && !die.frozen ? '<img class="die-lock-overlay" src="assets/die-lock.png" alt="鎖定" draggable="false">' : ''}
        ${die.frozen ? '<img class="die-frozen-overlay" src="assets/die-frozen.png" alt="冰凍" draggable="false">' : ''}
      `;
      btn.addEventListener('click', () => toggleLockDie(die.uid));
      tray.appendChild(btn);
    });

    document.getElementById('rerollCount').textContent = state.rerollsLeft;
    const anyUnlockable = state.playerDice.some(d => !d.frozen && !d.locked);
    document.getElementById('btnReroll').disabled = state.phase !== 'player' || state.rerollsLeft <= 0 || !anyUnlockable;
    document.getElementById('btnEndTurn').disabled = state.phase !== 'player';
  }

  function renderHand() {
    const grid = document.getElementById('handGrid');
    grid.innerHTML = '';
    document.getElementById('turnLabel').textContent = `TURN ${state.turn}`;

    for (let i = 0; i < 6; i++) {
      const slot = state.playerHand[i];
      const isMagitechSlot = (state.classId === 'forgemaster' && i === 0);
      if (!slot) {
        const emptyEl = document.createElement('div');
        emptyEl.className = 'skill-card-empty' + (isMagitechSlot ? ' magitech-slot' : '');
        emptyEl.innerHTML = isMagitechSlot
          ? `<div class="skill-card-empty-icon"><img class="ui-icon-img" src="assets/ui-gear.png" alt="" style="width:22px;height:22px;opacity:0.75;"></div>
             <div class="skill-card-empty-title">魔導槽</div>
             <div class="skill-card-empty-sub">回合末免費觸發</div>`
          : `<div class="skill-card-empty-icon">✦</div>
             <div class="skill-card-empty-title">空卡槽</div>
             <div class="skill-card-empty-sub">新卡會自動裝備入嚟</div>`;
        grid.appendChild(emptyEl);
        continue;
      }
      const card = CARD_DB[slot.id];
      const face = getCardFaceData(card, slot);
      const isCurse = card.type === 'curse';
      const isDomainActive = !!slot.domainActive;
      const effCond = getEffectiveCardCondition(face.condition, isCurse ? null : slot.enchantment);
      const playable = state.phase === 'player' && !isCurse && !isDomainActive && !slot.used && !slot.silenced && !slot.overloaded &&
        (state.player.forceAllLitTurn || isConditionMet(state.playerDice, effCond.condition));
      const hitsWeak = !isCurse && face.attackElements.includes(state.enemy.weakness);
      const isChordNext = (state.classId === 'bard' && !state.player.bardChordBroken && i > (state.player.bardLastSlotIdx ?? -1) &&
        (state.player.bardChordCount || 0) >= 2 && !isCurse && !isDomainActive && !slot.used);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-card' +
        (slot.upgraded ? ' upgraded' : '') +
        (isDomainActive ? ' domain-active' : '') +
        (slot.transformed ? ' transformed-back' : '') +
        (isMagitechSlot ? ' magitech-slot' : '') +
        (slot.used && !isDomainActive ? ' used' : '') +
        (slot.silenced ? ' silenced' : '') +
        (slot.overloaded ? ' overloaded' : '') +
        (slot.burning ? ' burning' : '') +
        (playable ? ' playable' : '');
      btn.dataset.theme = face.theme;
      btn.dataset.rarity = card.rarity || 'common';
      btn.dataset.handUid = slot.uid;
      btn.innerHTML = renderCardInnerHtml(card, {
        upgraded: slot.upgraded, used: slot.used, silenced: slot.silenced,
        overloaded: slot.overloaded, burning: slot.burning, hitsWeakness: hitsWeak,
        domainActive: isDomainActive, isMagitechSlot, isChordNext,
        enchantment: slot.enchantment, showInspectBtn: true,
        slot, previewCtx: { missingHp: Math.max(0, state.player.maxHp - state.player.hp) }
      });
      const inspectEl = btn.querySelector('[data-inspect-card]');
      if (inspectEl) {
        inspectEl.addEventListener('click', (ev) => {
          ev.stopPropagation();
          openPlayerCardModal(card, slot, face);
        });
      }
      btn.addEventListener('click', () => playPlayerCard(slot.uid));
      grid.appendChild(btn);
    }
    syncLitDiceVisuals();
  }

  function renderArenaProgressDots() {
    const el = document.getElementById('arenaProgressDots');
    if (!el) return;
    const rows = (state.mapGraph && state.mapGraph.rows) ? state.mapGraph.rows : [];
    const curStep = Math.max(0, state.mapRow);
    const parts = [];
    for (let s = 0; s < MAP_ROWS; s++) {
      const rowNodes = rows[s] || [];
      const isBoss = s === MAP_ROWS - 1 || rowNodes.some(n => n.type === 'boss');
      const isElite = !isBoss && rowNodes.some(n => n.type === 'elite');
      const cls = ['arena-prog-dot'];
      if (isBoss) cls.push('is-boss');
      else if (isElite) cls.push('is-elite');
      if (s < curStep) cls.push('done');
      else if (s === curStep) cls.push('now');
      parts.push(`<span class="${cls.join(' ')}" title="第 ${state.act} 層 · 第 ${s + 1}/${MAP_ROWS} 步"></span>`);
    }
    el.innerHTML = parts.join('');
  }

  function renderBattle() {
    renderArenaProgressDots();
    renderPlayerPanel();
    renderEnemyPanel();
    renderDice();
    renderHand();
    renderBattleSpeedBtn();
    const bgEl = document.getElementById('battleGoldCount');
    if (bgEl) bgEl.textContent = String(state.gold || 0);
    const bdEl = document.getElementById('battleDeckCount');
    if (bdEl) bdEl.textContent = String((state.deck ? state.deck.length : 0) + (state.reserve ? state.reserve.length : 0));
    const phaseLabel = document.getElementById('battlePhaseLabel');
    if (phaseLabel) {
      phaseLabel.innerHTML = state.phase === 'enemy'
        ? `${extraOrEmoji('icon-casino-dice.png', '🎲', 'ui-icon-img status-icon-img')} 敵方擲骰中…`
        : `${extraOrEmoji('ui-btn-combat.png', '⚔️', 'ui-icon-img status-icon-img')} 玩家出牌（不扣骰）`;
    }
  }

  function triggerCardAnim(elId, animClass) {
    const el = document.getElementById(elId); if (!el) return;
    el.classList.remove(animClass); void el.offsetWidth; el.classList.add(animClass);
  }
  function spawnFloat(layerId, text, color, isCrit = false) {
    const layer = document.getElementById(layerId); if (!layer) return;
    const span = document.createElement('div');
    span.className = 'float-num' + (isCrit ? ' crit-pop' : '');
    span.style.color = color;
    // Anchor over the combatant sprite, away from hand cards / dice /
    // action buttons (see CSS lane positions), and stack simultaneous
    // floats in separate lanes so they do not sit on top of each other.
    const lane = layer.querySelectorAll('.float-num').length % 3;
    span.dataset.lane = String(lane);
    span.style.setProperty('--float-lane', String(lane));
    span.style.left = `calc(var(--float-x, 50%) + ${Math.round((Math.random() - 0.5) * 18)}px)`;
    span.textContent = text;
    layer.appendChild(span);
    setTimeout(() => span.remove(), 1060);
  }
  let battleBannerTimer = null;
  function setBanner(text, mode = 'normal') {
    const b = document.getElementById('battleBanner');
    if (!b) return;
    b.textContent = text || '';
    b.classList.toggle('banner-alert', mode === 'alert');
    b.classList.toggle('visible', !!text);
    if (battleBannerTimer) clearTimeout(battleBannerTimer);
    if (text) {
      battleBannerTimer = setTimeout(() => { b.classList.remove('visible'); }, 2600);
    }
  }

  /* =========================================================
     14. MODALS & UI EVENT WIRING
     ========================================================= */
  // Locked info modals (defeat / full clear) must never be dismissible
  // back into a dead HP-0 battle screen: any close gesture (✕, backdrop,
  // Esc) routes to class select instead. That was the defeat soft-lock.
  let infoModalLocked = false;
  function openInfoModal(title, html, opts = {}) {
    infoModalLocked = !!opts.locked;
    document.getElementById('infoTitle').textContent = title;
    document.getElementById('infoBody').innerHTML = html;
    const closeBtn = document.getElementById('btnCloseInfo');
    if (closeBtn) closeBtn.style.display = infoModalLocked ? 'none' : '';
    document.getElementById('infoModal').classList.add('open');
  }
  function dismissInfoModal() {
    if (infoModalLocked) { openClassSelect(); return; }
    document.getElementById('infoModal').classList.remove('open');
  }
  function closeAllModals() {
    infoModalLocked = false;
    const closeBtn = document.getElementById('btnCloseInfo');
    if (closeBtn) closeBtn.style.display = '';
    ['rewardModal', 'replaceModal', 'infoModal', 'artifactModal', 'reserveModal', 'enchantModal', 'talentModal', 'settingsModal', 'achievementModal'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.remove('open');
    });
  }

  function syncMuteUi() {
    const btnSound = document.getElementById('btnSound');
    if (btnSound) {
      btnSound.innerHTML = isMuted ? extraOrEmoji('ui-btn-sound_off.png', '🔇', 'ui-icon-img') : extraOrEmoji('ui-btn-sound_on.png', '🔊', 'ui-icon-img');
      btnSound.title = isMuted ? '音效：已靜音（點擊開啟）' : '音效：已開啟（點擊靜音）';
    }
    const btnSettings = document.getElementById('btnSettings');
    if (btnSettings) {
      btnSettings.classList.toggle('is-muted', isMuted);
      btnSettings.title = isMuted ? '設定（目前靜音中）' : '設定與靜音開關';
    }
    const toggleBtn = document.getElementById('btnModalSoundToggle');
    if (toggleBtn) {
      toggleBtn.innerHTML = isMuted
        ? `${extraOrEmoji('ui-btn-sound_off.png', '🔇', 'ui-icon-img')} 靜音`
        : `${extraOrEmoji('ui-btn-sound_on.png', '🔊', 'ui-icon-img')} 開啟`;
      toggleBtn.classList.toggle('is-muted', isMuted);
      toggleBtn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
    }
    const statusEl = document.getElementById('settingsSoundStatus');
    if (statusEl) {
      statusEl.textContent = isMuted ? '目前已靜音所有遊戲音效（重整／開新局仍保留）' : '目前正常播放所有合成音效（擲骰／出牌／彈珠／勝敗）';
    }
  }

  function setSoundMuted(nextMuted, playConfirmChime = true) {
    isMuted = !!nextMuted;
    sfx.enabled = !isMuted;
    if (isMuted && sfx.ctx && typeof sfx.ctx.suspend === 'function' && sfx.ctx.state === 'running') {
      sfx.ctx.suspend().catch(() => {});
    }
    try {
      localStorage.setItem(SOUND_MUTE_KEY, isMuted ? 'true' : 'false');
    } catch (_) {}
    syncMuteUi();
    if (!isMuted && playConfirmChime) sfx.playLock(true);
  }

  function toggleSoundMuted() {
    setSoundMuted(!isMuted, true);
  }

  function openSettingsModal() {
    syncMuteUi();
    sfx.playLock(true);
    const modal = document.getElementById('settingsModal');
    if (modal) modal.classList.add('open');
  }

  function closeSettingsModal() {
    const modal = document.getElementById('settingsModal');
    if (modal) modal.classList.remove('open');
  }

  function openEnchantModal({ title = '符文附魔（詞條鍛造）', sub = '', costGold = 0, onComplete }) {
    const enchantableDeck = state.deck.filter(c => CARD_DB[c.id] && CARD_DB[c.id].type !== 'curse');
    if (!enchantableDeck.length || (costGold > 0 && state.gold < costGold)) {
      sfx.playNope();
      return;
    }
    const modal = document.getElementById('enchantModal');
    const stepCards = document.getElementById('enchantStepCards');
    const stepRunes = document.getElementById('enchantStepRunes');
    const cardGrid = document.getElementById('enchantCardGrid');
    const targetBox = document.getElementById('enchantTargetCardBox');
    const runeGrid = document.getElementById('enchantRuneGrid');

    document.getElementById('enchantTitle').innerHTML = `${extraOrEmoji('icon-rune-crystal.png', '', 'ui-icon-img modal-title-icon')} ${title.replace(/^[\s🔮✨🧹🕯️🏆🏺🩸💀💥❄️🌟★]+/, '')}`;
    document.getElementById('enchantSub').textContent = sub ||
      (costGold > 0
        ? `點擊 1 張卡牌進行符文 3 選 1 附魔（確認鑲嵌時扣除 ${costGold} 金幣，可覆蓋舊詞條）：`
        : '免費選擇 1 張出戰卡牌，從隨機 3 個符文中擇一鑲嵌（可覆蓋舊詞條）：');

    stepCards.style.display = 'block';
    stepRunes.style.display = 'none';
    cardGrid.innerHTML = '';

    enchantableDeck.forEach(cardObj => {
      const def = CARD_DB[cardObj.id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-card playable' + (cardObj.upgraded ? ' upgraded' : '');
      btn.dataset.theme = def.theme;
      btn.dataset.rarity = def.rarity || 'common';
      btn.style.minHeight = '175px';
      btn.innerHTML = renderCardInnerHtml(def, { upgraded: cardObj.upgraded, enchantment: cardObj.enchantment });
      btn.addEventListener('click', () => {
        sfx.playLock(true);
        stepCards.style.display = 'none';
        stepRunes.style.display = 'flex';
        document.getElementById('enchantSub').textContent = `已鎖定【${def.name}${cardObj.upgraded ? '+' : ''}】！請從以下 3 個隨機奧術符文中擇一鑲嵌：`;
        targetBox.innerHTML = `
          <div class="skill-card preview-card-static${cardObj.upgraded ? ' upgraded' : ''}" data-theme="${def.theme}" data-rarity="${def.rarity || 'common'}" style="cursor:default; min-height:175px;">
            ${renderCardInnerHtml(def, { upgraded: cardObj.upgraded, enchantment: cardObj.enchantment })}
          </div>`;

        const choices = rollRandomEnchants(3, cardObj.enchantment || null);
        runeGrid.innerHTML = '';
        choices.forEach(eid => {
          const ench = ENCHANT_DB[eid];
          const rBtn = document.createElement('button');
          rBtn.type = 'button';
          rBtn.className = 'enchant-choice-card';
          rBtn.style.setProperty('--ench-color', ench.color);
          const eff = getEffectiveCardCondition(def.condition, eid);
          const swiftPreview = eid === 'swift'
            ? (eff.isMinFloor
                ? `<div style="font-size:0.75rem; color:#00FF9D; font-weight:800;">✦ 本卡預覽：已達最低門檻 → 基礎數值效果 +4</div>`
                : `<div style="font-size:0.75rem; color:#FFF3B0; font-weight:800;">✦ 本卡預覽：${eff.reducedText}</div>`)
            : '';
          rBtn.innerHTML = `
            <div class="enchant-choice-head">
              <span class="enchant-choice-orb"><img class="ui-icon-img service-icon" src="assets/icon-rune-crystal.png" alt="" draggable="false"></span>
              <div>
                <div style="font-weight:900; font-size:0.98rem; color:#FFFFFF;">${ench.name}</div>
                <span class="rarity-tag ${ench.rarity === 'rare' ? 'legendary' : 'rare'}">${ench.rarity === 'rare' ? '稀有符文' : '通用符文'}</span>
              </div>
            </div>
            <div style="font-size:0.82rem; color:#E2E8F0; line-height:1.45;">${ench.desc}</div>
            ${swiftPreview}
            <div style="margin-top:auto; font-size:0.76rem; font-weight:800; color:${ench.color};">
              ${costGold > 0 ? `點擊鑲嵌（消耗 ${coinHtml()} ${costGold}）` : '點擊免費鑲嵌此符文 ›'}
            </div>`;
          rBtn.addEventListener('click', () => {
            if (costGold > 0) {
              if (state.gold < costGold) { sfx.playNope(); return; }
              state.gold -= costGold;
            }
            cardObj.enchantment = eid;
            sfx.playVictory();
            modal.classList.remove('open');
            if (onComplete) onComplete(cardObj, ench);
          });
          runeGrid.appendChild(rBtn);
        });
      });
      cardGrid.appendChild(btn);
    });

    modal.classList.add('open');
  }

  function renderTalentTreeModal() {
    syncShardBadges();
    const grid = document.getElementById('talentTreeGrid');
    if (!grid) return;
    grid.innerHTML = '';

    const resetBtn = document.getElementById('btnResetTalents');
    const totalSpent = getTalentTotalSpent();
    if (resetBtn) {
      resetBtn.disabled = totalSpent <= 0;
      resetBtn.innerHTML = totalSpent > 0 ? `${extraOrEmoji('ui-btn-reset.png', '', 'ui-icon-img')} 免費重置天賦 (退還 ${totalSpent} ${shardIconHtml()})` : `${extraOrEmoji('ui-btn-reset.png', '', 'ui-icon-img')} 免費重置天賦`;
    }

    TALENT_BRANCHES.forEach(branch => {
      const col = document.createElement('div');
      col.className = 'talent-branch-col';
      col.style.setProperty('--branch-color', branch.color);
      col.style.setProperty('--branch-glow', branch.glow);
      const pts = getBranchPoints(branch.id, true);
      const prePts = getBranchPoints(branch.id, false);
      col.innerHTML = `
        <div class="talent-branch-head">
          <div>
            <div class="talent-branch-title">${branch.name.replace(/^[\s\u2600-\u27BF\u{1F300}-\u{1FAFF}]+/u, '')}</div>
            <div style="font-size:0.72rem; color:#9AA8C7;">${branch.subtitle}</div>
          </div>
          <span class="talent-branch-pts">${pts} 級</span>
        </div>
      `;

      const track = document.createElement('div');
      track.className = 'talent-constellation-track';
      const nodes = ALL_TALENT_IDS.map(id => TALENT_NODES[id])
        .filter(n => n.branch === branch.id)
        .sort((a, b) => a.tier - b.tier);

      nodes.forEach(node => {
        const lv = getTalentLevel(node.id);
        const maxed = lv >= node.maxLv;
        const unlocked = isTalentUnlocked(node.id);
        const nextCost = getTalentNextCost(node.id);
        const canBuy = !maxed && unlocked && talentsState.shards >= nextCost;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'talent-node-card' +
          (node.isApex ? ' is-apex' : '') +
          (maxed ? ' is-maxed' : '') +
          (lv > 0 ? ' has-rank' : '') +
          (!unlocked ? ' is-locked' : (canBuy ? ' can-buy' : ''));
        btn.disabled = !unlocked || maxed || !canBuy;

        let pips = '';
        for (let i = 0; i < node.maxLv; i++) {
          pips += `<span class="talent-pip${i < lv ? ' filled' : ''}"></span>`;
        }
        const footText = maxed
          ? '<span style="color:#FFF3B0;">✓ 已達滿級</span>'
          : (!unlocked
              ? `<span style="color:#94A3B8;">${extraOrEmoji('die-lock.png', '', 'ui-icon-img status-icon-img')} 需前置 ${node.requiresBranchPts} 級（目前 ${prePts}/${node.requiresBranchPts}）</span>`
              : (canBuy
                  ? `<span style="color:${branch.color};">點擊升級：消耗 ${shardIconHtml()} ${nextCost}</span>`
                  : `<span style="color:#FF6B6B;">${shardIconHtml()} 碎片不足（需要 ${nextCost}）</span>`));

        btn.innerHTML = `
          <div class="talent-node-top">
            <span class="talent-star-orb">${extraOrEmoji(`talent-${node.id}.png`, node.icon, 'ui-icon-img service-icon')}</span>
            <div>
              <div style="font-weight:900; font-size:0.9rem; color:#FFFFFF;">${node.name}</div>
              <div style="font-size:0.7rem; color:#9AA8C7;">${node.isApex ? '★ 頂點突破天賦' : `Lv ${lv} / ${node.maxLv}`}</div>
            </div>
            <div class="talent-pips">${pips}</div>
          </div>
          <div class="talent-node-desc">${node.getDesc(lv)}</div>
          <div class="talent-node-foot">
            <span>等級 ${lv}/${node.maxLv}</span>
            ${footText}
          </div>
        `;
        btn.addEventListener('click', () => {
          if (maxed || !isTalentUnlocked(node.id)) return;
          const cost = getTalentNextCost(node.id);
          if (talentsState.shards < cost) { sfx.playNope(); return; }
          talentsState.shards -= cost;
          talentsState.levels[node.id] = lv + 1;
          saveTalents();
          sfx.playVictory();
          renderTalentTreeModal();
          if (state.phase === 'select') renderClassSelect();
          if (state.view === 'doors') renderDoors();
          if (state.view === 'shop') renderShop();
          renderHudAndRelics();
        });
        track.appendChild(btn);
      });

      col.appendChild(track);
      grid.appendChild(col);
    });
  }

  function openTalentModal() {
    renderTalentTreeModal();
    document.getElementById('talentModal').classList.add('open');
  }

  document.getElementById('btnTalentsTop').addEventListener('click', openTalentModal);
  document.getElementById('btnOpenTalentsFromSelect').addEventListener('click', openTalentModal);
  ['btnOpenAchievementsFromSelect', 'btnOpenAchievementsFromCodex', 'btnOpenAchievementsFromTalent'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', openAchievementModal);
  });
  document.getElementById('btnCloseAchievement').addEventListener('click', () => {
    document.getElementById('achievementModal').classList.remove('open');
    if (state.phase === 'select') renderClassSelect();
    renderHudAndRelics();
  });
  document.getElementById('achievementModal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) e.currentTarget.classList.remove('open');
  });
  document.getElementById('btnCloseTalent').addEventListener('click', () => {
    document.getElementById('talentModal').classList.remove('open');
    if (state.phase === 'select') renderClassSelect();
    renderHudAndRelics();
  });
  document.getElementById('btnResetTalents').addEventListener('click', () => {
    const spent = getTalentTotalSpent();
    if (spent <= 0) return;
    talentsState.shards += spent;
    ALL_TALENT_IDS.forEach(id => { talentsState.levels[id] = 0; });
    saveTalents();
    sfx.playUtility();
    renderTalentTreeModal();
    if (state.phase === 'select') renderClassSelect();
    if (state.view === 'doors') renderDoors();
    if (state.view === 'shop') renderShop();
    renderHudAndRelics();
  });
  document.getElementById('btnCancelEnchant').addEventListener('click', () => {
    document.getElementById('enchantModal').classList.remove('open');
  });

  document.getElementById('btnStartRun').addEventListener('click', startNewRun);
  document.getElementById('btnReroll').addEventListener('click', rerollPlayerDice);
  document.getElementById('btnEndTurn').addEventListener('click', endPlayerTurn);
  document.getElementById('btnBattleSpeed').addEventListener('click', toggleBattleSpeed);
  const speedArenaEl = document.getElementById('btnBattleSpeedArena');
  if (speedArenaEl) speedArenaEl.addEventListener('click', toggleBattleSpeed);
  const speedModalEl = document.getElementById('btnModalSpeedToggle');
  if (speedModalEl) speedModalEl.addEventListener('click', toggleBattleSpeed);
  const battleSettingsEl = document.getElementById('btnBattleSettings');
  if (battleSettingsEl) battleSettingsEl.addEventListener('click', openSettingsModal);
  const tavernSettingsEl = document.getElementById('btnTavernSettings');
  if (tavernSettingsEl) tavernSettingsEl.addEventListener('click', openSettingsModal);
  const battleDeckEl = document.getElementById('btnBattleDeck');
  if (battleDeckEl) battleDeckEl.addEventListener('click', openReserveModal);
  const bookAchEl = document.getElementById('btnTavernBookAchievements');
  if (bookAchEl) bookAchEl.addEventListener('click', openAchievementModal);
  const bookCodexEl = document.getElementById('btnTavernBookCodex');
  if (bookCodexEl) bookCodexEl.addEventListener('click', openCodex);
  const bookTalentsEl = document.getElementById('btnTavernBookTalents');
  if (bookTalentsEl) bookTalentsEl.addEventListener('click', openTalentModal);
  const modalRestartEl = document.getElementById('btnModalRestartRun');
  if (modalRestartEl) modalRestartEl.addEventListener('click', () => { closeSettingsModal(); openClassSelect(); });
  document.getElementById('btnRestart').addEventListener('click', openClassSelect);
  document.getElementById('btnCodex').addEventListener('click', openCodex);
  document.getElementById('btnOpenCodexFromSelect').addEventListener('click', openCodex);
  document.getElementById('btnCodexBack').addEventListener('click', () => switchView(state.returnViewFromCodex || 'select'));
  document.getElementById('btnReserve').addEventListener('click', openReserveModal);
  document.getElementById('btnOpenReserveDoors').addEventListener('click', openReserveModal);
  function openCollectedRelicsModal() {
    if (!state.relics.length) {
      openInfoModal('已收集貓咪寶物 (0)', '<p class="modal-sub">目前尚未獲得貓咪寶物！可透過精英怪（秘寶挑選）、奧術寶箱、紙箱商店或神秘奇遇收集。</p>');
      return;
    }
    const items = state.relics.map(rid => {
      const r = RELIC_DB[rid];
      if (!r) return '';
      return `<div class="artifact-choice-card rarity-${r.rarity}" style="cursor:default;">
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="artifact-icon-ring lg" style="color:${r.color};">${getArtifactSvg(r.id, r.color)}</span>
          <div><strong style="color:#FFF3B0;">${r.name}</strong><div><span class="rarity-tag ${r.rarity}">${r.rarityLabel}</span></div></div>
        </div>
        <div style="font-size:0.82rem;color:#E2E8F0;line-height:1.45;">${safeDescHtml(r.desc)}</div>
      </div>`;
    }).join('');
    openInfoModal(`已收集貓咪寶物 (${state.relics.length} / ${ALL_RELIC_IDS.length})`, `<div class="shop-artifacts-grid">${items}</div>`);
  }
  document.getElementById('btnViewRelicsMap').addEventListener('click', openCollectedRelicsModal);
  const expandRelicsEl = document.getElementById('btnExpandRelics');
  if (expandRelicsEl) expandRelicsEl.addEventListener('click', openCollectedRelicsModal);

  document.getElementById('btnToggleNavMode').addEventListener('click', () => {
    state.navMode = state.navMode === 'plinko' ? 'direct' : 'plinko';
    sfx.playLock(state.navMode === 'plinko');
    syncNavModeUi();
    if (state.navMode === 'plinko') {
      plinko.setupForChoices(getAvailableNextNodes());
      const card = document.getElementById('plinkoCard');
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
      plinko.stopLoop();
    }
    saveGameToStorage();
  });

  document.getElementById('btnLaunchPlinko').addEventListener('click', () => plinko.launch());
  const plinkoCanvasEl = document.getElementById('plinkoCanvas');
  plinkoCanvasEl.addEventListener('mousemove', (e) => plinko.setAimClientX(e.clientX));
  plinkoCanvasEl.addEventListener('click', (e) => {
    plinko.setAimClientX(e.clientX);
    plinko.launch();
  });
  plinkoCanvasEl.addEventListener('touchstart', (e) => {
    if (e.touches[0]) plinko.setAimClientX(e.touches[0].clientX);
  }, { passive: true });
  plinkoCanvasEl.addEventListener('touchmove', (e) => {
    if (e.touches[0]) { e.preventDefault(); plinko.setAimClientX(e.touches[0].clientX); }
  }, { passive: false });
  plinkoCanvasEl.addEventListener('touchend', (e) => {
    if (e.changedTouches[0]) {
      plinko.setAimClientX(e.changedTouches[0].clientX);
      plinko.launch();
    }
  });
  document.getElementById('enemyHandGrid').addEventListener('mouseleave', hideEnemyCardTooltip);
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest || !e.target.closest('.enemy-mini-card')) hideEnemyCardTooltip();
    if (!e.target.closest || (!e.target.closest('.status-icon-pill') && !e.target.closest('#statusInspectPopover'))) {
      hideStatusInspectPopover();
    }
  });

  // V11/V13 Battle Interactions: Pre-Battle Intro Start (button, backdrop, Enter/Space), Tap Monster -> Inspect, Tap Cat -> Relics, Tap Status Icon -> Popover
  const introStartBtn = document.getElementById('btnBattleIntroStart');
  if (introStartBtn) introStartBtn.addEventListener('click', dismissBattleIntroAndStart);
  const introBackdrop = document.querySelector('#battleIntroOverlay .battle-intro-backdrop');
  if (introBackdrop) introBackdrop.addEventListener('click', dismissBattleIntroAndStart);
  document.addEventListener('keydown', (ev) => {
    if (pendingBattleIntroStart && (ev.key === 'Enter' || ev.key === ' ')) {
      ev.preventDefault();
      dismissBattleIntroAndStart();
    }
  });

  ['enemyCard', 'enemyHudInspect'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest('.status-icon-pill')) return;
      openMonsterInspectModal();
    });
    el.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openMonsterInspectModal(); }
    });
  });

  const playerCardEl = document.getElementById('playerCard');
  if (playerCardEl) {
    playerCardEl.addEventListener('click', (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest('.status-icon-pill')) return;
      hideStatusInspectPopover();
      openCollectedRelicsModal();
    });
    playerCardEl.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openCollectedRelicsModal(); }
    });
  }

  ['enemyStatuses', 'playerStatuses'].forEach(id => {
    const row = document.getElementById(id);
    if (!row) return;
    row.addEventListener('click', (ev) => {
      const pill = ev.target && ev.target.closest ? ev.target.closest('.status-icon-pill') : null;
      if (!pill) return;
      ev.stopPropagation();
      showStatusInspectPopover(pill);
    });
  });

  document.getElementById('btnChestContinue').addEventListener('click', advanceToNextFloor);
  window.addEventListener('resize', () => { if (state.view === 'doors') drawStarMapEdges(); });
  document.getElementById('btnCloseReserve').addEventListener('click', () => document.getElementById('reserveModal').classList.remove('open'));

  const enemyPassiveEl = document.getElementById('enemyPassiveBadge');
  if (enemyPassiveEl) {
    enemyPassiveEl.addEventListener('click', openMonsterInspectModal);
  }

  document.querySelectorAll('[data-codex-tab]').forEach(btn => {
    btn.addEventListener('click', () => { state.codexTab = btn.dataset.codexTab; renderCodex(); });
  });
  document.getElementById('btnToggleCodexUpgrade').addEventListener('click', () => {
    state.codexShowUpgraded = !state.codexShowUpgraded; renderCodex();
  });

  document.getElementById('btnSkipReward').addEventListener('click', () => {
    state.gold += SHOP_SERVICES.cardRewardSkipGold; state.pendingReward = null; sfx.playCoin();
    document.getElementById('rewardModal').classList.remove('open');
    advanceToNextFloor();
  });

  document.getElementById('btnEventRoll').addEventListener('click', () => {
    if (state.eventRolled || state.eventType !== 'altar') return;
    openEnchantModal({
      title: '古代附魔祭壇 — 免費 3 選 1 符文鍛造',
      sub: '選擇 1 張出戰卡牌注入古代符文能量（可覆蓋舊詞條，取消不消耗機會）：',
      costGold: 0,
      onComplete(cardObj, ench) {
        state.eventRolled = true;
        document.getElementById('btnEventRoll').disabled = true;
        document.getElementById('eventResultBanner').textContent = `祭壇共鳴完成！已為【${CARD_DB[cardObj.id].name}】鑲嵌符文 ${ench.name}！`;
        syncEventLeaveBtn();
        renderHudAndRelics();
        saveGameToStorage();
      }
    });
  });
  document.getElementById('btnEventLeave').addEventListener('click', advanceToNextFloor);

  document.getElementById('btnShopRefresh').addEventListener('click', () => {
    if (state.phase !== 'shop' || state.shopFreeRefreshLeft <= 0) return;
    state.shopFreeRefreshLeft -= 1;
    state.shopStock = rollWeightedCards(state.act, 3, []).map(id => ({ id, sold: false, basePrice: CARD_DB[id].shopPrice }));
    const unownedRelics = shuffle(NORMAL_RELIC_IDS.filter(id => !state.relics.includes(id)));
    state.shopRelics = unownedRelics.slice(0, 2).map(id => ({ id, sold: false, basePrice: RELIC_DB[id].shopPrice }));
    sfx.playUtility();
    renderShop();
    renderHudAndRelics();
    saveGameToStorage();
  });
  document.getElementById('btnShopHeal').addEventListener('click', () => {
    const healPotion = POTION_DB.find(p => p.id === SHOP_SERVICES.healPotionId) || POTION_DB[0];
    const price = getShopPrice(healPotion.basePrice);
    if (state.shopHealedUsed || state.gold < price) return;
    // Always store into the potion slots (full HP or not). Store first,
    // charge only on success — a full bag never eats the player's gold.
    if ((state.potions || []).length >= getMaxPotionSlots() || !acquirePotion(healPotion.id)) {
      sfx.playNope(); renderShop(); return;
    }
    state.gold -= price; state.shopHealedUsed = true;
    sfx.playCoin(); renderShop(); renderHudAndRelics(); saveGameToStorage();
  });
  const shopWildPotionBtn = document.getElementById('btnShopWildPotion');
  if (shopWildPotionBtn) {
    shopWildPotionBtn.addEventListener('click', () => {
      const wildPotion = POTION_DB.find(p => p.id === 'wild_stardust_potion') || POTION_DB[1];
      const price = getShopPrice(wildPotion.basePrice);
      if (state.gold < price || (state.potions || []).length >= getMaxPotionSlots()) { sfx.playNope(); return; }
      if (!acquirePotion(wildPotion.id)) { sfx.playNope(); return; }
      state.gold -= price;
      sfx.playCoin(); renderShop(); renderHudAndRelics(); saveGameToStorage();
    });
  }
  const shopExorciseBtn = document.getElementById('btnShopExorcise');
  if (shopExorciseBtn) {
    shopExorciseBtn.addEventListener('click', () => {
      const price = getShopPrice(SHOP_SERVICES.exorcisePrice || 35);
      if (state.shopExorciseUsed || state.gold < price || (state.deck.length + state.reserveDeck.length) <= 1) {
        sfx.playNope(); return;
      }
      openPurgeModal({
        title: '紙箱怪驅魔服務 — 永久移除卡牌',
        sub: `選擇 1 張卡牌（強烈建議優先移除詛咒卡），確認移除將消耗 ${price} 金幣：`,
        costGold: price,
        onComplete() {
          state.shopExorciseUsed = true;
          sfx.playUtility(); renderShop(); renderHudAndRelics(); saveGameToStorage();
        }
      });
    });
  }
  const shopBallBtn = document.getElementById('btnShopBall');
  if (shopBallBtn) {
    shopBallBtn.addEventListener('click', () => {
      const bId = state.shopOfferBallId;
      const price = getShopPrice(SHOP_SERVICES.ballPrice || 45);
      if (!bId || !PLINKO_BALLS[bId] || state.shopBallUsed || (state.unlockedBalls || []).includes(bId) || state.gold < price) {
        sfx.playNope(); return;
      }
      state.gold -= price;
      state.shopBallUsed = true;
      if (!Array.isArray(state.unlockedBalls)) state.unlockedBalls = ['normal'];
      state.unlockedBalls.push(bId);
      state.activeBallId = bId;
      sfx.playVictory();
      renderShop(); renderHudAndRelics(); saveGameToStorage();
    });
  }
  document.getElementById('btnShopUpgrade').addEventListener('click', () => {
    const price = getShopPrice(SHOP_SERVICES.upgradePrice);
    if (state.shopUpgradedUsed || state.gold < price) return;
    openUpgradeModal(() => {
      state.gold -= price; state.shopUpgradedUsed = true;
      sfx.playCoin(); renderShop(); renderHudAndRelics(); saveGameToStorage();
    });
  });
  document.getElementById('btnShopEnchant').addEventListener('click', () => {
    const price = getShopPrice(SHOP_SERVICES.enchantPrice || 45);
    if (state.gold < price || !state.deck.length) { sfx.playNope(); return; }
    openEnchantModal({
      title: '紙箱怪符文鍛造台',
      sub: `選擇 1 張出戰卡牌進行 3 選 1 詞條附魔（確認鑲嵌消耗 ${price} 金幣，可覆蓋舊詞條）：`,
      costGold: price,
      onComplete() {
        renderShop(); renderHudAndRelics(); saveGameToStorage();
      }
    });
  });
  document.getElementById('btnLeaveShop').addEventListener('click', advanceToNextFloor);

  document.getElementById('btnCampRest').addEventListener('click', () => {
    if (state.phase !== 'camp') return;
    const restHeal = Math.round(state.player.maxHp * 0.4 * (hasRelic('vampire_chalice') ? 1.35 : 1));
    if (hasRelic('vampire_chalice')) flashRelic('vampire_chalice');
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + restHeal);
    sfx.playUtility(); advanceToNextFloor();
  });
  document.getElementById('btnCampUpgrade').addEventListener('click', () => {
    if (state.phase !== 'camp') return;
    openUpgradeModal(() => { sfx.playUtility(); advanceToNextFloor(); });
  });
  document.getElementById('btnCampEnchant').addEventListener('click', () => {
    if (state.phase !== 'camp' || !state.deck.some(c => CARD_DB[c.id].type !== 'curse')) return;
    openEnchantModal({
      title: '營地符文附魔（免費鑲嵌）',
      sub: '免費選擇 1 張出戰卡牌，從隨機 3 個符文中擇一鑲嵌（可覆蓋舊詞條）：',
      costGold: 0,
      onComplete() { advanceToNextFloor(); }
    });
  });
  const campPurgeBtn = document.getElementById('btnCampPurge');
  if (campPurgeBtn) {
    campPurgeBtn.addEventListener('click', () => {
      if (state.phase !== 'camp' || (state.deck.length + state.reserveDeck.length) <= 1) return;
      openPurgeModal({
        title: '淨化篝火 — 免費永久移除卡牌',
        sub: '選擇 1 張詛咒卡或不需要的舊卡投入聖火徹底淨化（免費）：',
        costGold: 0,
        onComplete() { sfx.playUtility(); advanceToNextFloor(); }
      });
    });
  }

  function openPurgeModal({ title = '淨化移除卡牌', sub = '', costGold = 0, onComplete }) {
    const totalCards = state.deck.length + state.reserveDeck.length;
    if (totalCards <= 1 || (costGold > 0 && state.gold < costGold)) {
      sfx.playNope();
      return;
    }
    const entries = [
      ...state.deck.map((c, idx) => ({ c, zone: 'deck', idx, def: CARD_DB[c.id] })),
      ...state.reserveDeck.map((c, idx) => ({ c, zone: 'reserve', idx, def: CARD_DB[c.id] }))
    ].sort((a, b) => ((b.def.type === 'curse' ? 1 : 0) - (a.def.type === 'curse' ? 1 : 0)));

    openInfoModal(
      title,
      `<p class="modal-sub">${sub}</p><div class="deck-grid" id="purgeSelectGrid"></div>`
    );
    const grid = document.getElementById('purgeSelectGrid');
    entries.forEach(item => {
      const def = item.def;
      const isCurse = def.type === 'curse';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-card playable' + (item.c.upgraded ? ' upgraded' : '');
      btn.dataset.theme = def.theme;
      btn.dataset.rarity = def.rarity || 'common';
      btn.style.minHeight = '170px';
      const locBadge = item.zone === 'deck' ? `出戰位 ${item.idx + 1}` : '備用卡包';
      btn.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.68rem;font-weight:800;margin-bottom:2px;">
          <span style="color:#94A3B8;">${locBadge}</span>
          <span style="color:${isCurse ? '#FDA4AF' : '#FFB800'};">${isCurse ? '詛咒卡 · 建議淨化' : (costGold > 0 ? `${coinHtml()} ${costGold} 移除` : '點擊移除')}</span>
        </div>
        ${renderCardInnerHtml(def, { upgraded: item.c.upgraded, enchantment: item.c.enchantment })}`;
      btn.addEventListener('click', () => {
        if (costGold > 0) {
          if (state.gold < costGold) { sfx.playNope(); return; }
          state.gold -= costGold;
        }
        if (item.zone === 'deck') {
          state.deck.splice(item.idx, 1);
          if (state.deck.length === 0 && state.reserveDeck.length > 0) {
            state.deck.push(state.reserveDeck.shift());
          }
        } else {
          state.reserveDeck.splice(item.idx, 1);
        }
        document.getElementById('infoModal').classList.remove('open');
        if (onComplete) onComplete(def);
      });
      grid.appendChild(btn);
    });
  }

  function openUpgradeModal(onUpgraded) {
    const upgradable = state.deck.filter(c => !c.upgraded && CARD_DB[c.id] && CARD_DB[c.id].type !== 'curse');
    if (!upgradable.length) return;
    const html = upgradable.map(c => {
      const def = CARD_DB[c.id];
      return `<button type="button" class="skill-card playable" data-theme="${def.theme}" data-up-uid="${c.uid}" style="min-height:170px;">${renderCardInnerHtml(def, { upgraded: false, enchantment: c.enchantment })}</button>`;
    }).join('');
    openInfoModal('奧術鍛造 — 選擇 1 張卡牌永久強化', `<p class="modal-sub">強化後卡牌名稱會顯示青綠色 <strong>+</strong> 與提升後數值：</p><div class="deck-grid">${html}</div>`);
    document.querySelectorAll('[data-up-uid]').forEach(el => {
      el.addEventListener('click', () => {
        const card = state.deck.find(c => c.uid === Number(el.dataset.upUid));
        if (card) card.upgraded = true;
        document.getElementById('infoModal').classList.remove('open');
        onUpgraded();
      });
    });
  }

  document.getElementById('btnCloseInfo').addEventListener('click', dismissInfoModal);
  document.getElementById('infoModal').addEventListener('click', (e) => { if (e.target === e.currentTarget) dismissInfoModal(); });
  document.getElementById('reserveModal').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.classList.remove('open'); });
  document.getElementById('enchantModal').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.classList.remove('open'); });
  document.getElementById('talentModal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      e.currentTarget.classList.remove('open');
      if (state.phase === 'select') renderClassSelect();
      renderHudAndRelics();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (document.getElementById('infoModal').classList.contains('open')) dismissInfoModal();
      document.getElementById('reserveModal').classList.remove('open');
      document.getElementById('achievementModal').classList.remove('open');
      document.getElementById('enchantModal').classList.remove('open');
      closeSettingsModal();
      const tm = document.getElementById('talentModal');
      if (tm && tm.classList.contains('open')) {
        tm.classList.remove('open');
        if (state.phase === 'select') renderClassSelect();
        renderHudAndRelics();
      }
    }
  });
  document.getElementById('btnSound').addEventListener('click', toggleSoundMuted);
  document.getElementById('btnSettings').addEventListener('click', openSettingsModal);
  document.getElementById('btnCloseSettings').addEventListener('click', closeSettingsModal);
  document.getElementById('btnCloseSettingsTop').addEventListener('click', closeSettingsModal);
  document.getElementById('btnModalSoundToggle').addEventListener('click', toggleSoundMuted);
  document.getElementById('settingsModal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeSettingsModal();
  });

  document.getElementById('btnHelp').addEventListener('click', () => {
    openInfoModal(
      '《喵喵勇者骰》玩法規則',
      `<ul style="line-height:1.85; color:#E2E8F0; padding-left:20px; margin:0;">
        <li><strong>7 大特色元素師職業：</strong>涵蓋鐵壁貓騎士、星象貓占卜師、貓草煉金喵、影爪潛行喵、呼嚕歌頌喵、貓薄荷藥師與抓板鍛造喵（基礎骰 4 粒配 1 號自動魔導槽）。</li>
        <li><strong>6 種元素奧術骰 ＋ 萬能骰：</strong>基本擲骰為 烈焰、冰霜、疾風、大地、聖光、暗影；透過技能、卡牌、貓咪寶物【星界魔方】或藥水獲得的【萬能骰】自動鎖定且可抵任意元素。</li>
        <li><strong>新卡牌機制（領域／雙面／詛咒）：</strong>領域卡整場發光常駐、⇄ 雙面卡打出翻轉可於同回合再打一次、詛咒卡需於營地【淨化篝火】或商店【驅魔服務】移除。</li>
        <li><strong>符文附魔與貓咖啡天賦：</strong>可於營地／商店／祭壇鑲嵌 8 種詞條，並以貓掌碎片點亮永久星座天賦！</li>
        <li><strong>${ALL_CARD_IDS.length} 張奧術卡牌 ＋ ${ALL_RELIC_IDS.length} 件貓咪寶物 ＋ ${MONSTER_TEMPLATES.length} 種魔物（雙 Boss 輪替）：</strong>含 4 種特殊 Plinko 毛線球彈珠（分裂／磁力／重裝）與 3 大互動奇遇！</li>
      </ul>`
    );
  });

  function preloadMeowneyAssets() {
    const files = [
      'bg-act1.jpg','bg-act2.jpg','bg-act3.jpg','bg-tavern.jpg','bg-shop-counter.jpg',
      'bg-camp-fire.jpg','bg-chest-room.jpg','bg-event-blood_altar.jpg','bg-event-card_fusion.jpg','bg-event-casino.jpg','bg-event-enchant_altar.jpg',
      'icon-blood-orb.png','icon-camp-rest.png','icon-casino-dice.png','icon-demon-pact.png','icon-forge-anvil.png','icon-gold-pouch.png','icon-heal-bandage.png','icon-purge-broom.png','icon-rune-crystal.png',
      'book-achievements.png','book-codex.png','book-shop.png',
      'card-art-blood_bite.jpg','card-art-curse_chains.jpg','card-art-dark.jpg','card-art-domain_circle.jpg',
      'card-art-double_strike.jpg','card-art-earth.jpg','card-art-fire.jpg','card-art-fire_ice_dual.jpg',
      'card-art-gold_paw.jpg','card-art-heavy_hammer.jpg','card-art-ice.jpg','card-art-light.jpg',
      'card-art-poison.jpg','card-art-rainbow_dice.jpg','card-art-time_bomb.jpg','card-art-wind.jpg',
      'cat-alchemist.png','cat-bard.png','cat-dauntless.png','cat-forgemaster.png','cat-oracle.png','cat-potion_alchemist.png','cat-rogue.png',
      'cat-back-alchemist.png','cat-back-bard.png','cat-back-dauntless.png','cat-back-forgemaster.png','cat-back-oracle.png','cat-back-potion_alchemist.png','cat-back-rogue.png',
      'die-dark.png','die-earth.png','die-fire.png','die-frozen.png','die-ice.png','die-light.png','die-lock.png','die-wild.png','die-wind.png',
      'door-boss.png','door-camp.png','door-chest.png','door-elite.png','door-event.png','door-monster.png','door-shop.png',
      'gem-dark.png','gem-earth.png','gem-fire.png','gem-ice.png','gem-light.png','gem-neutral.png','gem-wind.png',
      'potion-explosive_potion.png','potion-frost_bomb_potion.png','potion-heal_potion_m.png','potion-wild_stardust_potion.png',
      'ribbon-fire.png','ribbon-ice.png','ribbon-wind.png','ribbon-earth.png','ribbon-light.png','ribbon-dark.png','ribbon-curse.png',
      'ui-arena-circle.png','ui-sanctuary-stage.png','ui-table-frame.png','ui-dice-trough.png','ui-potion-pouch.png','ui-enemy-nameplate.png','ui-passive-pill.png',
      'ui-coin.png','ui-deck-scroll.png','ui-gear.png','ui-green-ribbon.png','ui-poison.png','ui-reroll-btn.png','ui-scroll-panel.png','ui-shield.png','ui-turn-fist.png','ui-wood-plaque.png',
      ...Array.from(WANINTER_READY_ASSETS)
    ];
    Object.values(MEOWNEY_MON_ART || {}).forEach(f => files.push(f));
    ALL_RELIC_IDS.forEach(id => files.push(`relic-${id}.png`));
    Object.values(CLASS_DB || {}).forEach(c => {
      (c.skills || []).forEach(sk => files.push(`skill-${c.id}-${sk.id}.png`));
    });
    files.forEach(f => {
      const img = new Image();
      img.src = f.startsWith('assets/') ? f : `assets/${f}`;
    });
  }

  const verEl = document.getElementById('tavernVersionTag');
  if (verEl) verEl.textContent = APP_VERSION;
  syncMuteUi();
  syncSystemUiIcons();
  loadMeta();
  loadTalents();
  syncShardBadges();
  preloadMeowneyAssets();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
  if (!tryLoadRunFromStorage()) {
    renderClassSelect();
    switchView('select');
  }
})();
