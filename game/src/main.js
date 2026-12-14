// Emberfall Tactics — a complete original turn-based tactics campaign.
// Five heroes, three maps, terrain tactics, enemy AI, levels, and synthesized sound.
// Controls: mouse to select / move / attack, E end turn, Space wait, H help, M mute.

import { COLS, ROWS, TERRAIN, CLASSES, HEROES, MAPS, DIFFICULTIES, FOE_NAMES } from './data.js';
import { rr, panel, text, drawButton, drawTile, drawUnitSprite, drawSkyBackdrop } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const W = 1280, H = 720;
const OX = 24, OY = 100, TS = 56;              // board origin + tile size (12x9)
const PX = 720, PW = 536;                      // right panel
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;
const statusEl = document.getElementById('status');

// ---- seeded RNG ----------------------------------------------------------
let seed = 20261214;
const params = new URLSearchParams(location.search);
if (params.get('seed')) seed = parseInt(params.get('seed'), 10) || seed;
function rng() {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (a, b) => a + Math.floor(rng() * (b - a + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const key = (x, y) => x + ',' + y;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

// ---- game state ----------------------------------------------------------
const G = {
  screen: 'title',           // title | battle | clear | defeat | final
  diffIdx: 1,
  mapIdx: 0,
  turn: 1,
  phase: 'player',           // player | enemy
  units: [],
  selected: null,
  inspect: null,
  mode: 'idle',              // idle | move | action
  moveTiles: new Map(),
  targets: [],
  hover: null,               // {x,y}
  mouse: { x: -99, y: -99 },
  log: [],
  particles: [],
  floaters: [],
  projectiles: [],
  timers: [],
  busy: false,
  banner: null,
  help: false,
  roster: null,              // persistent hero progression
  snapshot: null,            // roster at map start (for retry)
  levelUps: [],
  stats: { kills: 0, damage: 0, heals: 0, turns: 0 },
  time: 0,
  shake: 0,
};
const diff = () => DIFFICULTIES[G.diffIdx];
const mapDef = () => MAPS[G.mapIdx];
const glyphAt = (x, y) => mapDef().grid[y][x];
const terrainAt = (x, y) => TERRAIN[glyphAt(x, y)];
const alive = (u) => u && u.hp > 0;
const heroes = () => G.units.filter((u) => u.side === 'hero' && alive(u));
const foes = () => G.units.filter((u) => u.side === 'foe' && alive(u));
const unitAt = (x, y) => G.units.find((u) => alive(u) && u.x === x && u.y === y) || null;
const tileCenter = (x, y) => ({ x: OX + x * TS + TS / 2, y: OY + y * TS + TS / 2 });

function say(msg) { if (statusEl) statusEl.textContent = msg; }
function log(msg, color) {
  G.log.push({ msg, color: color || '#d8d2c2' });
  if (G.log.length > 40) G.log.shift();
}
function schedule(sec, fn) { G.timers.push({ t: sec, fn }); }
function banner(title, sub) { G.banner = { title, sub: sub || '', t: 0, dur: 1.9 }; }

// ---- unit creation -------------------------------------------------------
let nextId = 1;
function makeUnit(cls, name, side, x, y, level, bonus) {
  const c = CLASSES[cls];
  const b = bonus || {};
  const lv = level || 1;
  const grow = lv - 1;
  const maxHp = c.hp + grow * 2 + (b.hp || 0) + (side === 'foe' ? diff().foeHp : 0);
  const u = {
    id: nextId++, cls, name, side, x, y,
    px: tileCenter(x, y).x, py: tileCenter(x, y).y,
    level: lv, xp: b.xp || 0,
    maxHp, hp: maxHp,
    atk: c.atk + Math.floor(grow * 0.8) + (b.atk || 0) + (side === 'foe' ? diff().foeAtk : 0),
    def: c.def + Math.floor(grow * 0.5) + (b.def || 0),
    spd: c.spd + Math.floor(grow * 0.4) + (b.spd || 0),
    move: c.move, acted: false, flash: 0, lunge: 0, lungeDir: { x: 1, y: 0 },
    anim: null, deadT: 0, bonus: { hp: b.hp || 0, atk: b.atk || 0, def: b.def || 0, spd: b.spd || 0 },
  };
  if (b.hpFrac != null) u.hp = Math.max(1, Math.round(maxHp * b.hpFrac));
  return u;
}

function freshRoster() {
  return HEROES.map((h) => ({ cls: h.cls, name: h.name, level: 1, xp: 0, hp: 0, atk: 0, def: 0, spd: 0, hpFrac: 1 }));
}

function loadMap(idx) {
  G.mapIdx = idx;
  G.turn = 1;
  G.phase = 'player';
  G.selected = null; G.inspect = null; G.mode = 'idle';
  G.moveTiles = new Map(); G.targets = [];
  G.particles = []; G.floaters = []; G.projectiles = []; G.timers = [];
  G.busy = false; G.levelUps = [];
  G.snapshot = JSON.parse(JSON.stringify(G.roster));
  const m = mapDef();
  G.units = [];
  m.heroes.forEach((spawn, i) => {
    const r = G.roster[i];
    G.units.push(makeUnit(r.cls, r.name, 'hero', spawn[1], spawn[2], r.level, r));
  });
  const nameCount = {};
  m.foes.forEach((spawn) => {
    const cls = spawn[0];
    const names = FOE_NAMES[cls] || [CLASSES[cls].label];
    const n = nameCount[cls] || 0;
    nameCount[cls] = n + 1;
    G.units.push(makeUnit(cls, names[n % names.length], 'foe', spawn[1], spawn[2], spawn[3]));
  });
  G.log = [];
  log(m.name + ' — ' + m.intro, '#f6d365');
  log('Defeat all ' + foes().length + ' foes. Click a hero to begin.', '#a8d8a8');
  G.screen = 'battle';
  banner('Player Phase', m.name + ' · Turn 1');
  say(m.name + '. Player phase. ' + m.intro);
}

function saveRosterFromUnits() {
  G.units.filter((u) => u.side === 'hero').forEach((u, i) => {
    const r = G.roster[i];
    if (!r) return;
    r.level = u.level; r.xp = u.xp;
    r.hp = u.bonus.hp; r.atk = u.bonus.atk; r.def = u.bonus.def; r.spd = u.bonus.spd;
    r.hpFrac = alive(u) ? u.hp / u.maxHp : 0.35; // fallen heroes recover between maps
  });
}

// ---- movement & range ----------------------------------------------------
function moveRange(unit) {
  // Dijkstra over terrain costs. Allies can be passed through, foes block.
  const best = new Map();
  const start = key(unit.x, unit.y);
  best.set(start, { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] });
  const queue = [best.get(start)];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const terr = terrainAt(nx, ny);
      if (!isFinite(terr.move)) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + terr.move;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        const node = { x: nx, y: ny, cost, path: cur.path.concat([{ x: nx, y: ny }]) };
        best.set(k, node);
        queue.push(node);
      }
    }
  }
  // Cannot stop on an occupied tile (other than own start).
  for (const [k, node] of [...best]) {
    const occ = unitAt(node.x, node.y);
    if (occ && occ !== unit) best.delete(k);
  }
  return best;
}

function weaponRange(unit, fromX, fromY) {
  const c = CLASSES[unit.cls];
  let max = c.range[1];
  if (c.kind !== 'melee' && terrainAt(fromX, fromY).rangeBonus) max += terrainAt(fromX, fromY).rangeBonus;
  return [c.range[0], max];
}

function targetsFrom(unit, fromX, fromY) {
  const c = CLASSES[unit.cls];
  const [rMin, rMax] = weaponRange(unit, fromX, fromY);
  return G.units.filter((u) => {
    if (!alive(u) || u === unit) return false;
    const d = Math.abs(u.x - fromX) + Math.abs(u.y - fromY);
    if (d < rMin || d > rMax) return false;
    if (c.kind === 'heal') return u.side === unit.side && u.hp < u.maxHp;
    return u.side !== unit.side;
  });
}

