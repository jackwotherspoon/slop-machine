import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(morgan('dev'));
app.use(cors());

// Configure Helmet with relaxed CSP to allow Google Fonts and self-synthesized styles/scripts
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
      },
    },
  })
);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const QUOTES_FILE = path.join(__dirname, 'data', 'quotes.json');
const SCORES_FILE = path.join(__dirname, 'data', 'scores.json');

// Helper to read JSON files safely
async function readJsonFile(filePath, defaultValue = []) {
  try {
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return defaultValue;
    }
    console.error(`Error reading file ${filePath}:`, error);
    return defaultValue;
  }
}

// Helper to write JSON files safely
async function writeJsonFile(filePath, data) {
  try {
    // Ensure parent directory exists
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (error) {
    console.error(`Error writing file ${filePath}:`, error);
    return false;
  }
}

// --- API ROUTES ---

// GET /api/quote - Returns a random quote
app.get('/api/quote', async (req, res) => {
  try {
    const quotes = await readJsonFile(QUOTES_FILE, []);
    if (quotes.length === 0) {
      return res.status(404).json({ error: 'No quotes found in the database.' });
    }

    // Optional client side can pass excluded IDs to prevent back-to-back repetitions
    const excludeIds = req.query.exclude ? req.query.exclude.split(',').map(Number) : [];
    
    let filteredQuotes = quotes.filter(q => !excludeIds.includes(q.id));
    
    // Fallback if all quotes have been shown/excluded
    if (filteredQuotes.length === 0) {
      filteredQuotes = quotes;
    }

    const randomIndex = Math.floor(Math.random() * filteredQuotes.length);
    const selectedQuote = filteredQuotes[randomIndex];

    // For safety, we can send a response that obfuscates the answer slightly,
    // though for a fun local game standard properties are completely fine.
    res.json(selectedQuote);
  } catch (error) {
    console.error('Error fetching random quote:', error);
    res.status(500).json({ error: 'Internal server error while loading quote.' });
  }
});

// GET /api/scores - Returns top 10 scores
app.get('/api/scores', async (req, res) => {
  try {
    const scores = await readJsonFile(SCORES_FILE, []);
    // Sort descending by score, then by date/name
    const sortedScores = scores
      .sort((a, b) => b.score - a.score || b.streak - a.streak)
      .slice(0, 10);
    res.json(sortedScores);
  } catch (error) {
    console.error('Error reading high scores:', error);
    res.status(500).json({ error: 'Internal server error while fetching leaderboard.' });
  }
});

// POST /api/scores - Save a new score
app.post('/api/scores', async (req, res) => {
  try {
    const { name, score, streak } = req.body;

    // Validation
    if (!name || typeof name !== 'string' || name.trim() === '') {
      return res.status(400).json({ error: 'Invalid name provided.' });
    }
    if (typeof score !== 'number' || score < 0) {
      return res.status(400).json({ error: 'Invalid score. Must be a positive integer.' });
    }
    if (typeof streak !== 'number' || streak < 0) {
      return res.status(400).json({ error: 'Invalid streak. Must be a positive integer.' });
    }

    // Sanitize name (remove HTML/XSS hazard, max 15 chars)
    const sanitizedName = name
      .replace(/<\/?[^>]+(>|$)/g, '')
      .trim()
      .slice(0, 15)
      .toUpperCase(); // Force uppercase for retro arcade name look

    const scores = await readJsonFile(SCORES_FILE, []);
    
    const newEntry = {
      name: sanitizedName || 'ANONYMOUS',
      score: Math.floor(score),
      streak: Math.floor(streak),
      date: new Date().toISOString().split('T')[0]
    };

    scores.push(newEntry);

    // Keep top 20 total scores to prevent file bloat
    const updatedScores = scores
      .sort((a, b) => b.score - a.score || b.streak - a.streak)
      .slice(0, 20);

    await writeJsonFile(SCORES_FILE, updatedScores);

    res.status(201).json({
      message: 'Score saved successfully!',
      entry: newEntry,
      leaderboard: updatedScores.slice(0, 10)
    });
  } catch (error) {
    console.error('Error saving high score:', error);
    res.status(500).json({ error: 'Internal server error while saving score.' });
  }
});

// Fallback for SPA or static routing: serve index.html for all other GETs
app.get('*', (req, res, next) => {
  // If request wants json, let it pass (e.g. 404 json)
  if (req.accepts('html')) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  } else {
    next();
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 SLOP MACHINE SERVER IS LIVE ON PORT ${PORT}`);
  console.log(`🌐 Open http://localhost:${PORT} in your browser to play!`);
  console.log(`====================================================`);
});
