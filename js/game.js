// WORD STORM – game.js
// Phase 4: difficulty configuration and shared state.
// Phase 5: falling-words engine.  Phase 6: typing detection.
// Phase 7: score, timer, lives, accuracy, WPM and win / game-over.
// Phase 8: game controls (start, pause, resume, restart, reset).
// Phase 9: sound calls (playSound comes from js/sound.js).
// Phase 10: visual effects (functions come from js/effects.js) and levels.
// Phase 11: combo multiplier and special words (word types come from js/words.js).
// Phase 12: power-ups (freeze, shield, slow motion, word bomb).
// Phase 13: survival mode, progressive difficulty and boss battles.
// Needs js/words.js (getRandomWord) loaded first. showResult() is defined in main.js.

// ---------- Difficulty configuration (Phase 4) ----------
//   fallSpeed     : pixels a word falls per second
//   spawnInterval : milliseconds between new words
//   duration      : round length in seconds
//   targetScore   : score needed to win the round (Phase 7)
const MODES = {
  easy: {
    label: "Easy",
    description: "Short words and plenty of time. A relaxed warm-up.",
    minWordLength: 3, maxWordLength: 5,
    fallSpeed: 40, spawnInterval: 2500, duration: 90, lives: 5, targetScore: 350,
    color: "var(--blue)"
  },
  medium: {
    label: "Medium",
    description: "A balanced challenge with everyday words.",
    minWordLength: 4, maxWordLength: 7,
    fallSpeed: 70, spawnInterval: 1800, duration: 75, lives: 4, targetScore: 400,
    color: "var(--purple)"
  },
  hard: {
    label: "Hard",
    description: "Longer words arrive fast. Accuracy matters.",
    minWordLength: 6, maxWordLength: 9,
    fallSpeed: 110, spawnInterval: 1300, duration: 60, lives: 3, targetScore: 450,
    color: "var(--pink)"
  },
  extreme: {
    label: "Extreme",
    description: "Long words, a relentless storm and almost no mistakes allowed.",
    minWordLength: 8, maxWordLength: 12,
    fallSpeed: 160, spawnInterval: 900, duration: 45, lives: 2, targetScore: 300,
    color: "#ff5a36"
  }
};

// Game types (Phase 13): Classic is the timed round, Survival is endless.
const GAME_TYPES = {
  classic:  { label: "Classic",  description: "Timed round. Reach the target score to win.", color: "var(--blue)" },
  survival: { label: "Survival", description: "No clock and no target. Words get faster every level. How long can you last?", color: "#ff5a36" }
};

const gameState = {
  selectedMode: "medium",     // difficulty
  selectedType: "classic",    // "classic" or "survival"
  bossEnabled: false          // optional boss battles
};

function isSurvival() {
  return gameState.selectedType === "survival";
}

function getSelectedMode() {
  return MODES[gameState.selectedMode];
}

// ---------- Page elements used by the engine ----------
const gameArea = document.getElementById("game-area");
const dangerLine = document.getElementById("danger-line");
const typingInput = document.getElementById("typing-input");
const hudScore = document.getElementById("hud-score");
const hudTime = document.getElementById("hud-time");
const hudTimeLabel = hudTime.previousElementSibling;   // the "Time" caption
const hudLives = document.getElementById("hud-lives");
const hudAccuracy = document.getElementById("hud-accuracy");
const hudWpm = document.getElementById("hud-wpm");
const hudLevel = document.getElementById("hud-level");
const hudCombo = document.getElementById("hud-combo");
const powerupButtons = document.querySelectorAll("[data-powerup]");
const powerupStatus = document.getElementById("powerup-status");

