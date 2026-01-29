// ── Game State ──
const state = {
  difficulty: "easy",
  round: 0,
  totalRounds: 10,
  score: 0,
  streak: 0,
  bestStreak: 0,
  timeLeft: 0,
  timerInterval: null,
  currentCountry: null,
  hintUsed: false,
  results: [],
  countries: [],
};

// ── Time per difficulty ──
const TIME_LIMITS = { easy: 30, medium: 25, hard: 20 };
const POINTS = {
  correct: 100,
  timeBonus: 5,      // per second remaining
  streakBonus: 25,   // per streak level (capped at 5)
  hintPenalty: -50,
  skipPenalty: -25,
  wrongPenalty: -10,
};

// ── DOM Elements ──
const $ = (sel) => document.querySelector(sel);
const startScreen = $("#start-screen");
const gameScreen = $("#game-screen");
const resultsScreen = $("#results-screen");
const startBtn = $("#start-btn");
const submitBtn = $("#submit-btn");
const hintBtn = $("#hint-btn");
const skipBtn = $("#skip-btn");
const playAgainBtn = $("#play-again-btn");
const backToMenuBtn = $("#back-to-menu-btn");
const answerInput = $("#answer-input");
const scrambledLetters = $("#scrambled-letters");
const hintText = $("#hint-text");
const feedback = $("#feedback");
const scoreEl = $("#score");
const roundEl = $("#round");
const timerEl = $("#timer");
const streakEl = $("#streak");
const progressBar = $("#progress-bar");
const bestScoreEl = $("#best-score");

// ── Initialization ──
function init() {
  loadBestScore();
  bindEvents();
}

function bindEvents() {
  // Difficulty selection
  document.querySelectorAll(".difficulty-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".difficulty-btn").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      state.difficulty = btn.dataset.difficulty;
    });
  });

  startBtn.addEventListener("click", startGame);
  submitBtn.addEventListener("click", submitAnswer);
  hintBtn.addEventListener("click", showHint);
  skipBtn.addEventListener("click", skipRound);
  playAgainBtn.addEventListener("click", startGame);
  backToMenuBtn.addEventListener("click", showScreen(startScreen));

  answerInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitAnswer();
  });
}

// ── Screen Management ──
function showScreen(screen) {
  return () => {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    screen.classList.add("active");
  };
}

// ── Game Flow ──
function startGame() {
  state.round = 0;
  state.score = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.results = [];
  state.countries = pickCountries();

  updateHeader();
  showScreen(gameScreen)();
  nextRound();
}

function pickCountries() {
  let pool = [];
  if (state.difficulty === "easy") {
    pool = [...COUNTRIES.easy];
  } else if (state.difficulty === "medium") {
    pool = [...COUNTRIES.easy, ...COUNTRIES.medium];
  } else {
    pool = [...COUNTRIES.easy, ...COUNTRIES.medium, ...COUNTRIES.hard];
  }
  return shuffle(pool).slice(0, state.totalRounds);
}

function nextRound() {
  if (state.round >= state.totalRounds) {
    endGame();
    return;
  }

  state.currentCountry = state.countries[state.round];
  state.hintUsed = false;

  // Reset UI
  answerInput.value = "";
  answerInput.classList.remove("correct", "incorrect");
  answerInput.disabled = false;
  submitBtn.disabled = false;
  feedback.classList.add("hidden");
  hintText.classList.add("hidden");
  hintBtn.classList.remove("hidden");
  hintBtn.disabled = false;
  skipBtn.disabled = false;

  // Display scrambled word
  const scrambled = scrambleWord(state.currentCountry.name);
  renderLetters(scrambled);

  // Update round counter
  state.round++;
  updateHeader();

  // Start timer
  startTimer();

  // Focus input
  setTimeout(() => answerInput.focus(), 100);
}

// ── Scramble Logic ──
function scrambleWord(word) {
  // Preserve spaces, scramble letters within each word part
  const parts = word.split(" ");
  const scrambledParts = parts.map((part) => {
    const letters = part.split("");
    let scrambled;
    let attempts = 0;
    do {
      scrambled = shuffle([...letters]).join("");
      attempts++;
    } while (scrambled.toLowerCase() === part.toLowerCase() && attempts < 20);
    return scrambled;
  });
  return scrambledParts.join(" ");
}

