// WORD STORM – effects.js
// Phase 10: visual effects (laser, particles, glow, score popups, screen shake, level-up banner).
// Effects are purely cosmetic: they never change the score, lives or timer.

const effectsArea = document.getElementById("game-area");
const MAX_EFFECT_ELEMENTS = 80;   // safety limit so slow phones are never flooded
const PARTICLE_COUNT = 12;
const PARTICLE_COLORS = ["var(--blue)", "var(--pink)", "var(--purple)", "#ffffff"];   // follow the theme
// Special words burst in their own colours.
const TYPE_PARTICLE_COLORS = {
  golden: ["#ffd84d", "#fff2a8", "#ffb300", "#ffffff"],
  frozen: ["#9be7ff", "#ffffff", "#6fe6ff", "#c9f3ff"],
  bomb:   ["#ff5a36", "#ffb300", "#ffffff", "#ff7a5c"],
  speed:  ["#3dff9a", "#b9ffd9", "#ffffff", "#7dffcf"]
};

// Effects are skipped for players who asked their device for less motion,
// and when too many effect elements already exist.
function effectsAllowed() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { return false; }
  return effectsArea.querySelectorAll(".fx").length < MAX_EFFECT_ELEMENTS;
}

// Put an effect element into the game area and delete it automatically after its animation.
function addEffect(element, lifetimeMs) {
  element.classList.add("fx");
  effectsArea.appendChild(element);
  setTimeout(function () {
    element.remove();
  }, lifetimeMs);
}

const turretBarrel = document.getElementById("turret-barrel");
const TURRET_PIVOT = 14;       // pixels above the bottom of the game area (matches the CSS)
const BARREL_LENGTH = 30;

// The cannon turns towards the word, then a laser beam shoots from its muzzle to the word.
function createLaser(targetX, targetY) {
  const pivotX = effectsArea.clientWidth / 2;
  const pivotY = effectsArea.clientHeight - TURRET_PIVOT;
  const angle = Math.atan2(targetY - pivotY, targetX - pivotX);

  // The barrel points straight up at rotation 0, so add a quarter turn (PI / 2).
  turretBarrel.style.transform = "rotate(" + (angle + Math.PI / 2) + "rad)";
  turretBarrel.classList.remove("fire");
  void turretBarrel.offsetWidth;                          // restart the muzzle flash
  turretBarrel.classList.add("fire");

  const startX = pivotX + Math.cos(angle) * BARREL_LENGTH;   // the muzzle (tip of the barrel)
  const startY = pivotY + Math.sin(angle) * BARREL_LENGTH;
  const dx = targetX - startX;
  const dy = targetY - startY;

  const laser = document.createElement("div");
  laser.className = "laser";
  laser.style.left = startX + "px";
  laser.style.top = startY + "px";
  laser.style.width = Math.hypot(dx, dy) + "px";              // beam length (Pythagoras)
  laser.style.transform = "rotate(" + Math.atan2(dy, dx) + "rad)";   // beam angle
  addEffect(laser, 300);
}

// A bright copy of the word that flashes, grows and fades where the word was.
function createGhost(word) {
  const ghost = document.createElement("div");
  ghost.className = "falling-word word-ghost";
  ghost.textContent = word.text;
  ghost.style.left = word.x + "px";
  ghost.style.top = word.y + "px";
  addEffect(ghost, 400);
}

// Small glowing dots that fly outwards in all directions.
function createParticleBurst(centerX, centerY, colors) {
  const burst = document.createElement("div");
  burst.className = "particle-burst";
  burst.style.left = centerX + "px";
  burst.style.top = centerY + "px";

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const angle = (i / PARTICLE_COUNT) * Math.PI * 2 + Math.random() * 0.4;
    const distance = 30 + Math.random() * 40;
    const particle = document.createElement("span");
    particle.className = "particle";
    particle.style.setProperty("--dx", Math.cos(angle) * distance + "px");
    particle.style.setProperty("--dy", Math.sin(angle) * distance + "px");
    particle.style.setProperty("--c", colors[i % colors.length]);
    burst.appendChild(particle);
  }
  addEffect(burst, 650);
}

// "+10" floating upwards from the word.
function createScorePopup(centerX, centerY, points, type) {
  const popup = document.createElement("div");
  popup.className = "score-popup popup-" + type;
  popup.textContent = "+" + points;
  popup.style.left = centerX + "px";
  popup.style.top = centerY + "px";
  addEffect(popup, 800);
}

// Everything that happens when a word is destroyed.
function playDestroyEffects(word, points) {
  if (!effectsAllowed()) { return; }
  const centerX = word.x + word.width / 2;
  const centerY = word.y + word.height / 2;
  createLaser(centerX, centerY);
  createGhost(word);
  createParticleBurst(centerX, centerY, TYPE_PARTICLE_COLORS[word.type] || PARTICLE_COLORS);
  createScorePopup(centerX, centerY, points, word.type);
}

// A jagged lightning bolt from the top of the game area down to the danger line.
function createLightningStrike(x) {
  const lineY = document.getElementById("danger-line").offsetTop;
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 60 " + lineY);
  svg.style.left = (x - 30) + "px";
  svg.style.top = "0px";
  svg.style.height = lineY + "px";

  let path = "M30 0";
  let y = 0;
  while (y < lineY) {
    y = Math.min(lineY, y + 16 + Math.random() * 22);
    path += " L" + (30 + (Math.random() - 0.5) * 36).toFixed(1) + " " + y.toFixed(1);
  }
  const bolt = document.createElementNS(svgNS, "path");
  bolt.setAttribute("d", path);
  svg.appendChild(bolt);
  svg.setAttribute("class", "strike");
  addEffect(svg, 400);
}

// A word broke through: lightning hits the shield, the screen flashes, the box shakes.
function playMissEffect(word) {
  if (!effectsAllowed()) { return; }
  createLightningStrike(word.x + word.width / 2);
  const flash = document.createElement("div");
  flash.className = "strike-flash";
  addEffect(flash, 350);
  effectsArea.classList.remove("shake");
  void effectsArea.offsetWidth;          // restart the animation
  effectsArea.classList.add("shake");
}

// A big message in the game area, e.g. "LEVEL 2" or "COMBO x2!".
// topPercent decides the height, so two messages shown together do not overlap.
function showBanner(text, topPercent) {
  if (!effectsAllowed()) { return; }
  const banner = document.createElement("div");
  banner.className = "level-banner";
  banner.textContent = text;
  banner.style.top = topPercent + "%";
  addEffect(banner, 1200);
}

// A ring that expands from a bomb word.
function createShockwave(centerX, centerY, radius) {
  if (!effectsAllowed()) { return; }
  const ring = document.createElement("div");
  ring.className = "shockwave";
  ring.style.left = (centerX - radius) + "px";
  ring.style.top = (centerY - radius) + "px";
  ring.style.width = radius * 2 + "px";
  ring.style.height = radius * 2 + "px";
  addEffect(ring, 500);
}

// Remove every effect immediately (used when a round stops or restarts).
function clearEffects() {
  effectsArea.querySelectorAll(".fx").forEach(function (element) {
    element.remove();
  });
  effectsArea.classList.remove("shake");
}