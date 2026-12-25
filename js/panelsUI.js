import { SECTORS, PLANETS, FACTIONS, SHIP_CLASSES } from './worldData.js';
import {
  canUnlockSector,
  getGloryRank,
  getFactionStance,
  getFleetTotals,
  getFlagship,
  getEffectiveShipStats,
  setFlagship,
  setFormation,
} from './state.js';

const STYLE = `
.cmd-shell{--line:rgba(147,171,205,.18);--muted:#91a2bc;--cyan:#73d9f4;position:relative;width:min(1120px,100%);height:100%;margin:auto;padding:clamp(16px,3vw,34px);overflow:auto;background:radial-gradient(ellipse at 82% 0%,rgba(38,77,120,.2),transparent 42%),linear-gradient(145deg,rgba(8,15,29,.97),rgba(7,11,22,.96));color:#eef5ff;font-family:Inter,system-ui,sans-serif;box-sizing:border-box}
.cmd-shell *{box-sizing:border-box}.cmd-top{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;margin-bottom:24px}.cmd-eyebrow{font:700 10px 'JetBrains Mono',monospace;letter-spacing:.22em;text-transform:uppercase;color:#76cfe8}.cmd-title{font:700 clamp(26px,4vw,40px) 'Space Grotesk',sans-serif;letter-spacing:-.04em;margin:5px 0 4px}.cmd-subtitle{margin:0;color:var(--muted);font-size:13px;line-height:1.55}.cmd-close,.cmd-button,.cmd-select{font:600 13px Inter,system-ui,sans-serif;color:#eaf4ff;background:rgba(19,31,51,.88);border:1px solid var(--line);border-radius:11px;min-height:44px;padding:0 15px;cursor:pointer;transition:background .16s,border-color .16s,transform .16s}.cmd-close:hover,.cmd-button:hover,.cmd-select:hover{background:#1b2b45;border-color:rgba(115,217,244,.5)}.cmd-close:active,.cmd-button:active{transform:translateY(1px)}.cmd-close{white-space:nowrap}.cmd-button.primary{background:linear-gradient(120deg,#167c9a,#2867a0);border-color:#45bddb}.cmd-button.warn{border-color:rgba(244,152,112,.4);color:#ffc19d}.cmd-button:disabled{opacity:.45;cursor:not-allowed}.cmd-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.cmd-card{background:linear-gradient(145deg,rgba(19,30,49,.86),rgba(11,20,36,.9));border:1px solid var(--line);border-radius:16px;padding:17px;min-width:0}.cmd-card h3{margin:0 0 6px;font:700 16px 'Space Grotesk',sans-serif}.cmd-card p{color:var(--muted);font-size:12px;line-height:1.55;margin:5px 0}.cmd-row{display:flex;gap:10px;align-items:center;justify-content:space-between}.cmd-badge{font:700 10px 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:#9be8f6;padding:6px 8px;border-radius:7px;background:rgba(78,180,205,.12);border:1px solid rgba(115,217,244,.2);white-space:nowrap}.cmd-badge.locked{color:#f2b28b;background:rgba(204,109,69,.12);border-color:rgba(244,152,112,.23)}.cmd-badge.safe{color:#94e4bd}.cmd-meta{font:11px 'JetBrains Mono',monospace;color:#9bb0ca}.cmd-planet-list{display:flex;gap:6px;flex-wrap:wrap;margin:13px 0 15px}.cmd-planet{font-size:11px;color:#c5d2e6;border-radius:20px;padding:5px 8px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.07)}.cmd-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.cmd-gate{border-top:1px solid var(--line);margin-top:13px;padding-top:12px;display:flex;align-items:center;justify-content:space-between;gap:10px}.cmd-gate small{color:var(--muted)}.cmd-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin:0 0 15px}.cmd-stat{padding:12px;border-radius:12px;background:rgba(5,12,24,.46);border:1px solid var(--line)}.cmd-stat label{display:block;color:var(--muted);font:10px 'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:.08em}.cmd-stat strong{display:block;margin-top:5px;font:700 17px 'JetBrains Mono',monospace}.cmd-ship{display:grid;grid-template-columns:62px minmax(0,1fr) auto;gap:13px;align-items:center}.cmd-ship-icon{width:58px;height:58px;display:grid;place-items:center;border-radius:13px;background:rgba(81,150,185,.1);border:1px solid rgba(105,201,222,.18)}.cmd-ship-icon svg{width:44px;height:44px;overflow:visible}.cmd-ship h3{margin:0 0 3px}.cmd-ship .cmd-meta{line-height:1.65}.cmd-ship-controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}.cmd-select{appearance:none;min-width:128px;padding-right:25px}.cmd-section-title{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:21px 0 10px}.cmd-section-title h3{margin:0;font:700 17px 'Space Grotesk',sans-serif}.cmd-section-title span{font:11px 'JetBrains Mono',monospace;color:var(--muted)}.cmd-empty{padding:19px;border:1px dashed var(--line);border-radius:13px;text-align:center;color:var(--muted);font-size:13px}.cmd-list{display:grid;gap:9px}.cmd-list-item{padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:rgba(9,17,31,.46);display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.cmd-list-item strong{display:block;font-size:13px}.cmd-list-item p{margin:3px 0 0}.cmd-list-item time{flex:none;color:#8296b1;font:10px 'JetBrains Mono',monospace}.cmd-faction{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:12px;align-items:center}.cmd-faction+.cmd-faction{margin-top:8px}.cmd-rule{height:1px;background:var(--line);margin:18px 0}.cmd-menu-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}.cmd-menu-tile{padding:18px;border-radius:15px;text-align:left;min-height:118px}.cmd-menu-tile strong{display:block;font:700 17px 'Space Grotesk',sans-serif;margin-bottom:6px}.cmd-menu-tile span{display:block;color:var(--muted);font-size:12px;line-height:1.5}.cmd-confirm{position:fixed;z-index:5;inset:0;display:grid;place-items:center;padding:18px;background:rgba(1,4,10,.78);backdrop-filter:blur(8px)}.cmd-confirm-card{width:min(440px,100%);padding:24px;border-radius:18px;background:#101b2c;border:1px solid rgba(255,255,255,.16);box-shadow:0 24px 80px #0009}.cmd-confirm-card h2{font:700 24px 'Space Grotesk',sans-serif;margin:0 0 9px}.cmd-confirm-card p{font-size:13px;line-height:1.6;color:#aab8ca}.cmd-confirm-actions{display:flex;justify-content:flex-end;gap:9px;margin-top:20px}.cmd-key{font:10px 'JetBrains Mono',monospace;color:#9db1c8;border:1px solid var(--line);border-radius:4px;padding:2px 5px}
@media(max-width:700px){.cmd-shell{padding:calc(16px + env(safe-area-inset-top)) 14px calc(18px + env(safe-area-inset-bottom))}.cmd-top{margin-bottom:17px}.cmd-grid{grid-template-columns:1fr}.cmd-stats{grid-template-columns:repeat(2,1fr)}.cmd-ship{grid-template-columns:48px minmax(0,1fr)}.cmd-ship-icon{width:46px;height:46px}.cmd-ship-icon svg{width:36px;height:36px}.cmd-ship-controls{grid-column:1/-1;justify-content:flex-start;padding-top:5px}.cmd-menu-grid{grid-template-columns:1fr}.cmd-menu-tile{min-height:94px}.cmd-card{padding:14px}}
`;

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const number = (v) => Number.isFinite(Number(v)) ? Math.round(Number(v)).toLocaleString() : '0';
const getRank = (state) => getGloryRank(state.glory) || { title: 'Free Captain', perk: 'Your charter is yours to shape.', nextRank: null };