function renderLetters(text) {
  scrambledLetters.innerHTML = "";
  text.split("").forEach((char, i) => {
    const tile = document.createElement("div");
    if (char === " ") {
      tile.className = "letter-tile space";
    } else {
      tile.className = "letter-tile";
      tile.textContent = char;
      tile.style.animationDelay = `${i * 0.05}s`;
    }
    scrambledLetters.appendChild(tile);
  });
}

// ── Timer ──
function startTimer() {
  clearInterval(state.timerInterval);
  state.timeLeft = TIME_LIMITS[state.difficulty];
  updateTimerDisplay();

  state.timerInterval = setInterval(() => {
    state.timeLeft--;
    updateTimerDisplay();

    if (state.timeLeft <= 0) {
      clearInterval(state.timerInterval);
      handleTimeUp();
    }
  }, 1000);
}

function updateTimerDisplay() {
  timerEl.textContent = state.timeLeft;
  timerEl.classList.remove("warning", "danger");
  if (state.timeLeft <= 5) {
    timerEl.classList.add("danger");
  } else if (state.timeLeft <= 10) {
    timerEl.classList.add("warning");
  }
}

function handleTimeUp() {
  answerInput.disabled = true;
  submitBtn.disabled = true;
  hintBtn.disabled = true;
  skipBtn.disabled = true;

  const country = state.currentCountry;
  state.streak = 0;

  showFeedback(`Time's up! It was ${country.flag} ${country.name}`, "incorrect");

  state.results.push({
    country: country.name,
    flag: country.flag,
    answered: null,
    correct: false,
    points: 0,
    reason: "timeout",
  });

  updateHeader();
  setTimeout(nextRound, 2000);
}

// ── Answer Handling ──
function submitAnswer() {
  const answer = answerInput.value.trim();
  if (!answer) return;

  clearInterval(state.timerInterval);
  answerInput.disabled = true;
  submitBtn.disabled = true;
  hintBtn.disabled = true;
  skipBtn.disabled = true;

  const country = state.currentCountry;
  const isCorrect = answer.toLowerCase() === country.name.toLowerCase();

  if (isCorrect) {
    handleCorrect(country);
  } else {
    handleIncorrect(country, answer);
  }

  updateHeader();
  setTimeout(nextRound, 2000);
}

function handleCorrect(country) {
  state.streak++;
  if (state.streak > state.bestStreak) state.bestStreak = state.streak;

  let points = POINTS.correct;
  let bonusText = "";

  // Time bonus
  const timeBonus = state.timeLeft * POINTS.timeBonus;
  points += timeBonus;
  bonusText += ` +${timeBonus} time`;

  // Streak bonus
  const streakLevel = Math.min(state.streak, 5);
  if (streakLevel >= 2) {
    const streakBonus = streakLevel * POINTS.streakBonus;
    points += streakBonus;
    bonusText += ` +${streakBonus} streak`;
  }

  // Hint penalty
  if (state.hintUsed) {
    points += POINTS.hintPenalty;
    bonusText += ` ${POINTS.hintPenalty} hint`;
  }

  state.score += points;

  answerInput.classList.add("correct");
  showFeedback(
    `${country.flag} Correct! +${points} pts${bonusText}`,
    "correct"
  );

  state.results.push({
    country: country.name,
    flag: country.flag,
    answered: answerInput.value.trim(),
    correct: true,
    points: points,
    reason: "correct",
  });
}

function handleIncorrect(country, answer) {
  state.streak = 0;
  const points = POINTS.wrongPenalty;
  state.score += points;

  answerInput.classList.add("incorrect");
  showFeedback(
    `Wrong! It was ${country.flag} ${country.name} (${points} pts)`,
    "incorrect"
  );

  state.results.push({
    country: country.name,
    flag: country.flag,
    answered: answer,
    correct: false,
    points: points,
    reason: "wrong",
  });
}

function skipRound() {
  clearInterval(state.timerInterval);
  answerInput.disabled = true;
  submitBtn.disabled = true;
  hintBtn.disabled = true;
  skipBtn.disabled = true;

  const country = state.currentCountry;
  state.streak = 0;
  state.score += POINTS.skipPenalty;

  showFeedback(
    `Skipped! It was ${country.flag} ${country.name} (${POINTS.skipPenalty} pts)`,
    "skipped"
  );

  state.results.push({
    country: country.name,
    flag: country.flag,
    answered: null,
    correct: false,
    points: POINTS.skipPenalty,
    reason: "skipped",
  });

  updateHeader();
  setTimeout(nextRound, 2000);
}

