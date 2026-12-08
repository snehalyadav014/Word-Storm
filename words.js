// WORD STORM – words.js
// Phase 5: the word bank and a function that picks a random word.

// Words grouped by length, so any difficulty can ask for "a word of 4 to 7 letters".
const WORD_BANK = {
  3: ["sky", "key", "bit", "net", "ray", "hex", "zap", "run"],
  4: ["byte", "code", "neon", "grid", "link", "data", "wave", "void"],
  5: ["storm", "pixel", "laser", "cyber", "logic", "flash", "spark", "blast"],
  6: ["signal", "matrix", "system", "binary", "switch", "cipher", "vector", "plasma"],
  7: ["network", "console", "circuit", "digital", "battery", "program", "hacking", "gateway"],
  8: ["keyboard", "software", "firewall", "terminal", "hardware", "internet", "database", "download"],
  9: ["algorithm", "interface", "processor", "lightning", "bandwidth", "framework", "developer", "satellite"],
  10: ["javascript", "electronic", "encryption", "typewriter", "background", "controller", "technology", "connection"],
  11: ["programming", "application", "development", "information", "performance", "environment", "synchronize", "electricity"],
  12: ["architecture", "thunderstorm", "intelligence", "optimization", "troubleshoot", "notification", "organization", "accelerating"]
};

// Returns a random word whose length is between minLength and maxLength (inclusive).
function getRandomWord(minLength, maxLength) {
  const length = minLength + Math.floor(Math.random() * (maxLength - minLength + 1));
  const group = WORD_BANK[length];
  return group[Math.floor(Math.random() * group.length)];
}

// ---------- Word types (Phase 11) ----------
//   points      : base score for typing the word
//   speedFactor : multiplies the mode's falling speed
//   chance      : probability that a new word is of this type
//   minLevel    : the level at which this type starts to appear
const WORD_TYPES = {
  golden:  { label: "Golden",  points: 50, speedFactor: 1, chance: 0.08, minLevel: 1 },
  speed:   { label: "Speed",   points: 30, speedFactor: 2, chance: 0.08, minLevel: 2 },
  frozen:  { label: "Frozen",  points: 20, speedFactor: 1, chance: 0.06, minLevel: 2 },
  mystery: { label: "Mystery", points: 20, speedFactor: 1, chance: 0.06, minLevel: 3 },
  bomb:    { label: "Bomb",    points: 20, speedFactor: 1, chance: 0.06, minLevel: 3 },
  normal:  { label: "Normal",  points: 10, speedFactor: 1, chance: 0,    minLevel: 1 },
  boss:    { label: "Boss",    points: 20, speedFactor: 0.3, chance: 0,  minLevel: 99 }   // never chosen randomly (Phase 13)
};

// Pick the type of the next word. Only types unlocked at this level can appear.
function chooseWordType(level) {
  const roll = Math.random();          // a number from 0 up to (not including) 1
  let cumulative = 0;
  for (const key in WORD_TYPES) {
    const type = WORD_TYPES[key];
    if (type.chance > 0 && level >= type.minLevel) {
      cumulative += type.chance;
      if (roll < cumulative) { return key; }
    }
  }
  return "normal";
}