function forecast(att, def) {
  const c = CLASSES[att.cls];
  if (c.kind === 'heal') return { heal: att.atk + 6, hit: 100, crit: 0, doubles: false, counter: null };
  const terr = terrainAt(def.x, def.y);
  const dmg = Math.max(0, att.atk - (c.kind === 'magic' ? 0 : def.def + terr.def));
  const hit = clamp(88 + (att.spd - def.spd) * 3 - terr.avoid + (att.side === 'foe' ? diff().foeHit : 0), 30, 100);
  const crit = clamp(6 + (att.spd - def.spd) * 2, 0, 35);
  const doubles = att.spd - def.spd >= 4;
  let counter = null;
  const dc = CLASSES[def.cls];
  if (dc.kind !== 'heal') {
    const [rMin, rMax] = weaponRange(def, def.x, def.y);
    const d = dist(att, def);
    if (d >= rMin && d <= rMax) {
      const cterr = terrainAt(att.x, att.y);
      counter = {
        dmg: Math.max(0, def.atk - (dc.kind === 'magic' ? 0 : att.def + cterr.def)),
        hit: clamp(88 + (def.spd - att.spd) * 3 - cterr.avoid + (def.side === 'foe' ? diff().foeHit : 0), 30, 100),
        doubles: def.spd - att.spd >= 4,
      };
    }
  }
  return { dmg, hit, crit, doubles, counter };
}

// ---- effects -------------------------------------------------------------
function burst(x, y, colors, n, speed, life, size) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const v = (0.3 + rng() * 0.7) * (speed || 130);
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 55,
      t: 0, life: (life || 0.65) * (0.6 + rng() * 0.8),
      color: colors[Math.floor(rng() * colors.length)],
      size: (size || 3.4) * (0.6 + rng()),
    });
  }
}
function floater(x, y, str, color, size) {
  G.floaters.push({ x, y, str, color: color || '#fff', size: size || 24, t: 0, life: 1.25 });
}

function animateMove(unit, path, done) {
  if (path.length <= 1) { if (done) done(); return; }
  unit.anim = { path: path.slice(1), i: 0, t: 0 };
  unit.animDone = done;
  sfx.move();
}

// ---- combat --------------------------------------------------------------
function gainXp(unit, amount) {
  if (unit.side !== 'hero' || !alive(unit)) return;
  unit.xp += amount;
  while (unit.xp >= 100) {
    unit.xp -= 100;
    unit.level++;
    const gains = [];
    const hpGain = ri(1, 3);
    unit.maxHp += hpGain; unit.hp += hpGain; unit.bonus.hp += hpGain; gains.push('+' + hpGain + ' HP');
    if (rng() < 0.75) { unit.atk++; unit.bonus.atk++; gains.push('+1 ATK'); }
    if (rng() < 0.55) { unit.def++; unit.bonus.def++; gains.push('+1 DEF'); }
    if (rng() < 0.5) { unit.spd++; unit.bonus.spd++; gains.push('+1 SPD'); }
    G.levelUps.push(unit.name + ' reached Lv ' + unit.level + ' (' + gains.join(', ') + ')');
    log(unit.name + ' levels up to ' + unit.level + '! ' + gains.join(', '), '#f6d365');
    floater(unit.px, unit.py - 52, 'LEVEL UP!', '#f6d365', 25);
    burst(unit.px, unit.py - 10, ['#f6d365', '#fff3c4', '#e8b34b'], 30, 120, 0.9, 3.6);
    sfx.levelUp();
  }
}

function strike(att, def, done) {
  // One animated strike: lunge for melee, projectile for ranged/magic.
  const c = CLASSES[att.cls];
  const f = forecast(att, def);
  const finish = () => {
    if (!alive(def)) { if (done) done(); return; }
    const roll = rng() * 100;
    if (roll > f.hit) {
      floater(def.px, def.py - 46, 'MISS', '#cfd6e4', 21);
      log(att.name + ' misses ' + def.name + '.', '#9a93ad');
      sfx.miss();
      schedule(0.32, done);
      return;
    }
    const isCrit = rng() * 100 < f.crit;
    const dmg = isCrit ? Math.floor(f.dmg * 1.8) : f.dmg;
    def.hp = Math.max(0, def.hp - dmg);
    def.flash = 0.9;
    G.shake = isCrit ? 7 : 3.5;
    floater(def.px, def.py - 48, (isCrit ? 'CRIT ' : '') + '-' + dmg, isCrit ? '#ffb03d' : '#ff7a5c', isCrit ? 30 : 25);
    burst(def.px, def.py - 8, isCrit ? ['#ffb03d', '#ff7a5c', '#fff3c4'] : ['#ff9a7a', '#e8e2d2'], isCrit ? 30 : 16, 150, 0.6, 3.4);
    log(att.name + ' hits ' + def.name + ' for ' + dmg + (isCrit ? ' (critical!)' : '') + '.', att.side === 'hero' ? '#ffd9a8' : '#f2a7a7');
    if (att.side === 'hero') G.stats.damage += dmg;
    if (isCrit) sfx.crit(); else sfx.hit();
    if (!alive(def)) {
      def.deadT = 0.0001;
      burst(def.px, def.py - 6, ['#e8e2d2', '#9a93ad', CLASSES[def.cls].color], 38, 170, 1, 4);
      floater(def.px, def.py - 74, 'DOWN!', '#f6d365', 24);
      log(def.name + ' is defeated!', '#f6d365');
      sfx.death();
      if (def.side === 'foe') G.stats.kills++;
      gainXp(att, 16 + def.level * 5);
    } else {
      gainXp(att, 7 + def.level * 2);
    }
    schedule(0.42, done);
  };
  if (c.kind === 'melee') {
    att.lunge = 1;
    const dx = def.px - att.px, dy = def.py - att.py;
    const len = Math.hypot(dx, dy) || 1;
    att.lungeDir = { x: dx / len, y: dy / len };
    sfx.sword();
    schedule(0.2, finish);
  } else {
    if (c.kind === 'magic') sfx.magic(); else sfx.bow();
    G.projectiles.push({
      x: att.px + 12, y: att.py - 26, tx: def.px, ty: def.py - 14,
      t: 0, dur: 0.34, kind: c.kind, color: c.color, onDone: finish,
    });
  }
}

function doCombat(att, def, done) {
  const f = forecast(att, def);
  const steps = [];
  steps.push(() => strike(att, def, next));
  if (f.doubles) steps.push(() => { if (alive(def)) strike(att, def, next); else next(); });
  if (f.counter) {
    steps.push(() => { if (alive(def) && alive(att)) strike(def, att, next); else next(); });
    if (f.counter.doubles) steps.push(() => { if (alive(def) && alive(att)) strike(def, att, next); else next(); });
  }
  let i = 0;
  function next() {
    if (checkEnd()) return;
    if (i < steps.length) { const s = steps[i++]; s(); }
    else if (done) done();
  }
  next();
}

function doHeal(healer, target, done) {
  const amount = Math.min(healer.atk + 6, target.maxHp - target.hp);
  sfx.heal();
  burst(target.px, target.py - 14, ['#a8e8a8', '#fff3c4', '#7ad9a8'], 26, 70, 1, 3.6);
  schedule(0.3, () => {
    target.hp += amount;
    floater(target.px, target.py - 48, '+' + amount, '#8fe89a', 26);
    log(healer.name + ' heals ' + target.name + ' for ' + amount + ' HP.', '#a8e8a8');
    if (healer.side === 'hero') G.stats.heals += amount;
    gainXp(healer, 14);
    schedule(0.45, () => { if (!checkEnd() && done) done(); });
  });
}

function checkEnd() {
  if (G.screen !== 'battle') return true;
  if (foes().length === 0) {
    G.busy = true;
    saveRosterFromUnits();
    // Between-map recovery: heal half of missing HP.
    G.roster.forEach((r) => { r.hpFrac = Math.min(1, r.hpFrac + (1 - r.hpFrac) * 0.55); });
    schedule(0.9, () => {
      G.busy = false;
      G.screen = G.mapIdx >= MAPS.length - 1 ? 'final' : 'clear';
      sfx.victory();
      say(G.screen === 'final' ? 'Campaign victory!' : 'Map cleared!');
    });
    banner('Victory!', mapDef().name + ' is ours');
    return true;
  }
  if (heroes().length === 0) {
    G.busy = true;
    schedule(0.9, () => { G.busy = false; G.screen = 'defeat'; sfx.defeat(); say('Defeat.'); });
    banner('Defeat', 'The party has fallen…');
    return true;
  }
  return false;
}

// ---- player flow ---------------------------------------------------------
function selectUnit(unit) {
  G.selected = unit;
  G.inspect = null;
  G.mode = 'move';
  G.moveTiles = moveRange(unit);
  G.targets = targetsFrom(unit, unit.x, unit.y);
  sfx.select();
  say(unit.name + ' selected. ' + CLASSES[unit.cls].label + ', HP ' + unit.hp + ' of ' + unit.maxHp + '.');
}

