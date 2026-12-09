// WORD STORM – main.js
// Saving (Phase 14), navigation, background, difficulty and game-type selection, game controls, sound settings, typing events and result screen.
// Needs js/words.js and js/game.js to be loaded first.

// ---------- Screen navigation (Phase 1) ----------
const screens = document.querySelectorAll(".screen");
const navButtons = document.querySelectorAll("[data-target]");

function showScreen(screenId) {
  stopGame();      // changing screen always ends any round in progress
  updateControls();
  screens.forEach(function (screen) {
    const isTarget = screen.id === screenId;
    screen.classList.toggle("active", isTarget);
    if (isTarget) {                                  // short "slide in" animation
      screen.classList.remove("enter");
      void screen.offsetWidth;
      screen.classList.add("enter");
    }
  });
  document.body.dataset.screen = screenId;          // CSS uses this to show the right background
  if (screenId === "menu-screen") { updateBestScore(); }
  if (screenId === "leaderboard-screen") { renderLeaderboard(); }
}

// Event 1 – click
navButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    playSound("select");
    showScreen(button.dataset.target);
  });
});

// ---------- Arcade menu feel (Phase 16) ----------
// Sounds only play after the player has touched the page (browsers block audio before that).
let userHasInteracted = false;
["pointerdown", "keydown"].forEach(function (eventName) {
  document.addEventListener(eventName, function () { userHasInteracted = true; }, { once: true });
});

// A tiny tick when the mouse moves onto a button.
let lastHovered = null;
document.addEventListener("mouseover", function (event) {
  const target = event.target.closest(".btn:not(:disabled), .mode-card");
  if (target === lastHovered) { return; }
  lastHovered = target;
  if (target && userHasInteracted) { playSound("ui"); }
});

// Up / Down arrows move between the buttons of the visible screen, like a game menu.
function moveMenuFocus(step) {
  const screen = document.querySelector(".screen.active");
  const items = Array.from(screen.querySelectorAll(".btn, .mode-card")).filter(function (item) {
    return !item.disabled && item.offsetParent !== null;
  });
  if (items.length === 0) { return; }
  const current = items.indexOf(document.activeElement);
  const next = current === -1 ? (step > 0 ? 0 : items.length - 1) : (current + step + items.length) % items.length;
  items[next].focus();
  playSound("ui");
}

// Event 2 – keydown: Escape pauses a running round, resumes a paused one, or opens the menu.
document.addEventListener("keydown", function (event) {
  if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !isRunning) {
    const tag = document.activeElement ? document.activeElement.tagName : "";
    if (tag !== "INPUT") {                           // the volume slider keeps its own arrow keys
      event.preventDefault();
      moveMenuFocus(event.key === "ArrowDown" ? 1 : -1);
    }
    return;
  }
  if (event.key !== "Escape") { return; }
  if (isRunning && !isPaused) {
    pauseAndShow();
  } else if (isRunning && isPaused) {
    resumeAndHide();
  } else {
    showScreen("menu-screen");
  }
});

// ---------- Animated background (Phase 2) ----------
const bgWords = ["storm", "type", "neon", "byte", "glitch", "pixel", "laser", "cyber", "code", "volt", "surge", "flux"];
const BG_WORD_COUNT = 14;

function createBackgroundWords() {
  const bg = document.getElementById("bg");
  for (let i = 0; i < BG_WORD_COUNT; i++) {
    const word = document.createElement("span");
    word.className = "bg-word";
    word.textContent = bgWords[Math.floor(Math.random() * bgWords.length)];
    word.style.left = Math.random() * 95 + "%";
    word.style.animationDuration = 9 + Math.random() * 10 + "s";
    word.style.animationDelay = -Math.random() * 15 + "s";
    bg.appendChild(word);
  }
}

// ---------- Difficulty selection (Phase 4) ----------
const modeList = document.getElementById("mode-list");
const modeDetails = document.getElementById("mode-details");
const gameModeInfo = document.getElementById("game-mode-info");

