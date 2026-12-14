// Emberfall Tactics — static game data: terrain, classes, maps, names.
// Everything here is original and self-contained; no assets are loaded.

export const COLS = 12;
export const ROWS = 9;

// Terrain: move = movement-point cost to enter (Infinity = impassable),
// def = flat damage reduction for a defender standing here,
// avoid = hit-chance penalty (percent) for attackers shooting into it,
// rangeBonus = extra weapon range granted to ranged units standing here.
export const TERRAIN = {
  '.': { name: 'Meadow',  move: 1,        def: 0, avoid: 0,  rangeBonus: 0, blurb: 'Open ground. No bonuses.' },
  '=': { name: 'Road',    move: 1,        def: 0, avoid: 0,  rangeBonus: 0, blurb: 'A worn road. Fast, but exposed.' },
  'F': { name: 'Forest',  move: 2,        def: 2, avoid: 20, rangeBonus: 0, blurb: '+2 DEF, attackers -20% hit. Costs 2 to enter.' },
  'H': { name: 'Hill',    move: 2,        def: 1, avoid: 10, rangeBonus: 1, blurb: '+1 DEF, +10 avoid, ranged units +1 range.' },
  '~': { name: 'River',   move: Infinity, def: 0, avoid: 0,  rangeBonus: 0, blurb: 'Deep water. Impassable — use the bridge.' },
  'B': { name: 'Bridge',  move: 1,        def: 0, avoid: 0,  rangeBonus: 0, blurb: 'A sturdy bridge over the river.' },
  '#': { name: 'Fort',    move: 2,        def: 3, avoid: 15, rangeBonus: 0, blurb: '+3 DEF, +15 avoid, heals 4 HP each turn.' },
  'S': { name: 'Shrine',  move: 1,        def: 1, avoid: 10, rangeBonus: 0, blurb: 'Sacred stones. +1 DEF, heals 3 HP each turn.' },
};

// Unit classes. range is [min, max] Manhattan distance for the weapon.
// kind: 'melee' | 'ranged' | 'magic' | 'heal' (heal targets allies, magic ignores DEF).
export const CLASSES = {
  knight:  { label: 'Knight',   hp: 30, atk: 11, def: 7, spd: 5,  move: 4, range: [1, 1], kind: 'melee',  weapon: 'Ember Sword', color: '#e8b34b', dark: '#8a5a1d', skin: '#f2c79b' },
  archer:  { label: 'Archer',   hp: 22, atk: 10, def: 4, spd: 8,  move: 5, range: [2, 3], kind: 'ranged', weapon: 'Yew Longbow', color: '#57b06a', dark: '#2c6b3c', skin: '#e8b58a' },
  mage:    { label: 'Mage',     hp: 20, atk: 13, def: 3, spd: 6,  move: 4, range: [1, 2], kind: 'magic',  weapon: 'Cinder Tome', color: '#9a6ae0', dark: '#5b3a96', skin: '#f6d3ae' },
  cleric:  { label: 'Cleric',   hp: 23, atk: 9,  def: 4, spd: 7,  move: 5, range: [1, 2], kind: 'heal',   weapon: 'Dawn Staff',  color: '#f2ead8', dark: '#b09a5e', skin: '#f2c79b' },
  cavalry: { label: 'Cavalry',  hp: 27, atk: 12, def: 6, spd: 9,  move: 7, range: [1, 1], kind: 'melee',  weapon: 'War Lance',   color: '#4a90d9', dark: '#27557f', skin: '#d99e6b' },
  brute:   { label: 'Brute',    hp: 34, atk: 12, def: 5, spd: 4,  move: 4, range: [1, 1], kind: 'melee',  weapon: 'Rusty Axe',   color: '#b0513f', dark: '#6e2b20', skin: '#c98a5e' },
  goblin:  { label: 'Skulker',  hp: 19, atk: 9,  def: 3, spd: 10, move: 6, range: [1, 1], kind: 'melee',  weapon: 'Twin Daggers',color: '#7fae4c', dark: '#476b26', skin: '#a8c46a' },
  hexer:   { label: 'Hexer',    hp: 20, atk: 12, def: 3, spd: 6,  move: 4, range: [1, 2], kind: 'magic',  weapon: 'Gloom Hex',   color: '#c24a7d', dark: '#75254a', skin: '#e3b7c9' },
  shaman:  { label: 'Shaman',   hp: 22, atk: 9,  def: 4, spd: 6,  move: 5, range: [1, 2], kind: 'heal',   weapon: 'Bone Totem',  color: '#c98a3d', dark: '#7d5016', skin: '#b7d18a' },
  rider:   { label: 'Wolf Rider', hp: 26, atk: 11, def: 5, spd: 9, move: 7, range: [1, 1], kind: 'melee', weapon: 'Fang Spear', color: '#6b7f9e', dark: '#3d4c63', skin: '#d9a877' },
  warden:  { label: 'Ash Warden', hp: 40, atk: 14, def: 8, spd: 5, move: 4, range: [1, 2], kind: 'magic', weapon: 'Ashbrand',   color: '#3a3f52', dark: '#1d2029', skin: '#c9c2b4' },
};