function enterAction(unit) {
  G.mode = 'action';
  G.moveTiles = new Map();
  G.targets = targetsFrom(unit, unit.x, unit.y);
  if (CLASSES[unit.cls].kind === 'heal' && unit.hp < unit.maxHp) G.targets.push(unit);
}

function finishUnit(unit) {
  unit.acted = true;
  G.selected = null;
  G.mode = 'idle';
  G.moveTiles = new Map();
  G.targets = [];
  G.busy = false;
  if (checkEnd()) return;
  if (heroes().every((u) => u.acted)) {
    log('All heroes have acted.', '#a8d8a8');
    schedule(0.55, endPlayerTurn);
  }
}

function actOnTarget(unit, target) {
  G.busy = true;
  G.targets = [];
  const done = () => finishUnit(unit);
  if (CLASSES[unit.cls].kind === 'heal') doHeal(unit, target, done);
  else doCombat(unit, target, done);
}

function terrainHeal(side) {
  G.units.filter((u) => u.side === side && alive(u)).forEach((u) => {
    const g = glyphAt(u.x, u.y);
    const amount = g === '#' ? 4 : g === 'S' ? 3 : 0;
    if (amount && u.hp < u.maxHp) {
      const healed = Math.min(amount, u.maxHp - u.hp);
      u.hp += healed;
      floater(u.px, u.py - 44, '+' + healed, '#8fe89a', 19);
      log(u.name + ' recovers ' + healed + ' HP on the ' + terrainAt(u.x, u.y).name + '.', '#a8e8a8');
    }
  });
}

function endPlayerTurn() {
  if (G.screen !== 'battle' || G.phase !== 'player') return;
  G.selected = null; G.mode = 'idle'; G.moveTiles = new Map(); G.targets = [];
  G.phase = 'enemy';
  G.busy = true;
  banner('Enemy Phase', 'The raiders move…');
  sfx.enemyTurn();
  say('Enemy phase.');
  schedule(1.0, () => {
    terrainHeal('foe');
    runEnemyPhase(foes().slice());
  });
}

function startPlayerTurn() {
  G.turn++;
  G.stats.turns++;
  G.phase = 'player';
  heroes().forEach((u) => { u.acted = false; });
  terrainHeal('hero');
  G.busy = false;
  banner('Player Phase', 'Turn ' + G.turn + ' · ' + heroes().length + ' heroes vs ' + foes().length + ' foes');
  sfx.turn();
  say('Player phase, turn ' + G.turn + '.');
  log('— Turn ' + G.turn + ' —', '#f6d365');
}

// ---- enemy AI ------------------------------------------------------------
function aiChoose(unit) {
  const range = moveRange(unit);
  const c = CLASSES[unit.cls];
  let best = null;
  // Evaluate every reachable tile: can we strike/heal from there, and how good is it?
  for (const node of range.values()) {
    const terr = terrainAt(node.x, node.y);
    const targets = targetsFrom(unit, node.x, node.y);
    for (const t of targets) {
      let score;
      if (c.kind === 'heal') {
        score = 60 + (t.maxHp - t.hp) * 2.2 - node.cost;
      } else {
        const saved = { x: unit.x, y: unit.y };
        unit.x = node.x; unit.y = node.y;
        const f = forecast(unit, t);
        unit.x = saved.x; unit.y = saved.y;
        const expected = f.dmg * (f.hit / 100) * (f.doubles ? 1.8 : 1);
        const killBonus = f.dmg >= t.hp ? 90 : 0;
        const counterRisk = f.counter ? f.counter.dmg * (f.counter.hit / 100) * 0.7 : 0;
        const focusWounded = (1 - t.hp / t.maxHp) * 26;
        score = expected * 3 + killBonus + focusWounded - counterRisk + terr.def * 2 - node.cost * 0.6;
        if (t.cls === 'cleric' || t.cls === 'mage') score += 9; // hunt squishy support
      }
      if (!best || score > best.score) best = { node, target: t, score };
    }
  }
  if (best && best.score > 4) return best;
  // No attack available: advance toward the nearest hero (or wounded ally for healers),
  // preferring defensive terrain and keeping ranged units at a sane distance.
  const anchors = c.kind === 'heal'
    ? G.units.filter((u) => u.side === 'foe' && alive(u) && u !== unit && u.hp < u.maxHp * 0.7)
    : heroes();
  const pool = anchors.length ? anchors : heroes();
  if (!pool.length) return { node: range.get(key(unit.x, unit.y)), target: null };
  let bestNode = null, bestScore = -Infinity;
  for (const node of range.values()) {
    const dMin = Math.min(...pool.map((t) => Math.abs(t.x - node.x) + Math.abs(t.y - node.y)));
    const terr = terrainAt(node.x, node.y);
    let score = -dMin * 10 + terr.def * 3 + terr.avoid * 0.12 - node.cost * 0.4;
    if (c.kind === 'ranged' || c.kind === 'magic') score -= Math.max(0, 3 - dMin) * 7;
    if (score > bestScore) { bestScore = score; bestNode = node; }
  }
  return { node: bestNode, target: null };
}

function runEnemyPhase(queue) {
  if (G.screen !== 'battle') return;
  const unit = queue.shift();
  if (!unit) { schedule(0.5, startPlayerTurn); return; }
  if (!alive(unit)) { runEnemyPhase(queue); return; }
  const choice = aiChoose(unit);
  const proceed = () => {
    if (checkEnd()) return;
    if (choice.target && alive(choice.target)) {
      // Re-validate range after moving (target may have died to a counter, etc.)
      const still = targetsFrom(unit, unit.x, unit.y).includes(choice.target)
        || (CLASSES[unit.cls].kind === 'heal' && choice.target === unit);
      if (still) {
        const done = () => schedule(0.35, () => { if (!checkEnd()) runEnemyPhase(queue); });
        if (CLASSES[unit.cls].kind === 'heal') doHeal(unit, choice.target, done);
        else doCombat(unit, choice.target, done);
        return;
      }
    }
    schedule(0.3, () => { if (!checkEnd()) runEnemyPhase(queue); });
  };
  if (choice.node && (choice.node.x !== unit.x || choice.node.y !== unit.y)) {
    unit.x = choice.node.x; unit.y = choice.node.y;
    animateMove(unit, choice.node.path, proceed);
  } else {
    schedule(0.28, proceed);
  }
}

// ---- input ---------------------------------------------------------------
function buttons() {
  const list = [];
  if (G.screen === 'title') {
    DIFFICULTIES.forEach((d, i) => {
      list.push({ id: 'diff' + i, label: d.label, x: 390 + i * 172, y: 468, w: 156, h: 46, primary: G.diffIdx === i, size: 19 });
    });
    list.push({ id: 'start', label: '▶  Start Campaign', x: 470, y: 540, w: 340, h: 60, primary: true, size: 23 });
    list.push({ id: 'help', label: 'How to Play', x: 545, y: 618, w: 190, h: 42, size: 17 });
  } else if (G.screen === 'battle') {
    const canAct = G.phase === 'player' && !G.busy;
    list.push({ id: 'end', label: 'End Turn  (E)', x: PX + 24, y: 648, w: 220, h: 50, primary: true, size: 19, enabled: canAct });
    list.push({ id: 'wait', label: 'Wait  (Space)', x: PX + 258, y: 648, w: 170, h: 50, size: 18, enabled: canAct && G.mode === 'action' });
    list.push({ id: 'help', label: '?', x: PX + 442, y: 648, w: 46, h: 50, size: 20, enabled: true });
    list.push({ id: 'mute', label: isMuted() ? '♪̸' : '♪', x: PX + 496, y: 648, w: 46, h: 50, size: 20, enabled: true });
  } else if (G.screen === 'clear') {
    list.push({ id: 'next', label: 'Next Map  ▶', x: 470, y: 540, w: 340, h: 60, primary: true, size: 23 });
    list.push({ id: 'title', label: 'Title Screen', x: 545, y: 618, w: 190, h: 42, size: 17 });
  } else if (G.screen === 'defeat') {
    list.push({ id: 'retry', label: '↻  Retry Map', x: 470, y: 520, w: 340, h: 60, primary: true, size: 23 });
    list.push({ id: 'title', label: 'Title Screen', x: 545, y: 598, w: 190, h: 42, size: 17 });
  } else if (G.screen === 'final') {
    list.push({ id: 'again', label: '▶  Play Again', x: 470, y: 560, w: 340, h: 60, primary: true, size: 23 });
    list.push({ id: 'title', label: 'Title Screen', x: 545, y: 638, w: 190, h: 42, size: 17 });
  }
  return list;
}