function createModeCards() {
  for (const key in MODES) {
    const mode = MODES[key];
    const card = document.createElement("button");
    card.type = "button";
    card.className = "mode-card";
    card.dataset.mode = key;
    card.textContent = mode.label;
    card.style.setProperty("--accent", mode.color);

    // Event 3 – click on a mode card
    card.addEventListener("click", function () {
      selectMode(key);
      saveSettings();
    });
    modeList.appendChild(card);
  }
}

function selectMode(key) {
  gameState.selectedMode = key;

  modeList.querySelectorAll(".mode-card").forEach(function (card) {
    card.setAttribute("aria-pressed", card.dataset.mode === key);
  });

  showModeDetails(key);
  updateModeInfo();
  updateDifficultyHighlight();
  resetRoundState();       // the HUD shows the numbers of the newly selected mode
}

// ---------- Game type and boss option (Phase 13) ----------
const typeList = document.getElementById("type-list");
const bossToggle = document.getElementById("boss-toggle");

function createTypeCards() {
  for (const key in GAME_TYPES) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "mode-card";
    card.dataset.type = key;
    card.textContent = GAME_TYPES[key].label;
    card.style.setProperty("--accent", GAME_TYPES[key].color);

    // Event – click on a game-type card
    card.addEventListener("click", function () {
      selectType(key);
      saveSettings();
    });
    typeList.appendChild(card);
  }
}

function selectType(key) {
  gameState.selectedType = key;
  typeList.querySelectorAll(".mode-card").forEach(function (card) {
    card.setAttribute("aria-pressed", card.dataset.type === key);
  });
  showModeDetails(gameState.selectedMode);
  updateModeInfo();
  resetRoundState();
}

function updateBossToggle() {
  bossToggle.textContent = "Boss battles: " + (gameState.bossEnabled ? "On" : "Off");
  bossToggle.setAttribute("aria-pressed", gameState.bossEnabled);
}

// Event – click on the boss button turns boss battles on or off.
bossToggle.addEventListener("click", function () {
  gameState.bossEnabled = !gameState.bossEnabled;
  updateBossToggle();
  updateModeInfo();
  saveSettings();
});

// The line above the game area that reminds the player what they chose.
function updateModeInfo() {
  const mode = getSelectedMode();
  let text = "Mode: " + mode.label + " – ";
  text += isSurvival() ? "Survival: how long can you last?" : "reach " + mode.targetScore + " points to win";
  if (gameState.bossEnabled) { text += " · Bosses on"; }
  gameModeInfo.textContent = text;
}

function showModeDetails(key) {
  const mode = MODES[key];
  modeDetails.style.setProperty("--accent", mode.color);
  modeDetails.textContent = "";

  const title = document.createElement("h3");
  title.textContent = mode.label;

  const text = document.createElement("p");
  text.textContent = mode.description;

  const typeNote = document.createElement("p");
  typeNote.className = "type-note";
  typeNote.textContent = GAME_TYPES[gameState.selectedType].label + ": " + GAME_TYPES[gameState.selectedType].description;

  const survival = isSurvival();
  const stats = [
    ["Word length", mode.minWordLength + "–" + mode.maxWordLength + " letters"],
    [survival ? "Starting speed" : "Falling speed", mode.fallSpeed + " px/s"],
    [survival ? "First word every" : "New word every", (mode.spawnInterval / 1000) + " s"],
    ["Round time", survival ? "Endless" : mode.duration + " s"],
    ["Lives", mode.lives],
    ["Target score", survival ? "None – survive!" : mode.targetScore]
  ];

  const list = document.createElement("ul");
  list.className = "mode-stats";
  stats.forEach(function (stat) {
    const item = document.createElement("li");
    item.textContent = stat[0] + ": " + stat[1];
    list.appendChild(item);
  });

  modeDetails.append(title, text, typeNote, list);
}

// ---------- Game controls (Phase 8) ----------
const mainButton = document.getElementById("btn-main");
const restartButton = document.getElementById("btn-restart");
const resetButton = document.getElementById("btn-reset");
const pauseOverlay = document.getElementById("pause-overlay");
const pauseResumeButton = document.getElementById("pause-resume");
const pauseRestartButton = document.getElementById("pause-restart");