function shell(title, subtitle, panel) {
  return `<style>${STYLE}</style><main class="cmd-shell" data-panel="${escapeHtml(panel)}"><header class="cmd-top"><div><div class="cmd-eyebrow">Starfarer command / ${escapeHtml(panel)}</div><h1 class="cmd-title">${escapeHtml(title)}</h1><p class="cmd-subtitle">${escapeHtml(subtitle)}</p></div><button class="cmd-close" type="button" data-action="close" aria-label="Return to space">← <span>Return to Space</span></button></header><div class="cmd-content"></div></main>`;
}

function button(text, action, attrs = '') {
  const classes = attrs.match(/class="([^"]*)"/)?.[1] || '';
  const cleanAttrs = attrs.replace(/class="[^"]*"\s*/, '');
  return `<button type="button" class="cmd-button ${classes.includes('primary') ? 'primary' : ''} ${classes}" data-action="${escapeHtml(action)}" ${cleanAttrs}>${text}</button>`;
}
function sectorUnlocked(state, id) { try { return canUnlockSector(state, id) || { unlocked: id === state.sectorId, reason: 'Route unavailable.' }; } catch { return { unlocked: id === state.sectorId, reason: 'Route status unavailable.' }; } }

function chartMarkup(state) {
  const sectors = Object.values(SECTORS || {});
  const current = state.sectorId;
  return `<div class="cmd-grid">${sectors.map((sector) => {
    const access = sectorUnlocked(state, sector.id);
    const here = sector.id === current;
    const planets = (sector.planetIds || []).map((pid) => PLANETS[pid]).filter(Boolean);
    const gates = sector.gates || [];
    return `<section class="cmd-card"><div class="cmd-row"><div><h3>${escapeHtml(sector.name)}</h3><p>${escapeHtml(sector.tagline || '')}</p></div><span class="cmd-badge ${access.unlocked ? 'safe' : 'locked'}">${here ? 'Current sector' : access.unlocked ? 'Charted' : 'Locked'}</span></div><p class="cmd-meta">DANGER ${escapeHtml(sector.danger ?? '—')} · ${planets.length} worlds</p><div class="cmd-planet-list">${planets.map((p) => access.unlocked ? `<button type="button" class="cmd-planet" data-action="planet:${p.id}" title="Warp to ${escapeHtml(p.name)}">✦ ${escapeHtml(p.name)} · warp</button>` : `<span class="cmd-planet">✦ ${escapeHtml(p.name)}</span>`).join('')}</div>${!access.unlocked ? `<p class="cmd-meta">${escapeHtml(access.reason || 'A charter milestone is required.')}</p>` : ''}<div class="cmd-actions">${here ? `<span class="cmd-meta">You are in this sector.</span>` : button('Warp to sector', `warp:${sector.id}`, access.unlocked ? 'class="cmd-button primary"' : 'disabled')}</div>${gates.map((gate) => {
      const target = SECTORS[gate.toSectorId];
      const targetAccess = target ? sectorUnlocked(state, target.id) : { unlocked: false, reason: 'Unknown destination' };
      return `<div class="cmd-gate"><div><strong>${escapeHtml(gate.label || 'Jump gate')}</strong><br><small>${escapeHtml(target?.name || 'Unknown sector')} · ${escapeHtml(targetAccess.unlocked ? 'Lane open' : targetAccess.reason)}</small></div>${button(targetAccess.unlocked ? 'Take gate' : 'Locked', `warp:${gate.toSectorId}`, targetAccess.unlocked ? 'class="cmd-button"' : 'disabled')}</div>`;
    }).join('')}</section>`;
  }).join('')}</div><section class="cmd-card" style="margin-top:14px"><div class="cmd-row"><div><h3>Chart notes</h3><p>Choose an open sector to travel by jump drive. Planet names mark known landfall destinations; sector unlocks follow your Glory and charter flags.</p></div><span class="cmd-badge">${escapeHtml(SECTORS[current]?.name || current)}</span></div></section>`;
}

