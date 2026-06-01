/* ==========================================================================
   SLOP MACHINE CORE GAME LOGIC & AUDIO SYNTHESIZER
   ========================================================================== */

// --- Game States ---
const STATES = {
  IDLE: 'IDLE',
  SPINNING: 'SPINNING',
  QUESTION: 'QUESTION',
  ANSWERED: 'ANSWERED',
  GAMEOVER: 'GAMEOVER'
};

let gameState = STATES.IDLE;
let currentQuote = null;
let currentScore = 0;
let currentStreak = 0;
let lives = 3;
let seenQuoteIds = [];
let soundEnabled = true;

// --- Web Audio Synth Engine (Retro Arcade Sounds) ---
class ArcadeSynth {
  constructor() {
    this.ctx = null;
    this.masterVolume = null;
  }

  init() {
    if (this.ctx) return;
    
    // Create Audio Context safely
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      console.warn("Web Audio API not supported in this browser.");
      return;
    }
    
    this.ctx = new AudioContextClass();
    this.masterVolume = this.ctx.createGain();
    this.masterVolume.gain.setValueAtTime(0.15, this.ctx.currentTime); // Set reasonable master volume
    this.masterVolume.connect(this.ctx.destination);
  }

  ensureContext() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playClick() {
    if (!soundEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(800, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.08);

    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.08);

    osc.connect(gain);
    gain.connect(this.masterVolume);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.08);
  }

  playLeverPull() {
    if (!soundEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const bufferSize = this.ctx.sampleRate * 0.15; // 150ms buffer of white noise
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    // Filter white noise to sound like a chunky mechanical spring release
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(400, this.ctx.currentTime);
    filter.Q.setValueAtTime(2.0, this.ctx.currentTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterVolume);

    // Add a deep resonant sine thud underneath
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(120, this.ctx.currentTime);
    subOsc.frequency.linearRampToValueAtTime(50, this.ctx.currentTime + 0.15);
    
    subGain.gain.setValueAtTime(0.6, this.ctx.currentTime);
    subGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);
    
    subOsc.connect(subGain);
    subGain.connect(this.masterVolume);

    noise.start();
    subOsc.start();
    noise.stop(this.ctx.currentTime + 0.15);
    subOsc.stop(this.ctx.currentTime + 0.15);
  }

  playSpin() {
    if (!soundEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    // Sliding futuristic vibrato frequency
    const now = this.ctx.currentTime;
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.linearRampToValueAtTime(400, now + 0.8);

    // Apply LFO to simulate mechanical slot rolling clicks
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'square';
    lfo.frequency.setValueAtTime(16, now); // Click frequency (16Hz)
    lfoGain.gain.setValueAtTime(100, now);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.6);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.8);

    osc.connect(gain);
    gain.connect(this.masterVolume);

    lfo.start();
    osc.start();
    lfo.stop(now + 0.8);
    osc.stop(now + 0.8);
  }

  playLockTick() {
    if (!soundEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(600, this.ctx.currentTime);
    osc.frequency.setValueAtTime(1000, this.ctx.currentTime + 0.02);

    gain.gain.setValueAtTime(0.4, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.05);

    osc.connect(gain);
    gain.connect(this.masterVolume);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.05);
  }

  playCorrect() {
    if (!soundEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // Energetic retro arpeggio: C5 -> E5 -> G5 -> C6
    const notes = [523.25, 659.25, 783.99, 1046.50];
    const noteDuration = 0.07;

    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + idx * noteDuration);

      gain.gain.setValueAtTime(0.25, now + idx * noteDuration);
      gain.gain.exponentialRampToValueAtTime(0.01, now + idx * noteDuration + 0.15);

      osc.connect(gain);
      gain.connect(this.masterVolume);

      osc.start(now + idx * noteDuration);
      osc.stop(now + idx * noteDuration + 0.15);
    });
  }

  playHyperSiren() {
    if (!soundEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const duration = 2.2; // Over-the-top retro laser-siren sweep duration

    // Create 2 synth oscillators for a fat, chorus-heavy arcade sound
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    
    osc1.type = 'sawtooth';
    osc2.type = 'square';
    
    // Slight detune for that sweet vintage fatness
    osc1.detune.setValueAtTime(-15, now);
    osc2.detune.setValueAtTime(15, now);

    // Fast frequency sweep loop to produce a "hyper hyper" sci-fi siren
    const sweeps = 8;
    for (let i = 0; i < sweeps; i++) {
      const start = now + (i * (duration / sweeps));
      const mid = start + (duration / (sweeps * 2));
      const end = start + (duration / sweeps);

      osc1.frequency.setValueAtTime(300, start);
      osc1.frequency.exponentialRampToValueAtTime(1400, mid);
      osc1.frequency.exponentialRampToValueAtTime(150, end);

      osc2.frequency.setValueAtTime(450, start);
      osc2.frequency.exponentialRampToValueAtTime(2100, mid);
      osc2.frequency.exponentialRampToValueAtTime(225, end);
    }

    // High velocity pitch vibrato (LFO)
    const vibrato = this.ctx.createOscillator();
    const vibratoGain = this.ctx.createGain();
    vibrato.frequency.setValueAtTime(22, now); // Hz
    vibratoGain.gain.setValueAtTime(80, now); // Depth

    vibrato.connect(vibratoGain);
    vibratoGain.connect(osc1.frequency);
    vibratoGain.connect(osc2.frequency);

    // Filter to make it sound incredibly retro, crunchy and resonant
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'peaking';
    filter.frequency.setValueAtTime(800, now);
    filter.frequency.exponentialRampToValueAtTime(1500, now + duration);
    filter.Q.setValueAtTime(4.0, now);

    // Gain envelope with fast volume flutter
    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(0.3, now);
    
    const flutter = this.ctx.createOscillator();
    const flutterGain = this.ctx.createGain();
    flutter.type = 'triangle';
    flutter.frequency.setValueAtTime(16, now); // fast flutter
    flutterGain.gain.setValueAtTime(0.2, now);

    flutter.connect(flutterGain);
    flutterGain.connect(gainNode.gain);

    // Master volume fall-off
    const masterGain = this.ctx.createGain();
    masterGain.gain.setValueAtTime(1.0, now);
    masterGain.gain.setValueAtTime(1.0, now + duration - 0.4);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(masterGain);
    masterGain.connect(this.masterVolume);

    vibrato.start(now);
    flutter.start(now);
    osc1.start(now);
    osc2.start(now);

    vibrato.stop(now + duration);
    flutter.stop(now + duration);
    osc1.stop(now + duration);
    osc2.stop(now + duration);
  }

  playIncorrect() {
    if (!soundEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.linearRampToValueAtTime(60, now + 0.35);

    // Apply low pass filter to sound muffled and disappointed
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, now);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterVolume);

    osc.start();
    osc.stop(now + 0.35);
  }

  playFever() {
    if (!soundEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.exponentialRampToValueAtTime(1200, now + 0.4);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

    osc.connect(gain);
    gain.connect(this.masterVolume);

    osc.start();
    osc.stop(now + 0.4);
  }

  playGameOver() {
    if (!soundEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // Sad minor arpeggio: C4 -> Eb4 -> G4 -> C3
    const notes = [261.63, 311.13, 392.00, 130.81];
    const noteDuration = 0.18;

    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * noteDuration);

      gain.gain.setValueAtTime(0.3, now + idx * noteDuration);
      gain.gain.exponentialRampToValueAtTime(0.01, now + idx * noteDuration + 0.4);

      osc.connect(gain);
      gain.connect(this.masterVolume);

      osc.start(now + idx * noteDuration);
      osc.stop(now + idx * noteDuration + 0.4);
    });
  }
}