// One function makes every control match the game's state (idle, running or paused).
function updateControls() {
  if (!isRunning) {
    mainButton.textContent = "Start";
  } else {
    mainButton.textContent = isPaused ? "Resume" : "Pause";
  }
  restartButton.disabled = !isRunning;
  resetButton.disabled = !isRunning;
  updatePowerupButtons();
  pauseOverlay.hidden = !(isRunning && isPaused);
}

function pauseAndShow() {
  pauseGame();
  updateControls();
  pauseResumeButton.focus();      // keyboard users land on Resume
}

function resumeAndHide() {
  resumeGame();
  updateControls();
}

// Event 4 – click on the main button: Start, Pause or Resume depending on the state.
mainButton.addEventListener("click", function () {
  if (!isRunning) {
    startGame();
    updateControls();
  } else if (isPaused) {
    resumeAndHide();
  } else {
    pauseAndShow();
  }
});

restartButton.addEventListener("click", function () {
  restartGame();
  updateControls();
});

resetButton.addEventListener("click", function () {
  resetGame();
  updateControls();
});

pauseResumeButton.addEventListener("click", resumeAndHide);

pauseRestartButton.addEventListener("click", function () {
  restartGame();
  updateControls();
});

// Event 5 – visibilitychange: pause automatically when the player switches tab or app.
document.addEventListener("visibilitychange", function () {
  if (document.hidden && isRunning && !isPaused) {
    pauseAndShow();
  }
});

// ---------- Sound settings (Phase 9) ----------
const settingSoundButton = document.getElementById("setting-sound");
const gameSoundButton = document.getElementById("btn-sound");
const landingSoundButton = document.getElementById("landing-sound");
const volumeSlider = document.getElementById("volume-slider");
const volumeValue = document.getElementById("volume-value");

// Make every sound control show the current settings.
function updateSoundControls() {
  const label = "Sound: " + (sound.enabled ? "On" : "Off");
  settingSoundButton.textContent = label;
  gameSoundButton.textContent = label;
  landingSoundButton.textContent = label;
  landingSoundButton.setAttribute("aria-pressed", sound.enabled);
  settingSoundButton.setAttribute("aria-pressed", sound.enabled);
  gameSoundButton.setAttribute("aria-pressed", sound.enabled);
  volumeSlider.value = Math.round(sound.volume * 100);
  volumeValue.textContent = Math.round(sound.volume * 100) + "%";
}

function toggleSound() {
  setSoundEnabled(!sound.enabled);
  updateSoundControls();
  saveSettings();
  playSound("destroy");       // a short confirmation beep when turning sound on
}

// Event 6 – click on both sound buttons.
settingSoundButton.addEventListener("click", toggleSound);
gameSoundButton.addEventListener("click", toggleSound);
landingSoundButton.addEventListener("click", toggleSound);

// Pressing the in-game Sound button must not take the keyboard away from the typing box.
gameSoundButton.addEventListener("mousedown", function (event) {
  event.preventDefault();
});

// Event 7 – input on the slider: fires continuously while dragging.
volumeSlider.addEventListener("input", function () {
  setVolume(Number(volumeSlider.value) / 100);
  updateSoundControls();
});

// Event 8 – change on the slider: fires when released, so the player hears the new volume.
volumeSlider.addEventListener("change", function () {
  saveSettings();             // save once, when the slider is released
  playSound("destroy");
});

// ---------- Player name, leaderboard and best score (Phase 14) ----------
const playerNameInput = document.getElementById("player-name");
const storageNote = document.getElementById("storage-note");
const bestScoreElement = document.getElementById("best-score");
const leaderboardList = document.getElementById("leaderboard-list");
const leaderboardNote = document.getElementById("leaderboard-note");
const clearScoresButton = document.getElementById("clear-scores");
const resultRecord = document.getElementById("result-record");
const resultGrade = document.getElementById("result-grade");