function shipSvg(shipClass, index) {
  const color = ['#7bdff2', '#b6a4ff', '#e9c779', '#8ee2bb'][index % 4];
  const shape = shipClass?.shape || 'dart';
  const wings = shape.includes('wing') || shape.includes('kite') || shape.includes('broad');
  const broad = shape.includes('heavy') || shape.includes('broad') || shape.includes('barge');
  const points = broad ? '8,22 20,14 27,8 30,18 42,20 30,22 27,32 20,26' : wings ? '7,22 21,18 27,8 30,18 43,22 30,26 27,36 21,26' : '9,22 24,18 29,7 33,18 43,22 33,26 29,37 24,26';
  return `<svg viewBox="0 0 50 44" role="img" aria-label="${escapeHtml(shipClass?.name || 'Ship')} silhouette"><path d="M${points}" fill="${color}" fill-opacity=".2" stroke="${color}" stroke-width="1.7" stroke-linejoin="round"/><path d="M27 18l8 4-8 4-4-4z" fill="${color}"/><path d="M${broad ? '10 22h-5m40 0h-4' : '12 22h-7m40 0h-7'}" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/><circle cx="28" cy="22" r="1.2" fill="#effaff"/></svg>`;
}

function fleetMarkup(state) {
  const totals = getFleetTotals(state) || {};
  const fleet = Array.isArray(state.fleet) ? state.fleet : [];
  const options = ['wedge', 'line', 'shell'];
  return `<div class="cmd-stats"><div class="cmd-stat"><label>Ships</label><strong>${number(totals.ships ?? fleet.length)} / ${number(totals.maxShips ?? 4)}</strong></div><div class="cmd-stat"><label>Fleet hull</label><strong>${number(totals.hull)} / ${number(totals.maxHull)}</strong></div><div class="cmd-stat"><label>Fleet shield</label><strong>${number(totals.shield)} / ${number(totals.maxShield)}</strong></div><div class="cmd-stat"><label>Guns · avg speed</label><strong>${number(totals.guns)} · ${number(totals.avgSpeed)}</strong></div></div><section class="cmd-card"><div class="cmd-row"><div><h3>Formation command</h3><p>Set how your escorts hold station and share exposure.</p></div><select class="cmd-select" data-action="formation" aria-label="Fleet formation">${options.map((f) => `<option value="${f}" ${state.formation === f ? 'selected' : ''}>${f[0].toUpperCase() + f.slice(1)}</option>`).join('')}</select></div></section><div class="cmd-section-title"><h3>Chartered ships</h3><span>${fleet.length} active</span></div><div class="cmd-list">${fleet.map((ship, index) => {
    const cls = SHIP_CLASSES[ship.classId] || {};
    const stats = getEffectiveShipStats(state, ship) || {};
    const flagship = ship.uid === state.flagshipUid;
    return `<article class="cmd-card cmd-ship"><div class="cmd-ship-icon">${shipSvg(cls, index)}</div><div><h3>${escapeHtml(ship.name || cls.name || 'Chartered ship')}${flagship ? ' <span class="cmd-badge">Flagship</span>' : ''}</h3><div class="cmd-meta">${escapeHtml(cls.role || 'Escort')} · H ${number(ship.hull)}/${number(stats.maxHull)} · S ${number(ship.shield)}/${number(stats.maxShield)}<br>Guns ${number(stats.guns)} · Speed ${number(stats.speed)}</div></div><div class="cmd-ship-controls">${flagship ? '<span class="cmd-badge safe">Commanding</span>' : button('Make flagship', `flagship:${ship.uid}`, 'class="cmd-button"')}</div></article>`;
  }).join('')}</div><p class="cmd-subtitle" style="margin-top:12px">Ships keep their own hull and shield values between sorties. Fleet totals include current condition and installed refits.</p>`;
}