function handleButton(id) {
  if (id.startsWith('diff')) { G.diffIdx = parseInt(id.slice(4), 10); sfx.select(); return; }
  if (id === 'start' || id === 'again') {
    G.roster = freshRoster();
    G.stats = { kills: 0, damage: 0, heals: 0, turns: 0 };
    loadMap(0);
    sfx.turn();
  } else if (id === 'next') {
    loadMap(G.mapIdx + 1);
    sfx.turn();
  } else if (id === 'retry') {
    G.roster = JSON.parse(JSON.stringify(G.snapshot));
    loadMap(G.mapIdx);
    sfx.turn();
  } else if (id === 'title') {
    G.screen = 'title'; G.help = false; sfx.cancel();
  } else if (id === 'help') {
    G.help = !G.help; sfx.select();
  } else if (id === 'mute') {
    setMuted(!isMuted()); if (!isMuted()) sfx.select();
  } else if (id === 'end') {
    endPlayerTurn();
  } else if (id === 'wait') {
    if (G.selected && G.mode === 'action') { log(G.selected.name + ' waits.', '#9a93ad'); finishUnit(G.selected); }
  }
}

function boardTileAt(mx, my) {
  const x = Math.floor((mx - OX) / TS);
  const y = Math.floor((my - OY) / TS);
  return inBoard(x, y) ? { x, y } : null;
}

function onClick(mx, my, button) {
  if (G.help) { G.help = false; return; }
  for (const b of buttons()) {
    if (b.enabled === false) continue;
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { handleButton(b.id); return; }
  }
  if (G.screen !== 'battle' || G.phase !== 'player' || G.busy) return;
  const tile = boardTileAt(mx, my);
  if (!tile) return;
  const clicked = unitAt(tile.x, tile.y);
  if (button === 2) { // right-click cancels selection (before moving)
    if (G.mode === 'move') { G.selected = null; G.mode = 'idle'; G.moveTiles = new Map(); G.targets = []; sfx.cancel(); }
    return;
  }
  if (G.mode === 'action' && G.selected) {
    if (clicked && G.targets.includes(clicked)) { actOnTarget(G.selected, clicked); return; }
    if (clicked === G.selected) {
      if (CLASSES[G.selected.cls].kind === 'heal' && G.selected.hp < G.selected.maxHp) actOnTarget(G.selected, G.selected);
      else { log(G.selected.name + ' waits.', '#9a93ad'); finishUnit(G.selected); }
      return;
    }
    return; // must act or wait — movement is committed
  }
  if (G.mode === 'move' && G.selected) {
    if (clicked === G.selected) { enterAction(G.selected); sfx.select(); return; }
    if (clicked && G.targets.includes(clicked)) { actOnTarget(G.selected, clicked); return; }
    const node = G.moveTiles.get(key(tile.x, tile.y));
    if (node && !clicked) {
      const unit = G.selected;
      G.busy = true;
      G.moveTiles = new Map();
      unit.x = tile.x; unit.y = tile.y;
      animateMove(unit, node.path, () => { G.busy = false; enterAction(unit); });
      return;
    }
    if (clicked && clicked.side === 'hero' && !clicked.acted) { selectUnit(clicked); return; }
    if (clicked && clicked.side === 'foe') { G.inspect = clicked; return; }
    G.selected = null; G.mode = 'idle'; G.moveTiles = new Map(); G.targets = []; sfx.cancel();
    return;
  }
  // idle
  if (clicked && clicked.side === 'hero' && !clicked.acted) selectUnit(clicked);
  else if (clicked) { G.inspect = clicked; sfx.select(); }
  else G.inspect = null;
}

function toCanvas(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) * (W / rect.width), y: (e.clientY - rect.top) * (H / rect.height) };
}
canvas.addEventListener('mousemove', (e) => {
  const p = toCanvas(e);
  G.mouse = p;
  G.hover = G.screen === 'battle' ? boardTileAt(p.x, p.y) : null;
});
canvas.addEventListener('mousedown', (e) => {
  const p = toCanvas(e);
  onClick(p.x, p.y, e.button);
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'h' || k === 'p' || k === '?') { G.help = !G.help; return; }
  if (k === 'm') { setMuted(!isMuted()); return; }
  if (G.help) { if (k === 'escape' || k === 'enter') G.help = false; return; }
  if (G.screen === 'title') {
    if (k === '1' || k === '2' || k === '3') G.diffIdx = parseInt(k, 10) - 1;
    if (k === 'enter' || k === ' ') handleButton('start');
    return;
  }
  if (G.screen === 'clear' && (k === 'enter' || k === ' ')) { handleButton('next'); return; }
  if (G.screen === 'defeat' && (k === 'enter' || k === ' ')) { handleButton('retry'); return; }
  if (G.screen === 'final' && (k === 'enter' || k === ' ')) { handleButton('again'); return; }
  if (G.screen !== 'battle' || G.phase !== 'player' || G.busy) return;
  if (k === 'e') endPlayerTurn();
  else if (k === ' ' || k === 'enter') {
    e.preventDefault();
    if (G.mode === 'action' && G.selected) { log(G.selected.name + ' waits.', '#9a93ad'); finishUnit(G.selected); }
    else if (G.mode === 'move' && G.selected) enterAction(G.selected);
  } else if (k === 'escape') {
    if (G.mode === 'move') { G.selected = null; G.mode = 'idle'; G.moveTiles = new Map(); G.targets = []; sfx.cancel(); }
  } else if (k === 'tab') {
    e.preventDefault();
    const ready = heroes().filter((u) => !u.acted && u !== G.selected);
    if (ready.length && G.mode !== 'action') selectUnit(ready[0]);
  }
});