// A letter grade from accuracy and typing speed (my own thresholds, easy to change).
function getGrade(result) {
  if (result.destroyed === 0) { return "D"; }
  if (result.accuracy >= 95 && result.wpm >= 45) { return "S"; }
  if (result.accuracy >= 90 && result.wpm >= 35) { return "A"; }
  if (result.accuracy >= 80 && result.wpm >= 25) { return "B"; }
  if (result.accuracy >= 65) { return "C"; }
  return "D";
}

// Event – input: the name is cleaned as the player types and saved when they finish.
playerNameInput.addEventListener("input", function () {
  playerName = cleanName(playerNameInput.value);
});
playerNameInput.addEventListener("change", function () {
  playerNameInput.value = playerName;
  saveSettings();
});

// Fill the landing page statistics from the saved leaderboard (they count up from 0).
function updateBestScore() {
  const scores = loadScores();
  let bestWpm = 0;
  let topLevel = 0;
  scores.forEach(function (entry) {
    if (typeof entry.wpm === "number") { bestWpm = Math.max(bestWpm, entry.wpm); }
    if (typeof entry.level === "number") { topLevel = Math.max(topLevel, entry.level); }
  });
  animateNumber(bestScoreElement, scores.length > 0 ? scores[0].score : 0, 6);   // arcade style: 000350
  animateNumber(statWpm, bestWpm, 0);
  animateNumber(statLevel, topLevel, 0);
  animateNumber(statRuns, scores.length, 0);
}

// Build the leaderboard list from the saved scores (textContent only, so names can never inject HTML).
function renderLeaderboard() {
  const scores = loadScores();
  leaderboardList.textContent = "";
  leaderboardNote.textContent = scores.length === 0 ? "No scores yet. Play a round!" : "Your 10 best rounds";
  if (!storageWorks) {
    leaderboardNote.textContent += " (saving is blocked in this browser)";
  }

  scores.forEach(function (entry) {
    const item = document.createElement("li");
    const name = document.createElement("span");
    name.className = "lb-name";
    name.textContent = typeof entry.name === "string" && entry.name !== "" ? entry.name : "Player";
    const points = document.createElement("span");
    points.className = "lb-score";
    points.textContent = entry.score;
    const meta = document.createElement("span");
    meta.className = "lb-meta";
    const parts = [];
    if (typeof entry.mode === "string") { parts.push(entry.mode + (entry.survival ? " · Survival" : "")); }
    if (typeof entry.level === "number") { parts.push("Level " + entry.level); }
    if (typeof entry.date === "string") { parts.push(new Date(entry.date).toLocaleDateString()); }
    meta.textContent = parts.join(" · ");
    item.append(name, points, meta);
    leaderboardList.appendChild(item);
  });
  clearScoresButton.disabled = scores.length === 0;
}

// Clearing needs two taps, because the browser's confirm() box is not used in this game.
let clearArmed = false;
let clearTimer = null;

function disarmClear() {
  clearArmed = false;
  clearScoresButton.textContent = "Clear Scores";
}

clearScoresButton.addEventListener("click", function () {
  if (!clearArmed) {
    clearArmed = true;
    clearScoresButton.textContent = "Tap again to confirm";
    clearTimeout(clearTimer);
    clearTimer = setTimeout(disarmClear, 3000);
    return;
  }
  clearTimeout(clearTimer);
  disarmClear();
  clearScores();
  renderLeaderboard();
  updateBestScore();
});

// ---------- Typing input (Phase 6) ----------
// Event 9 – input: fires on every change, from a physical or an on-screen keyboard.
typingInput.addEventListener("input", checkTypedWord);

// Event 10 – keydown on the input: Enter submits what is typed.
typingInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    submitTypedWord();
  }
  // Keys 1 to 4 use the power-ups. Digits never appear in words, so nothing is lost.
  if (["1", "2", "3", "4"].includes(event.key)) {
    event.preventDefault();
    usePowerup(POWERUP_ORDER[Number(event.key) - 1]);
  }
});

// Event – click on each power-up button (mousedown keeps the typing box focused).
powerupButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    usePowerup(button.dataset.powerup);
  });
  button.addEventListener("mousedown", function (event) {
    event.preventDefault();
  });
});

