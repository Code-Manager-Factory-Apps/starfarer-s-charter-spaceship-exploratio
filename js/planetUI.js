import {
  FACTIONS,
  SECTORS,
  PLANETS,
  SHIP_CLASSES,
  UPGRADES,
  CREW_ROSTER,
} from './worldData.js';
import {
  getPlanetState,
  getFlagship,
  getEffectiveShipStats,
  getFleetTotals,
  applyEffects,
  buyShip,
  buyUpgrade,
  recruitCrew,
  repairFleet,
  tradeGood,
} from './state.js';
import { getAvailablePlanetCards } from './cardsData.js';

const STYLE_ID = 'planet-ui-scoped-styles';

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .planet-shell {
      max-width: 1080px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding-bottom: 28px;
      color: var(--text-main, #f1f5f9);
    }

    .planet-hero {
      position: relative;
      border-radius: var(--radius-lg, 18px);
      overflow: hidden;
      border: 1px solid var(--glass-border-bright, rgba(56, 189, 248, 0.45));
      background: #070b14;
      box-shadow: 0 20px 48px rgba(0, 0, 0, 0.65);
    }

    .planet-horizon-canvas {
      display: block;
      width: 100%;
      height: 220px;
    }

    .planet-hero-scrim {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(5, 8, 17, 0.25) 0%, rgba(5, 8, 17, 0.12) 45%, rgba(5, 8, 17, 0.92) 100%);
      pointer-events: none;
    }

    .planet-hero-topbar {
      position: absolute;
      top: 12px;
      left: 12px;
      right: 12px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      z-index: 2;
    }

    .planet-badges {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }

    .planet-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      background: rgba(10, 16, 30, 0.78);
      backdrop-filter: blur(8px);
      border: 1px solid rgba(148, 163, 184, 0.28);
      color: #e2e8f0;
    }

    .planet-pill.allied { border-color: rgba(52, 211, 153, 0.55); color: #6ee7b7; }
    .planet-pill.hostile { border-color: rgba(248, 113, 113, 0.55); color: #fca5a5; }
    .planet-pill.neutral { border-color: rgba(56, 189, 248, 0.45); color: #bae6fd; }
    .planet-pill.changed { border-color: rgba(251, 191, 36, 0.65); color: #fde68a; background: rgba(120, 53, 15, 0.55); }

    .planet-leave-btn {
      min-height: 44px;
      padding: 8px 16px;
      border-radius: 10px;
      border: 1px solid rgba(56, 189, 248, 0.55);
      background: rgba(10, 22, 42, 0.85);
      backdrop-filter: blur(8px);
      color: #e0f2fe;
      font-family: 'Space Grotesk', sans-serif;
      font-weight: 700;
      font-size: 0.86rem;
      cursor: pointer;
      transition: transform 0.1s, background 0.15s;
    }

    .planet-leave-btn:hover { background: rgba(14, 116, 144, 0.65); }
    .planet-leave-btn:active { transform: scale(0.97); }

    .planet-hero-footer {
      position: relative;
      padding: 14px 18px 16px;
      background: linear-gradient(180deg, rgba(8, 12, 24, 0.85), rgba(8, 12, 24, 0.98));
      border-top: 1px solid rgba(148, 163, 184, 0.15);
    }

    .planet-title-row {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px 14px;
    }

    .planet-name {
      margin: 0;
      font-family: 'Space Grotesk', sans-serif;
      font-size: clamp(1.35rem, 3vw, 1.85rem);
      font-weight: 700;
      letter-spacing: -0.01em;
    }

    .planet-sector-meta {
      font-size: 0.8rem;
      color: var(--text-muted, #94a3b8);
    }

    .planet-tagline {
      margin: 4px 0 8px;
      font-size: 0.88rem;
      color: #cbd5e1;
    }

    .planet-greeting {
      margin: 0;
      padding: 10px 12px;
      border-radius: 10px;
      background: rgba(15, 23, 42, 0.72);
      border-left: 3px solid var(--accent-gold, #fbbf24);
      font-size: 0.86rem;
      line-height: 1.45;
      color: #f8fafc;
    }

    .planet-status-strip {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 8px;
    }

    .planet-stat-box {
      background: var(--glass-bg, rgba(10, 16, 30, 0.78));
      border: 1px solid var(--glass-border, rgba(148, 163, 184, 0.22));
      border-radius: 12px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .planet-stat-label {
      font-size: 0.68rem;
      text-transform: uppercase;
      letter-spacing: 0.07em;
      color: var(--text-muted, #94a3b8);
      font-weight: 700;
    }

    .planet-stat-val {
      font-family: 'JetBrains Mono', monospace;
      font-size: 1rem;
      font-weight: 700;
      color: #f8fafc;
    }

    .planet-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .planet-tab-btn {
      min-height: 44px;
      flex: 1 1 auto;
      padding: 10px 14px;
      border-radius: 12px;
      border: 1px solid var(--glass-border, rgba(148, 163, 184, 0.22));
      background: rgba(15, 23, 42, 0.7);
      color: #cbd5e1;
      font-family: 'Space Grotesk', sans-serif;
      font-weight: 700;
      font-size: 0.88rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      transition: border-color 0.15s, background 0.15s, color 0.15s;
    }

    .planet-tab-btn.active {
      border-color: var(--accent-cyan, #38bdf8);
      background: rgba(14, 116, 144, 0.35);
      color: #f0f9ff;
      box-shadow: 0 0 18px rgba(56, 189, 248, 0.18);
    }

    .planet-tab-count {
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.72rem;
      padding: 2px 6px;
      border-radius: 999px;
      background: rgba(56, 189, 248, 0.2);
      color: #7dd3fc;
    }

    .planet-section-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 12px;
    }

    .planet-card {
      background: var(--glass-bg-strong, rgba(11, 18, 34, 0.92));
      border: 1px solid var(--glass-border, rgba(148, 163, 184, 0.22));
      border-radius: 14px;
      padding: 15px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-width: 0;
    }

    .planet-card-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
    }

    .planet-card-title {
      margin: 0;
      font-family: 'Space Grotesk', sans-serif;
      font-size: 1.05rem;
      font-weight: 700;
      color: #f8fafc;
    }

    .planet-card-speaker {
      font-size: 0.78rem;
      color: var(--accent-gold, #fbbf24);
      font-weight: 600;
    }

    .planet-card-body {
      margin: 0;
      font-size: 0.88rem;
      line-height: 1.48;
      color: #cbd5e1;
    }

    .planet-puzzle-box {
      background: rgba(15, 23, 42, 0.86);
      border: 1px solid rgba(167, 139, 250, 0.35);
      border-radius: 10px;
      padding: 11px;
      display: flex;
      flex-direction: column;
      gap: 9px;
    }

    .planet-puzzle-label {
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #c4b5fd;
    }

    .planet-puzzle-prompt {
      font-size: 0.82rem;
      color: #e2e8f0;
      line-height: 1.4;
    }

    .harmonic-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .harmonic-tone-btn {
      min-height: 44px;
      flex: 1 1 84px;
      padding: 6px 10px;
      border-radius: 8px;
      border: 1px solid rgba(148, 163, 184, 0.3);
      background: rgba(30, 41, 59, 0.8);
      color: #e2e8f0;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
    }

    .harmonic-tone-btn.active {
      border-color: #a78bfa;
      background: rgba(109, 40, 217, 0.4);
      color: #f5f3ff;
    }

    .harmonic-wave-bars {
      display: flex;
      align-items: flex-end;
      gap: 4px;
      height: 28px;
      padding: 4px 8px;
      border-radius: 6px;
      background: rgba(5, 8, 17, 0.7);
      border: 1px solid rgba(148, 163, 184, 0.16);
    }

    .harmonic-bar {
      flex: 1;
      border-radius: 2px;
      background: #38bdf8;
      transition: height 0.18s ease, background 0.18s ease;
    }

    .wager-dice-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }

    .wager-die {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 44px;
      min-height: 44px;
      padding: 0 10px;
      border-radius: 8px;
      background: rgba(30, 41, 59, 0.9);
      border: 1px solid rgba(251, 191, 36, 0.45);
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      color: #fde68a;
    }

    .planet-choices {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: auto;
    }

    .planet-choice-btn {
      min-height: 46px;
      width: 100%;
      text-align: left;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid rgba(148, 163, 184, 0.25);
      background: rgba(15, 23, 42, 0.85);
      color: #f8fafc;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 2px;
      transition: border-color 0.15s, background 0.15s;
    }

    .planet-choice-btn:hover:not(:disabled) {
      border-color: var(--accent-cyan, #38bdf8);
      background: rgba(14, 116, 144, 0.28);
    }

    .planet-choice-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    .planet-choice-label {
      font-weight: 700;
      font-size: 0.88rem;
    }

    .planet-choice-hint {
      font-size: 0.76rem;
      color: var(--text-muted, #94a3b8);
    }

    .planet-action-btn {
      min-height: 44px;
      padding: 9px 14px;
      border-radius: 10px;
      border: 1px solid rgba(56, 189, 248, 0.45);
      background: rgba(14, 116, 144, 0.35);
      color: #e0f2fe;
      font-family: 'Space Grotesk', sans-serif;
      font-weight: 700;
      font-size: 0.84rem;
      cursor: pointer;
      transition: background 0.15s, transform 0.1s;
    }

    .planet-action-btn:hover:not(:disabled) {
      background: rgba(14, 116, 144, 0.6);
    }

    .planet-action-btn:disabled {
      opacity: 0.42;
      cursor: not-allowed;
    }

    .planet-action-btn.gold {
      border-color: rgba(251, 191, 36, 0.55);
      background: rgba(146, 64, 14, 0.45);
      color: #fef3c7;
    }

    .planet-action-btn.gold:hover:not(:disabled) {
      background: rgba(180, 83, 9, 0.65);
    }

    .planet-ship-selector {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 10px;
    }

    .planet-ship-chip {
      min-height: 44px;
      padding: 8px 12px;
      border-radius: 10px;
      border: 1px solid rgba(148, 163, 184, 0.28);
      background: rgba(15, 23, 42, 0.78);
      color: #cbd5e1;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
    }

    .planet-ship-chip.active {
      border-color: var(--accent-cyan, #38bdf8);
      background: rgba(14, 116, 144, 0.35);
      color: #f0f9ff;
    }

    .planet-spec-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.78rem;
      color: #cbd5e1;
    }

    .planet-upgrade-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px;
      border-radius: 10px;
      background: rgba(15, 23, 42, 0.72);
      border: 1px solid rgba(148, 163, 184, 0.16);
    }

    .planet-preview-delta {
      color: #34d399;
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      font-size: 0.8rem;
    }

    .planet-empty {
      padding: 20px;
      text-align: center;
      color: var(--text-muted, #94a3b8);
      font-size: 0.9rem;
      border: 1px dashed rgba(148, 163, 184, 0.25);
      border-radius: 12px;
    }

    @media (max-width: 520px) {
      .planet-horizon-canvas { height: 175px; }
      .planet-section-grid { grid-template-columns: 1fr; }
    }
  `;
  document.head.appendChild(style);
}

/**
 * Deterministic PRNG for procedural horizon geometry so each planet's skyline is stable.
 */
function makeRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Animated procedural canvas horizon reflecting planet style and active world flags.
 */
function startHorizonAnimation(canvas, planet, planetState) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const hCfg = planet.horizon || {};
  const activeChange = planetState.activeChanges[planetState.activeChanges.length - 1];
  const accent = activeChange?.skyAccent || hCfg.accent || '#38bdf8';
  const style = hCfg.style || 'spires';
  const rng = makeRng(`${planet.id}:${style}`);

  const stars = Array.from({ length: 48 }, () => ({
    x: rng(),
    y: rng() * 0.58,
    r: 0.6 + rng() * 1.5,
    phase: rng() * Math.PI * 2,
  }));

  const particles = Array.from({ length: 24 }, () => ({
    x: rng(),
    y: 0.25 + rng() * 0.65,
    speed: 0.012 + rng() * 0.025,
    size: 1.5 + rng() * 2.8,
    phase: rng() * Math.PI * 2,
  }));

  const buildings = Array.from({ length: 18 }, (_, i) => ({
    xNorm: i / 17,
    w: 0.03 + rng() * 0.045,
    h: 0.14 + rng() * 0.34,
    offset: rng(),
    lit: rng() > 0.35,
  }));

  let rafId = 0;
  let running = true;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.floor(rect.width * dpr));
    const h = Math.max(150, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function drawSkyAndBody(w, h, t) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, hCfg.skyTop || '#090d16');
    grad.addColorStop(0.55, hCfg.skyMid || '#1e293b');
    grad.addColorStop(1, hCfg.skyBot || '#475569');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (planetState.changed) {
      const flagGlow = ctx.createLinearGradient(0, h * 0.35, 0, h);
      flagGlow.addColorStop(0, 'rgba(0,0,0,0)');
      flagGlow.addColorStop(1, `${accent}33`);
      ctx.fillStyle = flagGlow;
      ctx.fillRect(0, 0, w, h);
    }

    // Stars
    stars.forEach((s) => {
      const alpha = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.4 + s.phase));
      ctx.fillStyle = `rgba(248, 250, 252, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Sun / Celestial Body
    const sun = hCfg.sunPos || { x: 0.72, y: 0.3, r: 36 };
    const sx = sun.x * w;
    const sy = sun.y * h;
    const sr = sun.r * (w / 900 + 0.45);
    const corona = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 2.6);
    corona.addColorStop(0, `${accent}cc`);
    corona.addColorStop(0.45, `${accent}44`);
    corona.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();

    if (planet.hasRing) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.24);
      ctx.strokeStyle = `${accent}88`;
      ctx.lineWidth = Math.max(2, sr * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, 0, sr * 1.9, sr * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (planet.hasMoon) {
      const mx = sx - sr * 2.4;
      const my = sy - sr * 0.65;
      ctx.fillStyle = 'rgba(226, 232, 240, 0.75)';
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(5, sr * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStyleSilhouette(w, h, t) {
    const baseY = h * 0.84;
    const groundColor = hCfg.groundColor || '#0f172a';

    // Distant ridge
    ctx.fillStyle = `${groundColor}aa`;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i <= 16; i++) {
      const px = (i / 16) * w;
      const py = baseY - 18 - Math.sin(i * 1.1 + planet.id.length) * 16 - (i % 3) * 8;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    if (style === 'spires' || style === 'palace' || style === 'citadel') {
      buildings.forEach((b, idx) => {
        const bx = b.xNorm * w;
        const bw = b.w * w;
        const bh = b.h * h * (style === 'palace' ? 1.05 : 0.95);
        ctx.fillStyle = groundColor;
        ctx.fillRect(bx, baseY - bh, bw, bh + h * 0.2);

        if (style === 'spires') {
          ctx.beginPath();
          ctx.arc(bx + bw / 2, baseY - bh, bw * 0.48, Math.PI, 0);
          ctx.fill();
          ctx.fillRect(bx + bw * 0.46, baseY - bh - bh * 0.25, Math.max(2, bw * 0.08), bh * 0.25);
        } else if (style === 'palace') {
          ctx.fillStyle = accent;
          ctx.fillRect(bx + bw * 0.2, baseY - bh - 4, bw * 0.6, 3);
        } else if (style === 'citadel' && idx % 3 === 0) {
          ctx.fillStyle = `${accent}26`;
          ctx.beginPath();
          ctx.moveTo(bx + bw / 2, baseY - bh);
          const sweep = Math.sin(t * 0.9 + idx) * w * 0.12;
          ctx.lineTo(bx + bw / 2 + sweep - 24, 0);
          ctx.lineTo(bx + bw / 2 + sweep + 24, 0);
          ctx.closePath();
          ctx.fill();
        }

        if (b.lit) {
          const pulse = 0.55 + 0.45 * Math.sin(t * 2.4 + b.offset * 10);
          ctx.fillStyle = accent;
          ctx.globalAlpha = pulse;
          ctx.fillRect(bx + bw * 0.35, baseY - bh * 0.72, Math.max(2, bw * 0.25), 3);
          ctx.globalAlpha = 1;
        }
      });
    } else if (style === 'observatory') {
      buildings.slice(0, 7).forEach((b, idx) => {
        const cx = (0.1 + idx * 0.13) * w;
        const r = (22 + b.offset * 24) * (w / 900 + 0.4);
        ctx.fillStyle = groundColor;
        ctx.fillRect(cx - r * 0.9, baseY - r * 0.5, r * 1.8, r * 0.6 + h * 0.2);
        ctx.beginPath();
        ctx.arc(cx, baseY - r * 0.5, r * 0.85, Math.PI, 0);
        ctx.fill();
        if (idx % 2 === 0) {
          ctx.strokeStyle = `${accent}44`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx, baseY - r * 1.2);
          ctx.lineTo(cx + Math.sin(t * 0.6 + idx) * 65, h * 0.08);
          ctx.stroke();
        }
      });
    } else if (style === 'canyon' || style === 'volcanic') {
      ctx.fillStyle = groundColor;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i <= 10; i++) {
        const px = (i / 10) * w;
        const plateau = i % 2 === 0 ? 48 + (i % 4) * 14 : 18 + (i % 3) * 10;
        ctx.lineTo(px, baseY - plateau);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      if (style === 'canyon') {
        // Spinning wind turbines
        [0.2, 0.52, 0.82].forEach((tx, idx) => {
          const x = tx * w;
          const y = baseY - 62;
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x, baseY - 12);
          ctx.lineTo(x, y);
          ctx.stroke();
          for (let k = 0; k < 3; k++) {
            const ang = t * 1.8 + idx + (k * Math.PI * 2) / 3;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + Math.cos(ang) * 18, y + Math.sin(ang) * 18);
            ctx.stroke();
          }
        });
      } else {
        // Volcanic lava fissures
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.5;
        for (let i = 1; i < 6; i++) {
          ctx.beginPath();
          ctx.moveTo((i / 6) * w, baseY - 8);
          ctx.lineTo((i / 6) * w + 14, h * 0.96);
          ctx.stroke();
        }
      }
    } else if (style === 'canopy') {
      for (let i = 0; i < 9; i++) {
        const tx = (0.06 + i * 0.11) * w;
        const th = (42 + (i % 3) * 24);
        ctx.fillStyle = groundColor;
        ctx.fillRect(tx - 5, baseY - th, 10, th + h * 0.2);
        ctx.beginPath();
        ctx.ellipse(tx, baseY - th, 38, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `${accent}55`;
        ctx.beginPath();
        ctx.arc(tx - 10 + (i % 3) * 8, baseY - th - 4, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'scrapyard') {
      buildings.slice(0, 10).forEach((b, idx) => {
        const sx = b.xNorm * w * 1.6;
        const sh = b.h * h * 0.8;
        ctx.save();
        ctx.translate(sx, baseY);
        ctx.rotate((idx % 2 === 0 ? 1 : -1) * 0.22);
        ctx.fillStyle = groundColor;
        ctx.fillRect(-10, -sh, 20, sh + 20);
        ctx.restore();
        if (idx % 3 === 0 && Math.sin(t * 7 + idx) > 0.65) {
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(sx, baseY - sh * 0.5, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    } else if (style === 'monolith') {
      for (let i = 0; i < 7; i++) {
        const mx = (0.12 + i * 0.125) * w;
        const mh = (55 + (i % 3) * 30);
        const floatY = Math.sin(t * 1.2 + i) * 4;
        ctx.fillStyle = groundColor;
        ctx.fillRect(mx - 12, baseY - mh + floatY, 24, mh + h * 0.2);
        ctx.fillStyle = accent;
        ctx.fillRect(mx - 6, baseY - mh * 0.65 + floatY, 12, 3);
      }
    } else if (style === 'cloudsea') {
      for (let i = 0; i < 11; i++) {
        const cx = ((i * 0.11 + t * 0.008) % 1.15 - 0.08) * w;
        const cy = baseY - 10 + (i % 3) * 8;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(226, 232, 240, 0.22)' : `${groundColor}dd`;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 62, 22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Foreground ground strip
    ctx.fillStyle = groundColor;
    ctx.fillRect(0, baseY, w, h - baseY);

    // Drifting atmospheric particles / flag drones
    particles.forEach((p, idx) => {
      const px = ((p.x + t * p.speed) % 1) * w;
      const py = p.y * h + Math.sin(t * 1.5 + p.phase) * 6;
      ctx.fillStyle = planetState.changed && idx % 3 === 0 ? accent : 'rgba(248, 250, 252, 0.42)';
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function frame(now) {
    if (!running || !canvas.isConnected) return;
    resize();
    const t = now * 0.001;
    const { width: w, height: h } = canvas;
    drawSkyAndBody(w, h, t);
    drawStyleSilhouette(w, h, t);
    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);
  return () => {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
  };
}

/**
 * Open and manage the full-screen Planet Interface inside `container`.
 */
export function openPlanetUI(container, state, planetId, bridge) {
  ensureStyles();
  const planet = PLANETS[planetId];
  if (!planet) return;

  if (!state.visitedPlanets.includes(planetId)) {
    state.visitedPlanets.push(planetId);
    state.stats.planetsVisited = state.visitedPlanets.length;
    bridge.saveAndRefresh();
  }

  let activeTab = 'encounters';
  let selectedShipUid = getFlagship(state)?.uid || state.fleet[0]?.uid;
  let stopHorizon = null;
  const harmonicSelections = {};
  const wagerRolls = {};

  function render() {
    if (stopHorizon) {
      stopHorizon();
      stopHorizon = null;
    }

    const pState = getPlanetState(state, planetId);
    const sector = SECTORS[planet.sectorId];
    const faction = FACTIONS[planet.factionId];
    const totals = getFleetTotals(state);
    const availableCards = getAvailablePlanetCards(state, planetId);
    const dueContracts = (state.log?.contracts || []).filter(
      (c) => c.planetId === planetId && c.status !== 'complete'
    );
    const hasBay =
      planet.services.includes('repair') || planet.services.includes('shipyard');
    const hasTrade =
      planet.services.includes('trade') && (planet.tradeGoods || []).length > 0;
    const hasCrew = planet.services.includes('crew');

    if (activeTab === 'shipyard' && !hasBay) activeTab = 'encounters';
    if (activeTab === 'trade' && !hasTrade) activeTab = 'encounters';
    if (activeTab === 'crew' && !hasCrew) activeTab = 'encounters';

    const encounterCount = availableCards.length + dueContracts.length;

    container.innerHTML = `
      <div class="planet-shell">
        <section class="planet-hero">
          <canvas id="planetHorizonCanvas" class="planet-horizon-canvas" aria-label="${planet.name} horizon"></canvas>
          <div class="planet-hero-scrim"></div>
          <div class="planet-hero-topbar">
            <div class="planet-badges">
              <span class="planet-pill ${pState.stance}">${faction?.name || planet.factionId} · ${pState.stance}</span>
              ${pState.statusBadge ? `<span class="planet-pill changed">${pState.statusBadge}</span>` : ''}
            </div>
            <button id="btnPlanetLeave" class="planet-leave-btn" type="button">Return to Space</button>
          </div>
          <div class="planet-hero-footer">
            <div class="planet-title-row">
              <h1 class="planet-name">${planet.name}</h1>
              <span class="planet-sector-meta">${sector?.name || planet.sectorId}</span>
            </div>
            <p class="planet-tagline">${planet.tagline}</p>
            <p class="planet-greeting">${pState.greeting || planet.greeting}</p>
          </div>
        </section>

        <section class="planet-status-strip">
          <div class="planet-stat-box">
            <span class="planet-stat-label">Credits</span>
            <span class="planet-stat-val">${state.credits} CR</span>
          </div>
          <div class="planet-stat-box">
            <span class="planet-stat-label">Glory</span>
            <span class="planet-stat-val">${state.glory}</span>
          </div>
          <div class="planet-stat-box">
            <span class="planet-stat-label">Fleet Hull</span>
            <span class="planet-stat-val">${totals.hull} / ${totals.maxHull}</span>
          </div>
          <div class="planet-stat-box">
            <span class="planet-stat-label">Fleet Ships</span>
            <span class="planet-stat-val">${totals.ships} / ${totals.maxShips}</span>
          </div>
        </section>

        <nav class="planet-tabs" role="tablist">
          <button class="planet-tab-btn ${activeTab === 'encounters' ? 'active' : ''}" data-tab="encounters" type="button">
            Encounters <span class="planet-tab-count">${encounterCount}</span>
          </button>
          ${hasBay ? `
            <button class="planet-tab-btn ${activeTab === 'shipyard' ? 'active' : ''}" data-tab="shipyard" type="button">
              Shipyard &amp; Refit
            </button>` : ''}
          ${hasTrade ? `
            <button class="planet-tab-btn ${activeTab === 'trade' ? 'active' : ''}" data-tab="trade" type="button">
              Trade Deck
            </button>` : ''}
          ${hasCrew ? `
            <button class="planet-tab-btn ${activeTab === 'crew' ? 'active' : ''}" data-tab="crew" type="button">
              Crew Quarters
            </button>` : ''}
        </nav>

        <section id="planetTabBody"></section>
      </div>
    `;

    const horizonCanvas = document.getElementById('planetHorizonCanvas');
    if (horizonCanvas) {
      stopHorizon = startHorizonAnimation(horizonCanvas, planet, pState);
    }

    document.getElementById('btnPlanetLeave')?.addEventListener('click', () => {
      bridge.playSfx?.('uiBlip');
      if (stopHorizon) {
        stopHorizon();
        stopHorizon = null;
      }
      bridge.closePlanet();
    });

    container.querySelectorAll('.planet-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        bridge.playSfx?.('uiBlip');
        activeTab = btn.dataset.tab;
        render();
      });
    });

    const tabBody = document.getElementById('planetTabBody');
    if (!tabBody) return;

    if (activeTab === 'encounters') {
      renderEncountersTab(tabBody, availableCards, dueContracts);
    } else if (activeTab === 'shipyard') {
      renderShipyardTab(tabBody);
    } else if (activeTab === 'trade') {
      renderTradeTab(tabBody);
    } else if (activeTab === 'crew') {
      renderCrewTab(tabBody);
    }
  }

  function renderEncountersTab(root, cards, dueContracts) {
    if (!cards.length && !dueContracts.length) {
      root.innerHTML = `<div class="planet-empty">All current port charters and encounters at ${planet.name} are settled. Check the Shipyard, Trade Deck, or return to space.</div>`;
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'planet-section-grid';

    // Due contracts ready to deliver here
    dueContracts.forEach((contract) => {
      const el = document.createElement('article');
      el.className = 'planet-card';
      el.style.borderColor = 'rgba(52, 211, 153, 0.5)';
      el.innerHTML = `
        <div class="planet-card-head">
          <div>
            <h3 class="planet-card-title">Charter Delivery: ${contract.title}</h3>
            <span class="planet-card-speaker">Active Contract</span>
          </div>
        </div>
        <p class="planet-card-body">Your manifest is cleared for ${planet.name}. Deliver the charter to claim ${contract.reward || 0} Credits${contract.glory ? ` and +${contract.glory} Glory` : ''}.</p>
        <div class="planet-choices">
          <button class="planet-action-btn gold" type="button">Complete Delivery (+${contract.reward || 0} CR)</button>
        </div>
      `;
      el.querySelector('button').addEventListener('click', () => {
        const res = applyEffects(state, {
          resolveContract: contract.id,
          credits: contract.reward || 0,
          glory: contract.glory || 0,
          chronicle: `Completed charter: ${contract.title} at ${planet.name}.`,
        });
        bridge.playSfx?.('victory');
        bridge.saveAndRefresh();
        bridge.showResultModal({
          badge: 'CONTRACT',
          badgeKind: 'victory',
          title: contract.title,
          speaker: `${planet.name} Port Authority`,
          body: 'Charter delivery verified and logged in your Captain’s Log.',
          deltas: res.deltas,
          onContinue: () => render(),
        });
      });
      grid.appendChild(el);
    });

    cards.forEach((card) => {
      const el = document.createElement('article');
      el.className = 'planet-card';
      if (card.accent) {
        el.style.borderTop = `3px solid ${card.accent}`;
      }

      const head = document.createElement('div');
      head.className = 'planet-card-head';
      head.innerHTML = `
        <div>
          <h3 class="planet-card-title">${card.title}</h3>
          <span class="planet-card-speaker">${card.speaker} · ${card.role}</span>
        </div>
      `;
      el.appendChild(head);

      const body = document.createElement('p');
      body.className = 'planet-card-body';
      body.textContent = card.body;
      el.appendChild(body);

      if (card.puzzle) {
        el.appendChild(buildPuzzleWidget(card));
      }

      const choicesWrap = document.createElement('div');
      choicesWrap.className = 'planet-choices';

      card.choices.forEach((ch) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'planet-choice-btn';
        const cantAfford = ch.costCredits && state.credits < ch.costCredits;
        btn.disabled = Boolean(cantAfford);

        const label = document.createElement('span');
        label.className = 'planet-choice-label';
        label.textContent = ch.label;
        btn.appendChild(label);

        if (ch.hint || ch.costCredits) {
          const hint = document.createElement('span');
          hint.className = 'planet-choice-hint';
          hint.textContent = ch.costCredits
            ? `${ch.hint ? ch.hint + ' · ' : ''}Cost: ${ch.costCredits} CR`
            : ch.hint;
          btn.appendChild(hint);
        }

        btn.addEventListener('click', () => {
          if (ch.costCredits) {
            state.credits = Math.max(0, state.credits - ch.costCredits);
          }
          const fxResult = ch.effects ? applyEffects(state, ch.effects) : { deltas: [] };
          const deltas = [...(fxResult.deltas || [])];
          if (ch.costCredits) {
            deltas.unshift({ label: 'Credits', value: `-${ch.costCredits}`, kind: 'neg' });
          }
          if (card.oneShot && !state.seenCards.includes(card.id)) {
            state.seenCards.push(card.id);
          }
          bridge.playSfx?.(fxResult.battleSpec ? 'alert' : 'uiBlip');
          bridge.saveAndRefresh();

          bridge.showResultModal({
            badge: card.puzzle ? 'PUZZLE' : 'CHARTER',
            badgeKind: fxResult.battleSpec ? 'danger' : 'info',
            title: card.title,
            speaker: `${card.speaker} · ${card.role}`,
            body: ch.resultText,
            deltas,
            onContinue: () => {
              if (fxResult.battleSpec) {
                bridge.startBattle(fxResult.battleSpec);
              } else {
                render();
              }
            },
          });
        });

        choicesWrap.appendChild(btn);
      });

      el.appendChild(choicesWrap);
      grid.appendChild(el);
    });

    root.appendChild(grid);
  }

  function buildPuzzleWidget(card) {
    const box = document.createElement('div');
    box.className = 'planet-puzzle-box';
    const isWager = card.puzzle.type === 'signal-wager';

    const label = document.createElement('div');
    label.className = 'planet-puzzle-label';
    label.textContent = isWager ? 'Signal Wager Console' : 'Harmonic Tuner';
    box.appendChild(label);

    const prompt = document.createElement('div');
    prompt.className = 'planet-puzzle-prompt';
    prompt.textContent = card.puzzle.prompt;
    box.appendChild(prompt);

    if (isWager) {
      const row = document.createElement('div');
      row.className = 'wager-dice-row';
      const currentRoll = wagerRolls[card.id] || ['--', '--'];
      const dieA = document.createElement('span');
      dieA.className = 'wager-die';
      dieA.textContent = currentRoll[0];
      const dieB = document.createElement('span');
      dieB.className = 'wager-die';
      dieB.textContent = currentRoll[1];

      const scanBtn = document.createElement('button');
      scanBtn.type = 'button';
      scanBtn.className = 'harmonic-tone-btn';
      scanBtn.textContent = 'Sample Transponder Dice';
      scanBtn.addEventListener('click', () => {
        bridge.playSfx?.('focus');
        const r1 = 1 + Math.floor(Math.random() * 6);
        const r2 = 1 + Math.floor(Math.random() * 6);
        wagerRolls[card.id] = [`D${r1}`, `D${r2}`];
        dieA.textContent = `D${r1}`;
        dieB.textContent = `D${r2}`;
      });

      row.appendChild(dieA);
      row.appendChild(dieB);
      row.appendChild(scanBtn);
      box.appendChild(row);
    } else {
      const barsWrap = document.createElement('div');
      barsWrap.className = 'harmonic-wave-bars';
      const activeIdx = harmonicSelections[card.id] ?? 0;
      const barEls = [0, 1, 2, 3, 4].map((i) => {
        const b = document.createElement('div');
        b.className = 'harmonic-bar';
        b.style.height = `${8 + ((i + activeIdx) % 4) * 5}px`;
        barsWrap.appendChild(b);
        return b;
      });
      box.appendChild(barsWrap);

      const controls = document.createElement('div');
      controls.className = 'harmonic-controls';
      ['Low Pulse', 'Mid Band', 'High Phase'].forEach((name, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `harmonic-tone-btn ${activeIdx === idx ? 'active' : ''}`;
        btn.textContent = name;
        btn.addEventListener('click', () => {
          harmonicSelections[card.id] = idx;
          bridge.playSfx?.('focus');
          controls.querySelectorAll('.harmonic-tone-btn').forEach((b, j) => {
            b.classList.toggle('active', j === idx);
          });
          barEls.forEach((bar, i) => {
            bar.style.height = `${6 + ((i * (idx + 1) + idx * 2) % 5) * 4}px`;
            bar.style.background = idx === 1 ? '#a78bfa' : idx === 2 ? '#34d399' : '#38bdf8';
          });
        });
        controls.appendChild(btn);
      });
      box.appendChild(controls);
    }

    return box;
  }

  function renderShipyardTab(root) {
    const wrap = document.createElement('div');
    wrap.className = 'planet-section-grid';

    // 1. Repair Bay Card
    let repairPoints = 0;
    state.fleet.forEach((s) => {
      const e = getEffectiveShipStats(state, s);
      repairPoints += Math.max(0, e.maxHull - s.hull) + Math.max(0, e.maxShield - s.shield);
    });
    const repairCost = repairPoints * 2;
    const repairCard = document.createElement('article');
    repairCard.className = 'planet-card';
    repairCard.innerHTML = `
      <div class="planet-card-head">
        <h3 class="planet-card-title">Fleet Repair &amp; Recharge Bay</h3>
      </div>
      <p class="planet-card-body">
        ${repairPoints > 0
          ? `Fleet requires ${repairPoints} hull/shield points restored. Full service costs ${repairCost} Credits.`
          : 'All ships in your fleet are at 100% hull and shield integrity.'}
      </p>
      <div class="planet-choices">
        <button id="btnRepairFleet" class="planet-action-btn gold" type="button" ${
          repairPoints === 0 || state.credits < repairCost ? 'disabled' : ''
        }>
          ${repairPoints === 0 ? 'Fleet Fully Repaired' : `Repair All Ships (${repairCost} CR)`}
        </button>
      </div>
    `;
    repairCard.querySelector('#btnRepairFleet')?.addEventListener('click', () => {
      const res = repairFleet(state);
      bridge.playSfx?.(res.ok ? 'credits' : 'alert');
      bridge.addTicker?.(res.msg, res.ok ? 'pos' : 'neg');
      bridge.saveAndRefresh();
      render();
    });
    wrap.appendChild(repairCard);

    // 2. Ship Upgrades with Live Stat Previews
    if (!state.fleet.some((s) => s.uid === selectedShipUid)) {
      selectedShipUid = state.fleet[0]?.uid;
    }
    const ship = state.fleet.find((s) => s.uid === selectedShipUid) || state.fleet[0];
    const upgradeCard = document.createElement('article');
    upgradeCard.className = 'planet-card';
    upgradeCard.innerHTML = `<div class="planet-card-head"><h3 class="planet-card-title">Refit &amp; Upgrade Bay</h3></div>`;

    if (ship) {
      const selector = document.createElement('div');
      selector.className = 'planet-ship-selector';
      state.fleet.forEach((s) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `planet-ship-chip ${s.uid === ship.uid ? 'active' : ''}`;
        chip.textContent = `${s.name}${s.uid === state.flagshipUid ? ' ★' : ''}`;
        chip.addEventListener('click', () => {
          bridge.playSfx?.('uiBlip');
          selectedShipUid = s.uid;
          render();
        });
        selector.appendChild(chip);
      });
      upgradeCard.appendChild(selector);

      const eff = getEffectiveShipStats(state, ship);
      const specRow = document.createElement('div');
      specRow.className = 'planet-spec-row';
      specRow.textContent = `Hull ${Math.round(ship.hull)}/${eff.maxHull} · Shield ${Math.round(ship.shield)}/${eff.maxShield} · Guns ${eff.guns} · Speed ${eff.speed}`;
      upgradeCard.appendChild(specRow);

      const upList = document.createElement('div');
      upList.style.display = 'flex';
      upList.style.flexDirection = 'column';
      upList.style.gap = '8px';

      Object.values(UPGRADES).forEach((upg) => {
        const tier = Number(ship.upgrades?.[upg.key]) || 0;
        const isMax = tier >= upg.maxTier;
        const cost = upg.baseCost + upg.stepCost * tier;
        const currentVal =
          upg.key === 'guns'
            ? eff.guns
            : upg.key === 'speed'
            ? eff.speed
            : upg.key === 'hull'
            ? eff.maxHull
            : eff.maxShield;
        const nextVal = Number((currentVal + upg.delta).toFixed(2));

        const row = document.createElement('div');
        row.className = 'planet-upgrade-row';
        row.innerHTML = `
          <div>
            <div style="font-weight:700;font-size:0.86rem;">${upg.name} <span class="mono" style="color:#94a3b8;font-size:0.75rem;">T${tier}/${upg.maxTier}</span></div>
            <div class="planet-preview-delta">${isMax ? `Maxed (${currentVal})` : `${currentVal} → ${nextVal} (+${upg.delta})`}</div>
          </div>
          <button class="planet-action-btn" type="button" ${isMax || state.credits < cost ? 'disabled' : ''}>
            ${isMax ? 'Max' : `${cost} CR`}
          </button>
        `;
        row.querySelector('button').addEventListener('click', () => {
          const res = buyUpgrade(state, ship.uid, upg.key);
          bridge.playSfx?.(res.ok ? 'credits' : 'alert');
          bridge.addTicker?.(res.msg, res.ok ? 'pos' : 'neg');
          bridge.saveAndRefresh();
          render();
        });
        upList.appendChild(row);
      });
      upgradeCard.appendChild(upList);
    }
    wrap.appendChild(upgradeCard);

    // 3. Shipyard Hulls
    if ((planet.shipyardIds || []).length > 0) {
      planet.shipyardIds.forEach((cid) => {
        const design = SHIP_CLASSES[cid];
        if (!design) return;
        const fleetFull = state.fleet.length >= 4;
        const card = document.createElement('article');
        card.className = 'planet-card';
        card.innerHTML = `
          <div class="planet-card-head">
            <div>
              <h3 class="planet-card-title">${design.name}</h3>
              <span class="planet-card-speaker">${design.role}</span>
            </div>
            <span class="mono" style="color:#fbbf24;font-weight:700;">${design.cost} CR</span>
          </div>
          <p class="planet-card-body">${design.desc}</p>
          <div class="planet-spec-row">
            <span>Hull ${design.hull}</span>
            <span>Shield ${design.shield}</span>
            <span>Guns ${design.guns}</span>
            <span>Speed ${design.speed}</span>
          </div>
          <div class="planet-choices">
            <button class="planet-action-btn gold" type="button" ${fleetFull || state.credits < design.cost ? 'disabled' : ''}>
              ${fleetFull ? 'Fleet Full (4/4)' : `Commission ${design.name} (${design.cost} CR)`}
            </button>
          </div>
        `;
        card.querySelector('button').addEventListener('click', () => {
          const res = buyShip(state, cid);
          bridge.playSfx?.(res.ok ? 'credits' : 'alert');
          bridge.addTicker?.(res.msg, res.ok ? 'pos' : 'neg');
          bridge.saveAndRefresh();
          render();
        });
        wrap.appendChild(card);
      });
    }

    root.appendChild(wrap);
  }

  function renderTradeTab(root) {
    const grid = document.createElement('div');
    grid.className = 'planet-section-grid';

    (planet.tradeGoods || []).forEach((good) => {
      const held = Number(state.cargo?.[good.id]) || 0;
      const card = document.createElement('article');
      card.className = 'planet-card';
      card.innerHTML = `
        <div class="planet-card-head">
          <div>
            <h3 class="planet-card-title">${good.name}</h3>
            <span class="planet-card-speaker">In Hold: <span class="mono">${held}</span></span>
          </div>
        </div>
        <p class="planet-card-body">${good.desc}</p>
        <div class="planet-spec-row">
          <span>Buy: ${good.buyPrice} CR</span>
          <span>Sell: ${good.sellPrice} CR</span>
        </div>
        <div style="display:flex;gap:8px;margin-top:auto;">
          <button class="planet-action-btn" data-act="buy" type="button" style="flex:1;" ${state.credits < good.buyPrice ? 'disabled' : ''}>
            Buy (${good.buyPrice} CR)
          </button>
          <button class="planet-action-btn gold" data-act="sell" type="button" style="flex:1;" ${held < 1 ? 'disabled' : ''}>
            Sell (+${good.sellPrice} CR)
          </button>
        </div>
      `;
      card.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          const res = tradeGood(state, planetId, good.id, btn.dataset.act);
          bridge.playSfx?.(res.ok ? 'credits' : 'alert');
          bridge.addTicker?.(res.msg, res.ok ? 'pos' : 'neg');
          bridge.saveAndRefresh();
          render();
        });
      });
      grid.appendChild(card);
    });

    root.appendChild(grid);
  }

  function renderCrewTab(root) {
    const roster = CREW_ROSTER.filter((c) => (c.planetIds || []).includes(planetId));
    if (!roster.length) {
      root.innerHTML = `<div class="planet-empty">No specialists are currently seeking berths at ${planet.name}.</div>`;
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'planet-section-grid';

    roster.forEach((person) => {
      const hired = state.crew.includes(person.id);
      const card = document.createElement('article');
      card.className = 'planet-card';
      card.innerHTML = `
        <div class="planet-card-head">
          <div>
            <h3 class="planet-card-title">${person.name}</h3>
            <span class="planet-card-speaker">${person.role}</span>
          </div>
          <span class="mono" style="color:${hired ? '#34d399' : '#fbbf24'};font-weight:700;">
            ${hired ? 'ABOARD' : `${person.cost} CR`}
          </span>
        </div>
        <p class="planet-card-body">${person.desc}</p>
        <div class="planet-choices">
          <button class="planet-action-btn gold" type="button" ${hired || state.credits < person.cost ? 'disabled' : ''}>
            ${hired ? 'Serving in Fleet' : `Recruit (${person.cost} CR)`}
          </button>
        </div>
      `;
      card.querySelector('button').addEventListener('click', () => {
        const res = recruitCrew(state, person.id);
        bridge.playSfx?.(res.ok ? 'credits' : 'alert');
        bridge.addTicker?.(res.msg, res.ok ? 'pos' : 'neg');
        bridge.saveAndRefresh();
        render();
      });
      grid.appendChild(card);
    });

    root.appendChild(grid);
  }

  render();
}

export const renderPlanetUI = openPlanetUI;
export const mountPlanetUI = openPlanetUI;
export default openPlanetUI;