// ---- drawing: battle -----------------------------------------------------
function drawHighlights() {
  const pulse = 0.5 + Math.sin(G.time * 5) * 0.18;
  if (G.inspect && alive(G.inspect) && G.inspect.side === 'foe' && !G.selected) {
    // threat range: everywhere the foe could reach and strike
    const range = moveRange(G.inspect);
    const seen = new Set();
    for (const node of range.values()) {
      const [rMin, rMax] = weaponRange(G.inspect, node.x, node.y);
      for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) {
        const d = Math.abs(x - node.x) + Math.abs(y - node.y);
        if (d >= rMin && d <= rMax) seen.add(key(x, y));
      }
    }
    ctx.fillStyle = 'rgba(220,70,60,0.16)';
    for (const k of seen) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillRect(OX + x * TS + 2, OY + y * TS + 2, TS - 4, TS - 4);
    }
  }
  if (G.mode === 'move') {
    for (const node of G.moveTiles.values()) {
      if (G.selected && node.x === G.selected.x && node.y === G.selected.y) continue;
      ctx.fillStyle = 'rgba(70,150,255,' + (0.3 + pulse * 0.14) + ')';
      rr(ctx, OX + node.x * TS + 3, OY + node.y * TS + 3, TS - 6, TS - 6, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,210,255,0.75)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    // path preview to hovered tile
    if (G.hover) {
      const node = G.moveTiles.get(key(G.hover.x, G.hover.y));
      if (node && node.path.length > 1) {
        ctx.strokeStyle = 'rgba(255,243,196,0.95)';
        ctx.lineWidth = 4;
        ctx.setLineDash([2, 9]);
        ctx.lineCap = 'round';
        ctx.beginPath();
        node.path.forEach((p, i) => {
          const c = tileCenter(p.x, p.y);
          if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  const showTargets = (G.mode === 'action' || G.mode === 'move') && G.selected;
  if (showTargets) {
    const isHeal = CLASSES[G.selected.cls].kind === 'heal';
    for (const t of G.targets) {
      ctx.fillStyle = isHeal ? 'rgba(80,220,120,' + (0.3 + pulse * 0.2) + ')' : 'rgba(235,60,50,' + (0.32 + pulse * 0.2) + ')';
      rr(ctx, OX + t.x * TS + 3, OY + t.y * TS + 3, TS - 6, TS - 6, 8);
      ctx.fill();
      ctx.strokeStyle = isHeal ? '#8fe89a' : '#ff8a7a';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // corner brackets
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 3;
      const bx = OX + t.x * TS, by = OY + t.y * TS, L = 13;
      ctx.beginPath();
      ctx.moveTo(bx + 3, by + 3 + L); ctx.lineTo(bx + 3, by + 3); ctx.lineTo(bx + 3 + L, by + 3);
      ctx.moveTo(bx + TS - 3 - L, by + 3); ctx.lineTo(bx + TS - 3, by + 3); ctx.lineTo(bx + TS - 3, by + 3 + L);
      ctx.moveTo(bx + TS - 3, by + TS - 3 - L); ctx.lineTo(bx + TS - 3, by + TS - 3); ctx.lineTo(bx + TS - 3 - L, by + TS - 3);
      ctx.moveTo(bx + 3 + L, by + TS - 3); ctx.lineTo(bx + 3, by + TS - 3); ctx.lineTo(bx + 3, by + TS - 3 - L);
      ctx.stroke();
    }
  }
  if (G.hover && G.screen === 'battle') {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.4;
    rr(ctx, OX + G.hover.x * TS + 1.5, OY + G.hover.y * TS + 1.5, TS - 3, TS - 3, 7);
    ctx.stroke();
  }
}

function drawUnitOnBoard(u) {
  const c = { x: u.px, y: u.py };
  let alpha = 1;
  if (!alive(u)) alpha = Math.max(0, 1 - u.deadT * 1.6);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (G.selected === u) {
    const pulse = 1 + Math.sin(G.time * 6) * 0.06;
    ctx.strokeStyle = '#f6d365';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 17, 25 * pulse, 10 * pulse, 0, 0, 7);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(246,211,101,0.4)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 17, 25 * pulse, 10 * pulse, 0, 0, 7);
    ctx.stroke();
  } else if (u.side === 'hero' && !u.acted && G.phase === 'player') {
    ctx.strokeStyle = 'rgba(140,220,255,0.75)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 17, 22, 8.5, 0, 0, 7);
    ctx.stroke();
  } else {
    ctx.strokeStyle = u.side === 'hero' ? 'rgba(90,160,255,0.55)' : 'rgba(235,90,70,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 17, 22, 8.5, 0, 0, 7);
    ctx.stroke();
  }
  const lungeOff = u.lunge > 0 ? Math.sin((1 - u.lunge) * Math.PI) * 17 : 0;
  const dx = u.lungeDir.x * lungeOff, dy = u.lungeDir.y * lungeOff;
  drawUnitSprite(ctx, u, c.x + dx, c.y + dy - 6, 1, G.time, { flash: u.flash });
  if (u.acted && u.side === 'hero' && alive(u)) {
    ctx.fillStyle = 'rgba(40,36,58,0.42)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y - 4, 24, 27, 0, 0, 7); ctx.fill();
    text(ctx, '✓', c.x + 17, c.y - 30, 17, '#a8d8a8', 'center', 800);
  }
  // HP bar
  if (alive(u)) {
    const bw = 44, bx = c.x - bw / 2, by = c.y + 22;
    ctx.fillStyle = 'rgba(12,10,22,0.78)';
    rr(ctx, bx - 1.5, by - 1.5, bw + 3, 9, 4); ctx.fill();
    const frac = u.hp / u.maxHp;
    const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
    if (frac > 0.5) { grad.addColorStop(0, '#57d977'); grad.addColorStop(1, '#2f9e4f'); }
    else if (frac > 0.25) { grad.addColorStop(0, '#f6c945'); grad.addColorStop(1, '#d99a26'); }
    else { grad.addColorStop(0, '#ff7a5c'); grad.addColorStop(1, '#d13d2a'); }
    ctx.fillStyle = grad;
    if (frac > 0) { rr(ctx, bx, by, Math.max(5, bw * frac), 6, 3); ctx.fill(); }
    // level badge
    ctx.fillStyle = u.side === 'hero' ? '#27557f' : '#75254a';
    ctx.beginPath(); ctx.arc(c.x - 20, c.y - 32, 9.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e8b34b'; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, String(u.level), c.x - 20, c.y - 31.5, 12, '#fff3c4', 'center', 800);
  }
  ctx.restore();
}

function focusUnit() {
  if (G.hover) {
    const u = unitAt(G.hover.x, G.hover.y);
    if (u) return u;
  }
  return G.selected || G.inspect || null;
}

function drawUnitCard(u, x, y, w) {
  const c = CLASSES[u.cls];
  panel(ctx, x, y, w, 168, u.side === 'hero' ? 'rgba(24,32,58,0.94)' : 'rgba(52,24,40,0.94)');
  // portrait backdrop
  const pg = ctx.createRadialGradient(x + 62, y + 66, 6, x + 62, y + 66, 62);
  pg.addColorStop(0, u.side === 'hero' ? 'rgba(90,150,255,0.4)' : 'rgba(235,90,90,0.38)');
  pg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = pg;
  ctx.fillRect(x + 4, y + 4, 116, 128);
  drawUnitSprite(ctx, u, x + 62, y + 74, 1.45, G.time, { still: false });
  text(ctx, u.name, x + 126, y + 30, 25, '#fff3c4', 'left', 800);
  text(ctx, c.label + ' · Lv ' + u.level + (u.side === 'foe' ? ' · Foe' : ' · Hero'), x + 126, y + 56, 16, '#c9c2e8', 'left', 600);
  text(ctx, '⚔ ' + c.weapon, x + 126, y + 80, 15.5, '#e8d9b0', 'left', 600);
  // HP bar with numbers
  const bx = x + 126, bw = w - 150;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, bx, y + 94, bw, 17, 6); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#3fae5c' : frac > 0.25 ? '#d99a26' : '#d13d2a';
  if (frac > 0) { rr(ctx, bx + 1.5, y + 95.5, Math.max(6, (bw - 3) * frac), 14, 5); ctx.fill(); }
  text(ctx, 'HP ' + Math.max(0, u.hp) + ' / ' + u.maxHp, bx + bw / 2, y + 103, 14.5, '#ffffff', 'center', 800);
  const [rMin, rMax] = weaponRange(u, u.x, u.y);
  const stats = [
    ['ATK', u.atk], ['DEF', u.def], ['SPD', u.spd], ['MOV', u.move],
    ['RNG', rMin === rMax ? String(rMin) : rMin + '–' + rMax],
  ];
  stats.forEach(([label, val], i) => {
    const sx = x + 24 + i * ((w - 48) / 5);
    text(ctx, label, sx + 34, y + 132, 13, '#9a93c8', 'center', 700);
    text(ctx, String(val), sx + 34, y + 152, 20, '#f4ecd9', 'center', 800);
  });
  if (u.side === 'hero') {
    text(ctx, 'XP ' + u.xp + '/100', x + w - 24, y + 30, 14, '#a8d8a8', 'right', 700);
    if (u.acted) text(ctx, 'Acted ✓', x + w - 24, y + 54, 14, '#9a93ad', 'right', 700);
  }
}

function drawForecast(att, def, x, y, w) {
  const f = forecast(att, def);
  const isHeal = CLASSES[att.cls].kind === 'heal';
  panel(ctx, x, y, w, 96, isHeal ? 'rgba(20,48,36,0.95)' : 'rgba(58,26,26,0.95)');
  if (isHeal) {
    text(ctx, '✚ ' + att.name + ' heals ' + def.name, x + 20, y + 26, 18, '#a8e8a8', 'left', 800);
    text(ctx, 'Restores ' + Math.min(f.heal, def.maxHp - def.hp) + ' HP  →  ' + Math.min(def.maxHp, def.hp + f.heal) + ' / ' + def.maxHp, x + 20, y + 56, 17, '#f4ecd9', 'left', 600);
    text(ctx, 'Click to heal', x + 20, y + 79, 14, '#9a93ad', 'left', 600);
    return;
  }
  text(ctx, '⚔ ' + att.name + '  →  ' + def.name, x + 20, y + 24, 18, '#ffd9a8', 'left', 800);
  const strikes = f.doubles ? ' ×2' : '';
  text(ctx, 'Damage ' + f.dmg + strikes + '   ·   Hit ' + f.hit + '%   ·   Crit ' + f.crit + '%', x + 20, y + 50, 17.5, '#f4ecd9', 'left', 700);
  const lethal = f.dmg * (f.doubles ? 2 : 1) >= def.hp;
  if (f.counter) {
    text(ctx, 'Counter: ' + f.counter.dmg + (f.counter.doubles ? ' ×2' : '') + ' dmg · ' + f.counter.hit + '% hit', x + 20, y + 74, 15.5, '#f2a7a7', 'left', 600);
  } else {
    text(ctx, 'No counterattack — safe strike!', x + 20, y + 74, 15.5, '#a8d8a8', 'left', 600);
  }
  if (lethal) text(ctx, '☠ LETHAL', x + w - 20, y + 24, 17, '#ffb03d', 'right', 800);
}

function drawBattle() {
  drawSkyBackdrop(ctx, W, H, G.time);
  ctx.save();
  if (G.shake > 0.2) ctx.translate((rng() - 0.5) * G.shake, (rng() - 0.5) * G.shake);
  // top bar
  panel(ctx, 16, 12, W - 32, 68, 'rgba(22,17,40,0.94)');
  text(ctx, '🔥 Emberfall Tactics', 40, 46, 27, '#f6d365', 'left', 800);
  text(ctx, mapDef().name, 392, 46, 21, '#f4ecd9', 'left', 700);
  const phaseLabel = G.phase === 'player' ? '● Player Phase' : '● Enemy Phase';
  text(ctx, phaseLabel, 700, 46, 20, G.phase === 'player' ? '#8fe89a' : '#ff9a7a', 'left', 800);
  text(ctx, 'Turn ' + G.turn, 900, 46, 20, '#c9c2e8', 'left', 700);
  text(ctx, 'Heroes ' + heroes().length + '  ·  Foes ' + foes().length, 1010, 46, 20, '#c9c2e8', 'left', 700);
  text(ctx, diff().label, W - 40, 46, 18, '#9a93c8', 'right', 700);
  // board frame
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  rr(ctx, OX - 8, OY - 8, COLS * TS + 16, ROWS * TS + 16, 14);
  ctx.fillStyle = '#2a2138';
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(232,179,75,0.65)';
  ctx.lineWidth = 2;
  rr(ctx, OX - 8, OY - 8, COLS * TS + 16, ROWS * TS + 16, 14);
  ctx.stroke();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      drawTile(ctx, x, y, OX + x * TS, OY + y * TS, TS, glyphAt(x, y), G.time);
    }
  }
  drawHighlights();
  const sorted = G.units.slice().sort((a, b) => a.py - b.py);
  sorted.forEach(drawUnitOnBoard);
  // projectiles
  for (const p of G.projectiles) {
    const t = clamp(p.t / p.dur, 0, 1);
    const x = p.x + (p.tx - p.x) * t;
    const y = p.y + (p.ty - p.y) * t - Math.sin(t * Math.PI) * 34;
    if (p.kind === 'ranged') {
      const ang = Math.atan2(p.ty - p.y, p.tx - p.x);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.strokeStyle = '#e8d9b0'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = '#dfe6f2';
      ctx.beginPath(); ctx.moveTo(9, -3.4); ctx.lineTo(16, 0); ctx.lineTo(9, 3.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c24a3d';
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-19, -4.6); ctx.lineTo(-16, 0); ctx.lineTo(-19, 4.6); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      const glow = ctx.createRadialGradient(x, y, 0.5, x, y, 20);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.35, p.color);
      glow.addColorStop(1, 'rgba(255,120,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 20, 0, 7); ctx.fill();
      if (rng() < 0.85) {
        G.particles.push({ x, y, vx: (rng() - 0.5) * 40, vy: (rng() - 0.5) * 40, t: 0, life: 0.35, color: p.color, size: 3 });
      }
    }
  }
  // particles + floaters
  for (const p of G.particles) {
    ctx.globalAlpha = clamp(1 - p.t / p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floaters) {
    const t = f.t / f.life;
    ctx.globalAlpha = clamp(1.25 - t * 1.05, 0, 1);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 5;
    text(ctx, f.str, f.x, f.y - t * 44, f.size, f.color, 'center', 800);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // hint strip under board
  panel(ctx, 16, 620, 688, 84, 'rgba(22,17,40,0.9)');
  let hint = 'Click a hero to select. Blue tiles = movement, red = attack, green = heal.';
  if (G.phase === 'enemy') hint = 'Enemy phase — watch the raiders move…';
  else if (G.mode === 'move' && G.selected) hint = G.selected.name + ': click a blue tile to move, a red foe to strike now, or click ' + G.selected.name + ' again to stay.';
  else if (G.mode === 'action' && G.selected) hint = G.selected.name + ': click a highlighted target, or Wait (Space) to end this hero\'s turn.';
  else if (G.inspect) hint = 'Inspecting ' + G.inspect.name + ' — the red wash is their threat range. Click a hero to act.';
  text(ctx, hint, 38, 648, 16.5, '#e8e2d2', 'left', 600);
  text(ctx, 'E end turn · Tab next hero · Esc cancel · H help · M mute · right-click cancel', 38, 680, 14.5, '#9a93c8', 'left', 600);
  // right panel
  const focus = focusUnit();
  let panelY = 100;
  if (focus) {
    drawUnitCard(focus, PX, panelY, PW);
    panelY += 180;
  } else {
    panel(ctx, PX, panelY, PW, 168, 'rgba(26,20,44,0.92)');
    text(ctx, 'Objective', PX + 24, panelY + 32, 21, '#f6d365', 'left', 800);
    wrapText(mapDef().intro, PX + 24, panelY + 64, PW - 48, 18, '#e8e2d2', 25);
    text(ctx, 'Defeat all ' + foes().length + ' foes. Hover any unit or tile for details.', PX + 24, panelY + 132, 15.5, '#a8d8a8', 'left', 600);
    panelY += 180;
  }
  // forecast or terrain
  const hoverUnit = G.hover ? unitAt(G.hover.x, G.hover.y) : null;
  let drewForecast = false;
  if (G.selected && hoverUnit && G.targets.includes(hoverUnit)) {
    drawForecast(G.selected, hoverUnit, PX, panelY, PW);
    drewForecast = true;
  } else if (G.selected && G.mode === 'action' && G.targets.length === 1) {
    drawForecast(G.selected, G.targets[0], PX, panelY, PW);
    drewForecast = true;
  }
  if (!drewForecast) {
    const tx = G.hover ? G.hover.x : (focus ? focus.x : 0);
    const ty = G.hover ? G.hover.y : (focus ? focus.y : 0);
    const terr = terrainAt(tx, ty);
    panel(ctx, PX, panelY, PW, 96, 'rgba(24,36,30,0.92)');
    text(ctx, '⛰ ' + terr.name, PX + 20, panelY + 26, 19, '#a8e8c8', 'left', 800);
    wrapText(terr.blurb, PX + 20, panelY + 54, PW - 40, 16, '#e8e2d2', 22);
  }
  panelY += 108;
  // combat log
  panel(ctx, PX, panelY, PW, 636 - panelY, 'rgba(20,16,38,0.92)');
  text(ctx, 'Combat Log', PX + 20, panelY + 24, 17, '#f6d365', 'left', 800);
  const lines = G.log.slice(-7);
  lines.forEach((entry, i) => {
    text(ctx, entry.msg, PX + 20, panelY + 52 + i * 24, 15, entry.color, 'left', 600);
  });
  // buttons
  for (const b of buttons()) {
    const hover = G.mouse.x >= b.x && G.mouse.x <= b.x + b.w && G.mouse.y >= b.y && G.mouse.y <= b.y + b.h;
    drawButton(ctx, b, hover, b.enabled !== false);
  }
  ctx.restore();
  drawBanner();
}

function wrapText(str, x, y, maxW, size, color, lineH) {
  ctx.font = '600 ' + size + 'px Georgia, "Times New Roman", serif';
  const words = str.split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      text(ctx, line, x, cy, size, color, 'left', 600);
      line = word; cy += lineH;
    } else line = test;
  }
  if (line) text(ctx, line, x, cy, size, color, 'left', 600);
  return cy;
}

function drawBanner() {
  if (!G.banner) return;
  const b = G.banner;
  const t = b.t / b.dur;
  const alpha = t < 0.15 ? t / 0.15 : t > 0.75 ? Math.max(0, (1 - t) / 0.25) : 1;
  const slide = (1 - Math.min(1, t * 4)) * -46;
  ctx.save();
  ctx.globalAlpha = alpha;
  const w = 560, x = (W - w) / 2 + slide, y = 300;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, 'rgba(26,20,44,0)');
  grad.addColorStop(0.18, 'rgba(26,20,44,0.94)');
  grad.addColorStop(0.82, 'rgba(26,20,44,0.94)');
  grad.addColorStop(1, 'rgba(26,20,44,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, 96);
  ctx.fillStyle = 'rgba(232,179,75,0.9)';
  ctx.fillRect(x + 60, y + 6, w - 120, 2);
  ctx.fillRect(x + 60, y + 88, w - 120, 2);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 8;
  text(ctx, b.title, W / 2 + slide, y + 40, 42, '#f6d365', 'center', 800);
  ctx.restore();
  if (b.sub) text(ctx, b.sub, W / 2 + slide, y + 72, 17, '#e8e2d2', 'center', 600);
  ctx.restore();
}

// ---- drawing: screens ----------------------------------------------------
function drawTitle() {
  drawSkyBackdrop(ctx, W, H, G.time);
  // castle silhouette
  ctx.fillStyle = 'rgba(24,18,44,0.92)';
  const base = 560;
  ctx.fillRect(120, base - 150, 90, 150);
  ctx.fillRect(1010, base - 180, 90, 180);
  ctx.fillRect(190, base - 95, 880, 95);
  for (let i = 0; i < 22; i++) ctx.fillRect(195 + i * 40, base - 112, 22, 20);
  [[120, base - 150, 90], [1010, base - 180, 90]].forEach(([x, y, w]) => {
    for (let i = 0; i < 3; i++) ctx.fillRect(x + 4 + i * 30, y - 16, 18, 18);
  });
  // lit windows + gate
  ctx.fillStyle = 'rgba(255,205,110,0.95)';
  [[150, base - 110], [180, base - 70], [1045, base - 130], [1075, base - 85], [420, base - 60], [830, base - 60]].forEach(([x, y]) => {
    rr(ctx, x, y, 13, 19, 6); ctx.fill();
  });
  ctx.fillStyle = '#120d24';
  ctx.beginPath();
  ctx.moveTo(590, base);
  ctx.lineTo(590, base - 62);
  ctx.quadraticCurveTo(640, base - 92, 690, base - 62);
  ctx.lineTo(690, base);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // banners
  [[165, base - 150], [1055, base - 180]].forEach(([x, y]) => {
    ctx.strokeStyle = '#0f0b1e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, y - 66); ctx.stroke();
    ctx.fillStyle = '#b03a30';
    ctx.beginPath();
    ctx.moveTo(x, y - 66);
    ctx.quadraticCurveTo(x + 34, y - 58 + Math.sin(G.time * 3 + x) * 3, x + 52, y - 62);
    ctx.quadraticCurveTo(x + 30, y - 50, x, y - 46);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f6d365';
    ctx.beginPath(); ctx.arc(x + 16, y - 56, 5, 0, 7); ctx.fill();
  });
  // title
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  text(ctx, 'EMBERFALL', W / 2, 118, 92, '#f6d365', 'center', 800);
  text(ctx, 'T A C T I C S', W / 2, 182, 44, '#f4ecd9', 'center', 800);
  ctx.restore();
  ctx.fillStyle = 'rgba(232,179,75,0.85)';
  ctx.fillRect(W / 2 - 240, 212, 480, 2.4);
  text(ctx, 'Five heroes. Three battlefields. One ember war to end.', W / 2, 242, 21, '#e8d9f2', 'center', 600);
  // hero lineup
  const lineup = HEROES.map((h, i) => ({ cls: h.cls, name: h.name, side: 'hero', id: 90 + i }));
  lineup.forEach((u, i) => {
    const x = 340 + i * 150;
    const y = 338 + Math.sin(G.time * 2.4 + i * 1.3) * 3;
    const glow = ctx.createRadialGradient(x, y, 4, x, y, 66);
    glow.addColorStop(0, 'rgba(255,220,150,0.28)');
    glow.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 70, y - 70, 140, 140);
    drawUnitSprite(ctx, u, x, y, 1.55, G.time, {});
    text(ctx, u.name, x, y + 56, 16, '#fff3c4', 'center', 700);
    text(ctx, CLASSES[u.cls].label, x, y + 77, 13.5, '#c9c2e8', 'center', 600);
  });
  // difficulty + blurb
  text(ctx, 'Difficulty', W / 2, 442, 17, '#c9c2e8', 'center', 700);
  for (const b of buttons()) {
    const hover = G.mouse.x >= b.x && G.mouse.x <= b.x + b.w && G.mouse.y >= b.y && G.mouse.y <= b.y + b.h;
    drawButton(ctx, b, hover, true);
  }
  text(ctx, diff().blurb + '  ·  3-map campaign · heroes level up and carry over', W / 2, 526, 16, '#e8e2d2', 'center', 600);
  text(ctx, 'Mouse: select · move · attack    E: end turn    H: help    M: mute', W / 2, 692, 15, 'rgba(232,226,210,0.8)', 'center', 600);
}