// ---------- Game variables ----------
const WORDS_PER_LEVEL = 5;       // the level goes up every 5 destroyed words
const COMBO_STEP = 5;            // every 5 correct words in a row raises the multiplier
const MAX_MULTIPLIER = 5;
const FREEZE_SECONDS = 3;        // a frozen word stops every falling word for this long
const BOMB_RADIUS = 150;         // pixels: a bomb word destroys words this close to it
const BOMB_NEIGHBOUR_POINTS = 10;
const BONUS_POINTS = 50;         // mystery rewards
const BONUS_SECONDS = 5;
const MAX_POWERUP_STACK = 2;     // you can hold at most 2 of each power-up
const POWERUP_FREEZE_SECONDS = 4;
const SLOW_SECONDS = 6;
const SLOW_FACTOR = 0.4;         // words fall at 40% of their speed during slow motion
const BOSS_EVERY_LEVELS = 4;     // a boss may appear at levels 4, 8, 12 ...
const BOSS_HIT_POINTS = 20;      // base points for every hit on a boss
const BOSS_REWARD_POINTS = 100;  // bonus for defeating a boss
const BOSS_KNOCKBACK = 40;       // pixels a boss is pushed back up after each hit
const BOSS_MISS_LIVES = 3;       // lives lost when a boss reaches the danger line
const MAX_SPEED_SCALE = 2.2;     // survival: words never fall faster than 2.2 x their base speed
const MYSTERY_REVEAL = 0.45;     // a mystery word shows its letters after falling this far (0-1)

let activeWords = [];      // words currently falling: { text, element, x, y, width, height }
let isRunning = false;     // is a round in progress? (stays true while paused)
let isPaused = false;      // is the round frozen?
let animationId = null;    // id from requestAnimationFrame (lets us cancel it)
let lastTime = null;       // timestamp of the previous frame
let spawnTimer = 0;        // milliseconds since the last word was created
let lastShownSecond = -1;  // the last whole second shown on the HUD

let score = 0;
let lives = 0;
let timeLeft = 0;          // seconds remaining
let missedCount = 0;       // words that reached the danger line
let destroyedCount = 0;    // words typed correctly
let wrongCount = 0;        // Enter pressed with no matching word
let typedChars = 0;        // every character the player has typed
let correctChars = 0;      // characters inside correctly destroyed words
let lastInputLength = 0;   // length of the input box at the previous change
let combo = 0;             // correct words in a row
let bestCombo = 0;         // longest streak of this round
let freezeTimeLeft = 0;    // seconds during which all words stand still
let bonusSeconds = 0;      // extra seconds won from mystery words
let survivalSeconds = 0;   // survival mode: seconds survived so far
let bossActive = false;    // is a boss on screen?
let bossesDefeated = 0;

// Power-ups (Phase 12): the table describes them, `powerups` counts how many the player holds.
const POWERUPS = {
  freeze: { label: "Freeze" },
  shield: { label: "Shield" },
  slow:   { label: "Slow-Mo" },
  bomb:   { label: "Word Bomb" }
};
const powerups = { freeze: 0, shield: 0, slow: 0, bomb: 0 };
const POWERUP_ORDER = ["freeze", "shield", "slow", "bomb"];   // keys 1, 2, 3, 4
let shieldActive = false;  // the next missed word is blocked
let slowTimeLeft = 0;      // seconds of slow motion remaining
let lastStatusText = "";   // avoids rewriting the status line every frame
let lastScoreShown = -1;   // lets the score box "pop" when it changes

// ---------- Spawning, removing, moving (Phase 5) ----------
function spawnWord() {
  const mode = getSelectedMode();
  const text = getRandomWord(mode.minWordLength, mode.maxWordLength);

  const typeKey = chooseWordType(getLevel());         // "normal", "golden", "bomb", ...
  const element = document.createElement("div");
  element.className = "falling-word type-" + typeKey;
  element.textContent = typeKey === "mystery" ? "?".repeat(text.length) : text;
  gameArea.appendChild(element);

  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const maxX = Math.max(0, gameArea.clientWidth - width);

  // Try a few random positions and keep the first that does not overlap a word near the top.
  let x = Math.random() * maxX;
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = Math.random() * maxX;
    let overlaps = false;
    activeWords.forEach(function (other) {
      const nearTop = other.y < height * 1.5;
      const sameColumn = candidate < other.x + other.width && candidate + width > other.x;
      if (nearTop && sameColumn) { overlaps = true; }
    });
    x = candidate;
    if (!overlaps) { break; }
  }

  element.style.left = x + "px";
  element.style.transform = "translateY(0px)";
  activeWords.push({ text: text, element: element, x: x, y: 0, width: width, height: height, warning: false, typedCount: 0,
                     type: typeKey, hidden: typeKey === "mystery" });
  updatePowerupButtons();      // Word Bomb needs at least one word on screen
}

