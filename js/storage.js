// WORD STORM – storage.js
// Phase 14: saving settings, high scores and the leaderboard with Local Storage.
// Everything here is wrapped in try/catch: if the browser blocks storage (private mode,
// blocked cookies ...) the game keeps working and just remembers things until the page closes.

const STORAGE_PREFIX = "wordstorm.v1.";   // "v1" lets a future version change the data format safely
const SETTINGS_KEY = "settings";
const SCORES_KEY = "scores";
const MAX_SCORES = 10;                    // the leaderboard keeps the 10 best rounds
const MAX_NAME_LENGTH = 12;

let storageWorks = true;                  // becomes false if Local Storage fails
const memoryStore = {};                   // fallback used when Local Storage is not available
let playerName = "Player";

// ---------- Low-level read and write ----------
function readStore(key) {
  if (storageWorks) {
    try {
      return localStorage.getItem(STORAGE_PREFIX + key);
    } catch (error) {
      storageWorks = false;
    }
  }
  return key in memoryStore ? memoryStore[key] : null;
}

function writeStore(key, text) {
  if (storageWorks) {
    try {
      localStorage.setItem(STORAGE_PREFIX + key, text);
      return;
    } catch (error) {
      storageWorks = false;               // for example: storage full or blocked
    }
  }
  memoryStore[key] = text;
}

function removeStore(key) {
  delete memoryStore[key];
  try {
    localStorage.removeItem(STORAGE_PREFIX + key);
  } catch (error) {
    storageWorks = false;
  }
}

// Local Storage only holds text, so objects are saved as JSON text and parsed when read.
function readJson(key) {
  const text = readStore(key);
  if (text === null) { return null; }
  try {
    return JSON.parse(text);
  } catch (error) {
    return null;                          // damaged data is ignored, never allowed to crash the game
  }
}

// Check once at start-up whether Local Storage really works.
function checkStorage() {
  try {
    localStorage.setItem(STORAGE_PREFIX + "probe", "1");
    localStorage.removeItem(STORAGE_PREFIX + "probe");
  } catch (error) {
    storageWorks = false;
  }
}

// ---------- Player name ----------
function cleanName(text) {
  return String(text).replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH);
}

function getPlayerName() {
  return playerName === "" ? "Player" : playerName;
}

// ---------- Settings ----------
function hasKey(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

// Save everything the player chose, so it is still there after a refresh.
function saveSettings() {
  writeStore(SETTINGS_KEY, JSON.stringify({
    soundEnabled: sound.enabled,
    volume: sound.volume,
    playerName: playerName,
    mode: gameState.selectedMode,
    type: gameState.selectedType,
    bossEnabled: gameState.bossEnabled,
    theme: currentTheme
  }));
}

// Read the saved settings and apply every value that passes a check.
function loadSettings() {
  checkStorage();
  const saved = readJson(SETTINGS_KEY);
  if (saved === null || typeof saved !== "object") { return; }

  if (typeof saved.soundEnabled === "boolean") { setSoundEnabled(saved.soundEnabled); }
  if (typeof saved.volume === "number" && isFinite(saved.volume)) { setVolume(saved.volume); }
  if (typeof saved.playerName === "string") { playerName = cleanName(saved.playerName); }
  if (typeof saved.mode === "string" && hasKey(MODES, saved.mode)) { gameState.selectedMode = saved.mode; }
  if (typeof saved.type === "string" && hasKey(GAME_TYPES, saved.type)) { gameState.selectedType = saved.type; }
  if (typeof saved.bossEnabled === "boolean") { gameState.bossEnabled = saved.bossEnabled; }
  if (typeof saved.theme === "string" && hasKey(THEMES, saved.theme)) { currentTheme = saved.theme; }
}

// ---------- Scores and leaderboard ----------
// Returns the saved list, best first. Entries that look wrong are thrown away.
function loadScores() {
  const saved = readJson(SCORES_KEY);
  if (!Array.isArray(saved)) { return []; }

  const valid = saved.filter(function (entry) {
    return entry !== null && typeof entry === "object" &&
           typeof entry.score === "number" && isFinite(entry.score) && entry.score >= 0;
  });
  valid.sort(function (a, b) { return b.score - a.score; });
  return valid.slice(0, MAX_SCORES);
}

function getBestScore() {
  const scores = loadScores();
  return scores.length > 0 ? scores[0].score : 0;
}

// Add a finished round to the leaderboard.
// Returns { rank, isNewBest }: rank 1 to 10, or 0 if it did not make the top 10.
function recordScore(entry) {
  if (!(entry.score > 0)) { return { rank: 0, isNewBest: false }; }   // empty rounds are not recorded

  const scores = loadScores();
  const previousBest = scores.length > 0 ? scores[0].score : 0;
  entry.date = new Date().toISOString();

  // Insert after every entry with an equal or higher score, so older scores stay ahead on a tie.
  let position = scores.findIndex(function (saved) { return saved.score < entry.score; });
  if (position === -1) { position = scores.length; }
  scores.splice(position, 0, entry);

  writeStore(SCORES_KEY, JSON.stringify(scores.slice(0, MAX_SCORES)));
  return {
    rank: position < MAX_SCORES ? position + 1 : 0,
    isNewBest: entry.score > previousBest
  };
}

function clearScores() {
  removeStore(SCORES_KEY);
}