function logMarkup(state) {
  const rank = getRank(state);
  const factions = Object.values(FACTIONS || {});
  const log = state.log || {};
  const contracts = log.contracts || [];
  const favours = log.favours || [];
  const grudges = log.grudges || [];
  const chronicle = log.chronicle || [];
  const list = (items, empty, render) => items.length ? `<div class="cmd-list">${items.map(render).join('')}</div>` : `<div class="cmd-empty">${empty}</div>`;
  return `<section class="cmd-card"><div class="cmd-row"><div><div class="cmd-eyebrow">Glory ${number(state.glory)}</div><h3 style="font-size:22px;margin-top:5px">${escapeHtml(rank.title)}</h3><p>${escapeHtml(rank.perk || '')}</p></div><span class="cmd-badge">Captain’s record</span></div>${rank.nextRank ? `<p class="cmd-meta" style="margin-top:13px">Next standing: ${escapeHtml(rank.nextRank.title)} · ${number(Math.max(0, rank.nextRank.minGlory - state.glory))} Glory to earn</p>` : '<p class="cmd-meta" style="margin-top:13px">Highest recorded charter rank</p>'}</section><div class="cmd-section-title"><h3>Faction standing</h3><span>REPUTATION</span></div><section class="cmd-card">${factions.map((f) => {
      const rep = Number(state.factions?.[f.id] ?? f.baseRep ?? 0);
      let stance = 'neutral'; try { stance = getFactionStance(state, f.id) || stance; } catch {}
      return `<div class="cmd-faction"><strong>${escapeHtml(f.name)}</strong><span class="cmd-meta">Rep ${rep > 0 ? '+' : ''}${rep}</span><span class="cmd-badge ${stance === 'allied' ? 'safe' : stance === 'hostile' ? 'locked' : ''}">${escapeHtml(stance)}</span></div>`;
    }).join('')}</section><div class="cmd-section-title"><h3>Contracts</h3><span>${contracts.length} recorded</span></div>${list(contracts, 'No active contracts. Offers accepted on your travels appear here.', (item) => `<article class="cmd-list-item"><div><strong>${escapeHtml(item.title || item.name || item.id || 'Contract')}</strong><p>${escapeHtml(item.status || 'Active')} · Reward ${number(item.reward)} cr${item.glory ? ` · ${number(item.glory)} Glory` : ''}</p></div><span class="cmd-badge ${item.status === 'complete' || item.status === 'resolved' ? 'safe' : ''}">${escapeHtml(item.status || 'Active')}</span></article>`)}<div class="cmd-grid" style="margin-top:14px"><section><div class="cmd-section-title"><h3>Favours owed</h3><span>${favours.length}</span></div>${list(favours, 'No favours currently owed.', (item) => `<article class="cmd-list-item"><div><strong>${escapeHtml(typeof item === 'string' ? item : item.title || item.text || item.description || 'Recorded favour')}</strong>${typeof item === 'object' && item.status ? `<p>${escapeHtml(item.status)}</p>` : ''}</div><span class="cmd-badge">OATH</span></article>`)}</section><section><div class="cmd-section-title"><h3>Grudges</h3><span>${grudges.length}</span></div>${list(grudges, 'No active grudges.', (item) => `<article class="cmd-list-item"><div><strong>${escapeHtml(typeof item === 'string' ? item : item.title || item.text || item.description || 'Recorded grudge')}</strong>${typeof item === 'object' && item.status ? `<p>${escapeHtml(item.status)}</p>` : ''}</div><span class="cmd-badge locked">OPEN</span></article>`)}</section></div><div class="cmd-section-title"><h3>Chronicle</h3><span>${chronicle.length} entries</span></div>${list(chronicle, 'Your charter’s milestones and defining choices will be entered here.', (item, i) => `<article class="cmd-list-item"><div><strong>${escapeHtml(typeof item === 'string' ? item : item.text || item.title || 'Charter milestone')}</strong></div><time>${String(i + 1).padStart(2, '0')}</time></article>`)}`;
}