// ---------- Progressive difficulty (Phase 13) ----------
// Survival only: every level makes words 10% faster and new words 6% more frequent.
function getSpeedScale() {
  if (!isSurvival()) { return 1; }
  return Math.min(MAX_SPEED_SCALE, 1 + 0.1 * (getLevel() - 1));
}

function getSpawnInterval() {
  const base = getSelectedMode().spawnInterval;
  let interval = base;
  if (isSurvival()) {
    interval = Math.max(base * 0.4, base * (1 - 0.06 * (getLevel() - 1)));
  }
  return bossActive ? interval * 2 : interval;     // fewer small words while a boss is on screen
}

// ---------- Boss battle (Phase 13) ----------
// A boss is a big slow word with several "hit points". Every correct typing hurts it and
// gives it a new long word. Defeating it clears the screen; missing it costs 3 lives.
function spawnBoss() {
  const text = getRandomWord(9, 12);
  const hp = 2 + Math.floor(getLevel() / BOSS_EVERY_LEVELS);    // level 4 -> 3, level 8 -> 4 ...

  const element = document.createElement("div");
  element.className = "falling-word type-boss";
  const label = document.createElement("span");
  label.textContent = text;
  const bar = document.createElement("div");
  bar.className = "boss-hp";
  const fill = document.createElement("div");
  fill.className = "boss-hp-fill";
  bar.appendChild(fill);
  element.append(label, bar);
  gameArea.appendChild(element);

  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const x = Math.max(0, (gameArea.clientWidth - width) / 2);    // starts in the middle
  element.style.left = x + "px";
  element.style.transform = "translateY(0px)";

  activeWords.push({ text: text, element: element, x: x, y: 0, width: width, height: height, warning: false,
                     type: "boss", hidden: false, typedCount: 0, hp: hp, maxHp: hp, label: label, fill: fill });
  bossActive = true;
  playSound("boss");
  showBanner("BOSS INCOMING!", 22);
}

// The player typed the boss's current word.
function hitBoss(index) {
  const boss = activeWords[index];
  const points = BOSS_HIT_POINTS * getComboMultiplier();
  score += points;
  registerCombo();
  boss.hp--;
  playDestroyEffects(boss, points);

  if (boss.hp <= 0) {
    defeatBoss(boss);
    return;
  }

  playSound("destroy");
  let next = boss.text;
  while (next === boss.text) { next = getRandomWord(9, 12); }   // always a different word
  boss.text = next;
  boss.label.textContent = next;
  boss.width = boss.element.offsetWidth;
  boss.x = Math.min(boss.x, Math.max(0, gameArea.clientWidth - boss.width));
  boss.element.style.left = boss.x + "px";
  boss.y = Math.max(0, boss.y - BOSS_KNOCKBACK);                // pushed back up
  boss.warning = false;
  boss.element.classList.remove("danger");
  boss.fill.style.width = (boss.hp / boss.maxHp) * 100 + "%";
}

function defeatBoss(boss) {
  destroyAllWords(null);                                        // its death clears the other words
  const levelBefore = getLevel();
  removeWord(activeWords.indexOf(boss));
  destroyedCount++;
  score += BOSS_REWARD_POINTS;
  bossesDefeated++;
  bossActive = false;
  if (lives < getSelectedMode().lives) { lives++; }
  showBanner("BOSS DEFEATED! +" + BOSS_REWARD_POINTS, 72);
  playSound("win");
  announceLevelUp(levelBefore);
}

function removeWord(index) {
  activeWords[index].element.remove();
  activeWords.splice(index, 1);
}