function drawEndScreen(kind) {
  drawSkyBackdrop(ctx, W, H, G.time);
  const titles = { clear: 'Map Cleared!', defeat: 'Defeat', final: '🏆 Campaign Victory!' };
  const subs = {
    clear: mapDef().name + ' is safe. The party rests and recovers half its wounds.',
    defeat: 'The ember war claims another party… but legends retry.',
    final: 'The Ash Warden falls. Emberfall is free, and the bards will sing of you.',
  };
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 14;
  text(ctx, titles[kind], W / 2, 120, 64, kind === 'defeat' ? '#ff9a7a' : '#f6d365', 'center', 800);
  ctx.restore();
  text(ctx, subs[kind], W / 2, 172, 20, '#e8e2d2', 'center', 600);
  // party cards
  const party = G.units.filter((u) => u.side === 'hero');
  party.forEach((u, i) => {
    const x = 190 + i * 185, y = 226;
    panel(ctx, x, y, 168, 196, alive(u) ? 'rgba(24,32,58,0.94)' : 'rgba(40,32,48,0.94)');
    drawUnitSprite(ctx, u, x + 84, y + 66, 1.35, G.time, { ghost: !alive(u) });
    text(ctx, u.name, x + 84, y + 124, 16.5, '#fff3c4', 'center', 700);
    text(ctx, CLASSES[u.cls].label + ' · Lv ' + u.level, x + 84, y + 148, 14.5, '#c9c2e8', 'center', 600);
    text(ctx, alive(u) ? 'HP ' + u.hp + '/' + u.maxHp : 'Fallen — will recover', x + 84, y + 172, 14, alive(u) ? '#a8e8a8' : '#f2a7a7', 'center', 700);
  });
  // stats + level ups
  let y = 462;
  const statLine = 'Foes defeated ' + G.stats.kills + '   ·   Damage dealt ' + G.stats.damage
    + '   ·   Healing done ' + G.stats.heals + '   ·   Turns taken ' + (G.stats.turns + G.turn);
  text(ctx, statLine, W / 2, y, 18, '#e8e2d2', 'center', 700);
  y += 30;
  if (G.levelUps.length) {
    text(ctx, '★ ' + G.levelUps.slice(-3).join('   ★   '), W / 2, y, 16, '#f6d365', 'center', 700);
    y += 28;
  }
  // campaign progress dots
  for (let i = 0; i < MAPS.length; i++) {
    const x = W / 2 + (i - 1) * 92;
    const done = kind === 'final' || i < G.mapIdx || (kind === 'clear' && i === G.mapIdx);
    ctx.fillStyle = done ? '#f6d365' : 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.arc(x, y + 6, 13, 0, 7); ctx.fill();
    text(ctx, String(i + 1), x, y + 6.5, 15, done ? '#2a1c05' : '#c9c2e8', 'center', 800);
    if (i < MAPS.length - 1) {
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 15, y + 6); ctx.lineTo(x + 77, y + 6); ctx.stroke();
    }
  }
  for (const b of buttons()) {
    const hover = G.mouse.x >= b.x && G.mouse.x <= b.x + b.w && G.mouse.y >= b.y && G.mouse.y <= b.y + b.h;
    drawButton(ctx, b, hover, true);
  }
}