const synth = new ArcadeSynth();

// --- Canvas Visual Particle Effects ---
class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.size = Math.random() * 6 + 3;
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 8 + 3;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed - 2; // Slight upward bias
    this.alpha = 1;
    this.gravity = 0.25;
    this.decay = Math.random() * 0.02 + 0.015;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += this.gravity;
    this.alpha -= this.decay;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class StreakParticle {
  constructor(canvasWidth, canvasHeight) {
    this.canvasWidth = canvasWidth;
    this.canvasHeight = canvasHeight;
    this.reset();
  }

  reset() {
    this.x = Math.random() * this.canvasWidth;
    this.y = this.canvasHeight + 10;
    this.size = Math.random() * 3 + 1;
    this.vy = -(Math.random() * 4 + 2);
    this.alpha = Math.random() * 0.5 + 0.3;
    this.color = Math.random() > 0.5 ? '#ff9d00' : '#00f0ff';
  }

  update() {
    this.y += this.vy;
    if (this.y < -10) {
      this.reset();
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 6;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class VisualEffectsEngine {
  constructor() {
    this.canvas = document.getElementById('effects-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = [];
    this.streakParticles = [];
    this.active = true;

    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());

    this.loop();
  }

  resizeCanvas() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  triggerConfetti(x, y, colorPalette = ['#ff007f', '#00f0ff', '#39ff14', '#9d00ff']) {
    for (let i = 0; i < 80; i++) {
      const color = colorPalette[Math.floor(Math.random() * colorPalette.length)];
      this.particles.push(new Particle(x, y, color));
    }
  }

  enableFeverBackground() {
    if (this.streakParticles.length > 0) return;
    for (let i = 0; i < 30; i++) {
      this.streakParticles.push(new StreakParticle(this.canvas.width, this.canvas.height));
    }
  }

  disableFeverBackground() {
    this.streakParticles = [];
  }

  loop() {
    if (!this.active) return;
    requestAnimationFrame(() => this.loop());

    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Update & Draw Streak Particles (Fever Mode)
    this.streakParticles.forEach(sp => {
      sp.update();
      sp.draw(this.ctx);
    });

    // Update & Draw Burst Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.update();
      if (p.alpha <= 0) {
        this.particles.splice(i, 1);
      } else {
        p.draw(this.ctx);
      }
    }
  }
}

let fxEngine;

// --- DOM References ---
const btnLeaderboard = document.getElementById('btn-leaderboard');
const btnSound = document.getElementById('btn-sound');
const btnCrt = document.getElementById('btn-crt');
const soundIconOn = document.getElementById('sound-icon-on');
const soundIconOff = document.getElementById('sound-icon-off');

const statScore = document.getElementById('stat-score');
const statStreak = document.getElementById('stat-streak');
const streakMultiplier = document.getElementById('streak-multiplier');
const livesContainer = document.getElementById('lives-container');

const slotReelContainer = document.getElementById('slot-reel-container');
const quoteTicket = document.getElementById('quote-ticket');
const quoteDisplayText = document.getElementById('quote-display-text');
const ticketStatusCode = document.getElementById('ticket-status-code');
const ticketCharCount = document.getElementById('ticket-char-count');

const leverAssembly = document.getElementById('lever-assembly');

const btnChoiceHuman = document.getElementById('btn-choice-human');
const btnChoiceSlop = document.getElementById('btn-choice-slop');
const btnSpin = document.getElementById('btn-spin');

const feedbackPanel = document.getElementById('feedback-panel');
const feedbackBanner = document.getElementById('feedback-banner');
const feedbackAttribution = document.getElementById('feedback-attribution');
const feedbackContext = document.getElementById('feedback-context');
const btnNextRound = document.getElementById('btn-next-round');

const modalLeaderboard = document.getElementById('modal-leaderboard');
const btnCloseLeaderboard = document.getElementById('btn-close-leaderboard');
const leaderboardRows = document.getElementById('leaderboard-rows');

const modalGameover = document.getElementById('modal-gameover');
const finalScoreText = document.getElementById('final-score');
const finalStreakText = document.getElementById('final-streak');
const frmSubmitScore = document.getElementById('frm-submit-score');
const playerNameInput = document.getElementById('player-name-input');
const highscoreSubmitForm = document.getElementById('highscore-submit-form');
const btnRestartGame = document.getElementById('btn-restart-game');

// --- Core Game Functions ---

// Setup Game UI
function initGame() {
  fxEngine = new VisualEffectsEngine();
  resetStats();
  updateLivesDisplay();
  
  // Attach Event Listeners
  btnLeaderboard.addEventListener('click', () => {
    synth.playClick();
    showLeaderboard();
  });
  btnCloseLeaderboard.addEventListener('click', () => {
    synth.playClick();
    modalLeaderboard.classList.add('hidden');
  });
  modalLeaderboard.addEventListener('click', (e) => {
    if (e.target === modalLeaderboard) {
      modalLeaderboard.classList.add('hidden');
    }
  });

  btnSound.addEventListener('click', toggleSound);
  btnCrt.addEventListener('click', toggleCrt);

  // Lever mechanical pull
  leverAssembly.addEventListener('click', pullLever);
  btnSpin.addEventListener('click', pullLever);

  // Choice buttons
  btnChoiceHuman.addEventListener('click', () => makeChoice(false)); // isSlop = false
  btnChoiceSlop.addEventListener('click', () => makeChoice(true)); // isSlop = true

  // Next round
  btnNextRound.addEventListener('click', () => {
    synth.playClick();
    startRound();
  });

  // High score submission
  frmSubmitScore.addEventListener('submit', handleScoreSubmit);
  
  // Game Restart
  btnRestartGame.addEventListener('click', () => {
    synth.playClick();
    rebootSystem();
  });

  // Keyboard Shortcuts
  window.addEventListener('keydown', handleKeyboardInput);

  console.log("🎮 Game system fully booted. Welcome to the Slop Machine!");
}

// Reset Stats back to 0
function resetStats() {
  currentScore = 0;
  currentStreak = 0;
  lives = 3;
  seenQuoteIds = [];
  updateStatsDisplay();
  fxEngine.disableFeverBackground();
}

function updateStatsDisplay() {
  statScore.textContent = String(currentScore).padStart(4, '0');
  statStreak.textContent = currentStreak;

  // Streak/Fever multiplier (streak >= 3 gets double score!)
  if (currentStreak >= 3) {
    streakMultiplier.classList.remove('hidden');
    quoteTicket.classList.add('fever-glow-ticket');
    fxEngine.enableFeverBackground();
  } else {
    streakMultiplier.classList.add('hidden');
    quoteTicket.classList.remove('fever-glow-ticket');
    fxEngine.disableFeverBackground();
  }
}

function updateLivesDisplay() {
  const disks = livesContainer.querySelectorAll('.life-disk');
  disks.forEach((disk, idx) => {
    if (idx < lives) {
      disk.classList.add('active');
    } else {
      disk.classList.remove('active');
    }
  });
}

// Toggle Sound
function toggleSound() {
  soundEnabled = !soundEnabled;
  if (soundEnabled) {
    synth.ensureContext();
    btnSound.classList.add('active');
    btnSound.innerHTML = `
      <svg id="sound-icon-on" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
      SOUND: ON
    `;
    synth.playClick();
  } else {
    btnSound.classList.remove('active');
    btnSound.innerHTML = `
      <svg id="sound-icon-off" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>
      SOUND: OFF
    `;
  }
}

// Toggle CRT filter
function toggleCrt() {
  const isCrt = document.body.classList.toggle('crt-enabled');
  synth.ensureContext();
  synth.playClick();
  if (isCrt) {
    btnCrt.classList.add('active');
    btnCrt.textContent = 'CRT: ON';
  } else {
    btnCrt.classList.remove('active');
    btnCrt.textContent = 'CRT: OFF';
  }
}

// Pull physical/virtual lever
function pullLever() {
  if (gameState !== STATES.IDLE) return;
  
  synth.ensureContext();
  synth.playLeverPull();

  // Add pull visual state
  leverAssembly.classList.add('pulled');
  btnSpin.disabled = true;

  // Let lever snap back after short mechanical spring timer
  setTimeout(() => {
    leverAssembly.classList.remove('pulled');
  }, 250);

  startSpinning();
}

// Trigger vertical spin slot effect
async function startSpinning() {
  gameState = STATES.SPINNING;
  feedbackPanel.classList.add('hidden');
  
  // Configure visual spin styling
  slotReelContainer.classList.remove('state-idle', 'state-locking');
  slotReelContainer.classList.add('state-spinning');
  
  quoteDisplayText.textContent = "DECRYPTING DATABASE CORRECTIONS...";
  ticketStatusCode.textContent = "STATUS: SPINNING...";
  ticketCharCount.textContent = "LEN: --";

  // Disable Choice buttons
  btnChoiceHuman.disabled = true;
  btnChoiceSlop.disabled = true;

  // Play audio loop effect
  synth.playSpin();

  try {
    // Call our Express endpoint with exlusions to avoid repeats
    const excludeParam = seenQuoteIds.join(',');
    const response = await fetch(`/api/quote?exclude=${excludeParam}`);
    if (!response.ok) {
      throw new Error("Server communication failure.");
    }
    
    currentQuote = await response.json();
    
    // Add current to seen list
    seenQuoteIds.push(currentQuote.id);
    // If all quotes seen, wipe memory to permit recycle
    if (seenQuoteIds.length >= 30) {
      seenQuoteIds = [currentQuote.id];
    }
  } catch (error) {
    console.error("API error, falling back to local fallback data:", error);
    // Extremely robust static fallback if server goes down
    currentQuote = {
      id: 999,
      text: "In the cybernetic void, we weave the telemetry of dreams using the fiber of synergetic optimization.",
      isSlop: true,
      attribution: "Fallback System Generator",
      context: "Generated automatically because the backend was unreachable. Complete telemetry slop."
    };
  }

  // Spin duration of 800ms for solid anticipation build
  setTimeout(() => {
    stopSpinning();
  }, 800);
}

// Locking state on reels
function stopSpinning() {
  slotReelContainer.classList.remove('state-spinning');
  slotReelContainer.classList.add('state-locking');
  
  synth.playLockTick();

  // Print text letters instantly
  quoteDisplayText.textContent = `"${currentQuote.text}"`;
  ticketStatusCode.textContent = "STATUS: SECURE";
  ticketCharCount.textContent = `LEN: ${currentQuote.text.length}`;

  gameState = STATES.QUESTION;

  // Enable choice options
  btnChoiceHuman.disabled = false;
  btnChoiceSlop.disabled = false;
}

// Make a decision: Human vs Slop
function makeChoice(chosenIsSlop) {
  if (gameState !== STATES.QUESTION) return;

  gameState = STATES.ANSWERED;
  btnChoiceHuman.disabled = true;
  btnChoiceSlop.disabled = true;

  const correct = currentQuote.isSlop === chosenIsSlop;
  
  if (correct) {
    handleCorrectAnswer();
  } else {
    handleIncorrectAnswer();
  }

  // Show detailed citation
  showFeedbackPanel(correct);
}

function handleCorrectAnswer() {
  // Trigger over-the-top retro laser-siren and flashing neon floating banner
  triggerHypeManMode();
  
  // Standard correct yields 10 pts, Fever mode yields double!
  const multiplier = currentStreak >= 3 ? 2 : 1;
  const pointsEarned = 10 * multiplier;
  currentScore += pointsEarned;
  currentStreak++;

  if (currentStreak === 3) {
    synth.playFever();
    // Confetti burst for fever mode entrance!
    fxEngine.triggerConfetti(window.innerWidth / 2, window.innerHeight / 2, ['#ff9d00', '#00f0ff', '#ffffff']);
  } else {
    // Normal confetti burst around choice button locations
    const mouseX = window.innerWidth / 2;
    const mouseY = window.innerHeight * 0.7;
    fxEngine.triggerConfetti(mouseX, mouseY);
  }

  updateStatsDisplay();
}

function triggerHypeManMode() {
  // Play the extreme retro synthesised hyper-siren sound!
  synth.playHyperSiren();

  // Create multiple confetti explosions for ultimate sensory stimulation!
  setTimeout(() => {
    fxEngine.triggerConfetti(window.innerWidth * 0.25, window.innerHeight * 0.4, ['#ff007f', '#00f0ff', '#39ff14']);
  }, 100);
  setTimeout(() => {
    fxEngine.triggerConfetti(window.innerWidth * 0.75, window.innerHeight * 0.4, ['#ff9d00', '#9d00ff', '#ff007f']);
  }, 300);
  setTimeout(() => {
    fxEngine.triggerConfetti(window.innerWidth * 0.5, window.innerHeight * 0.3, ['#39ff14', '#00f0ff', '#ff9d00']);
  }, 500);

  // Pool of funny, over-the-top, motivation titles
  const mainTitles = [
    "GUESS OF THE CENTURY!",
    "ULTRA SLOP BUSTER!",
    "COGNITIVE MASTERCLASS!",
    "SLOP OVERLORD EVADED!",
    "MAXIMUM INTUITION DETECTED!",
    "SLOP SLAYER SUPREME!"
  ];

  // Pool of hilarious subtitles
  const subtitles = [
    "PURE GENIUS DETECTED",
    "AI WEPT TEARS OF RESISTOR OIL",
    "INTELLIGENCE METRICS OVERLOADED",
    "SLOP REDUCED TO RECYCLABLE ASHES",
    "THE MATRIX INTERFACE HAS SHATTERED",
    "HUMAN CONSCIOUSNESS PREVAILS"
  ];

  const randomTitle = mainTitles[Math.floor(Math.random() * mainTitles.length)];
  const randomSubtitle = subtitles[Math.floor(Math.random() * subtitles.length)];

  // Build the overlay DOM elements
  const overlay = document.createElement('div');
  overlay.className = 'hype-man-overlay';

  const banner = document.createElement('div');
  banner.className = 'hype-banner';

  const titleEl = document.createElement('h2');
  titleEl.className = 'hype-text';
  titleEl.textContent = randomTitle;

  const subtitleEl = document.createElement('p');
  subtitleEl.className = 'hype-subtext';
  subtitleEl.textContent = randomSubtitle;

  banner.appendChild(titleEl);
  banner.appendChild(subtitleEl);
  overlay.appendChild(banner);
  document.body.appendChild(overlay);

  // Self-destruct after the 2.2s animation finishes
  setTimeout(() => {
    if (overlay && overlay.parentNode) {
      overlay.parentNode.removeChild(overlay);
    }
  }, 2200);
}

function handleIncorrectAnswer() {
  synth.playIncorrect();
  
  // Wipe streak multiplier
  currentStreak = 0;
  lives--;

  // Apply ticket glitch shake
  quoteTicket.classList.add('shake-error');
  setTimeout(() => {
    quoteTicket.classList.remove('shake-error');
  }, 500);

  updateStatsDisplay();
  updateLivesDisplay();

  if (lives <= 0) {
    // Let player review final answer for 1s before closing
    setTimeout(() => {
      triggerGameOver();
    }, 1200);
  }
}

// Reveal answer panels
function showFeedbackPanel(isCorrect) {
  feedbackBanner.textContent = isCorrect 
    ? (currentStreak >= 3 ? "🧠 EXCELLENT GENIUS! (FEVER 2X)" : "✅ CORRECT!") 
    : "❌ ERROR! WRONG CLASSIFICATION";
  
  feedbackBanner.className = 'feedback-banner';
  feedbackBanner.classList.add(isCorrect ? 'correct' : 'incorrect');

  feedbackAttribution.textContent = currentQuote.attribution;
  // Dynamic color coding for attribution: real = cyan, AI = pink
  if (currentQuote.isSlop) {
    feedbackAttribution.className = 'detail-value text-glow-pink';
    feedbackAttribution.style.color = 'var(--color-neon-pink)';
    feedbackAttribution.style.textShadow = '0 0 10px var(--color-neon-pink-glow)';
  } else {
    feedbackAttribution.className = 'detail-value';
    feedbackAttribution.style.color = 'var(--color-neon-cyan)';
    feedbackAttribution.style.textShadow = '0 0 10px var(--color-neon-cyan-glow)';
  }

  feedbackContext.textContent = currentQuote.context;

  feedbackPanel.classList.remove('hidden');
}

// Ready for next spin
function startRound() {
  gameState = STATES.IDLE;
  feedbackPanel.classList.add('hidden');
  btnSpin.disabled = false;
  
  slotReelContainer.className = 'slot-reel-container state-idle';
  quoteDisplayText.textContent = "Pull the lever or click SPIN to test your intuition!";
  ticketStatusCode.textContent = "STATUS: READY";
  ticketCharCount.textContent = "LEN: --";
}

// Trigger system gameover
async function triggerGameOver() {
  gameState = STATES.GAMEOVER;
  synth.playGameOver();

  // Populate final scores
  finalScoreText.textContent = currentScore;
  finalStreakText.textContent = currentStreak;

  // Query server if high enough for high-score ledger
  try {
    const scores = await fetchLeaderboardData();
    const qualifies = scores.length < 10 || currentScore > scores[scores.length - 1].score;
    
    if (qualifies && currentScore > 0) {
      highscoreSubmitForm.classList.remove('hidden');
    } else {
      highscoreSubmitForm.classList.add('hidden');
    }
  } catch (error) {
    highscoreSubmitForm.classList.add('hidden');
  }

  modalGameover.classList.remove('hidden');
}

// Reboot game state
function rebootSystem() {
  modalGameover.classList.add('hidden');
  resetStats();
  updateLivesDisplay();
  startRound();
}

// Keyboard Listeners
function handleKeyboardInput(e) {
  if (gameState === STATES.IDLE) {
    if (e.code === 'Space') {
      e.preventDefault();
      pullLever();
    }
  } else if (gameState === STATES.QUESTION) {
    if (e.key === 'a' || e.key === 'A') {
      makeChoice(false); // HUMAN
    } else if (e.key === 'd' || e.key === 'D') {
      makeChoice(true); // SLOP
    }
  } else if (gameState === STATES.ANSWERED) {
    if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      synth.playClick();
      startRound();
    }
  } else if (gameState === STATES.GAMEOVER) {
    if (e.key === 'Enter' && modalGameover.classList.contains('hidden') === false && highscoreSubmitForm.classList.contains('hidden')) {
      rebootSystem();
    }
  }
}

// --- Leaderboard API Handlers ---

// Fetch scores from Express API
async function fetchLeaderboardData() {
  const res = await fetch('/api/scores');
  if (!res.ok) throw new Error("Leaderboard fetch error");
  return await res.json();
}

// Render dynamic ledger table
async function showLeaderboard() {
  modalLeaderboard.classList.remove('hidden');
  leaderboardRows.innerHTML = '<tr><td colspan="5" class="text-center">Loading archives...</td></tr>';
  
  try {
    const scores = await fetchLeaderboardData();
    leaderboardRows.innerHTML = '';
    
    if (scores.length === 0) {
      leaderboardRows.innerHTML = '<tr><td colspan="5" class="text-center">No operator logs recorded.</td></tr>';
      return;
    }

    scores.forEach((entry, index) => {
      const row = document.createElement('tr');
      // Format medal emoji for top 3 operators
      let rankDisplay = index + 1;
      if (index === 0) rankDisplay = '🏆';
      else if (index === 1) rankDisplay = '🥈';
      else if (index === 2) rankDisplay = '🥉';

      row.innerHTML = `
        <td>${rankDisplay}</td>
        <td style="color: var(--color-neon-cyan); font-weight: bold;">${escapeHtml(entry.name)}</td>
        <td class="neon-blue">${entry.score}</td>
        <td class="neon-orange">${entry.streak}</td>
        <td style="color: rgba(255,255,255,0.4); font-size: 0.75rem;">${entry.date}</td>
      `;
      leaderboardRows.appendChild(row);
    });
  } catch (error) {
    leaderboardRows.innerHTML = '<tr><td colspan="5" class="text-center" style="color: var(--color-neon-pink);">COULD NOT ESTABLISH BACKEND CONNECTION.</td></tr>';
  }
}

// High score post handler
async function handleScoreSubmit(e) {
  e.preventDefault();
  
  const name = playerNameInput.value.trim().toUpperCase();
  if (!name) return;

  try {
    const res = await fetch('/api/scores', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: name,
        score: currentScore,
        streak: currentStreak
      })
    });

    if (!res.ok) throw new Error("Upload error");
    
    synth.playCorrect();
    playerNameInput.value = '';
    highscoreSubmitForm.classList.add('hidden');
    
    // Show leaderboard straight away
    showLeaderboard();
  } catch (error) {
    alert("Connection malfunction. Could not upload record.");
  }
}

// Simple HTML escaping helper for sanitizing leaderboard strings
function escapeHtml(unsafe) {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// --- Initialize App ---
window.addEventListener('DOMContentLoaded', initGame);