// ── Hints ──
function showHint() {
  state.hintUsed = true;
  hintBtn.classList.add("hidden");

  const country = state.currentCountry;
  let hint = "";

  if (state.difficulty === "easy") {
    hint = `Continent: ${country.continent} | Flag: ${country.flag}`;
  } else if (state.difficulty === "medium") {
    hint = `Region: ${country.continent} | Starts with "${country.name[0]}"`;
  } else {
    hint = `Starts with "${country.name[0]}" | ${country.name.length} letters`;
  }

  hintText.textContent = hint;
  hintText.classList.remove("hidden");
}

// ── Feedback ──
function showFeedback(message, type) {
  feedback.textContent = message;
  feedback.className = `feedback ${type}`;
}

// ── Header Updates ──
function updateHeader() {
  scoreEl.textContent = state.score;
  roundEl.textContent = `${Math.min(state.round, state.totalRounds)}/${state.totalRounds}`;
  streakEl.textContent = state.streak;
  progressBar.style.width = `${(state.round / state.totalRounds) * 100}%`;
}

// ── End Game ──
function endGame() {
  clearInterval(state.timerInterval);

  const correctCount = state.results.filter((r) => r.correct).length;
  const totalPoints = state.results.reduce((sum, r) => sum + r.points, 0);
  const isNewBest = saveBestScore(state.score);

  showScreen(resultsScreen)();
  renderResults(correctCount, totalPoints, isNewBest);
}

function renderResults(correctCount, totalPoints, isNewBest) {
  const accuracy = Math.round((correctCount / state.totalRounds) * 100);

  let grade = "";
  if (accuracy === 100) grade = "Perfect! You're a geography master!";
  else if (accuracy >= 80) grade = "Excellent! Very impressive!";
  else if (accuracy >= 60) grade = "Good job! Keep practicing!";
  else if (accuracy >= 40) grade = "Not bad, but there's room to grow.";
  else grade = "Keep studying those countries!";

  const summaryHTML = `
    <div class="stat-row">
      <span class="stat-label">Final Score</span>
      <span class="stat-value highlight">${state.score}</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">Correct</span>
      <span class="stat-value">${correctCount} / ${state.totalRounds}</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">Accuracy</span>
      <span class="stat-value">${accuracy}%</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">Best Streak</span>
      <span class="stat-value">${state.bestStreak}</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">Difficulty</span>
      <span class="stat-value">${state.difficulty.charAt(0).toUpperCase() + state.difficulty.slice(1)}</span>
    </div>
    <p style="margin-top: 1rem; color: var(--text-muted)">${grade}</p>
    ${isNewBest ? '<p class="new-best">New Best Score!</p>' : ""}
  `;

  $("#results-summary").innerHTML = summaryHTML;

  const listHTML = state.results
    .map((r) => {
      const icon = r.correct ? "&#9989;" : r.reason === "timeout" ? "&#9203;" : r.reason === "skipped" ? "&#9197;" : "&#10060;";
      const pointClass = r.points > 0 ? "positive" : r.points < 0 ? "negative" : "zero";
      const answerText = r.answered
        ? `Your answer: ${r.answered}`
        : r.reason === "timeout"
        ? "Time ran out"
        : "Skipped";
      return `
        <div class="result-item">
          <span class="result-icon">${icon}</span>
          <div class="result-country">
            <div class="country-name">${r.flag} ${r.country}</div>
            <div class="country-answer">${answerText}</div>
          </div>
          <span class="result-points ${pointClass}">${r.points > 0 ? "+" : ""}${r.points}</span>
        </div>
      `;
    })
    .join("");

  $("#results-list").innerHTML = listHTML;
}

// ── Persistence ──
function loadBestScore() {
  const best = localStorage.getItem("countryQuizBestScore") || 0;
  bestScoreEl.textContent = best;
}

function saveBestScore(score) {
  const best = parseInt(localStorage.getItem("countryQuizBestScore") || "0", 10);
  if (score > best) {
    localStorage.setItem("countryQuizBestScore", score);
    bestScoreEl.textContent = score;
    return true;
  }
  return false;
}

// ── Utilities ──
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Start ──
init();
