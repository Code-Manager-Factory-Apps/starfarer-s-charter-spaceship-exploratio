import { FACTIONS, PLANETS, SECTORS, SHIP_CLASSES, UPGRADES, CREW_ROSTER, GLORY_RANKS } from './worldData.js';

export const SAVE_KEY = 'starfarer_charter_save_v1';
export const MUTE_KEY = 'starfarer_mute';
const MAX_FLEET = 4;
const FORMATIONS = ['wedge', 'line', 'shell'];

function shipFor(classId, uid) {
  const design = SHIP_CLASSES[classId] || SHIP_CLASSES.lark;
  return { uid, classId: design.id, name: design.name, hull: design.hull, shield: design.shield,
    upgrades: { guns: 0, shield: 0, hull: 0, speed: 0 } };
}
export function createNewState() {
  const ship = shipFor('lark', 'ship-1');
  return { version: 1, credits: 1400, glory: 0, sectorId: 'vespera', lastPortId: 'calyx',
    shipPos: { x: 2000, y: 2220, angle: -1.5708 }, fleet: [ship], flagshipUid: ship.uid, formation: 'wedge',
    crew: [], cargo: {}, factions: Object.fromEntries(Object.entries(FACTIONS).map(([id, f]) => [id, f.baseRep || 0])),
    flags: {}, seenCards: [], visitedPlanets: [], log: { contracts: [], favours: [], grudges: [], chronicle: [] },
    disabledCount: 0, stats: { battlesWon: 0, shipsDestroyed: 0, planetsVisited: 0, creditsEarned: 0 } };
}
function normalize(raw) {
  const base = createNewState();
  if (!raw || typeof raw !== 'object') return base;
  const s = { ...base, ...raw, shipPos: { ...base.shipPos, ...(raw.shipPos || {}) } };
  s.fleet = Array.isArray(raw.fleet) && raw.fleet.length ? raw.fleet.map((v, i) => {
    const design = SHIP_CLASSES[v.classId] || SHIP_CLASSES.lark;
    return { ...shipFor(design.id, v.uid || 'ship-' + (i + 1)), ...v,
      upgrades: { guns: 0, shield: 0, hull: 0, speed: 0, ...(v.upgrades || {}) } };
  }) : base.fleet;
  s.flagshipUid = s.fleet.some(x => x.uid === raw.flagshipUid) ? raw.flagshipUid : s.fleet[0].uid;
  s.formation = FORMATIONS.includes(raw.formation) ? raw.formation : base.formation;
  s.crew = Array.isArray(raw.crew) ? raw.crew : [];
  s.cargo = raw.cargo && typeof raw.cargo === 'object' ? raw.cargo : {};
  s.factions = { ...base.factions, ...(raw.factions || {}) };
  s.flags = raw.flags && typeof raw.flags === 'object' ? raw.flags : {};
  s.seenCards = Array.isArray(raw.seenCards) ? raw.seenCards : [];
  s.visitedPlanets = Array.isArray(raw.visitedPlanets) ? raw.visitedPlanets : [];
  s.log = { ...base.log, ...(raw.log || {}) };
  Object.keys(base.log).forEach(k => { if (!Array.isArray(s.log[k])) s.log[k] = []; });
  s.stats = { ...base.stats, ...(raw.stats || {}) };
  s.disabledCount = Math.max(0, Number(s.disabledCount) || 0);
  s.credits = Math.max(0, Number(s.credits) || 0);
  s.glory = Math.max(0, Number(s.glory) || 0);
  return s;
}
export function loadState() {
  try { const raw = globalThis.localStorage && globalThis.localStorage.getItem(SAVE_KEY); return raw ? normalize(JSON.parse(raw)) : createNewState(); }
  catch { return createNewState(); }
}
export function saveState(state) {
  try { if (globalThis.localStorage) globalThis.localStorage.setItem(SAVE_KEY, JSON.stringify(state)); return true; }
  catch { return false; }
}
export function resetState() { const state = createNewState(); saveState(state); return state; }
export function getGloryRank(glory) {
  const ranks = [...GLORY_RANKS].sort((a, b) => a.minGlory - b.minGlory);
  let i = 0;
  ranks.forEach((rank, n) => { if (glory >= rank.minGlory) i = n; });
  return { ...(ranks[i] || { minGlory: 0, title: 'Wayfarer', perk: 'Your charter is just beginning.' }), nextRank: ranks[i + 1] || null };
}
export function getFactionStance(state, fid) {
  const raw = state.factions && state.factions[fid];
  const rep = Number(raw && typeof raw === 'object' ? raw.rep : raw) || FACTIONS[fid]?.baseRep || 0;
  return rep >= 30 ? 'allied' : rep <= -25 ? 'hostile' : 'neutral';
}
export function getPlanetState(state, pid) {
  const planet = PLANETS[pid];
  if (!planet) return null;
  const activeChanges = (planet.flagChanges || []).filter(c => Boolean(state.flags[c.flag]));
  const change = activeChanges[activeChanges.length - 1];
  return { planet, stance: getFactionStance(state, planet.factionId), visited: state.visitedPlanets.includes(pid),
    changed: activeChanges.length > 0, statusBadge: change?.statusBadge || null,
    greeting: change?.greetingOverride || null, activeChanges };
}
export function getFlagship(state) { return state.fleet.find(s => s.uid === state.flagshipUid) || state.fleet[0] || null; }
function bonus(state, key) {
  return state.crew.reduce((n, id) => {
    const person = CREW_ROSTER.find(c => c.id === id);
    return n + (person?.bonusKey === key ? person.bonusVal : 0);
  }, 0);
}
export function getEffectiveShipStats(state, ship) {
  if (!ship) return { maxHull: 0, maxShield: 0, guns: 0, speed: 0, shieldRegen: 0 };
  const design = SHIP_CLASSES[ship.classId] || SHIP_CLASSES.lark;
  const level = key => Number(ship.upgrades?.[key]) || 0;
  const add = key => level(key) * (UPGRADES[key]?.delta || 0);
  const mult = key => 1 + bonus(state, key) / 100;
  return { maxHull: Math.round(design.hull + add('hull')), maxShield: Math.round(design.shield + add('shield')),
    guns: Math.round((design.guns + add('guns')) * mult('gunsPct')),
    speed: Number(((design.speed + add('speed')) * mult('speedPct')).toFixed(2)),
    shieldRegen: Number((Math.max(1, design.shield * 0.035) * mult('shieldRegenPct')).toFixed(2)) };
}
export function getFleetTotals(state) {
  const totals = { hull: 0, maxHull: 0, shield: 0, maxShield: 0, guns: 0, avgSpeed: 0 };
  state.fleet.forEach(s => { const e = getEffectiveShipStats(state, s);
    totals.hull += Math.max(0, s.hull); totals.maxHull += e.maxHull; totals.shield += Math.max(0, s.shield);
    totals.maxShield += e.maxShield; totals.guns += e.guns; totals.avgSpeed += e.speed; });
  return { ships: state.fleet.length, maxShips: MAX_FLEET, ...totals,
    avgSpeed: state.fleet.length ? Number((totals.avgSpeed / state.fleet.length).toFixed(2)) : 0 };
}
export function canUnlockSector(state, sid) {
  const sector = SECTORS[sid];
  if (!sector) return { unlocked: false, reason: 'Unknown sector.' };
  if (sid === state.sectorId || state.flags['sector_' + sid + '_unlocked']) return { unlocked: true, reason: 'Sector open.' };
  if (sector.unlockFlag && !state.flags[sector.unlockFlag]) return { unlocked: false, reason: 'Requires charter record: ' + sector.unlockFlag + '.' };
  if (state.glory < (sector.unlockGlory || 0)) return { unlocked: false, reason: 'Requires ' + sector.unlockGlory + ' Glory.' };
  return { unlocked: true, reason: 'Your charter meets the sector requirements.' };
}
export function warpToSector(state, sid, targetPid) {
  const check = canUnlockSector(state, sid);
  if (!check.unlocked) return { ok: false, msg: check.reason };
  const target = targetPid ? PLANETS[targetPid] : null;
  if (targetPid && (!target || target.sectorId !== sid)) return { ok: false, msg: 'That destination is not in this sector.' };
  const gate = SECTORS[state.sectorId]?.gates?.find(g => g.toSectorId === sid);
  if (sid !== state.sectorId && !gate && !state.flags['sector_' + sid + '_unlocked']) return { ok: false, msg: 'No open jump lane reaches that sector yet.' };
  state.sectorId = sid;
  if (target) {
    state.shipPos = { x: target.x + target.radius + 130, y: target.y + 90, angle: -Math.PI / 2 };
    if ((target.services || []).some(x => ['port', 'repair'].includes(x))) state.lastPortId = target.id;
  } else {
    const arrival = SECTORS[sid]?.gates?.[0];
    state.shipPos = { x: arrival?.x ?? 2200, y: arrival?.y ?? 2200, angle: -Math.PI / 2 };
  }
  saveState(state);
  return { ok: true, msg: 'Warp complete: ' + SECTORS[sid].name + '.' };
}
function delta(deltas, label, amount, unit = '') {
  if (amount) deltas.push({ label, value: (amount > 0 ? '+' : '') + amount + unit, kind: amount > 0 ? 'pos' : 'neg' });
}
function ensureLog(state) {
  state.log ||= { contracts: [], favours: [], grudges: [], chronicle: [] };
  ['contracts', 'favours', 'grudges', 'chronicle'].forEach(k => { if (!Array.isArray(state.log[k])) state.log[k] = []; });
}
export function applyEffects(state, fx = {}) {
  const deltas = [], oldCredits = state.credits, oldGlory = state.glory, ship = getFlagship(state), oldHull = ship?.hull;
  if (Number(fx.credits)) {
    state.credits = Math.max(0, state.credits + Number(fx.credits));
    const actual = state.credits - oldCredits; delta(deltas, 'Credits', actual);
    if (actual > 0) state.stats.creditsEarned += actual;
  }
  if (Number(fx.glory)) { state.glory = Math.max(0, state.glory + Number(fx.glory)); delta(deltas, 'Glory', state.glory - oldGlory); }
  if (Number(fx.hull) && ship) {
    ship.hull = Math.max(0, Math.min(getEffectiveShipStats(state, ship).maxHull, ship.hull + Number(fx.hull)));
    delta(deltas, 'Hull', ship.hull - oldHull);
  }
  if (fx.factionRep && typeof fx.factionRep === 'object') Object.entries(fx.factionRep).forEach(([id, amount]) => {
    const raw = state.factions[id], old = Number(raw && typeof raw === 'object' ? raw.rep : raw) || 0;
    const next = Math.max(-100, Math.min(100, old + Number(amount || 0)));
    state.factions[id] = next; delta(deltas, (FACTIONS[id]?.name || id) + ' standing', next - old);
  });
  if (fx.setFlags) Object.entries(fx.setFlags).forEach(([k, v]) => { state.flags[k] = v; });
  if (Array.isArray(fx.clearFlags)) fx.clearFlags.forEach(k => { delete state.flags[k]; });
  ensureLog(state);
  if (fx.addContract) state.log.contracts.push(structuredClone(fx.addContract));
  if (fx.resolveContract) {
    const id = typeof fx.resolveContract === 'string' ? fx.resolveContract : fx.resolveContract.id;
    const contract = state.log.contracts.find(c => c.id === id);
    if (contract) { contract.status = 'complete'; contract.resolvedAt = Date.now(); }
  }
  if (fx.addFavour) state.log.favours.push(structuredClone(fx.addFavour));
  if (fx.addGrudge) state.log.grudges.push(structuredClone(fx.addGrudge));
  if (fx.chronicle) state.log.chronicle.push(typeof fx.chronicle === 'string' ? fx.chronicle : structuredClone(fx.chronicle));
  const unlockSector = fx.unlockSector || null;
  if (unlockSector) state.flags['sector_' + unlockSector + '_unlocked'] = true;
  saveState(state);
  return { deltas, battleSpec: fx.startBattle || null, unlockSector };
}
function result(state, ok, msg, deltas = []) { if (ok) saveState(state); return { ok, msg, deltas }; }
export function buyShip(state, classId) {
  const design = SHIP_CLASSES[classId];
  if (!design) return result(state, false, 'That ship design is unavailable.');
  if (state.fleet.length >= MAX_FLEET) return result(state, false, 'Your fleet is at its four-ship charter limit.');
  if (state.credits < design.cost) return result(state, false, 'Need ' + (design.cost - state.credits) + ' more Credits.');
  state.credits -= design.cost;
  const ship = shipFor(classId, 'ship-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6));
  state.fleet.push(ship);
  return result(state, true, design.name + ' joined your fleet.', [
    { label: 'Credits', value: '-' + design.cost, kind: 'neg' }, { label: 'Fleet', value: '+1 ' + design.name, kind: 'pos' }]);
}
export function buyUpgrade(state, shipUid, statKey) {
  const ship = state.fleet.find(s => s.uid === shipUid), upgrade = UPGRADES[statKey];
  if (!ship || !upgrade || !['guns', 'shield', 'hull', 'speed'].includes(statKey)) return result(state, false, 'That refit cannot be applied.');
  const tier = Number(ship.upgrades[statKey]) || 0;
  if (tier >= upgrade.maxTier) return result(state, false, upgrade.name + ' is already at maximum tier.');
  const cost = upgrade.baseCost + upgrade.stepCost * tier;
  if (state.credits < cost) return result(state, false, 'Need ' + (cost - state.credits) + ' more Credits.');
  const before = getEffectiveShipStats(state, ship);
  state.credits -= cost; ship.upgrades[statKey] = tier + 1;
  const after = getEffectiveShipStats(state, ship);
  if (statKey === 'hull') ship.hull = Math.min(after.maxHull, ship.hull + after.maxHull - before.maxHull);
  if (statKey === 'shield') ship.shield = Math.min(after.maxShield, ship.shield + after.maxShield - before.maxShield);
  const statName = { guns: 'Guns', speed: 'Speed', hull: 'Max Hull', shield: 'Max Shield' }[statKey];
  const gained = statKey === 'guns' ? after.guns - before.guns : statKey === 'speed' ? after.speed - before.speed :
    statKey === 'hull' ? after.maxHull - before.maxHull : after.maxShield - before.maxShield;
  return result(state, true, upgrade.name + ' installed on ' + ship.name + '.', [
    { label: 'Credits', value: '-' + cost, kind: 'neg' }, { label: statName, value: '+' + gained, kind: 'pos' }]);
}
export function recruitCrew(state, crewId) {
  const person = CREW_ROSTER.find(c => c.id === crewId);
  if (!person) return result(state, false, 'That crew member is unavailable.');
  if (state.crew.includes(crewId)) return result(state, false, person.name + ' already serves aboard.');
  if (state.credits < person.cost) return result(state, false, 'Need ' + (person.cost - state.credits) + ' more Credits.');
  state.credits -= person.cost; state.crew.push(crewId);
  return result(state, true, person.name + ' joined the charter.', [
    { label: 'Credits', value: '-' + person.cost, kind: 'neg' }, { label: person.role, value: person.name, kind: 'pos' }]);
}
export function repairFleet(state) {
  let points = 0;
  state.fleet.forEach(s => { const e = getEffectiveShipStats(state, s); points += Math.max(0, e.maxHull - s.hull) + Math.max(0, e.maxShield - s.shield); });
  if (!points) return result(state, false, 'Your fleet is already fully repaired.');
  const cost = points * 2;
  if (state.credits < cost) return result(state, false, 'Full repairs cost ' + cost + ' Credits; you need ' + (cost - state.credits) + ' more.');
  state.credits -= cost;
  state.fleet.forEach(s => { const e = getEffectiveShipStats(state, s); s.hull = e.maxHull; s.shield = e.maxShield; });
  return result(state, true, 'Fleet restored for ' + cost + ' Credits.', [
    { label: 'Credits', value: '-' + cost, kind: 'neg' }, { label: 'Hull / Shield', value: 'Fleet restored', kind: 'pos' }]);
}
export function tradeGood(state, pid, goodId, action) {
  const good = PLANETS[pid]?.tradeGoods?.find(g => g.id === goodId);
  if (!good || !['buy', 'sell'].includes(action)) return result(state, false, 'That trade is unavailable.');
  const count = Number(state.cargo[goodId]) || 0;
  if (action === 'buy') {
    if (state.credits < good.buyPrice) return result(state, false, 'Need ' + (good.buyPrice - state.credits) + ' more Credits.');
    state.credits -= good.buyPrice; state.cargo[goodId] = count + 1;
    return result(state, true, 'Bought 1 ' + good.name + '.', [
      { label: 'Credits', value: '-' + good.buyPrice, kind: 'neg' }, { label: 'Cargo', value: '+1 ' + good.name, kind: 'pos' }]);
  }
  if (count < 1) return result(state, false, 'No ' + good.name + ' in your cargo hold.');
  state.cargo[goodId] = count - 1; state.credits += good.sellPrice; state.stats.creditsEarned += good.sellPrice;
  return result(state, true, 'Sold 1 ' + good.name + '.', [
    { label: 'Credits', value: '+' + good.sellPrice, kind: 'pos' }, { label: 'Cargo', value: '-1 ' + good.name, kind: 'info' }]);
}
export function setFlagship(state, uid) {
  if (!state.fleet.some(s => s.uid === uid)) return false;
  state.flagshipUid = uid; saveState(state); return true;
}
export function setFormation(state, formation) {
  if (!FORMATIONS.includes(formation)) return false;
  state.formation = formation; saveState(state); return true;
}
function portFor(state) {
  return PLANETS[state.lastPortId] || Object.values(PLANETS).find(p => p.sectorId === state.sectorId && (p.services || []).includes('repair')) || PLANETS.calyx;
}
export function applyHullDisabled(state) {
  state.disabledCount += 1;
  const isThirdStrike = state.disabledCount >= 3;
  const creditsLost = Math.min(state.credits, Math.max(100, Math.round(state.credits * (isThirdStrike ? 0.3 : 0.15))));
  state.credits -= creditsLost;
  const cargo = Object.keys(state.cargo).find(k => state.cargo[k] > 0);
  if (cargo) state.cargo[cargo] = 0;
  const flagship = getFlagship(state);
  let escortLostName = null;
  if (flagship && state.fleet.length > 1) {
    const escort = state.fleet.find(s => s.uid !== flagship.uid);
    escortLostName = escort.name; state.fleet = state.fleet.filter(s => s.uid !== escort.uid);
  }
  const port = portFor(state);
  state.sectorId = port.sectorId; state.lastPortId = port.id;
  state.shipPos = { x: port.x + port.radius + 120, y: port.y + 100, angle: -Math.PI / 2 };
  state.fleet.forEach(s => { const e = getEffectiveShipStats(state, s); s.hull = Math.max(1, Math.ceil(e.maxHull * 0.65)); s.shield = Math.ceil(e.maxShield * 0.5); });
  const deltas = [{ label: 'Credits', value: '-' + creditsLost, kind: 'neg' }];
  if (escortLostName) deltas.push({ label: 'Escort', value: 'Lost ' + escortLostName, kind: 'neg' });
  deltas.push({ label: 'Recovery', value: (port.name || 'Port') + ' · hull restored', kind: 'info' });
  if (isThirdStrike) deltas.push({ label: 'Charter', value: 'Bailout required', kind: 'neg' });
  saveState(state);
  return { creditsLost, escortLostName, portName: port.name || 'Port Calyx', disabledCount: state.disabledCount, isThirdStrike,
    summaryText: isThirdStrike ? 'Third disablement. Settle the charter bailout at ' + (port.name || 'Port Calyx') + ' to fly again.' :
      'Your flagship was towed to ' + (port.name || 'Port Calyx') + '. Recovery cost ' + creditsLost + ' Credits.',
    deltas };
}
export function resolveThirdStrikeBailout(state) {
  const fee = Math.min(state.credits, Math.max(200, Math.round(state.credits * 0.2)));
  state.credits -= fee;
  state.fleet.forEach(s => { const e = getEffectiveShipStats(state, s); s.hull = Math.max(1, Math.ceil(e.maxHull * 0.8)); s.shield = Math.ceil(e.maxShield * 0.8); });
  state.disabledCount = 0; state.flags.charter_bailout_resolved = true; saveState(state);
  return { deltas: [{ label: 'Credits', value: '-' + fee, kind: 'neg' },
    { label: 'Hull / Shield', value: 'Recovery complete', kind: 'pos' }, { label: 'Disablements', value: 'Strikes cleared', kind: 'info' }] };
}