export const HEROES = [
  { cls: 'knight',  name: 'Ser Aldric' },
  { cls: 'archer',  name: 'Wren' },
  { cls: 'mage',    name: 'Mira' },
  { cls: 'cleric',  name: 'Sister Noor' },
  { cls: 'cavalry', name: 'Captain Rook' },
];

// Three campaign maps. Grid rows use the terrain glyphs above.
// heroes / foes list [classKey, x, y] spawn points; foe level scales stats.
export const MAPS = [
  {
    name: 'Map 1 · Ember Ford',
    intro: 'Raiders hold the ford. Cross the bridge and drive them off!',
    grid: [
      '..FF...~..F.',
      '.F....H~....',
      '....F..~.FF.',
      '..H....~....',
      '=======B====',
      '....F..~..H.',
      '.FF....~....',
      '....H..~.F..',
      '..F....~..#.',
    ],
    heroes: [['knight', 1, 4], ['archer', 0, 3], ['mage', 0, 5], ['cleric', 1, 6], ['cavalry', 0, 4]],
    foes: [
      ['brute', 8, 4, 1], ['goblin', 9, 3, 1], ['goblin', 9, 5, 1],
      ['hexer', 10, 4, 1], ['shaman', 11, 6, 1], ['rider', 10, 2, 1],
    ],
  },
  {
    name: 'Map 2 · The Sunken Shrine',
    intro: 'Hexers have claimed the shrine. Take the hills and break their line.',
    grid: [
      '.FF..HH..FF.',
      'F....##....F',
      '...F....F...',
      '.H..~SS~..H.',
      '....~SS~....',
      '.H..~~~~..H.',
      '...F.BB.F...',
      'F....==....F',
      '.FF..==..FF.',
    ],
    heroes: [['knight', 5, 8], ['archer', 4, 7], ['mage', 7, 7], ['cleric', 6, 8], ['cavalry', 3, 8]],
    foes: [
      ['brute', 5, 2, 3], ['brute', 6, 2, 3], ['hexer', 5, 0, 3], ['hexer', 7, 1, 3],
      ['goblin', 2, 3, 3], ['goblin', 9, 3, 3], ['shaman', 6, 0, 3], ['rider', 10, 5, 3],
    ],
  },
  {
    name: 'Map 3 · Ashen Keep',
    intro: 'The Ash Warden waits in the keep. End the ember war tonight.',
    grid: [
      'FF..#HH#..FF',
      '.F..#..#..F.',
      '....FFFF....',
      '.H...==...H.',
      '.....==.....',
      '.F..~~~~..F.',
      '....~BB~....',
      '.FF..==..FF.',
      '....F..F....',
    ],
    heroes: [['knight', 5, 8], ['archer', 4, 8], ['mage', 7, 8], ['cleric', 6, 8], ['cavalry', 3, 7]],
    foes: [
      ['warden', 5, 1, 6], ['hexer', 4, 0, 5], ['hexer', 7, 0, 5],
      ['brute', 3, 3, 5], ['brute', 8, 3, 5], ['rider', 1, 4, 5], ['rider', 10, 4, 5],
      ['shaman', 6, 1, 5], ['goblin', 2, 2, 5], ['goblin', 9, 2, 5],
    ],
  },
];

export const DIFFICULTIES = [
  { id: 'story',  label: 'Story',  foeAtk: -2, foeHp: -4, foeHit: -10, blurb: 'A gentle campaign. Learn the ropes.' },
  { id: 'normal', label: 'Normal', foeAtk: 0,  foeHp: 0,  foeHit: 0,   blurb: 'The intended challenge.' },
  { id: 'hard',   label: 'Hard',   foeAtk: 2,  foeHp: 5,  foeHit: 8,   blurb: 'For veteran tacticians. Good luck.' },
];

export const FOE_NAMES = {
  brute: ['Ghor', 'Makka', 'Durg', 'Brakka'],
  goblin: ['Skrit', 'Nix', 'Poggle', 'Zib'],
  hexer: ['Vexa', 'Morra', 'Sibil', 'Odessa'],
  shaman: ['Old Yaga', 'Thrum', 'Mossbeard'],
  rider: ['Karg', 'Fenris', 'Ula'],
  warden: ['The Ash Warden'],
};