function menuMarkup(state, bridge) {
  const muted = bridge?.isMuted?.() ?? false;
  return `<section class="cmd-card"><div class="cmd-row"><div><h3>Shipboard systems</h3><p>Sound effects are synthesized locally and your preference is saved on this device.</p></div>${button(muted ? '🔇 Sound Off' : '🔊 Sound On', 'sound', 'class="cmd-button primary" aria-pressed="' + muted + '"')}</div></section><div class="cmd-section-title"><h3>Captain’s menu</h3><span>CHARTER ${escapeHtml(state.version || 'ACTIVE')}</span></div><div class="cmd-menu-grid"><button type="button" class="cmd-button cmd-menu-tile" data-action="howto"><strong>How to Play</strong><span>Flight controls, landing, jump gates, fleet command, and combat.</span></button><a class="cmd-button cmd-menu-tile" href="/library" target="_blank" rel="noopener"><strong>Open the Library ↗</strong><span>Return to Eight Stories and the wider reading library.</span></a><button type="button" class="cmd-button cmd-menu-tile warn" data-action="confirm-reset"><strong>Start a New Charter</strong><span>Reset your credits, fleet, discoveries, and log after confirmation.</span></button></div><div class="cmd-rule"></div><p class="cmd-subtitle">Your current charter is saved automatically after meaningful changes.</p>`;
}