// Move every word down; a word touching the danger line costs one life (exactly once).
function updateWords(delta, mode) {
  const dangerY = dangerLine.offsetTop;
  const slowFactor = slowTimeLeft > 0 ? SLOW_FACTOR : 1;
  const speedScale = getSpeedScale();
  const areaWidth = gameArea.clientWidth;      // read once, before the loop writes anything

  for (let i = activeWords.length - 1; i >= 0; i--) {
    const word = activeWords[i];
    word.y += mode.fallSpeed * WORD_TYPES[word.type].speedFactor * slowFactor * speedScale * delta;
    word.element.style.transform = "translateY(" + word.y + "px)";

    // If the window was resized or rotated, pull the word back inside the box.
    const maxX = Math.max(0, areaWidth - word.width);
    if (word.x > maxX) {
      word.x = maxX;
      word.element.style.left = maxX + "px";
    }

    // A mystery word shows its letters once it has fallen far enough.
    if (word.hidden && word.y >= dangerY * MYSTERY_REVEAL) {
      word.hidden = false;
      word.element.textContent = word.text;
    }

    // Glow pink when the word is close to the danger line (60px away).
    if (!word.warning && word.y + word.height >= dangerY - 60) {
      word.warning = true;
      word.element.classList.add("danger");
    }

    if (word.y + word.height >= dangerY) {
      if (shieldActive) {
        shieldActive = false;                       // the shield absorbs this one word
        gameArea.classList.remove("shielded");
        playSound("shield");
        showBanner("SHIELD BLOCKED IT!", 72);
      } else {
        missedCount++;
        lives -= getMissPenalty(word.type);
        resetCombo();
        playSound("miss");
        playMissEffect(word);
        if (word.type === "bomb") { showBanner("BOMB HIT! -2 LIVES", 72); }
        if (word.type === "boss") { showBanner("BOSS BREACH! -" + BOSS_MISS_LIVES + " LIVES", 72); }
      }
      if (word.type === "boss") { bossActive = false; }
      removeWord(i);          // removed from the list, so it can never be counted twice
      updateHud();
    }
  }
}

// ---------- Statistics and HUD (Phase 7) ----------
// Accuracy = correct characters / all typed characters.
// The level rises by one for every WORDS_PER_LEVEL destroyed words.
function getLevel() {
  return 1 + Math.floor(destroyedCount / WORDS_PER_LEVEL);
}

// How many lives a word costs when it reaches the danger line.
function getMissPenalty(type) {
  if (type === "bomb") { return 2; }
  if (type === "boss") { return BOSS_MISS_LIVES; }
  return 1;
}

// Multiplier from the current streak: x1, x2 ... up to MAX_MULTIPLIER.
function getComboMultiplier() {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(combo / COMBO_STEP));
}

function resetCombo() {
  combo = 0;
  updateHud();
}

function getAccuracy() {
  if (typedChars === 0) { return 100; }
  return Math.min(100, Math.round((correctChars / typedChars) * 100));
}

// WPM uses the standard rule: 5 characters = 1 word.
function getWpm() {
  const elapsedSeconds = isSurvival() ? survivalSeconds : getSelectedMode().duration + bonusSeconds - timeLeft;
  if (elapsedSeconds < 1) { return 0; }
  return Math.round((correctChars / 5) / (elapsedSeconds / 60));
}

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes + ":" + String(seconds).padStart(2, "0");
}

function updateHud() {
  const survival = isSurvival();
  hudScore.textContent = survival ? score : score + " / " + getSelectedMode().targetScore;
  hudLevel.textContent = getLevel();
  if (score !== lastScoreShown) {                 // small pop animation when the score changes
    lastScoreShown = score;
    hudScore.classList.remove("pop");
    void hudScore.offsetWidth;
    hudScore.classList.add("pop");
  }
  hudTimeLabel.textContent = survival ? "Survived" : "Time";
  hudTime.textContent = survival ? formatTime(Math.floor(survivalSeconds)) : formatTime(Math.ceil(timeLeft));
  hudLives.textContent = lives > 0 ? "♥".repeat(lives) : "0";
  hudAccuracy.textContent = getAccuracy() + "%";
  hudWpm.textContent = getWpm();
  hudCombo.textContent = "x" + getComboMultiplier() + " (" + combo + ")";
  updatePowerupButtons();
}