// Event 11 – focus: keep the box visible when the phone keyboard opens.
typingInput.addEventListener("focus", function () {
  typingInput.scrollIntoView({ block: "nearest" });
});

// ---------- Result screen (Phase 7) ----------
const resultTitle = document.getElementById("result-title");
const resultReason = document.getElementById("result-reason");
const resultStats = document.getElementById("result-stats");
const playAgainButton = document.getElementById("play-again");

// Called by endGame() in game.js with the statistics of the finished round.
function showResult(result) {
  resultTitle.textContent = result.won ? "You Win!" : (result.title || "Game Over");
  resultTitle.className = result.won ? "result-win" : (result.survival ? "result-survival" : "result-lose");
  resultReason.textContent = result.reason;

  const grade = getGrade(result);
  resultGrade.className = "result-grade grade-" + grade;
  resultGrade.textContent = grade;
  const caption = document.createElement("small");
  caption.textContent = "GRADE";
  resultGrade.appendChild(caption);

  // Save the round and tell the player where it ranks.
  const record = recordScore({
    name: getPlayerName(),
    score: result.score,
    mode: result.mode,
    survival: result.survival,
    level: result.level,
    accuracy: result.accuracy,
    wpm: result.wpm
  });
  if (record.isNewBest) {
    resultRecord.textContent = "New high score!";
  } else if (record.rank > 0) {
    resultRecord.textContent = "Leaderboard rank #" + record.rank;
  } else {
    resultRecord.textContent = "";
  }

  const rows = [
    ["Mode", result.mode + (result.survival ? " (Survival)" : "")],
    ["Final score", result.score],
    ["Accuracy", result.accuracy + "%"],
    ["Typing speed", result.wpm + " WPM"],
    ["Best combo", result.bestCombo],
    ["Words destroyed", result.destroyed],
    ["Words missed", result.missed],
    ["Wrong attempts", result.wrong],
    ["Level reached", result.level]
  ];
  if (result.survival) { rows.splice(2, 0, ["Time survived", result.time]); }
  if (result.bossesEnabled) { rows.push(["Bosses defeated", result.bosses]); }

  resultStats.textContent = "";
  rows.forEach(function (row) {
    const item = document.createElement("li");
    item.textContent = row[0] + ": " + row[1];
    resultStats.appendChild(item);
  });

  showScreen("result-screen");
}

// Event 12 – click: play the same mode again straight away.
playAgainButton.addEventListener("click", function () {
  showScreen("game-screen");
  startGame();
  updateControls();
});

// ---------- Themes ----------
// The look of the whole game comes from CSS variables (see the [data-theme] blocks in style.css).
// Changing the theme only changes one attribute on <html>; nothing is rebuilt.
// `colors` here are only the swatches shown on the picker cards (they must not change with the theme).
const THEMES = {
  cyber:   { name: "Cyber Storm",    desc: "Neon rain over the city",  colors: ["#29d9ff", "#9b5cff", "#ff3da6"], bg: "#07041a" },
  matrix:  { name: "Toxic Matrix",   desc: "Falling green code",       colors: ["#39ff88", "#12b36b", "#ff5252"], bg: "#020d07" },
  inferno: { name: "Inferno",        desc: "Rising embers",            colors: ["#ffb020", "#ff6a1f", "#ff2d55"], bg: "#120403" },
  frost:   { name: "Frostbite",      desc: "Icy snowfall",             colors: ["#9be7ff", "#6c8cff", "#ff6b9a"], bg: "#050b18" },
  sakura:  { name: "Sakura Night",   desc: "Neon petals",              colors: ["#ff9fd8", "#c07cff", "#ff4d6d"], bg: "#14030f" },
  retro:   { name: "Retro Terminal", desc: "Amber CRT screen",         colors: ["#ffb000", "#c97d00", "#ff5a3c"], bg: "#0b0700" }
};
const THEME_KEYS = Object.keys(THEMES);
let currentTheme = "cyber";
const themeList = document.getElementById("theme-list");
const landingThemeButton = document.getElementById("landing-theme");

