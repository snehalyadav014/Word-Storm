// WORD STORM – sound.js
// Phase 9: sound effects made with the Web Audio API (no sound files needed).

// Settings the player can change (Settings screen and the in-game Sound button).
const sound = {
  enabled: true,
  volume: 0.5          // 0 (silent) to 1 (full)
};

let audioCtx = null;   // the browser's audio engine, created on the first sound
let masterGain = null; // one volume knob that every sound passes through

// Every sound is a list of short tones. A tone can glide from `frequency` to `endFrequency`.
//   type: wave shape  |  delay: seconds before it starts  |  duration: seconds  |  gain: loudness 0-1
const SOUNDS = {
  start: [
    { type: "sine", frequency: 440, duration: 0.12, delay: 0,    gain: 0.3 },
    { type: "sine", frequency: 660, duration: 0.12, delay: 0.08, gain: 0.3 },
    { type: "sine", frequency: 880, duration: 0.18, delay: 0.16, gain: 0.3 }
  ],
  key: [
    { type: "triangle", frequency: 700, duration: 0.04, delay: 0, gain: 0.15 }
  ],
  destroy: [
    { type: "triangle", frequency: 660,  endFrequency: 1320, duration: 0.12, delay: 0,    gain: 0.35 },
    { type: "sine",     frequency: 1320, duration: 0.1,  delay: 0.08, gain: 0.25 }
  ],
  wrong: [
    { type: "sawtooth", frequency: 180, endFrequency: 110, duration: 0.18, delay: 0, gain: 0.25 }
  ],
  levelUp: [
    { type: "triangle", frequency: 600,  duration: 0.1,  delay: 0,    gain: 0.3 },
    { type: "triangle", frequency: 800,  duration: 0.1,  delay: 0.09, gain: 0.3 },
    { type: "triangle", frequency: 1000, duration: 0.2,  delay: 0.18, gain: 0.3 }
  ],
  golden: [
    { type: "triangle", frequency: 1200, duration: 0.08, delay: 0,    gain: 0.3 },
    { type: "triangle", frequency: 1500, duration: 0.08, delay: 0.07, gain: 0.3 },
    { type: "triangle", frequency: 1800, duration: 0.16, delay: 0.14, gain: 0.3 }
  ],
  combo: [
    { type: "square", frequency: 500, duration: 0.08, delay: 0,    gain: 0.2 },
    { type: "square", frequency: 750, duration: 0.14, delay: 0.08, gain: 0.2 }
  ],
  freeze: [
    { type: "sine",     frequency: 1200, endFrequency: 400, duration: 0.4, delay: 0,   gain: 0.3 },
    { type: "triangle", frequency: 900,  endFrequency: 300, duration: 0.4, delay: 0.1, gain: 0.2 }
  ],
  bomb: [
    { type: "sawtooth", frequency: 140, endFrequency: 40, duration: 0.45, delay: 0, gain: 0.4 },
    { type: "square",   frequency: 90,  endFrequency: 30, duration: 0.5,  delay: 0, gain: 0.3 }
  ],
  shield: [
    { type: "sine", frequency: 500, endFrequency: 900, duration: 0.25, delay: 0,    gain: 0.3 },
    { type: "sine", frequency: 900, duration: 0.2,                     delay: 0.2,  gain: 0.25 }
  ],
  slow: [
    { type: "sine", frequency: 800, endFrequency: 200, duration: 0.6, delay: 0, gain: 0.3 }
  ],
  boss: [
    { type: "sawtooth", frequency: 110, endFrequency: 60, duration: 0.7, delay: 0,   gain: 0.4 },
    { type: "square",   frequency: 80,  endFrequency: 50, duration: 0.5, delay: 0.3, gain: 0.3 }
  ],
  ui: [
    { type: "square", frequency: 660, duration: 0.03, delay: 0, gain: 0.07 }
  ],
  select: [
    { type: "square", frequency: 520, duration: 0.05, delay: 0,    gain: 0.12 },
    { type: "square", frequency: 780, duration: 0.08, delay: 0.05, gain: 0.12 }
  ],
  miss: [
    { type: "square", frequency: 200, endFrequency: 60, duration: 0.3, delay: 0, gain: 0.3 }
  ],
  win: [
    { type: "triangle", frequency: 523,  duration: 0.22, delay: 0,    gain: 0.35 },
    { type: "triangle", frequency: 659,  duration: 0.22, delay: 0.12, gain: 0.35 },
    { type: "triangle", frequency: 784,  duration: 0.22, delay: 0.24, gain: 0.35 },
    { type: "triangle", frequency: 1047, duration: 0.4,  delay: 0.36, gain: 0.35 }
  ],
  gameOver: [
    { type: "sawtooth", frequency: 400, duration: 0.3, delay: 0,    gain: 0.25 },
    { type: "sawtooth", frequency: 300, duration: 0.3, delay: 0.18, gain: 0.25 },
    { type: "sawtooth", frequency: 220, duration: 0.3, delay: 0.36, gain: 0.25 },
    { type: "sawtooth", frequency: 150, duration: 0.5, delay: 0.54, gain: 0.25 }
  ]
};

// Create the audio engine the first time it is needed.
// This is always reached from a click or key press, because browsers block sound before that.
// Returns false if the browser has no Web Audio support, and the game simply stays silent.
function initAudio() {
  if (audioCtx === null) {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) { return false; }
      audioCtx = new AudioContextClass();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = sound.volume;
      masterGain.connect(audioCtx.destination);
    } catch (error) {
      audioCtx = null;
      return false;
    }
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return true;
}

// Play one tone: an oscillator (the tone) -> a gain node (fade in and out) -> the master volume.
function playTone(tone) {
  const startTime = audioCtx.currentTime + tone.delay;
  const endTime = startTime + tone.duration;

  const oscillator = audioCtx.createOscillator();
  const envelope = audioCtx.createGain();

  oscillator.type = tone.type;
  oscillator.frequency.setValueAtTime(tone.frequency, startTime);
  if (tone.endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(tone.endFrequency, endTime);
  }

  // Quick fade in, then fade out, so the tone does not click.
  envelope.gain.setValueAtTime(0.0001, startTime);
  envelope.gain.linearRampToValueAtTime(tone.gain, startTime + 0.01);
  envelope.gain.exponentialRampToValueAtTime(0.0001, endTime);

  oscillator.connect(envelope);
  envelope.connect(masterGain);
  oscillator.start(startTime);
  oscillator.stop(endTime + 0.02);
}

// Play a named sound. Silent when muted or when audio is unavailable.
function playSound(name) {
  if (!sound.enabled) { return; }
  if (!initAudio()) { return; }
  try {
    SOUNDS[name].forEach(playTone);
  } catch (error) {
    // A sound problem must never stop the game.
  }
}

function setSoundEnabled(enabled) {
  sound.enabled = enabled;
}

function setVolume(volume) {
  sound.volume = Math.min(1, Math.max(0, volume));
  if (masterGain !== null) {
    masterGain.gain.value = sound.volume;
  }
}