// Put every round variable back to its starting value for the selected mode.
function resetRoundState() {
  const mode = getSelectedMode();
  score = 0;
  lives = mode.lives;
  timeLeft = mode.duration;
  missedCount = 0;
  destroyedCount = 0;
  wrongCount = 0;
  typedChars = 0;
  correctChars = 0;
  lastInputLength = 0;
  combo = 0;
  bestCombo = 0;
  freezeTimeLeft = 0;
  bonusSeconds = 0;
  survivalSeconds = 0;
  bossActive = false;
  bossesDefeated = 0;
  for (const name in powerups) { powerups[name] = 0; }
  shieldActive = false;
  slowTimeLeft = 0;
  lastStatusText = "";
  gameArea.classList.remove("frozen", "shielded", "slowmo");
  lastShownSecond = -1;
  updateHud();
}

// ---------- The game loop ----------
function gameLoop(timestamp) {
  if (!isRunning || isPaused) { return; }

  if (lastTime === null) { lastTime = timestamp; }
  let delta = (timestamp - lastTime) / 1000;   // seconds since the last frame
  lastTime = timestamp;
  if (delta > 0.1) { delta = 0.1; }            // after a hidden tab, do not jump forward

  const mode = getSelectedMode();

  if (slowTimeLeft > 0) {
    slowTimeLeft -= delta;                      // slow motion counts down in real time
    if (slowTimeLeft <= 0) {
      slowTimeLeft = 0;
      gameArea.classList.remove("slowmo");
    }
  }

  if (freezeTimeLeft > 0) {
    freezeTimeLeft -= delta;                    // frozen: no spawning and no movement
    if (freezeTimeLeft <= 0) {
      freezeTimeLeft = 0;
      gameArea.classList.remove("frozen");
    }
  } else {
    spawnTimer += delta * 1000;
    const interval = getSpawnInterval();
    if (spawnTimer >= interval) {
      spawnTimer -= interval;
      spawnWord();
    }
    updateWords(delta, mode);
  }
  updatePowerupStatus();

  if (lives <= 0) {
    endGame(false, isSurvival() ? "The storm finally broke through." : "You ran out of lives.");
    return;
  }

  if (isSurvival()) {
    survivalSeconds += delta;                   // survival: the clock counts UP and never ends the game
  } else {
    timeLeft -= delta;                          // classic: the countdown uses the same delta time
    if (timeLeft <= 0) {
      timeLeft = 0;
      updateHud();
      endGame(false, "Time ran out before you reached the target score.");
      return;
    }
  }

  const shownSecond = isSurvival() ? Math.floor(survivalSeconds) : Math.ceil(timeLeft);   // refresh once per second
  if (shownSecond !== lastShownSecond) {
    lastShownSecond = shownSecond;
    updateHud();
  }

  animationId = requestAnimationFrame(gameLoop);
}

// ---------- Start, stop and end ----------
function startGame() {
  if (isRunning) { return; }                    // never start a second loop
  resetRoundState();
  isRunning = true;
  isPaused = false;
  typingInput.value = "";
  typingInput.disabled = false;
  typingInput.placeholder = "Type the falling words here";
  typingInput.focus();                          // opens the phone keyboard (we are inside a tap)
  lastTime = null;
  spawnTimer = getSelectedMode().spawnInterval; // first word appears immediately
  playSound("start");
  animationId = requestAnimationFrame(gameLoop);
}

// Stops everything and clears the board, without showing a result.
function stopGame() {
  isRunning = false;
  isPaused = false;
  cancelAnimationFrame(animationId);
  while (activeWords.length > 0) { removeWord(0); }
  clearEffects();
  typingInput.value = "";
  typingInput.classList.remove("invalid");
  typingInput.disabled = true;
  typingInput.placeholder = "Press Start, then type here";
  resetRoundState();
}

// Ends the round exactly once and hands the statistics to the result screen.
function endGame(won, reason) {
  if (!isRunning) { return; }
  isRunning = false;
  cancelAnimationFrame(animationId);
  typingInput.blur();
  playSound(won ? "win" : "gameOver");

  showResult({
    won: won,
    reason: reason,
    mode: getSelectedMode().label,
    score: score,
    accuracy: getAccuracy(),
    wpm: getWpm(),
    destroyed: destroyedCount,
    missed: missedCount,
    wrong: wrongCount,
    bestCombo: bestCombo,
    survival: isSurvival(),
    title: isSurvival() ? "Survival Over" : "",
    level: getLevel(),
    time: formatTime(Math.floor(survivalSeconds)),
    bossesEnabled: gameState.bossEnabled,
    bosses: bossesDefeated
  });
}