// One picker card per theme, built from the THEMES table.
function createThemeCards() {
  THEME_KEYS.forEach(function (key) {
    const theme = THEMES[key];
    const card = document.createElement("button");
    card.type = "button";
    card.className = "theme-card";
    card.dataset.theme = key;

    const swatches = document.createElement("span");
    swatches.className = "theme-swatches";
    theme.colors.forEach(function (color) {
      const dot = document.createElement("i");
      dot.style.setProperty("--c", color);
      swatches.appendChild(dot);
    });
    const name = document.createElement("span");
    name.className = "theme-name";
    name.textContent = theme.name;
    const desc = document.createElement("span");
    desc.className = "theme-desc";
    desc.textContent = theme.desc;
    card.append(swatches, name, desc);

    card.addEventListener("click", function () {
      applyTheme(key, true);
      saveSettings();
    });
    themeList.appendChild(card);
  });
}

// Switch theme. `animate` is true when the player chose it (sound + colour flash), false at start-up.
function applyTheme(key, animate) {
  if (!hasKey(THEMES, key)) { key = "cyber"; }                 // unknown or damaged value: fall back
  currentTheme = key;
  document.documentElement.dataset.theme = key;
  document.querySelector('meta[name="theme-color"]').setAttribute("content", THEMES[key].bg);   // phone browser bar

  themeList.querySelectorAll(".theme-card").forEach(function (card) {
    card.setAttribute("aria-pressed", card.dataset.theme === key);
  });
  landingThemeButton.textContent = "Theme: " + THEMES[key].name;

  if (animate) {
    playSound("select");
    if (!reducedMotion.matches) {
      const flash = document.createElement("div");
      flash.className = "theme-flash";
      document.body.appendChild(flash);
      setTimeout(function () { flash.remove(); }, 500);
    }
  }
}

// The landing page button cycles to the next theme.
landingThemeButton.addEventListener("click", function () {
  const next = THEME_KEYS[(THEME_KEYS.indexOf(currentTheme) + 1) % THEME_KEYS.length];
  applyTheme(next, true);
  saveSettings();
});

// ---------- Landing page effects (Upgrade 1) ----------
const statWpm = document.getElementById("stat-wpm");
const statLevel = document.getElementById("stat-level");
const statRuns = document.getElementById("stat-runs");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Count a number up from 0 to `target` in about 0.9 s. A new call cancels the previous one on that element.
function animateNumber(element, target, pad) {
  cancelAnimationFrame(element.countFrame);
  const format = function (n) { return pad > 0 ? String(n).padStart(pad, "0") : String(n); };
  if (reducedMotion.matches || target === 0) {
    element.textContent = format(target);
    return;
  }
  const startTime = performance.now();
  const duration = 900;
  (function step(now) {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);                       // starts fast, slows down at the end
    element.textContent = format(Math.round(target * eased));
    if (t < 1) { element.countFrame = requestAnimationFrame(step); }
  })(startTime);
}

// 14 small glowing dots that rise through the landing background (CSS does the movement).
function createHeroParticles() {
  const holder = document.getElementById("hero-particles");
  const colors = ["var(--blue)", "var(--purple)", "var(--pink)", "#ffffff"];   // follow the theme
  for (let i = 0; i < 14; i++) {
    const dot = document.createElement("span");
    const size = 2 + Math.random() * 3;
    dot.className = "hero-particle";
    dot.style.left = Math.random() * 100 + "%";
    dot.style.width = dot.style.height = size + "px";
    dot.style.setProperty("--c", colors[Math.floor(Math.random() * colors.length)]);
    dot.style.setProperty("--drift", (Math.random() * 80 - 40) + "px");
    dot.style.animationDuration = 9 + Math.random() * 12 + "s";
    dot.style.animationDelay = -Math.random() * 20 + "s";      // negative: already mid-flight at page load
    holder.appendChild(dot);
  }
}