function howtoMarkup() {
  return `<section class="cmd-card"><h3>Fly and explore</h3><p><span class="cmd-key">W</span> / <span class="cmd-key">↑</span> thrust · <span class="cmd-key">A</span> <span class="cmd-key">D</span> turn · mouse to aim · <span class="cmd-key">Space</span> fire. On touch screens, drag the flight field or use the virtual stick and action buttons.</p><p>Approach a world and press <span class="cmd-key">E</span> or tap its Land prompt. The Chart opens with <span class="cmd-key">Tab</span>; Fleet with <span class="cmd-key">F</span>; Log with <span class="cmd-key">L</span>; <span class="cmd-key">Esc</span> opens or closes the menu.</p></section><section class="cmd-card" style="margin-top:12px"><h3>Build your charter</h3><p>At a shipyard, buy ships and refits with Credits. Choose your flagship and formation in Fleet Command. Glory unlocks new routes; faction standing and your choices affect how people receive you.</p><p>Contracts, favours, grudges, and major milestones persist in the Captain’s Log. In battle, keep an eye on hull and shields, focus hostile targets, and retreat if the fleet is in danger.</p></section><div class="cmd-actions" style="margin-top:15px">${button('Back to Menu', 'menu', 'class="cmd-button primary"')}</div>`;
}

export function openPanel(overlay, state, panelName, bridge = {}) {
  const render = (name = panelName) => {
    let title; let subtitle; let content;
    if (name === 'chart') { title = 'Sector Chart'; subtitle = 'Four regions, ten known worlds, and the lanes between them.'; content = chartMarkup(state); }
    else if (name === 'fleet') { title = 'Fleet Command'; subtitle = 'Assign your command ship and set the formation your escorts will fly.'; content = fleetMarkup(state); }
    else if (name === 'log') { title = 'Captain’s Log'; subtitle = 'The standing, obligations, and choices carried by your charter.'; content = logMarkup(state); }
    else if (name === 'howto') { title = 'How to Play'; subtitle = 'A quick guide to flying, exploring, and commanding your fleet.'; content = howtoMarkup(); }
    else { title = 'Shipboard Menu'; subtitle = 'Sound, controls, and charter options.'; content = menuMarkup(state, bridge); name = 'menu'; }
    overlay.innerHTML = shell(title, subtitle, name);
    overlay.querySelector('.cmd-content').innerHTML = content;
  };
  render(panelName);
  overlay.onclick = (event) => {
    const actionEl = event.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    if (action === 'close') { bridge.closePanels?.(); return; }
    if (action === 'howto') { render('howto'); return; }
    if (action === 'menu') { render('menu'); return; }
    if (action === 'sound') { bridge.toggleMute?.(); render('menu'); bridge.saveAndRefresh?.(); return; }
    if (action === 'confirm-reset') { showResetConfirmation(overlay, bridge); return; }
    if (action.startsWith('warp:')) { const id = action.slice(5); if (sectorUnlocked(state, id).unlocked) bridge.warpTo?.(id); return; }
    if (action.startsWith('planet:')) {
      const planetId = action.slice(7);
      const planet = PLANETS[planetId];
      if (planet && sectorUnlocked(state, planet.sectorId).unlocked) bridge.warpTo?.(planet.sectorId, planetId);
      return;
    }
    if (action.startsWith('flagship:')) {
      if (setFlagship(state, action.slice(9))) { bridge.saveAndRefresh?.(); render('fleet'); }
      return;
    }
  };
  overlay.onchange = (event) => {
    const select = event.target.closest('[data-action="formation"]');
    if (select && setFormation(state, select.value)) { bridge.saveAndRefresh?.(); render('fleet'); }
  };
}

function showResetConfirmation(overlay, bridge) {
  overlay.querySelector('.cmd-confirm')?.remove();
  const modal = document.createElement('div');
  modal.className = 'cmd-confirm';
  modal.setAttribute('role', 'alertdialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'reset-title');
  modal.innerHTML = `<div class="cmd-confirm-card"><div class="cmd-eyebrow">Permanent charter reset</div><h2 id="reset-title">Start a new game?</h2><p>Your current credits, ships, faction standing, contracts, discoveries, and chronicle will be replaced by a fresh charter. This cannot be undone.</p><div class="cmd-confirm-actions"><button type="button" class="cmd-button" data-reset="cancel">Keep charter</button><button type="button" class="cmd-button warn" data-reset="confirm">Reset charter</button></div></div>`;
  overlay.appendChild(modal);
  modal.addEventListener('click', (event) => {
    if (event.target === modal || event.target.closest('[data-reset="cancel"]')) { modal.remove(); return; }
    if (event.target.closest('[data-reset="confirm"]')) { modal.remove(); bridge.resetGame?.(); }
  });
  modal.querySelector('[data-reset="cancel"]')?.focus();
}

export const renderPanel = openPanel;
export const mountPanel = openPanel;
export default openPanel;