// ---------- Game controls (Phase 8) ----------
// Freeze the round: the loop is cancelled, so words and the countdown both stop.
function pauseGame() {
  if (!isRunning || isPaused) { return; }       // only a running round can be paused
  isPaused = true;
  cancelAnimationFrame(animationId);
  typingInput.disabled = true;                  // no typing while paused (the text stays in the box)
  typingInput.blur();
}

// Continue exactly where the round stopped.
function resumeGame() {
  if (!isRunning || !isPaused) { return; }      // only a paused round can be resumed
  isPaused = false;
  typingInput.disabled = false;
  typingInput.focus();
  lastTime = null;                              // the paused time must not count as elapsed time
  animationId = requestAnimationFrame(gameLoop);
}

// Throw the current round away and begin a fresh one in the same mode.
function restartGame() {
  stopGame();
  startGame();
}

// Throw the round away and wait on the game screen for the player to press Start.
function resetGame() {
  stopGame();
}

// ---------- Rewards and special words (Phase 11) ----------
// One more correct word in a row: update the streak, the best streak, power-ups and the banner.
function registerCombo() {
  const before = getComboMultiplier();
  combo++;
  if (combo > bestCombo) { bestCombo = combo; }
  if (combo % COMBO_STEP === 0) { awardPowerup(); }   // every 5 in a row earns a power-up
  if (getComboMultiplier() > before) {                // the streak just reached a new multiplier
    showBanner("COMBO x" + getComboMultiplier() + "!", 56);
    playSound("combo");
  }
}

// Destroy the word the player typed and apply everything it is worth.
function destroyTypedWord(index) {
  const hitWord = activeWords[index];
  const type = WORD_TYPES[hitWord.type];
  const levelBefore = getLevel();
  const multiplier = getComboMultiplier();       // the multiplier BEFORE this word counts

  removeWord(index);
  destroyedCount++;
  const points = type.points * multiplier;
  score += points;
  registerCombo();

  playSound(hitWord.type === "golden" ? "golden" : "destroy");
  playDestroyEffects(hitWord, points);

  if (hitWord.type === "bomb") {
    explodeBomb(hitWord);
  } else if (hitWord.type === "frozen") {
    freezeWords(FREEZE_SECONDS, "FROZEN!");
  } else if (hitWord.type === "mystery") {
    giveMysteryReward();
  }

  announceLevelUp(levelBefore);
}

// Show the level-up banner if the level changed since `levelBefore`.
function announceLevelUp(levelBefore) {
  const level = getLevel();
  if (level > levelBefore) {
    showBanner("LEVEL " + level, 36);
    playSound("levelUp");
    // Boss battles (optional): a boss arrives when a multiple of BOSS_EVERY_LEVELS is reached.
    if (gameState.bossEnabled && !bossActive) {
      for (let l = levelBefore + 1; l <= level; l++) {
        if (l % BOSS_EVERY_LEVELS === 0) {
          spawnBoss();
          break;
        }
      }
    }
  }
}

// End the round with a win when the target score has been reached.
function checkWin() {
  if (!isSurvival() && score >= getSelectedMode().targetScore) {   // survival has no target
    endGame(true, "You reached the target score. The storm is survived!");
  }
}

// Bomb word: also destroys every word within BOMB_RADIUS pixels (flat points, no combo).
function explodeBomb(bombWord) {
  const centerX = bombWord.x + bombWord.width / 2;
  const centerY = bombWord.y + bombWord.height / 2;
  createShockwave(centerX, centerY, BOMB_RADIUS);
  playSound("bomb");

  for (let i = activeWords.length - 1; i >= 0; i--) {
    const other = activeWords[i];
    if (other.type === "boss") { continue; }          // bombs never hurt a boss
    const distance = Math.hypot(other.x + other.width / 2 - centerX, other.y + other.height / 2 - centerY);
    if (distance <= BOMB_RADIUS) {
      playDestroyEffects(other, BOMB_NEIGHBOUR_POINTS);
      removeWord(i);
      destroyedCount++;
      score += BOMB_NEIGHBOUR_POINTS;
    }
  }
}

