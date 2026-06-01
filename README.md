# 🎰 Slop Machine

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/Node.js-v18%2B-green.svg)](https://nodejs.org/)

Test your human intuition! **Slop Machine** is a retro-cyberpunk arcade quote-guessing web game where you distinguish between authentic human genius and synthetic, AI-generated "slop." 

The project is built on a production-ready, lightweight **Node.js/Express** backend paired with a stunning, high-aesthetic **vanilla HTML5/CSS3/ES6 Javascript** single-page frontend.

---

## ✨ Features

* **Tactile Retro-Cabinet Mechanics**: Pull the physical 3D lever to trigger a vertical slot-reel spin with spring tension physics, click sound effects, and locked-in transitions.
* **100% Synthesized Retro Sound Effects**: Sounds are generated directly on your CPU using the HTML5 **Web Audio API**—no external MP3 downloads required! Includes realistic lever clicks, mechanical spin vibratos, happy success arpeggios, and muffled failure buzzers.
* **Fever Mode**: Correct streaks of 3 or more activate high-energy **Fever Mode**, introducing floating background stars, glowing slot tickets, and **2X point multipliers**.
* **Visual Effects Engine**: Experience fluid, canvas-rendered confetti blasts and trailing stars calculated at 60fps with native vector gravity and decay.
* **CRT Screen Simulator**: Toggle an authentic high-voltage scanline mask overlay with sub-pixel RGB shifts and subtle refresh flicker.
* **Secure High Score Database**: Submit your retro uppercase namespace to a persistent local JSON database, secured by Express sanitizers and content headers.

---

## 🛠️ Tech Stack & Architecture

### Backend
* **Node.js** & **Express** for static routing and stateless APIs.
* **Helmet** for Content Security Policy (CSP) and clickjacking prevention.
* **Morgan** & **Cors** for production logs and developer flexibility.
* **Asynchronous FS-Promises** for reading/writing the persistent leaderboard safely.

### Frontend
* **Vanilla HTML5 & CSS3** utilizing custom neon glow filters, glassmorphic backdrop filters, and responsive layout constraints.
* **Web Audio API** (`OscillatorNode`, `GainNode`, and custom LFO modulations) for retro synthesis.
* **HTML5 Canvas API** for heavy graphics rendering without DOM overhead.
* **ES6 State Machine Pattern** (`IDLE`, `SPINNING`, `QUESTION`, `ANSWERED`, `GAMEOVER`) guaranteeing clean state flow.

---

## 🚀 Quick Start

### Prerequisites
Make sure you have [Node.js (version 18 or higher)](https://nodejs.org/) installed.

### Installation & Launch

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/slop-machine.git
   cd slop-machine
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. **Play the game!**
   Open your browser and navigate to **[http://localhost:3000](http://localhost:3000)**.

---

## 🎮 How To Play

1. **Pull the Lever**: Press **`Spacebar`**, click **SPIN LEVER**, or click/drag the mechanical lever handle on the right.
2. **Review the Quote**: An incoming quote will decrypt onto the terminal.
3. **Classify**:
   * Press **`A`** or click **🧠 HUMAN GENIUS** if you think it's from a real historic writer or thinker.
   * Press **`D`** or click **🤖 SYNTHETIC SLOP** if you detect hollow AI jargon (e.g. phrases mentioning *"weaving tapestries of synergy"*).
4. **Survive & Record**: You start with 3 diskettes (lives). Avoid losing them all to secure a spot in the **Hall of Geniuses**!

---

## 🎹 Synthesized Sound Blueprint

Our custom Web Audio engine synthesizes pure waveforms programmatically. Here is a look at the sound architecture:

| Sound | Voice Nodes | Waveform | Technique |
| :--- | :--- | :--- | :--- |
| **Lever Pull** | Noise + Sine | White Noise / Sine | Combined high-Q bandpass filtration & dual pitch envelope sweeps |
| **Reel Spin** | Sawtooth | Sawtooth | 16Hz square-wave LFO frequency vibrato modulation |
| **Correct Chime** | Multi-Oscillator | Square | Arpeggiated sequence (`C5 -> E5 -> G5 -> C6`) |
| **Incorrect Buzz** | Muffled Oscillator | Sawtooth | Negative pitch envelope slide down with low-pass 400Hz gating |

---

## 📝 License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
