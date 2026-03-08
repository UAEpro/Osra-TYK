/**
 * Game Controller — Main state machine for TYK Clone
 * (اختبر معلوماتك — Test Your Knowledge)
 *
 * State flow: LOGO -> SETTINGS -> COIN_TOSS -> MAZE_PLAY <-> QUESTION -> GAME_OVER -> EVALUATION
 */
const Game = {
    // ---- State Machine ----
    state: 'LOGO', // LOGO | SETTINGS | COIN_TOSS | MAZE_PLAY | QUESTION | GAME_OVER | EVALUATION

    // ---- Settings (defaults) ----
    settings: {
        categories: [1, 2, 3, 4, 5, 6, 7, 8, 9],
        level: 1,
        timeMinutes: 30,
        soundOn: true,
        jokerCount: 2,
    },

    // ---- Players ----
    players: [
        { name: ArabicUtil.strings.player1, score: 0, jokers: 2, correct: 0, wrong: 0, categoryStats: {} },
        { name: ArabicUtil.strings.player2, score: 0, jokers: 2, correct: 0, wrong: 0, categoryStats: {} },
    ],
    currentPlayer: 0, // 0 or 1

    // ---- Timer ----
    timeRemaining: 0, // seconds
    timerInterval: null,

    // ---- Question state ----
    currentQuestion: null,
    currentDoor: null,
    questionAnswered: false,

    // ---- Key tracking ----
    keysDown: {},

    // ---- Movement ----
    moveInterval: null,

    // ---- DOM refs (cached) ----
    screens: {},
    els: {},

    // ================================================================
    //  INITIALIZATION
    // ================================================================

    async init() {
        // Cache DOM elements
        this._cacheDom();

        // Init subsystems in parallel
        await Promise.allSettled([
            AudioManager.init(),
            QuestionManager.init(),
        ]);

        // Bind all UI events
        this._bindEvents();

        // Start on the logo screen
        this._enterLogo();
    },

    _cacheDom() {
        this.screens = {
            logo: document.getElementById('screen-logo'),
            settings: document.getElementById('screen-settings'),
            toss: document.getElementById('screen-toss'),
            maze: document.getElementById('screen-maze'),
            question: document.getElementById('screen-question'),
            gameover: document.getElementById('screen-gameover'),
            eval: document.getElementById('screen-eval'),
        };

        this.els = {
            // Logo
            btnStart: document.getElementById('btn-start'),
            logoImg: document.getElementById('logo-img'),

            // Settings
            catBtns: document.querySelectorAll('.cat-btn'),
            levelBtns: document.querySelectorAll('[data-level]'),
            timeBtns: document.querySelectorAll('[data-time]'),
            soundBtns: document.querySelectorAll('[data-sound]'),
            jokerBtns: document.querySelectorAll('[data-joker]'),
            btnPlay: document.getElementById('btn-play'),

            // Coin Toss
            tossResult: document.getElementById('toss-result'),
            tossHand1: document.getElementById('toss-hand1'),
            tossHand2: document.getElementById('toss-hand2'),
            btnToss: document.getElementById('btn-toss'),
            btnTossContinue: document.getElementById('btn-toss-continue'),

            // Maze HUD
            mazeCanvas: document.getElementById('maze-canvas'),
            scoreP1: document.getElementById('score-p1'),
            scoreP2: document.getElementById('score-p2'),
            timerDisplay: document.getElementById('timer-display'),

            // Question
            questionCategory: document.getElementById('question-category'),
            questionText: document.getElementById('question-text'),
            answerButtons: document.getElementById('answer-buttons'),
            questionFeedback: document.getElementById('question-feedback'),
            btnJoker: document.getElementById('btn-joker'),

            // Game Over
            finalScoreP1: document.getElementById('final-score-p1'),
            finalScoreP2: document.getElementById('final-score-p2'),
            gameoverWinner: document.getElementById('gameover-winner'),
            btnReplay: document.getElementById('btn-replay'),

            // Evaluation
            evalTbody: document.getElementById('eval-tbody'),
            evalImages: document.getElementById('eval-images'),
            btnEvalClose: document.getElementById('btn-eval-close'),
        };
    },

    // ================================================================
    //  EVENT BINDING
    // ================================================================

    _bindEvents() {
        // --- Logo ---
        this.els.btnStart.addEventListener('click', () => {
            AudioManager.resume();
            AudioManager.play('click');
            this._enterSettings();
        });

        // --- Settings: Category toggles ---
        this.els.catBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                AudioManager.play('click');
                btn.classList.toggle('selected');
            });
        });

        // --- Settings: Radio-style option groups ---
        this._bindRadioGroup(this.els.levelBtns);
        this._bindRadioGroup(this.els.timeBtns);
        this._bindRadioGroup(this.els.soundBtns);
        this._bindRadioGroup(this.els.jokerBtns);

        // --- Settings: Start game ---
        this.els.btnPlay.addEventListener('click', () => {
            AudioManager.play('click');
            this._readSettings();
            this._enterCoinToss();
        });

        // --- Coin Toss ---
        this.els.btnToss.addEventListener('click', () => {
            this._flipCoin();
        });
        this.els.btnTossContinue.addEventListener('click', () => {
            AudioManager.play('click');
            this._enterMaze();
        });

        // --- Question: Joker button ---
        this.els.btnJoker.addEventListener('click', () => {
            this._useJoker();
        });

        // --- Game Over: Replay ---
        this.els.btnReplay.addEventListener('click', () => {
            AudioManager.play('click');
            this._enterEvaluation();
        });

        // --- Evaluation: Close ---
        this.els.btnEvalClose.addEventListener('click', () => {
            AudioManager.play('click');
            this._enterSettings();
        });

        // --- Keyboard ---
        document.addEventListener('keydown', (e) => this._onKeyDown(e));
        document.addEventListener('keyup', (e) => this._onKeyUp(e));
    },

    /**
     * Make a set of buttons act like radio buttons (only one selected).
     */
    _bindRadioGroup(buttons) {
        buttons.forEach((btn) => {
            btn.addEventListener('click', () => {
                AudioManager.play('click');
                buttons.forEach((b) => b.classList.remove('selected'));
                btn.classList.add('selected');
            });
        });
    },

    // ================================================================
    //  SCREEN TRANSITIONS
    // ================================================================

    _showScreen(name) {
        Object.values(this.screens).forEach((s) => {
            if (s) s.classList.remove('active');
        });
        if (this.screens[name]) {
            this.screens[name].classList.add('active');
        }
    },

    /**
     * Show a screen as an overlay (adds active without removing others).
     */
    _showOverlay(name) {
        if (this.screens[name]) {
            this.screens[name].classList.add('active');
        }
    },

    _hideOverlay(name) {
        if (this.screens[name]) {
            this.screens[name].classList.remove('active');
        }
    },

    // ================================================================
    //  LOGO SCREEN
    // ================================================================

    _enterLogo() {
        this.state = 'LOGO';
        this._showScreen('logo');
        AudioManager.play('logo');

        // Auto-advance after 3 seconds
        this._logoTimeout = setTimeout(() => {
            if (this.state === 'LOGO') {
                this._enterSettings();
            }
        }, 3000);
    },

    // ================================================================
    //  SETTINGS SCREEN
    // ================================================================

    _enterSettings() {
        if (this._logoTimeout) {
            clearTimeout(this._logoTimeout);
            this._logoTimeout = null;
        }
        this._fullCleanup();
        this.state = 'SETTINGS';
        this._showScreen('settings');
    },

    /**
     * Read current settings from the DOM.
     */
    _readSettings() {
        // Categories
        this.settings.categories = [];
        this.els.catBtns.forEach((btn) => {
            if (btn.classList.contains('selected')) {
                this.settings.categories.push(parseInt(btn.dataset.cat, 10));
            }
        });
        // If nothing selected, default to all
        if (this.settings.categories.length === 0) {
            this.settings.categories = [1, 2, 3, 4, 5, 6, 7, 8, 9];
            this.els.catBtns.forEach((btn) => btn.classList.add('selected'));
        }

        // Level
        const levelBtn = document.querySelector('[data-level].selected');
        this.settings.level = levelBtn ? parseInt(levelBtn.dataset.level, 10) : 1;

        // Time
        const timeBtn = document.querySelector('[data-time].selected');
        this.settings.timeMinutes = timeBtn ? parseInt(timeBtn.dataset.time, 10) : 30;

        // Sound
        const soundBtn = document.querySelector('[data-sound].selected');
        const soundOn = soundBtn ? soundBtn.dataset.sound === 'on' : true;
        this.settings.soundOn = soundOn;
        AudioManager.setEnabled(soundOn);

        // Joker
        const jokerBtn = document.querySelector('[data-joker].selected');
        this.settings.jokerCount = jokerBtn ? parseInt(jokerBtn.dataset.joker, 10) : 2;
    },

    // ================================================================
    //  COIN TOSS SCREEN
    // ================================================================

    _enterCoinToss() {
        this.state = 'COIN_TOSS';
        this._showScreen('toss');

        // Reset players for new game
        this._resetPlayers();

        // Clear previous result
        this.els.tossResult.textContent = 'اضغط لقلب العملة';

        // Show flip button, hide continue button
        this.els.btnToss.style.display = '';
        this.els.btnTossContinue.style.display = 'none';
    },

    _flipCoin() {
        // Randomly select who goes first
        this.currentPlayer = Math.random() < 0.5 ? 0 : 1;

        const winner = this.players[this.currentPlayer].name;
        this.els.tossResult.textContent = winner + ' يبدأ أولاً';
        AudioManager.play('click');

        // Hide flip button, show continue button
        this.els.btnToss.style.display = 'none';
        this.els.btnTossContinue.style.display = '';
    },

    _resetPlayers() {
        this.players[0] = {
            name: ArabicUtil.strings.player1,
            score: 0,
            jokers: this.settings.jokerCount,
            correct: 0,
            wrong: 0,
            categoryStats: {},
        };
        this.players[1] = {
            name: ArabicUtil.strings.player2,
            score: 0,
            jokers: this.settings.jokerCount,
            correct: 0,
            wrong: 0,
            categoryStats: {},
        };
        // Init category stats for each category
        for (let i = 1; i <= 9; i++) {
            this.players[0].categoryStats[i] = { correct: 0, wrong: 0 };
            this.players[1].categoryStats[i] = { correct: 0, wrong: 0 };
        }

        QuestionManager.reset();
    },

    // ================================================================
    //  MAZE PLAY SCREEN
    // ================================================================

    async _enterMaze() {
        this.state = 'MAZE_PLAY';
        this._showScreen('maze');

        // Initialize the maze renderer (loads assets + starts render loop)
        await MazeRenderer.init(this.els.mazeCanvas);
        // Reset doors and player position for a fresh game
        MazeRenderer.reset();

        // Reset HUD
        this._updateHud();

        // Start the game timer
        this.timeRemaining = this.settings.timeMinutes * 60;
        this._updateTimerDisplay();
        this._startTimer();

        // Start the movement loop
        this._startMovementLoop();

        // Highlight current player in HUD
        this._highlightCurrentPlayer();
    },

    _startTimer() {
        if (this.timerInterval) clearInterval(this.timerInterval);
        this.timerInterval = setInterval(() => {
            if (this.state !== 'MAZE_PLAY') return;
            this.timeRemaining--;
            this._updateTimerDisplay();
            if (this.timeRemaining <= 0) {
                this._endGame();
            }
        }, 1000);
    },

    _stopTimer() {
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
    },

    _updateTimerDisplay() {
        this.els.timerDisplay.textContent = ArabicUtil.formatTime(Math.max(0, this.timeRemaining));
    },

    _updateHud() {
        this.els.scoreP1.textContent = this.players[0].score;
        this.els.scoreP2.textContent = this.players[1].score;
        this._updateTimerDisplay();
    },

    _highlightCurrentPlayer() {
        const p1El = document.querySelector('.hud-player1');
        const p2El = document.querySelector('.hud-player2');
        if (p1El && p2El) {
            p1El.style.opacity = this.currentPlayer === 0 ? '1' : '0.4';
            p2El.style.opacity = this.currentPlayer === 1 ? '1' : '0.4';
            p1El.style.transform = this.currentPlayer === 0 ? 'scale(1.05)' : 'scale(1)';
            p2El.style.transform = this.currentPlayer === 1 ? 'scale(1.05)' : 'scale(1)';
        }
        // Tell maze renderer which player is active (for color coding)
        MazeRenderer.currentPlayerIndex = this.currentPlayer;
    },

    // ================================================================
    //  MOVEMENT (Keyboard)
    // ================================================================

    _onKeyDown(e) {
        this.keysDown[e.key] = true;

        // Prevent arrow keys from scrolling the page while playing
        if (this.state === 'MAZE_PLAY' || this.state === 'QUESTION') {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
                e.preventDefault();
            }
        }

        // Joker shortcut
        if ((e.key === 'j' || e.key === 'J') && this.state === 'QUESTION') {
            e.preventDefault();
            this._useJoker();
        }

        // Also process movement immediately on keydown (handles single key presses)
        if (this.state === 'MAZE_PLAY') {
            this._processMovement();
        }
    },

    _onKeyUp(e) {
        delete this.keysDown[e.key];
    },

    _startMovementLoop() {
        if (this.moveInterval) clearInterval(this.moveInterval);
        this.moveInterval = setInterval(() => {
            if (this.state !== 'MAZE_PLAY') return;
            this._processMovement();
        }, 50); // ~20 FPS for movement
    },

    _stopMovementLoop() {
        if (this.moveInterval) {
            clearInterval(this.moveInterval);
            this.moveInterval = null;
        }
    },

    _processMovement() {
        let dx = 0;
        let dy = 0;

        // Standard screen coordinates: left = negative x, right = positive x
        if (this.keysDown['ArrowLeft'] || this.keysDown['a'] || this.keysDown['A']) dx -= 1;
        if (this.keysDown['ArrowRight'] || this.keysDown['d'] || this.keysDown['D']) dx += 1;
        if (this.keysDown['ArrowUp'] || this.keysDown['w'] || this.keysDown['W']) dy -= 1;
        if (this.keysDown['ArrowDown'] || this.keysDown['s'] || this.keysDown['S']) dy += 1;

        if (dx === 0 && dy === 0) return;

        const door = MazeRenderer.movePlayer(dx, dy);
        if (door) {
            // Player hit a closed door -> show a question
            AudioManager.play('knock');
            this._showQuestion(door);
        }
    },

    // ================================================================
    //  QUESTION SCREEN
    // ================================================================

    _showQuestion(door) {
        this.state = 'QUESTION';
        this.currentDoor = door;
        this.questionAnswered = false;

        // Decide question type: alternate between mcl and tfl, or randomize
        const type = Math.random() < 0.5 ? 'mcl' : 'tfl';
        const level = this.settings.level;
        // Questions may not have category field — pass null to skip category filtering
        const cats = null;

        // Try to get a question of the chosen type; fall back to the other type
        let question = QuestionManager.getQuestion(level, type, cats);
        if (!question) {
            const altType = type === 'mcl' ? 'tfl' : 'mcl';
            question = QuestionManager.getQuestion(level, altType, cats);
        }
        if (!question) {
            // No questions available at all — try without category filter
            question = QuestionManager.getQuestion(level, type, null);
            if (!question) {
                question = QuestionManager.getQuestion(level, type === 'mcl' ? 'tfl' : 'mcl', null);
            }
        }

        if (!question) {
            // Absolutely no questions left — just open the door and return
            MazeRenderer.openDoor(door);
            AudioManager.play('dopen');
            this.state = 'MAZE_PLAY';
            return;
        }

        this.currentQuestion = question;

        // Set category name in title bar
        const catName = question.category
            ? (ArabicUtil.categoryNames[question.category] || ArabicUtil.strings.gameTitle)
            : ArabicUtil.strings.gameTitle;
        this.els.questionCategory.textContent = catName;

        // Set question text
        this.els.questionText.textContent = question.question;

        // Clear feedback
        this.els.questionFeedback.textContent = '';
        this.els.questionFeedback.className = 'question-feedback';

        // Build answer buttons (shuffled)
        this._buildAnswerButtons(question);

        // Update joker button visibility
        const player = this.players[this.currentPlayer];
        this.els.btnJoker.style.display = player.jokers > 0 ? '' : 'none';

        // Show the question overlay (keep maze visible behind)
        this._showOverlay('question');
    },

    _buildAnswerButtons(question) {
        const container = this.els.answerButtons;
        container.innerHTML = '';

        // The correct answer is at index (question.correct - 1) since correct is 1-indexed
        const correctIndex = question.correct - 1;
        const answers = question.answers.slice(); // Copy the answers array

        // Create answer objects with original index tracking
        const answerObjs = answers.map((text, i) => ({
            text,
            isCorrect: i === correctIndex,
        }));

        // Shuffle the answers (Fisher-Yates)
        for (let i = answerObjs.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [answerObjs[i], answerObjs[j]] = [answerObjs[j], answerObjs[i]];
        }

        // Create buttons
        answerObjs.forEach((ans) => {
            const btn = document.createElement('button');
            btn.className = 'win-btn';
            btn.textContent = ans.text;
            btn.dataset.correct = ans.isCorrect ? '1' : '0';
            btn.addEventListener('click', () => this._onAnswerClick(btn, answerObjs));
            container.appendChild(btn);
        });
    },

    _onAnswerClick(clickedBtn, answerObjs) {
        if (this.questionAnswered) return;
        this.questionAnswered = true;

        const isCorrect = clickedBtn.dataset.correct === '1';
        const player = this.players[this.currentPlayer];
        const category = this.currentQuestion.category || 0;

        // Highlight all buttons appropriately
        const allBtns = this.els.answerButtons.querySelectorAll('.win-btn');
        allBtns.forEach((btn) => {
            btn.disabled = true;
            if (btn.dataset.correct === '1') {
                btn.classList.add('correct');
            }
        });

        if (isCorrect) {
            // Correct answer
            AudioManager.play('pass');
            this.els.questionFeedback.textContent = ArabicUtil.strings.correct;
            this.els.questionFeedback.className = 'question-feedback correct';

            player.score++;
            player.correct++;
            if (category && player.categoryStats[category]) {
                player.categoryStats[category].correct++;
            }

            // Open the door
            MazeRenderer.openDoor(this.currentDoor);
            AudioManager.play('dopen');
        } else {
            // Wrong answer
            clickedBtn.classList.add('wrong');
            AudioManager.play('mslam');
            this.els.questionFeedback.textContent = ArabicUtil.strings.wrong;
            this.els.questionFeedback.className = 'question-feedback wrong';

            player.wrong++;
            if (category && player.categoryStats[category]) {
                player.categoryStats[category].wrong++;
            }

            // Show crack on the door
            MazeRenderer.showCrack(this.currentDoor);
            AudioManager.play('crack');
        }

        // Update HUD
        this._updateHud();

        // After a delay, switch player and return to maze
        setTimeout(() => {
            this._hideOverlay('question');
            this._switchPlayer();
            this.state = 'MAZE_PLAY';
            this._highlightCurrentPlayer();
        }, 1500);
    },

    _useJoker() {
        if (this.questionAnswered) return;
        const player = this.players[this.currentPlayer];
        if (player.jokers <= 0) return;

        player.jokers--;
        this.questionAnswered = true;

        AudioManager.play('click');
        this.els.questionFeedback.textContent = ArabicUtil.strings.joker;
        this.els.questionFeedback.className = 'question-feedback';

        // Disable all answer buttons
        const allBtns = this.els.answerButtons.querySelectorAll('.win-btn');
        allBtns.forEach((btn) => {
            btn.disabled = true;
            if (btn.dataset.correct === '1') {
                btn.classList.add('correct');
            }
        });

        // Open the door (joker counts as getting through)
        MazeRenderer.openDoor(this.currentDoor);
        AudioManager.play('dopen');

        // Update joker button
        this.els.btnJoker.style.display = player.jokers > 0 ? '' : 'none';

        // After a delay, switch player and return to maze
        setTimeout(() => {
            this._hideOverlay('question');
            this._switchPlayer();
            this.state = 'MAZE_PLAY';
            this._highlightCurrentPlayer();
        }, 1500);
    },

    _switchPlayer() {
        this.currentPlayer = this.currentPlayer === 0 ? 1 : 0;
    },

    // ================================================================
    //  GAME OVER
    // ================================================================

    _endGame() {
        this.state = 'GAME_OVER';
        this._stopTimer();
        this._stopMovementLoop();
        MazeRenderer.stopLoop();

        // Hide question overlay if showing
        this._hideOverlay('question');

        // Show game over screen
        this._showScreen('gameover');

        // Populate final scores
        this.els.finalScoreP1.textContent = this.players[0].score;
        this.els.finalScoreP2.textContent = this.players[1].score;

        // Determine winner
        const s0 = this.players[0].score;
        const s1 = this.players[1].score;
        let winnerText;
        if (s0 > s1) {
            winnerText = this.players[0].name + ' هو الفائز!';
        } else if (s1 > s0) {
            winnerText = this.players[1].name + ' هو الفائز!';
        } else {
            winnerText = 'تعادل!';
        }
        this.els.gameoverWinner.textContent = winnerText;

        AudioManager.play('evm');
    },

    // ================================================================
    //  EVALUATION SCREEN
    // ================================================================

    _enterEvaluation() {
        this.state = 'EVALUATION';
        this._showScreen('eval');
        this._buildEvalTable();
    },

    _buildEvalTable() {
        const tbody = this.els.evalTbody;
        tbody.innerHTML = '';

        // For each category, show correct/wrong for both players
        for (let catId = 1; catId <= 9; catId++) {
            const catName = ArabicUtil.categoryNames[catId] || '';
            const p1Stats = this.players[0].categoryStats[catId] || { correct: 0, wrong: 0 };
            const p2Stats = this.players[1].categoryStats[catId] || { correct: 0, wrong: 0 };

            const row = document.createElement('tr');
            row.innerHTML =
                '<td>' + catName + '</td>' +
                '<td>' + p1Stats.correct + ' / ' + (p1Stats.correct + p1Stats.wrong) + '</td>' +
                '<td>' + p2Stats.correct + ' / ' + (p2Stats.correct + p2Stats.wrong) + '</td>';
            tbody.appendChild(row);
        }

        // Total row
        const totalRow = document.createElement('tr');
        totalRow.innerHTML =
            '<td><b>المجموع</b></td>' +
            '<td><b>' + this.players[0].correct + ' / ' + (this.players[0].correct + this.players[0].wrong) + '</b></td>' +
            '<td><b>' + this.players[1].correct + ' / ' + (this.players[1].correct + this.players[1].wrong) + '</b></td>';
        tbody.appendChild(totalRow);

        // Evaluation images (performance-based faces)
        const imagesContainer = this.els.evalImages;
        imagesContainer.innerHTML = '';

        // Show a face for each player based on their performance
        [0, 1].forEach((pi) => {
            const total = this.players[pi].correct + this.players[pi].wrong;
            const ratio = total > 0 ? this.players[pi].correct / total : 0;
            // Pick an evaluation face: 200-229 range
            // Higher ratio = higher numbered face (happier)
            const faceIndex = Math.min(229, 200 + Math.floor(ratio * 29));
            const img = document.createElement('img');
            img.src = 'assets/ui/intrface_' + faceIndex + '.png';
            img.alt = this.players[pi].name;
            img.title = this.players[pi].name + ': ' + Math.round(ratio * 100) + '%';
            imagesContainer.appendChild(img);
        });
    },

    // ================================================================
    //  CLEANUP / FULL RESET
    // ================================================================

    _fullCleanup() {
        this._stopTimer();
        this._stopMovementLoop();
        MazeRenderer.stopLoop();
        this.keysDown = {};
        this.currentQuestion = null;
        this.currentDoor = null;
        this.questionAnswered = false;
    },
};

// ================================================================
//  BOOTSTRAP
// ================================================================
document.addEventListener('DOMContentLoaded', () => {
    Game.init();
});