// Every word stands still for `seconds` (the round clock keeps running).
// Used by frozen words and by the Freeze power-up.
function freezeWords(seconds, message) {
  freezeTimeLeft = Math.max(freezeTimeLeft, seconds);
  gameArea.classList.add("frozen");
  playSound("freeze");
  showBanner(message, 72);
}

// Mystery word: one of three random rewards.
function giveMysteryReward() {
  const roll = Math.floor(Math.random() * 3);    // 0, 1 or 2
  if (roll === 1 && lives < getSelectedMode().lives) {
    lives++;
    showBanner("MYSTERY: +1 LIFE", 72);
  } else if (roll === 2 && !isSurvival()) {         // bonus time only makes sense in a timed round
    timeLeft += BONUS_SECONDS;
    bonusSeconds += BONUS_SECONDS;               // keeps the WPM calculation correct
    showBanner("MYSTERY: +" + BONUS_SECONDS + " SECONDS", 72);
  } else {                                       // roll 0, or a life reward when lives are already full
    score += BONUS_POINTS;
    showBanner("MYSTERY: +" + BONUS_POINTS + " POINTS", 72);
  }
  playSound("levelUp");
}

// ---------- Power-ups (Phase 12) ----------
// Earn: every COMBO_STEP correct words in a row gives one random power-up (max 2 of each).
function awardPowerup() {
  const eligible = POWERUP_ORDER.filter(function (name) {
    return powerups[name] < MAX_POWERUP_STACK;
  });
  if (eligible.length === 0) { return; }          // everything is full
  const name = eligible[Math.floor(Math.random() * eligible.length)];
  powerups[name]++;
  playSound("golden");
  showBanner("POWER-UP: " + POWERUPS[name].label.toUpperCase(), 22);
  updatePowerupButtons();
}

// Can this power-up be used right now?
function canUsePowerup(name) {
  if (!isRunning || isPaused || powerups[name] <= 0) { return false; }
  if (name === "freeze") { return freezeTimeLeft <= 0; }
  if (name === "shield") { return !shieldActive; }
  if (name === "slow") { return slowTimeLeft <= 0; }
  return activeWords.some(function (word) {       // a Word Bomb needs a word it can destroy
    return word.type !== "boss";
  });
}

// Use one power-up (from a button or the keys 1 to 4).
function usePowerup(name) {
  if (!canUsePowerup(name)) { return; }
  powerups[name]--;

  if (name === "freeze") {
    freezeWords(POWERUP_FREEZE_SECONDS, "FREEZE!");
  } else if (name === "shield") {
    shieldActive = true;
    gameArea.classList.add("shielded");
    playSound("shield");
    showBanner("SHIELD UP", 72);
  } else if (name === "slow") {
    slowTimeLeft = SLOW_SECONDS;
    gameArea.classList.add("slowmo");
    playSound("slow");
    showBanner("SLOW MOTION", 72);
  } else if (name === "bomb") {
    destroyAllWords("WORD BOMB!");
  }
  updateHud();
  checkWin();                                     // a Word Bomb can push the score over the target
}

// Word Bomb power-up: destroys every word on screen for flat points (no combo).
function destroyAllWords(message) {
  const levelBefore = getLevel();
  createShockwave(gameArea.clientWidth / 2, gameArea.clientHeight, gameArea.clientHeight);
  playSound("bomb");
  if (message) { showBanner(message, 72); }
  for (let i = activeWords.length - 1; i >= 0; i--) {
    if (activeWords[i].type === "boss") { continue; }   // bosses survive a Word Bomb
    playDestroyEffects(activeWords[i], BOMB_NEIGHBOUR_POINTS);
    removeWord(i);
    destroyedCount++;
    score += BOMB_NEIGHBOUR_POINTS;
  }
  announceLevelUp(levelBefore);
}

// Show how many of each power-up the player holds, and which can be used now.
function updatePowerupButtons() {
  powerupButtons.forEach(function (button) {
    const name = button.dataset.powerup;
    button.querySelector(".pu-count").textContent = "×" + powerups[name];
    button.disabled = !canUsePowerup(name);
  });
}