function drawHelp() {
  ctx.fillStyle = 'rgba(10,8,22,0.78)';
  ctx.fillRect(0, 0, W, H);
  const x = 290, y = 74, w = 700, h = 572;
  panel(ctx, x, y, w, h, 'rgba(26,20,44,0.98)');
  text(ctx, 'How to Play', W / 2, y + 44, 36, '#f6d365', 'center', 800);
  const lines = [
    ['Goal', 'Defeat every foe on each of the 3 maps. If all 5 heroes fall, the map is lost.'],
    ['Your turn', 'Click a hero: blue tiles show where they can move (terrain costs apply).'],
    ['', 'Click a blue tile to move, then click a red-highlighted foe to attack.'],
    ['', 'You may also strike without moving. Sister Noor heals green-highlighted allies.'],
    ['', 'Hover a target to see the damage forecast — including counterattacks.'],
    ['Terrain', 'Forest: +2 DEF, -20% enemy hit. Hill: +1 DEF and +1 range for ranged units.'],
    ['', 'Fort / Shrine: strong defense and HP recovery each turn. Rivers need a bridge.'],
    ['Combat', 'Faster units (SPD +4) strike twice. Critical hits deal 1.8× damage.'],
    ['', 'Magic ignores DEF. Archers cannot shoot adjacent foes (range 2–3).'],
    ['Growth', 'Heroes earn XP, level up mid-battle, and carry levels across the campaign.'],
    ['', 'Between maps the party recovers half its missing HP.'],
    ['Keys', 'E end turn · Space wait · Tab next hero · Esc / right-click cancel · M mute'],
  ];
  let cy = y + 96;
  for (const [label, body] of lines) {
    if (label) text(ctx, label, x + 44, cy, 17, '#f6d365', 'left', 800);
    text(ctx, body, x + 150, cy, 16.5, '#e8e2d2', 'left', 600);
    cy += 34;
  }
  text(ctx, 'Click anywhere or press H / Esc to close', W / 2, y + h - 34, 15, '#9a93c8', 'center', 600);
}