// One information card per difficulty, built from the MODES table (the single source of truth).
function createDifficultyCards() {
  const container = document.getElementById("difficulty-cards");
  Object.keys(MODES).forEach(function (key, index) {
    const mode = MODES[key];
    const card = document.createElement("div");
    card.className = "diff-card";
    card.dataset.mode = key;
    card.style.setProperty("--accent", mode.color);

    const name = document.createElement("span");
    name.className = "diff-name";
    name.textContent = mode.label;

    const meter = document.createElement("div");            // 1 to 4 lit bars = how hard it is
    meter.className = "diff-meter";
    meter.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 4; i++) {
      const bar = document.createElement("span");
      if (i <= index) { bar.className = "on"; }
      meter.appendChild(bar);
    }

    const info = document.createElement("span");
    info.className = "diff-info";
    info.textContent = mode.lives + " lives · " + mode.duration + " s · " + mode.minWordLength + "–" + mode.maxWordLength + " letters";

    card.append(name, meter, info);
    container.appendChild(card);
  });
}

function updateDifficultyHighlight() {
  document.querySelectorAll(".diff-card").forEach(function (card) {
    card.classList.toggle("is-selected", card.dataset.mode === gameState.selectedMode);
  });
}

// Click feedback on the main buttons: a ripple grows from the exact point that was pressed.
document.addEventListener("pointerdown", function (event) {
  const button = event.target.closest(".btn-landing");
  if (!button || button.disabled) { return; }
  const rect = button.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 1.6;
  const ripple = document.createElement("span");
  ripple.className = "ripple";
  ripple.style.width = ripple.style.height = size + "px";
  ripple.style.left = (event.clientX - rect.left - size / 2) + "px";
  ripple.style.top = (event.clientY - rect.top - size / 2) + "px";
  button.appendChild(ripple);
  setTimeout(function () { ripple.remove(); }, 600);
});

// Parallax: the background layers and the portal follow the mouse a little.
// Only on devices with a real mouse, only on the menu, at most once per frame.
if (window.matchMedia("(pointer: fine)").matches && !reducedMotion.matches) {
  let pointerX = 0;
  let pointerY = 0;
  let parallaxQueued = false;
  document.addEventListener("pointermove", function (event) {
    if (document.body.dataset.screen !== "menu-screen") { return; }
    pointerX = event.clientX / window.innerWidth * 2 - 1;      // -1 (left edge) to 1 (right edge)
    pointerY = event.clientY / window.innerHeight * 2 - 1;
    if (parallaxQueued) { return; }
    parallaxQueued = true;
    requestAnimationFrame(function () {
      parallaxQueued = false;
      document.documentElement.style.setProperty("--mx", pointerX.toFixed(3));
      document.documentElement.style.setProperty("--my", pointerY.toFixed(3));
    });
  });
}

// Adaptive quality: after start-up, time about 60 frames. If the device is slower than ~30 fps,
// the heavy background extras are switched off (class "lite-fx"). It runs once and then stops.
function autoQuality() {
  if (reducedMotion.matches) { return; }
  const gaps = [];
  let last = null;
  function sample(now) {
    if (last !== null) { gaps.push(now - last); }
    last = now;
    if (gaps.length < 60) { requestAnimationFrame(sample); return; }
    gaps.sort(function (a, b) { return a - b; });
    if (gaps[Math.floor(gaps.length / 2)] > 30) {            // the median gap between frames
      document.body.classList.add("lite-fx");
    }
  }
  setTimeout(function () { requestAnimationFrame(sample); }, 1000);   // let the page settle first
}

// ---------- Start-up ----------
loadSettings();                       // saved choices are applied before the screens are built
createThemeCards();
applyTheme(currentTheme, false);
createBackgroundWords();
createHeroParticles();
createDifficultyCards();
createModeCards();
createTypeCards();
selectMode(gameState.selectedMode);
selectType(gameState.selectedType);
updateBossToggle();
updateSoundControls();
playerNameInput.value = playerName;      // show the saved name in Settings
storageNote.hidden = storageWorks;    // warn if the browser blocks saving
updateBestScore();                    // best score on the main menu
autoQuality();                        // lighter visuals on slow devicesss