// "Active: Shield · Slow-Mo 4s" – rewritten only when the text really changes.
function updatePowerupStatus() {
  const parts = [];
  if (shieldActive) { parts.push("Shield"); }
  if (slowTimeLeft > 0) { parts.push("Slow-Mo " + Math.ceil(slowTimeLeft) + "s"); }
  if (freezeTimeLeft > 0) { parts.push("Freeze " + Math.ceil(freezeTimeLeft) + "s"); }
  const text = parts.length > 0 ? "Active: " + parts.join(" · ") : "";
  if (text !== lastStatusText) {
    lastStatusText = text;
    powerupStatus.textContent = text;
    updatePowerupButtons();                       // an effect just ended or started
  }
}

// ---------- Typing detection (Phase 6) ----------
// If several falling words are identical, the lowest one (largest y) is chosen. -1 = no match.
function findMatchingWordIndex(typed) {
  let bestIndex = -1;
  for (let i = 0; i < activeWords.length; i++) {
    if (activeWords[i].text.toLowerCase() === typed) {
      if (bestIndex === -1 || activeWords[i].y > activeWords[bestIndex].y) {
        bestIndex = i;
      }
    }
  }
  return bestIndex;
}

function isPrefixOfAnyWord(typed) {
  for (let i = 0; i < activeWords.length; i++) {
    if (activeWords[i].text.toLowerCase().startsWith(typed)) {
      return true;
    }
  }
  return false;
}

// Colour the letters already typed inside every word that starts with the typed text.
function highlightTyped(typed) {
  activeWords.forEach(function (word) {
    if (word.hidden) { return; }                                  // a mystery word keeps its ????
    const count = (typed !== "" && word.text.toLowerCase().startsWith(typed)) ? typed.length : 0;
    if (count === word.typedCount) { return; }                    // nothing changed: do no work
    word.typedCount = count;
    const target = word.type === "boss" ? word.label : word.element;
    target.textContent = "";
    if (count > 0) {
      const done = document.createElement("span");
      done.className = "typed";
      done.textContent = word.text.slice(0, count);
      target.append(done, word.text.slice(count));
    } else {
      target.textContent = word.text;
    }
  });
}

function flashInput(className) {
  typingInput.classList.remove("correct", "wrong");
  void typingInput.offsetWidth;          // forces the browser to restart the animation
  typingInput.classList.add(className);
}

// Called after every change of the input text.
function checkTypedWord() {
  if (!isRunning || isPaused) { return; }

  // Count newly typed characters (deleting does not reduce the count).
  const length = typingInput.value.length;
  const typedNewChar = length > lastInputLength;
  if (typedNewChar) { typedChars += length - lastInputLength; }
  lastInputLength = length;

  const typed = typingInput.value.trim().toLowerCase();
  const index = findMatchingWordIndex(typed);

  if (typed !== "" && index !== -1) {
    correctChars += activeWords[index].text.length;
    if (activeWords[index].type === "boss") {
      hitBoss(index);                               // a boss loses one hit point
    } else {
      destroyTypedWord(index);
    }
    typingInput.value = "";
    lastInputLength = 0;
    typingInput.classList.remove("invalid");
    flashInput("correct");
    highlightTyped("");
    updateHud();
    checkWin();
  } else {
    highlightTyped(typed);                // light up the letters typed so far
    const wasInvalid = typingInput.classList.contains("invalid");
    const isInvalid = typed !== "" && !isPrefixOfAnyWord(typed);
    typingInput.classList.toggle("invalid", isInvalid);
    if (isInvalid && !wasInvalid) {
      playSound("wrong");                 // the text just stopped matching every word
    } else if (typedNewChar && !isInvalid) {
      playSound("key");
    }
    updateHud();
  }
}

// Enter pressed: whatever is left in the box is a wrong attempt.
function submitTypedWord() {
  if (!isRunning || isPaused) { return; }
  if (typingInput.value.trim() !== "") {
    wrongCount++;
    resetCombo();                          // a wrong attempt breaks the streak
    playSound("wrong");
    flashInput("wrong");
  }
  typingInput.value = "";
  lastInputLength = 0;
  typingInput.classList.remove("invalid");
  highlightTyped("");
  updateHud();
}

resetRoundState();   // show correct starting numbers on the HUD