// ---- update loop ---------------------------------------------------------
function update(dt) {
  G.time += dt;
  G.shake = Math.max(0, G.shake - dt * 26);
  if (G.banner) {
    G.banner.t += dt;
    if (G.banner.t >= G.banner.dur) G.banner = null;
  }
  for (const u of G.units) {
    u.flash = Math.max(0, u.flash - dt * 2.4);
    u.lunge = Math.max(0, u.lunge - dt * 3.4);
    if (!alive(u) && u.deadT > 0) u.deadT += dt;
    if (u.anim) {
      const a = u.anim;
      a.t += dt * 5.2;
      const from = a.i === 0 ? { x: u.px, y: u.py } : tileCenter(a.path[a.i - 1].x, a.path[a.i - 1].y);
      const to = tileCenter(a.path[a.i].x, a.path[a.i].y);
      const t = clamp(a.t, 0, 1);
      u.px = from.x + (to.x - from.x) * t;
      u.py = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 5;
      if (a.t >= 1) {
        a.i++; a.t = 0;
        u.px = to.x; u.py = to.y;
        if (a.i >= a.path.length) {
          u.anim = null;
          const done = u.animDone;
          u.animDone = null;
          if (done) done();
        }
      }
    } else if (alive(u)) {
      const c = tileCenter(u.x, u.y);
      u.px += (c.x - u.px) * Math.min(1, dt * 14);
      u.py += (c.y - u.py) * Math.min(1, dt * 14);
    }
  }
  for (const p of G.projectiles) p.t += dt;
  const landed = G.projectiles.filter((p) => p.t >= p.dur);
  G.projectiles = G.projectiles.filter((p) => p.t < p.dur);
  landed.forEach((p) => { if (p.onDone) p.onDone(); });
  for (const p of G.particles) {
    p.t += dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 190 * dt;
    p.vx *= (1 - dt * 1.6);
  }
  G.particles = G.particles.filter((p) => p.t < p.life);
  for (const f of G.floaters) f.t += dt;
  G.floaters = G.floaters.filter((f) => f.t < f.life);
  const due = [];
  for (const t of G.timers) {
    t.t -= dt;
    if (t.t <= 0) due.push(t);
  }
  G.timers = G.timers.filter((t) => t.t > 0);
  due.forEach((t) => t.fn());
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000);
  frame.last = now;
  update(dt);
  if (G.screen === 'title') drawTitle();
  else if (G.screen === 'battle') drawBattle();
  else drawEndScreen(G.screen);
  if (G.help) drawHelp();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- debug / screenshot staging ------------------------------------------
function stageBattle(combat) {
  seed = 424242;
  G.diffIdx = 1;
  G.roster = freshRoster();
  G.roster.forEach((r, i) => { r.level = 3; r.xp = 40 + i * 9; });
  G.stats = { kills: 4, damage: 96, heals: 18, turns: 3 };
  loadMap(0);
  G.banner = null;
  G.turn = 4;
  // Mid-battle arrangement around the bridge.
  const place = (name, x, y, hpFrac) => {
    const u = G.units.find((v) => v.name === name);
    if (!u) return null;
    u.x = x; u.y = y;
    const c = tileCenter(x, y);
    u.px = c.x; u.py = c.y;
    if (hpFrac != null) u.hp = Math.max(1, Math.round(u.maxHp * hpFrac));
    return u;
  };
  const knight = place('Ser Aldric', combat ? 7 : 5, 4, 0.82);
  place('Wren', 4, 3, 1);
  place('Mira', 4, 5, 0.9);
  place('Sister Noor', 3, 6, 0.74);
  const rook = place('Captain Rook', 5, 6, 1);
  rook.acted = true;
  const brute = place('Ghor', 8, 4, 0.66);
  place('Skrit', 9, 3, 1);
  place('Nix', 9, 5, 0.55);
  place('Vexa', 10, 4, 1);
  place('Old Yaga', 11, 6, 1);
  place('Karg', 10, 2, 0.88);
  G.log = [];
  log('— Turn 4 —', '#f6d365');
  log('Wren hits Skrit for 8.', '#ffd9a8');
  log('Mira hits Ghor for 11 (magic ignores DEF).', '#ffd9a8');
  log('Captain Rook waits by the ford.', '#9a93ad');
  if (combat) {
    selectUnit(knight);
    enterAction(knight);
    G.hover = { x: brute.x, y: brute.y };
    G.mouse = tileCenter(brute.x, brute.y);
    // Frozen mid-combat juice: projectile, sparks, damage numbers.
    const mira = G.units.find((v) => v.name === 'Mira');
    G.projectiles.push({ x: mira.px + 40, y: mira.py - 44, tx: brute.px, ty: brute.py - 14, t: 0.17, dur: 0.34, kind: 'magic', color: '#9a6ae0', onDone: null });
    burst(brute.px, brute.py - 10, ['#ffb03d', '#ff7a5c', '#fff3c4'], 22, 140, 2.4, 3.6);
    floater(brute.px, brute.py - 52, '-11', '#ff7a5c', 27);
    floater(knight.px, knight.py - 52, 'CRIT -14', '#ffb03d', 24);
    brute.flash = 0.55;
    knight.lunge = 0.55;
    knight.lungeDir = { x: 1, y: 0 };
  } else {
    selectUnit(knight);
    G.hover = { x: 7, y: 4 };
    G.mouse = tileCenter(7, 4);
  }
  G.banner = null;
  G.timers = [];
  G.busy = false;
}

window.__game = {
  state: G,
  tileCenter,
  buttons,
  debug: {
    stage(name) {
      if (name === 'title') { G.screen = 'title'; G.help = false; G.banner = null; }
      else if (name === 'action') stageBattle(false);
      else if (name === 'combat') stageBattle(true);
      else if (name === 'victory') {
        seed = 777;
        G.diffIdx = 1;
        G.roster = freshRoster();
        G.roster.forEach((r) => { r.level = 7; });
        G.stats = { kills: 24, damage: 412, heals: 86, turns: 17 };
        loadMap(2);
        G.units.forEach((u) => { if (u.side === 'hero') { u.level = 7; u.hp = Math.round(u.maxHp * 0.78); } });
        G.levelUps = ['Mira reached Lv 7 (+2 HP, +1 ATK)', 'Ser Aldric reached Lv 7 (+3 HP, +1 DEF)'];
        G.screen = 'final';
        G.banner = null;
        G.timers = [];
      }
      return G.screen;
    },
    summary() {
      return {
        screen: G.screen, phase: G.phase, turn: G.turn, mode: G.mode, busy: G.busy,
        map: G.mapIdx, heroes: heroes().length, foes: foes().length,
        selected: G.selected ? G.selected.name : null,
        units: G.units.map((u) => ({ name: u.name, cls: u.cls, side: u.side, x: u.x, y: u.y, hp: u.hp, maxHp: u.maxHp, acted: u.acted })),
      };
    },
  },
};

const shot = params.get('shot');
if (shot) window.__game.debug.stage(shot);
say('Emberfall Tactics title screen. Press Enter or click Start Campaign.');
