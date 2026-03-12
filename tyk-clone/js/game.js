const QUESTION_CATEGORY_CANVAS = {
    width: 104,
    height: 96,
    background: '#0000ff',
};

function questionLayer(name, options = {}) {
    return { name, dx: 0, dy: 0, ...options };
}

function questionSequence(names) {
    return names.map((name) => [questionLayer(name)]);
}

function questionOverlaySequence(baseLayers, overlays) {
    return overlays.map((overlay) => {
        const base = baseLayers.map((layer) => ({ ...layer }));
        const next = typeof overlay === 'string' ? questionLayer(overlay) : questionLayer(overlay.name, overlay);
        base.push(next);
        return base;
    });
}

function questionAccumulatedSequence(baseLayers, names) {
    const built = [];
    const layers = baseLayers.map((layer) => ({ ...layer }));

    names.forEach((name) => {
        layers.push(questionLayer(name));
        built.push(layers.map((layer) => ({ ...layer })));
    });

    return built;
}

const RAW_QUESTION_CATEGORY_ANIMATIONS = {
    1: {
        question: { frames: questionSequence(['history']), interval: 180, loop: false },
        correct: {
            frames: questionOverlaySequence(
                [questionLayer('history')],
                [
                    { name: 'star1m1', dx: 20, dy: 5 },
                    { name: 'star1m2', dx: 20, dy: 5 },
                    { name: 'star2m1', dx: 20, dy: 5 },
                    { name: 'star2m2', dx: 20, dy: 5 },
                    { name: 'star3m1', dx: 20, dy: 5 },
                    { name: 'star3m2', dx: 20, dy: 5 },
                ]
            ),
            interval: 120,
            loop: false,
        },
        wrong: {
            frames: questionAccumulatedSequence([], ['sord1', 'sord2', 'sord3', 'sord4', 'sord5', 'sord6', 'sord7']),
            interval: 110,
            loop: false,
        },
    },
    2: {
        question: { frames: questionSequence(['geography']), interval: 180, loop: false },
        correct: {
            frames: questionOverlaySequence(
                [questionLayer('geogra14')],
                ['eye1', 'eye2', 'eye3', 'eye4', 'eye5', 'eye6', 'eye7', 'eye8', 'eye9']
            ),
            interval: 120,
            loop: false,
        },
        wrong: {
            frames: questionSequence([
                'geogra1', 'geogra2', 'geogra3', 'geogra4', 'geogra5', 'geogra6', 'geogra7',
                'geogra8', 'geogra9', 'geogra10', 'geogra11', 'geogra12', 'geogra13',
                'geogra14', 'geogra15', 'geogra16', 'geogra17', 'geogra18',
            ]),
            interval: 110,
            loop: false,
        },
    },
    3: {
        question: { frames: questionSequence(['litrature']), interval: 180, loop: false },
        correct: {
            frames: questionAccumulatedSequence([questionLayer('litrature')], ['lit1', 'lit2', 'lit3', 'lit4', 'lit5', 'lit6']),
            interval: 120,
            loop: false,
        },
        wrong: {
            frames: questionAccumulatedSequence([questionLayer('litrature')], ['lit7', 'lit8', 'lit9', 'lit10']),
            interval: 145,
            loop: false,
        },
    },
    4: {
        question: { frames: questionSequence(['arts']), interval: 180, loop: false },
        correct: {
            frames: questionSequence(['art1', 'art2', 'art3', 'art2', 'art1', 'art4', 'art5', 'art4', 'art6', 'art7', 'art8', 'art9']),
            interval: 125,
            loop: false,
        },
        wrong: {
            frames: questionSequence(['art10', 'art11', 'art12', 'art13', 'art14', 'art15', 'art16', 'art17', 'art18']),
            interval: 125,
            loop: false,
        },
    },
    5: {
        question: { frames: questionSequence(['science']), interval: 180, loop: false },
        correct: { frames: questionSequence(['man1', 'man4', 'man5']), interval: 150, loop: false },
        wrong: { frames: questionSequence(['man1', 'man2', 'man3']), interval: 170, loop: false },
    },
    6: {
        question: { frames: questionSequence(['sports']), interval: 180, loop: false },
        correct: {
            frames: questionAccumulatedSequence([], ['cup1', 'cup2', 'cup3', 'cup4', 'cup5', 'cup6', 'cup11', 'cup12']),
            interval: 120,
            loop: false,
        },
        wrong: {
            frames: questionAccumulatedSequence([], ['cup7', 'cup8', 'cup9', 'cup10']),
            interval: 145,
            loop: false,
        },
    },
    7: {
        question: { frames: questionSequence(['character']), interval: 180, loop: false },
        correct: {
            frames: questionAccumulatedSequence([questionLayer('character')], ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7', 'ch8']),
            interval: 110,
            loop: false,
        },
        wrong: {
            frames: questionAccumulatedSequence([questionLayer('character')], ['ch9', 'ch10', 'ch11', 'ch12', 'ch13', 'ch14', 'ch15', 'ch16', 'ch17', 'ch18', 'ch19', 'ch20', 'ch21', 'ch22']),
            interval: 105,
            loop: false,
        },
    },
    8: {
        question: { frames: questionSequence(['religion']), interval: 180, loop: false },
        correct: { frames: questionSequence(['religion', 'rlg1', 'rlg2']), interval: 220, loop: false },
        wrong: { frames: questionSequence(['religion', 'rlg3', 'rlg4']), interval: 220, loop: false },
    },
    9: {
        question: { frames: questionSequence(['invents']), interval: 180, loop: false },
        correct: { frames: questionSequence(['inv7', 'inv8', 'inv9']), interval: 160, loop: false },
        wrong: { frames: questionSequence(['inv1', 'inv2', 'inv3', 'inv4', 'inv5', 'inv6']), interval: 130, loop: false },
    },
    10: {
        question: { frames: questionSequence(['gk']), interval: 180, loop: false },
        correct: {
            frames: questionSequence([
                'tlamp1', 'tlamp2', 'tlamp3', 'tlamp4', 'tlamp5', 'tlamp6', 'tlamp7', 'tlamp8',
                'tlamp9', 'tlamp10', 'tlamp11', 'tlamp12', 'tlamp13', 'tlamp14', 'tlamp15', 'tlamp16',
            ]),
            interval: 95,
            loop: false,
        },
        wrong: {
            frames: questionSequence([
                'flamp1', 'flamp2', 'flamp3', 'flamp4', 'flamp5', 'flamp6',
                'flamp7', 'flamp8', 'flamp9', 'flamp10', 'flamp11', 'flamp12',
            ]),
            interval: 95,
            loop: false,
        },
    },
};

const QUESTION_CATEGORY_ANIMATIONS = {
    1: RAW_QUESTION_CATEGORY_ANIMATIONS[1],
    2: RAW_QUESTION_CATEGORY_ANIMATIONS[2],
    3: RAW_QUESTION_CATEGORY_ANIMATIONS[3],
    4: RAW_QUESTION_CATEGORY_ANIMATIONS[6],
    5: RAW_QUESTION_CATEGORY_ANIMATIONS[4],
    6: RAW_QUESTION_CATEGORY_ANIMATIONS[7],
    7: RAW_QUESTION_CATEGORY_ANIMATIONS[5],
    8: RAW_QUESTION_CATEGORY_ANIMATIONS[10],
    9: RAW_QUESTION_CATEGORY_ANIMATIONS[8],
    10: RAW_QUESTION_CATEGORY_ANIMATIONS[9],
};

const QUESTION_CATEGORY_ASSET_NAMES = Object.fromEntries(
    Object.entries(QUESTION_CATEGORY_ANIMATIONS).map(([category, states]) => {
        const names = new Set();

        Object.values(states).forEach((animation) => {
            animation.frames.forEach((frame) => {
                frame.forEach((layer) => {
                    names.add(layer.name);
                });
            });
        });

        return [category, Array.from(names)];
    }),
);

const ALL_QUESTION_CATEGORY_ASSET_NAMES = Array.from(
    new Set(Object.values(QUESTION_CATEGORY_ASSET_NAMES).flat()),
);

const ENDING_SCENE = {
    width: 640,
    height: 480,
    monitor: { x: 208, y: 81, w: 232, h: 147 },
    notePositions: [
        { x: 88, y: 332, scale: 0.86 },
        { x: 130, y: 321, scale: 0.84 },
        { x: 174, y: 311, scale: 0.82 },
        { x: 220, y: 302, scale: 0.8 },
        { x: 268, y: 295, scale: 0.79 },
        { x: 320, y: 292, scale: 0.79 },
        { x: 375, y: 295, scale: 0.8 },
        { x: 432, y: 302, scale: 0.82 },
        { x: 490, y: 312, scale: 0.84 },
        { x: 548, y: 325, scale: 0.86 },
    ],
    noteSets: {
        player1: ['800', '801', '802', '806', '807', '811', '846', '847', '861', '862'],
        tie: ['819', '820', '821', '824', '825', '826', '853', '854', '869', '870'],
        player2: ['833', '834', '835', '838', '839', '842', '855', '856', '866', '867'],
        empty: ['803', '815', '816', '822', '823', '828', '829', '831', '832', '840'],
    },
};

const Game = {
    state: 'LOGO',

    settings: {
        categories: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        level: 1,
        timeMinutes: 30,
        soundOn: true,
        jokerCount: 2,
    },

    players: [
        { name: ArabicUtil.strings.player1, score: 0, jokers: 2, correct: 0, wrong: 0, categoryStats: {}, mazeState: 'M1_INI' },
        { name: ArabicUtil.strings.player2, score: 0, jokers: 2, correct: 0, wrong: 0, categoryStats: {}, mazeState: 'M1_INI' },
    ],
    currentPlayer: 0,
    mazeWinnerIndex: null,

    timeRemaining: 0,
    timerInterval: null,

    currentQuestion: null,
    currentDoor: null,
    currentDoorSourceState: null,
    questionAnswered: false,
    questionAnimationTimer: null,
    questionAnimationImages: {},
    questionAnimationState: null,
    questionAnimationWarmupStarted: false,
    endingSceneAssets: {
        background: null,
        notes: {},
    },
    pendingSoundTimeouts: [],
    doorPreviewTimeout: null,
    audioReadyPromise: null,
    tossAssignments: [0, 1],
    tossChoiceLocked: false,
    tossPlayerImages: {},
    tossHandImages: {
        closed: 'assets/ui/intrface_c_hand.png',
        open: 'assets/ui/intrface_o_hand.png',
    },

    screens: {},
    els: {},

    async init() {
        this._cacheDom();

        await Promise.allSettled([
            QuestionManager.init(),
            this._loadTossPlayerImages(),
            this._loadTossHandImages(),
            this._loadEndingSceneAssets(),
        ]);

        this._bindEvents();
        this._updateCategoryButtonIcons();
        this._warmQuestionAnimationCache();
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
            btnStart: document.getElementById('btn-start'),
            catBtns: document.querySelectorAll('.cat-btn'),
            levelBtns: document.querySelectorAll('[data-level]'),
            timeBtns: document.querySelectorAll('[data-time]'),
            soundBtns: document.querySelectorAll('[data-sound]'),
            jokerBtns: document.querySelectorAll('[data-joker]'),
            btnPlay: document.getElementById('btn-play'),
            tossResult: document.getElementById('toss-result'),
            btnToss: document.getElementById('btn-toss'),
            btnTossContinue: document.getElementById('btn-toss-continue'),
            tossChoiceBtns: [
                document.getElementById('toss-choice1'),
                document.getElementById('toss-choice2'),
            ],
            tossHandImgs: [
                document.getElementById('toss-hand1'),
                document.getElementById('toss-hand2'),
            ],
            tossPlayerCanvases: [
                document.getElementById('toss-player1'),
                document.getElementById('toss-player2'),
            ],
            mazeCanvas: document.getElementById('maze-canvas'),
            scoreP1: document.getElementById('score-p1'),
            scoreP2: document.getElementById('score-p2'),
            player1Meta: document.getElementById('player1-meta'),
            player2Meta: document.getElementById('player2-meta'),
            timerDisplay: document.getElementById('timer-display'),
            questionCategory: document.getElementById('question-category'),
            questionCatCanvas: document.getElementById('question-cat-canvas'),
            questionText: document.getElementById('question-text'),
            answerButtons: document.getElementById('answer-buttons'),
            questionFeedback: document.getElementById('question-feedback'),
            btnJoker: document.getElementById('btn-joker'),
            finalScoreP1: document.getElementById('final-score-p1'),
            finalScoreP2: document.getElementById('final-score-p2'),
            gameoverWinner: document.getElementById('gameover-winner'),
            endingCanvas: document.getElementById('ending-canvas'),
            btnReplay: document.getElementById('btn-replay'),
            btnShowDetails: document.getElementById('btn-show-details'),
            evalTbody: document.getElementById('eval-tbody'),
            evalImages: document.getElementById('eval-images'),
            btnEvalClose: document.getElementById('btn-eval-close'),
        };

        if (this.els.questionCatCanvas) {
            this.els.questionCatCanvas.width = QUESTION_CATEGORY_CANVAS.width;
            this.els.questionCatCanvas.height = QUESTION_CATEGORY_CANVAS.height;
        }
    },

    _bindEvents() {
        this.els.btnStart.addEventListener('click', async () => {
            await this._ensureAudioReady();
            AudioManager.play('click');
            this._enterSettings();
        });

        this.els.catBtns.forEach((btn) => {
            btn.addEventListener('pointerdown', () => {
                this._setCategoryButtonPressed(btn, true);
            });
            btn.addEventListener('pointerup', () => {
                this._setCategoryButtonPressed(btn, false);
            });
            btn.addEventListener('pointerleave', () => {
                this._setCategoryButtonPressed(btn, false);
            });
            btn.addEventListener('click', async () => {
                await this._ensureAudioReady();
                AudioManager.play('click');
                btn.classList.toggle('selected');
                this._updateCategoryButtonIcons();
            });
        });

        this._bindRadioGroup(this.els.levelBtns);
        this._bindRadioGroup(this.els.timeBtns);
        this._bindRadioGroup(this.els.soundBtns);
        this._bindRadioGroup(this.els.jokerBtns);

        this.els.btnPlay.addEventListener('click', async () => {
            await this._ensureAudioReady();
            AudioManager.play('click');
            this._readSettings();
            this._enterCoinToss();
        });

        this.els.tossChoiceBtns.forEach((btn, index) => {
            const choose = (event) => {
                if (!btn || btn.disabled) return;
                if (event) {
                    event.preventDefault?.();
                    event.stopPropagation?.();
                }
                this._chooseTossHand(index);
            };

            btn.addEventListener('pointerup', choose);
            btn.addEventListener('touchend', choose, { passive: false });
            btn.addEventListener('click', choose);
        });

        this.els.btnToss.addEventListener('click', async () => {
            await this._ensureAudioReady();
            this._chooseTossHand(0);
        });

        this.els.btnTossContinue.addEventListener('click', async () => {
            await this._ensureAudioReady();
            AudioManager.play('click');
            this._enterMaze();
        });

        this.els.btnJoker.addEventListener('click', async () => {
            await this._ensureAudioReady();
            this._useJoker();
        });

        this.els.btnReplay.addEventListener('click', async () => {
            await this._ensureAudioReady();
            AudioManager.play('click');
            this._enterSettings();
        });

        if (this.els.btnShowDetails) {
            this.els.btnShowDetails.addEventListener('click', async () => {
                await this._ensureAudioReady();
                AudioManager.play('click');
                this._enterEvaluation();
            });
        }

        this.els.btnEvalClose.addEventListener('click', async () => {
            await this._ensureAudioReady();
            AudioManager.play('click');
            this._enterSettings();
        });

        document.addEventListener('keydown', (e) => this._onKeyDown(e));
    },

    _bindRadioGroup(buttons) {
        buttons.forEach((btn) => {
            btn.addEventListener('click', async () => {
                await this._ensureAudioReady();
                AudioManager.play('click');
                buttons.forEach((button) => button.classList.remove('selected'));
                btn.classList.add('selected');
            });
        });
    },

    async _ensureAudioReady() {
        if (AudioManager.loaded) {
            await AudioManager.resume();
            return;
        }

        if (!this.audioReadyPromise) {
            this.audioReadyPromise = AudioManager.init()
                .then(() => AudioManager.resume())
                .finally(() => {
                    this.audioReadyPromise = null;
                });
        }

        await this.audioReadyPromise;
    },

    async _loadTossPlayerImages() {
        const blue = await MazeRenderer._loadMaskedSprite(
            'assets/sprites/chdoors_boya1m1.png',
            'assets/sprites/chdoors_boya1m2.png',
        ).catch(() => null);
        const red = await MazeRenderer._loadMaskedSprite(
            'assets/sprites/chdoors_boyb1m1.png',
            'assets/sprites/chdoors_boyb1m2.png',
        ).catch(() => null);

        this.tossPlayerImages = {
            0: blue,
            1: red,
        };
    },

    async _loadTossHandImages() {
        const closed = await this._loadColorKeyImage(
            'assets/ui/intrface_c_hand.png',
            [[0, 0, 255]],
        ).catch(() => null);
        const open = await this._loadColorKeyImage(
            'assets/ui/intrface_o_hand.png',
            [[0, 0, 255]],
        ).catch(() => null);

        this.tossHandImages = {
            closed: closed || 'assets/ui/intrface_c_hand.png',
            open: open || 'assets/ui/intrface_o_hand.png',
        };
    },

    async _loadEndingSceneAssets() {
        const background = await this._loadColorKeyBitmap(
            'assets/ui/evaluate_877.png',
            [[255, 0, 255]],
        ).catch(() => null);

        const noteIds = new Set(Object.values(ENDING_SCENE.noteSets).flat());
        const noteEntries = await Promise.all(
            Array.from(noteIds).map(async (id) => {
                const bitmap = await this._loadColorKeyBitmap(
                    `assets/ui/evaluate_${id}.png`,
                    [[255, 0, 255]],
                ).catch(() => null);
                return [id, bitmap];
            }),
        );

        this.endingSceneAssets = {
            background,
            notes: Object.fromEntries(noteEntries),
        };
    },

    _loadImageAsset(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`Failed to load ${src}`));
            img.src = src;
        });
    },

    async _loadColorKeyBitmap(src, keyColors = []) {
        const img = await this._loadImageAsset(src);
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) return img;

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0);

        if (keyColors.length > 0) {
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const { data } = imageData;
            for (let i = 0; i < data.length; i += 4) {
                for (const [r, g, b] of keyColors) {
                    if (data[i] === r && data[i + 1] === g && data[i + 2] === b) {
                        data[i + 3] = 0;
                        break;
                    }
                }
            }
            ctx.putImageData(imageData, 0, 0);
        }

        return canvas;
    },

    _loadColorKeyImage(src, keyColors = []) {
        return this._loadColorKeyBitmap(src, keyColors)
            .then((bitmap) => {
                if (bitmap && typeof bitmap.toDataURL === 'function') {
                    return bitmap.toDataURL('image/png');
                }
                return src;
            });
    },

    _updateCategoryButtonIcons() {
        this.els.catBtns.forEach((btn) => {
            this._setCategoryButtonPressed(btn, false);
        });
    },

    _setCategoryButtonPressed(btn, pressed) {
        const img = btn.querySelector('img');
        if (!img) return;

        const selected = btn.classList.contains('selected');
        const key = pressed
            ? (selected ? 'iconPs' : 'iconPu')
            : (selected ? 'iconS' : 'iconU');
        img.src = btn.dataset[key];
    },

    _showScreen(name) {
        Object.values(this.screens).forEach((screen) => {
            if (screen) screen.classList.remove('active');
        });
        if (this.screens[name]) {
            this.screens[name].classList.add('active');
        }
    },

    _showOverlay(name) {
        if (this.screens[name]) {
            this.screens[name].classList.add('active');
        }
    },

    _hideOverlay(name) {
        if (this.screens[name]) {
            this.screens[name].classList.remove('active');
        }
        if (name === 'question') {
            this._stopQuestionCategoryAnimation();
        }
    },

    _enterLogo() {
        this.state = 'LOGO';
        this._showScreen('logo');
        AudioManager.play('logo');

        this._logoTimeout = setTimeout(() => {
            if (this.state === 'LOGO') {
                this._enterSettings();
            }
        }, 3000);
    },

    _enterSettings() {
        if (this._logoTimeout) {
            clearTimeout(this._logoTimeout);
            this._logoTimeout = null;
        }
        if (this.state === 'LOGO') {
            AudioManager.stopAll();
        }
        this._fullCleanup();
        this.state = 'SETTINGS';
        this._showScreen('settings');
    },

    _readSettings() {
        this.settings.categories = [];
        this.els.catBtns.forEach((btn) => {
            if (btn.classList.contains('selected')) {
                this.settings.categories.push(parseInt(btn.dataset.cat, 10));
            }
        });

        if (this.settings.categories.length === 0) {
            this.settings.categories = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
            this.els.catBtns.forEach((btn) => btn.classList.add('selected'));
            this._updateCategoryButtonIcons();
        }

        const levelBtn = document.querySelector('[data-level].selected');
        this.settings.level = levelBtn ? parseInt(levelBtn.dataset.level, 10) : 1;

        const timeBtn = document.querySelector('[data-time].selected');
        this.settings.timeMinutes = timeBtn ? parseInt(timeBtn.dataset.time, 10) : 30;

        const soundBtn = document.querySelector('[data-sound].selected');
        this.settings.soundOn = soundBtn ? soundBtn.dataset.sound === 'on' : true;
        AudioManager.setEnabled(this.settings.soundOn);

        const jokerBtn = document.querySelector('[data-joker].selected');
        this.settings.jokerCount = jokerBtn ? parseInt(jokerBtn.dataset.joker, 10) : 2;
    },

    _enterCoinToss() {
        this.state = 'COIN_TOSS';
        this._showScreen('toss');
        this._resetPlayers();
        this.tossAssignments = Math.random() < 0.5 ? [0, 1] : [1, 0];
        this.tossChoiceLocked = false;
        this._resetTossHands();
        this.els.tossResult.textContent = 'اختر يداً لمعرفة من يبدأ';
        this.els.btnToss.style.display = 'none';
        this.els.btnTossContinue.style.display = 'none';
    },

    _resetTossHands() {
        this.els.tossChoiceBtns.forEach((btn, index) => {
            if (!btn) return;
            btn.disabled = false;
            btn.classList.remove('revealed');
            const hand = this.els.tossHandImgs[index];
            if (hand) {
                hand.src = this.tossHandImages.closed;
            }
            const canvas = this.els.tossPlayerCanvases[index];
            if (canvas) {
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                }
            }
        });
    },

    _drawTossPlayerReveal(handIndex, playerIndex) {
        const canvas = this.els.tossPlayerCanvases[handIndex];
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = false;

        const sprite = this.tossPlayerImages[playerIndex];
        if (sprite) {
            const height = Math.floor(canvas.height * 0.78);
            const width = Math.max(12, Math.round((sprite.width / sprite.height) * height));
            const x = Math.floor((canvas.width - width) / 2);
            const y = Math.floor((canvas.height - height) * 0.62);
            ctx.drawImage(sprite, x, y, width, height);
            return;
        }

        ctx.fillStyle = playerIndex === 0 ? '#60a5fa' : '#f87171';
        ctx.beginPath();
        ctx.arc(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) / 3, 0, Math.PI * 2);
        ctx.fill();
    },

    _chooseTossHand(handIndex) {
        if (this.state !== 'COIN_TOSS' || this.tossChoiceLocked) return;

        this.tossChoiceLocked = true;
        this.currentPlayer = this.tossAssignments[handIndex];
        this.els.tossResult.textContent = `${this.players[this.currentPlayer].name} يبدأ أولاً`;
        if (AudioManager.loaded) {
            AudioManager.play('to');
        } else {
            this._ensureAudioReady().then(() => AudioManager.play('to')).catch(() => {});
        }

        this.els.tossChoiceBtns.forEach((btn, index) => {
            if (!btn) return;
            btn.disabled = true;
            if (index === handIndex) {
                btn.classList.add('revealed');
                const hand = this.els.tossHandImgs[index];
                if (hand) {
                    hand.src = this.tossHandImages.open;
                }
                this._drawTossPlayerReveal(index, this.currentPlayer);
            }
        });

        this.els.btnTossContinue.style.display = '';
    },

    _resetPlayers() {
        this.mazeWinnerIndex = null;

        this.players[0] = {
            name: ArabicUtil.strings.player1,
            score: 0,
            jokers: this.settings.jokerCount,
            correct: 0,
            wrong: 0,
            categoryStats: {},
            mazeState: 'M1_INI',
        };

        this.players[1] = {
            name: ArabicUtil.strings.player2,
            score: 0,
            jokers: this.settings.jokerCount,
            correct: 0,
            wrong: 0,
            categoryStats: {},
            mazeState: 'M1_INI',
        };

        for (let catId = 1; catId <= 10; catId++) {
            this.players[0].categoryStats[catId] = { correct: 0, wrong: 0 };
            this.players[1].categoryStats[catId] = { correct: 0, wrong: 0 };
        }

        QuestionManager.reset();
    },

    async _enterMaze() {
        this.state = 'MAZE_PLAY';
        this._showScreen('maze');
        this._clearDoorPreview();

        await MazeRenderer.init(this.els.mazeCanvas);
        MazeRenderer.reset(this.players);
        MazeRenderer.syncPlayers(this.players, this.currentPlayer, true);
        MazeRenderer.onDoorClick = (payload) => this._handleMazeDoorClick(payload);

        this._updateHud();
        this._highlightCurrentPlayer();

        this.timeRemaining = this.settings.timeMinutes * 60;
        this._updateTimerDisplay();
        this._startTimer();
    },

    _handleMazeDoorClick({ door, status, fromStateName }) {
        if (this.state !== 'MAZE_PLAY') return;

        if (status !== 'closed') return;

        AudioManager.resume();
        this.state = 'DOOR_PREVIEW';

        const player = this.players[this.currentPlayer];
        const previewStateName = fromStateName || player.mazeState;
        if (player.mazeState !== previewStateName) {
            player.mazeState = previewStateName;
            MazeRenderer.syncPlayers(this.players, this.currentPlayer);
            this._updateHud();
        }

        MazeRenderer.previewPlayerDoorApproach(this.currentPlayer, door.id, previewStateName);
        AudioManager.play('knock');
        this._clearDoorPreview();
        this.doorPreviewTimeout = setTimeout(() => {
            this.doorPreviewTimeout = null;
            this._showQuestion(door, previewStateName);
        }, 1000);
    },

    _clearDoorPreview() {
        if (this.doorPreviewTimeout) {
            clearTimeout(this.doorPreviewTimeout);
            this.doorPreviewTimeout = null;
        }
    },

    _startTimer() {
        if (this.timerInterval) clearInterval(this.timerInterval);

        this.timerInterval = setInterval(() => {
            if (this.state !== 'MAZE_PLAY' && this.state !== 'DOOR_PREVIEW') return;

            this.timeRemaining -= 1;
            this._updateTimerDisplay();

            if (this.timeRemaining <= 0) {
                this._endGame('timer');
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

        const totalPoints = this.players[0].score + this.players[1].score;
        const totalPointsEl = document.getElementById('total-points');
        if (totalPointsEl) totalPointsEl.textContent = totalPoints;

        const p1Doors = MazeRenderer.getActiveDoorIdsForPlayer(0).length;
        const p2Doors = MazeRenderer.getActiveDoorIdsForPlayer(1).length;

        this.els.player1Meta.textContent = `بطاقات ${this.players[0].jokers} | أبواب ${p1Doors}`;
        this.els.player2Meta.textContent = `بطاقات ${this.players[1].jokers} | أبواب ${p2Doors}`;
        this._updateTimerDisplay();
    },

    _highlightCurrentPlayer() {
        const p1El = document.querySelector('.hud-player1');
        const p2El = document.querySelector('.hud-player2');
        if (!p1El || !p2El) return;

        p1El.style.opacity = this.currentPlayer === 0 ? '1' : '0.45';
        p2El.style.opacity = this.currentPlayer === 1 ? '1' : '0.45';
        p1El.style.transform = this.currentPlayer === 0 ? 'scale(1.04)' : 'scale(1)';
        p2El.style.transform = this.currentPlayer === 1 ? 'scale(1.04)' : 'scale(1)';
    },

    _onKeyDown(e) {
        if ((e.key === 'j' || e.key === 'J') && this.state === 'QUESTION') {
            e.preventDefault();
            this._useJoker();
        }
    },

    _selectQuestion() {
        const level = this.settings.level;
        const categories = this.settings.categories;
        const types = Math.random() < 0.5 ? ['mcl', 'tfl'] : ['tfl', 'mcl'];

        for (const type of types) {
            const question = QuestionManager.getQuestion(level, type, categories);
            if (question) return question;
        }

        for (const type of types) {
            const question = QuestionManager.getQuestion(level, type, null);
            if (question) return question;
        }

        return null;
    },

    async _showQuestion(door, fromStateName) {
        this._clearDoorPreview();
        this.currentDoor = door;
        this.currentDoorSourceState = fromStateName || this.players[this.currentPlayer].mazeState;
        this.questionAnswered = false;
        this._clearPendingSoundTimeouts();

        const question = this._selectQuestion();
        if (!question) {
            MazeRenderer.setDoorStatus(door.id, 'open');
            AudioManager.play('dopen');
            this._advancePlayerThroughDoor(door, this.currentDoorSourceState);
            this._clearQuestionContext();
            this._finishTurn();
            return;
        }

        this.currentQuestion = question;
        this.state = 'QUESTION_LOADING';
        await this._preloadQuestionCategory(question.category).catch(() => {});
        if (this.state !== 'QUESTION_LOADING') {
            return;
        }
        this.state = 'QUESTION';

        this.els.questionCategory.textContent =
            ArabicUtil.categoryNames[question.category] || ArabicUtil.strings.gameTitle;
        this.els.questionCatCanvas.style.display = '';
        this._playQuestionCategoryAnimation(question.category, 'question');
        this.els.questionText.textContent = question.question;
        this.els.questionFeedback.textContent = '';
        this.els.questionFeedback.className = 'question-feedback';

        this._buildAnswerButtons(question);

        const player = this.players[this.currentPlayer];
        this.els.btnJoker.style.display = player.jokers > 0 ? '' : 'none';

        this._showOverlay('question');
    },

    _buildAnswerButtons(question) {
        const container = this.els.answerButtons;
        container.innerHTML = '';

        const correctIndex = question.correct - 1;
        const answers = question.answers.map((text, index) => ({
            text,
            isCorrect: index === correctIndex,
        }));

        for (let i = answers.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [answers[i], answers[j]] = [answers[j], answers[i]];
        }

        answers.forEach((answer) => {
            const btn = document.createElement('button');
            btn.className = 'win-btn';
            btn.textContent = answer.text;
            btn.dataset.correct = answer.isCorrect ? '1' : '0';
            btn.addEventListener('click', () => this._onAnswerClick(btn));
            container.appendChild(btn);
        });
    },

    _disableAnswerButtons() {
        const buttons = this.els.answerButtons.querySelectorAll('.win-btn');
        buttons.forEach((btn) => {
            btn.disabled = true;
            if (btn.dataset.correct === '1') {
                btn.classList.add('correct');
            }
        });
    },

    _onAnswerClick(clickedBtn) {
        if (this.questionAnswered) return;
        this.questionAnswered = true;
        AudioManager.resume();

        const isCorrect = clickedBtn.dataset.correct === '1';
        const player = this.players[this.currentPlayer];
        const category = this.currentQuestion.category || 10;

        this._disableAnswerButtons();

        if (isCorrect) {
            this._playAnswerResultSounds(category, true);
            this._playQuestionCategoryAnimation(category, 'correct');
            this.els.questionFeedback.textContent = ArabicUtil.strings.correct;
            this.els.questionFeedback.className = 'question-feedback correct';

            player.score += 1;
            player.correct += 1;
            if (player.categoryStats[category]) {
                player.categoryStats[category].correct += 1;
            }

            MazeRenderer.setDoorStatus(this.currentDoor.id, 'open');
            this._advancePlayerThroughDoor(this.currentDoor, this.currentDoorSourceState);
        } else {
            clickedBtn.classList.add('wrong');
            this._playAnswerResultSounds(category, false);
            this._playQuestionCategoryAnimation(category, 'wrong');
            this.els.questionFeedback.textContent = ArabicUtil.strings.wrong;
            this.els.questionFeedback.className = 'question-feedback wrong';

            player.wrong += 1;
            if (player.categoryStats[category]) {
                player.categoryStats[category].wrong += 1;
            }
        }

        this._updateHud();

        setTimeout(() => {
            this._hideOverlay('question');
            this._clearQuestionContext();
            if (this.state !== 'GAME_OVER') {
                this._finishTurn();
            }
        }, 1450);
    },

    _advancePlayerThroughDoor(door, fromStateName = null) {
        const player = this.players[this.currentPlayer];
        const sourceStateName = fromStateName || player.mazeState;
        const nextStateName = MazeRenderer.getTransitionStateName(sourceStateName, door.id);
        if (!nextStateName) {
            MazeRenderer.syncPlayers(this.players, this.currentPlayer);
            this._updateHud();
            return false;
        }

        const sourceState = MazeRenderer.getState(sourceStateName);
        const nextState = MazeRenderer.getState(nextStateName);

        if (sourceState && nextState && sourceState.screen === 1 && nextState.screen === 2) {
            this.players.forEach((entry) => {
                entry.mazeState = nextStateName;
            });
        } else {
            player.mazeState = nextStateName;
        }

        MazeRenderer.syncPlayers(this.players, this.currentPlayer);
        this._updateHud();

        if (MazeRenderer.isWinningState(nextStateName)) {
            this.mazeWinnerIndex = this.currentPlayer;
            this._endGame('maze');
        }

        return true;
    },

    _useJoker() {
        if (this.questionAnswered) return;

        const player = this.players[this.currentPlayer];
        if (player.jokers <= 0) return;

        AudioManager.resume();
        player.jokers -= 1;
        this.questionAnswered = true;
        this._disableAnswerButtons();

        this._clearPendingSoundTimeouts();
        AudioManager.play('pass');
        this._queueSound('dopen', 180);
        this.els.questionFeedback.textContent = ArabicUtil.strings.joker;
        this.els.questionFeedback.className = 'question-feedback';

        MazeRenderer.setDoorStatus(this.currentDoor.id, 'open');
        this._advancePlayerThroughDoor(this.currentDoor, this.currentDoorSourceState);
        this._updateHud();

        setTimeout(() => {
            this._hideOverlay('question');
            this._clearQuestionContext();
            if (this.state !== 'GAME_OVER') {
                this._finishTurn();
            }
        }, 1200);
    },

    _setTurnMessage(message) {
        this.els.questionFeedback.textContent = message;
        this.els.questionFeedback.className = 'question-feedback';
    },

    _playQuestionCategoryAnimation(category, state) {
        const categoryAnimations = QUESTION_CATEGORY_ANIMATIONS[category] || QUESTION_CATEGORY_ANIMATIONS[10];
        const animation = categoryAnimations[state] || categoryAnimations.question || QUESTION_CATEGORY_ANIMATIONS[10].question;

        this._stopQuestionCategoryAnimation();
        this.questionAnimationState = {
            category,
            state,
            frames: animation.frames,
            frameIndex: 0,
            loop: animation.loop !== false,
            interval: animation.interval || 140,
        };

        this._renderQuestionCategoryFrame();

        if (animation.frames.length <= 1) return;

        this.questionAnimationTimer = setInterval(() => {
            const anim = this.questionAnimationState;
            if (!anim) return;

            if (anim.frameIndex >= anim.frames.length - 1) {
                if (!anim.loop) {
                    clearInterval(this.questionAnimationTimer);
                    this.questionAnimationTimer = null;
                    return;
                }
                anim.frameIndex = 0;
            } else {
                anim.frameIndex += 1;
            }

            this._renderQuestionCategoryFrame();
        }, this.questionAnimationState.interval);
    },

    _warmQuestionAnimationCache() {
        if (this.questionAnimationWarmupStarted) return;
        this.questionAnimationWarmupStarted = true;

        const warm = () => {
            ALL_QUESTION_CATEGORY_ASSET_NAMES.forEach((name) => {
                this._loadQuestionCategoryBitmap(name).catch(() => {});
            });
        };

        if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(warm, { timeout: 1200 });
        } else {
            setTimeout(warm, 0);
        }
    },

    _preloadQuestionCategory(category) {
        const names = QUESTION_CATEGORY_ASSET_NAMES[category] || QUESTION_CATEGORY_ASSET_NAMES[10] || [];
        if (names.length === 0) return Promise.resolve();

        return Promise.allSettled(
            names.map((name) => this._loadQuestionCategoryBitmap(name)),
        ).then(() => undefined);
    },

    _renderQuestionCategoryFrame() {
        const canvas = this.els.questionCatCanvas;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const anim = this.questionAnimationState;
        const frame = anim ? anim.frames[anim.frameIndex] : [];
        const drawables = [];

        frame.forEach((layer) => {
            const drawable = this._getQuestionCategoryBitmap(layer.name);
            if (!drawable) return;

            drawables.push({
                bitmap: drawable,
                dx: layer.dx || 0,
                dy: layer.dy || 0,
            });
        });

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = QUESTION_CATEGORY_CANVAS.background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if (drawables.length > 0) {
            const bounds = drawables.reduce((acc, item) => {
                acc.minX = Math.min(acc.minX, item.dx);
                acc.minY = Math.min(acc.minY, item.dy);
                acc.maxX = Math.max(acc.maxX, item.dx + item.bitmap.width);
                acc.maxY = Math.max(acc.maxY, item.dy + item.bitmap.height);
                return acc;
            }, { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });

            const drawWidth = bounds.maxX - bounds.minX;
            const drawHeight = bounds.maxY - bounds.minY;
            const baseX = Math.floor((canvas.width - drawWidth) / 2) - bounds.minX;
            const baseY = Math.floor((canvas.height - drawHeight) / 2) - bounds.minY;

            drawables.forEach((item) => {
                ctx.drawImage(item.bitmap, baseX + item.dx, baseY + item.dy);
            });
        }

        ctx.restore();
    },

    _getQuestionCategoryBitmap(name) {
        const entry = this.questionAnimationImages[name];
        if (entry && entry.bitmap) return entry.bitmap;

        this._loadQuestionCategoryBitmap(name)
            .then(() => this._renderQuestionCategoryFrame())
            .catch(() => {});

        return entry ? entry.bitmap : null;
    },

    _loadQuestionCategoryBitmap(name) {
        const existing = this.questionAnimationImages[name];
        if (existing && existing.bitmap) {
            return Promise.resolve(existing.bitmap);
        }
        if (existing && existing.promise) {
            return existing.promise;
        }

        const img = existing && existing.img ? existing.img : new Image();
        const entry = existing || { img, bitmap: null, promise: null };

        const loadPromise = new Promise((resolve, reject) => {
            const finalize = () => {
                try {
                    if (!entry.bitmap && img.naturalWidth > 0 && img.naturalHeight > 0) {
                        entry.bitmap = this._buildQuestionCategoryBitmap(name, img);
                    }
                    resolve(entry.bitmap);
                } catch (error) {
                    reject(error);
                }
            };

            if (img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
                finalize();
                return;
            }

            img.onload = finalize;
            img.onerror = () => reject(new Error(`Failed to load category asset ${name}`));
            if (!img.src) {
                img.src = `assets/categories/animate_${name}.png`;
            }
        }).finally(() => {
            const current = this.questionAnimationImages[name];
            if (current) {
                current.promise = null;
            }
        });

        entry.promise = loadPromise;
        this.questionAnimationImages[name] = entry;
        return loadPromise;
    },

    _buildQuestionCategoryBitmap(name, img) {
        const keyColors = this._getQuestionCategoryKeyColors(name);
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) return img;

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0);

        if (keyColors.length === 0) {
            return canvas;
        }

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const { data } = imageData;
        for (let i = 0; i < data.length; i += 4) {
            for (const [r, g, b] of keyColors) {
                if (data[i] === r && data[i + 1] === g && data[i + 2] === b) {
                    data[i + 3] = 0;
                    break;
                }
            }
        }
        ctx.putImageData(imageData, 0, 0);

        return canvas;
    },

    _getQuestionCategoryKeyColors(name) {
        if (/^star\d+m1$/.test(name)) return [[0, 0, 0]];
        if (/^star\d+m2$/.test(name)) return [[255, 255, 255]];
        if (/^eye\d+$/.test(name)) return [[0, 255, 255]];
        if (/^(sord|man)\d+$/.test(name)) return [[192, 192, 192]];
        if (/^(history|geography|geogra\d+|litrature|lit\d+|arts|art\d+|science|sports|cup\d+|character|ch\d+|religion|rlg\d+|invents|inv\d+|gk|tlamp\d+|flamp\d+)$/.test(name)) {
            return [[0, 0, 255]];
        }
        return [];
    },

    _stopQuestionCategoryAnimation() {
        if (this.questionAnimationTimer) {
            clearInterval(this.questionAnimationTimer);
            this.questionAnimationTimer = null;
        }
        this.questionAnimationState = null;
    },

    _playAnswerResultSounds(category, isCorrect) {
        this._clearPendingSoundTimeouts();

        const categorySound = `cat${category}_${isCorrect ? 'right' : 'wrong'}`;
        const fallbackSound = isCorrect ? 'pass' : 'mslam';
        AudioManager.play(AudioManager.buffers[categorySound] ? categorySound : fallbackSound);
    },

    _queueSound(name, delay = 0) {
        if (!name) return;

        if (delay <= 0) {
            AudioManager.play(name);
            return;
        }

        const timeoutId = setTimeout(() => {
            this.pendingSoundTimeouts = this.pendingSoundTimeouts.filter((id) => id !== timeoutId);
            AudioManager.play(name);
        }, delay);

        this.pendingSoundTimeouts.push(timeoutId);
    },

    _clearPendingSoundTimeouts() {
        this.pendingSoundTimeouts.forEach((timeoutId) => clearTimeout(timeoutId));
        this.pendingSoundTimeouts = [];
    },

    _clearQuestionContext() {
        this.currentQuestion = null;
        this.currentDoor = null;
        this.currentDoorSourceState = null;
        this.questionAnswered = false;
    },

    _finishTurn() {
        if (this.state === 'GAME_OVER') return;

        const otherPlayer = this.currentPlayer === 0 ? 1 : 0;
        const otherHasMoves = MazeRenderer.playerHasMoves(otherPlayer);
        const currentHasMoves = MazeRenderer.playerHasMoves(this.currentPlayer);

        if (!otherHasMoves && !currentHasMoves) {
            this._endGame('blocked');
            return;
        }

        if (otherHasMoves) {
            this.currentPlayer = otherPlayer;
        }

        this.state = 'MAZE_PLAY';
        MazeRenderer.syncPlayers(this.players, this.currentPlayer);
        this._updateHud();
        this._highlightCurrentPlayer();
    },

    _endGame(reason) {
        this.state = 'GAME_OVER';
        this._clearDoorPreview();
        this._stopTimer();
        MazeRenderer.stopLoop();
        this._hideOverlay('question');
        this._clearPendingSoundTimeouts();
        this._showScreen('gameover');
        this._renderEndingScene(reason);
        AudioManager.play('evm');
    },

    _getEndingResult(reason) {
        const p1 = this.players[0];
        const p2 = this.players[1];
        const s0 = p1.score;
        const s1 = p2.score;

        if (reason === 'maze' && this.mazeWinnerIndex != null) {
            return {
                winnerIndex: this.mazeWinnerIndex,
                title: 'انتهت اللعبة',
                message: `${this.players[this.mazeWinnerIndex].name} وصل إلى النهاية`,
                detail: 'حسمها بالوصول إلى النهاية',
            };
        }

        if (reason === 'blocked') {
            if (s0 === s1) {
                return {
                    winnerIndex: null,
                    title: 'انتهت اللعبة',
                    message: 'انسدت جميع المسارات',
                    detail: 'تعادل في النقاط',
                };
            }

            const winnerIndex = s0 > s1 ? 0 : 1;
            return {
                winnerIndex,
                title: 'انتهت اللعبة',
                message: 'انسدت جميع المسارات',
                detail: `${this.players[winnerIndex].name} فاز بالنقاط`,
            };
        }

        if (s0 === s1) {
            return {
                winnerIndex: null,
                title: 'انتهت اللعبة',
                message: 'تعادل',
                detail: 'تعادل في النقاط',
            };
        }

        const winnerIndex = s0 > s1 ? 0 : 1;
        return {
            winnerIndex,
            title: 'انتهت اللعبة',
            message: `${this.players[winnerIndex].name} هو الفائز`,
            detail: `النتيجة ${s0} - ${s1}`,
        };
    },

    _renderEndingScene(reason) {
        const canvas = this.els.endingCanvas;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = ENDING_SCENE.width;
        canvas.height = ENDING_SCENE.height;
        ctx.imageSmoothingEnabled = false;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#070d1a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const background = this.endingSceneAssets.background;
        if (background) {
            ctx.drawImage(background, 0, 0, ENDING_SCENE.width, ENDING_SCENE.height);
        }

        const result = this._getEndingResult(reason);
        const monitor = ENDING_SCENE.monitor;

        ctx.save();
        ctx.fillStyle = 'rgba(242, 239, 214, 0.97)';
        ctx.fillRect(monitor.x, monitor.y, monitor.w, monitor.h);
        ctx.strokeStyle = '#7b7a4c';
        ctx.lineWidth = 2;
        ctx.strokeRect(monitor.x, monitor.y, monitor.w, monitor.h);

        ctx.fillStyle = '#1f2937';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.font = 'bold 22px Tajawal, Tahoma, sans-serif';
        ctx.fillText(result.title, monitor.x + monitor.w / 2, monitor.y + 10);

        ctx.font = 'bold 19px Tajawal, Tahoma, sans-serif';
        ctx.fillStyle = result.winnerIndex === 0 ? '#2563eb' : result.winnerIndex === 1 ? '#dc2626' : '#374151';
        ctx.fillText(result.message, monitor.x + monitor.w / 2, monitor.y + 40);

        ctx.font = 'bold 14px Tajawal, Tahoma, sans-serif';
        ctx.fillStyle = '#4b5563';
        ctx.fillText(result.detail, monitor.x + monitor.w / 2, monitor.y + 68);

        this._drawEndingPlayerSummary(ctx, 0, monitor.x + 12, monitor.y + 84, 'left');
        this._drawEndingPlayerSummary(ctx, 1, monitor.x + monitor.w - 12, monitor.y + 84, 'right');
        ctx.restore();

        this._drawEndingNotes(ctx);
    },

    _drawEndingPlayerSummary(ctx, playerIndex, x, y, side) {
        const player = this.players[playerIndex];
        const sprite = this.tossPlayerImages[playerIndex];
        const spriteW = 22;
        const spriteH = 30;
        const spriteX = side === 'left' ? x : x - spriteW;
        const textX = side === 'left' ? x + spriteW + 10 : x - spriteW - 10;
        const align = side === 'left' ? 'left' : 'right';

        if (sprite) {
            ctx.drawImage(sprite, spriteX, y + 4, spriteW, spriteH);
        }

        ctx.textAlign = align;
        ctx.textBaseline = 'top';
        ctx.fillStyle = playerIndex === 0 ? '#1d4ed8' : '#b91c1c';
        ctx.font = 'bold 15px Tajawal, Tahoma, sans-serif';
        ctx.fillText(player.name, textX, y);

        ctx.fillStyle = '#111827';
        ctx.font = 'bold 28px Tajawal, Tahoma, sans-serif';
        ctx.fillText(ArabicUtil.toArabicDigits(player.score), textX, y + 18);

        ctx.fillStyle = '#4b5563';
        ctx.font = '12px Tajawal, Tahoma, sans-serif';
        const attempts = player.correct + player.wrong;
        ctx.fillText(
            `${ArabicUtil.toArabicDigits(player.correct)} / ${ArabicUtil.toArabicDigits(attempts)}`,
            textX,
            y + 52,
        );
    },

    _drawEndingNotes(ctx) {
        ENDING_SCENE.notePositions.forEach((position, index) => {
            const catId = index + 1;
            const p1 = this.players[0].categoryStats[catId] || { correct: 0, wrong: 0 };
            const p2 = this.players[1].categoryStats[catId] || { correct: 0, wrong: 0 };
            const p1Total = p1.correct + p1.wrong;
            const p2Total = p2.correct + p2.wrong;

            let setName = 'empty';
            if (p1Total === 0 && p2Total === 0) {
                setName = 'empty';
            } else if (p1.correct > p2.correct) {
                setName = 'player1';
            } else if (p2.correct > p1.correct) {
                setName = 'player2';
            } else {
                setName = 'tie';
            }

            const noteSet = ENDING_SCENE.noteSets[setName];
            const noteId = noteSet[index % noteSet.length];
            const bitmap = this.endingSceneAssets.notes[noteId];

            if (bitmap) {
                const width = Math.round(bitmap.width * position.scale);
                const height = Math.round(bitmap.height * position.scale);
                ctx.drawImage(bitmap, position.x - width / 2, position.y - height, width, height);
            }
        });
    },

    _enterEvaluation() {
        this.state = 'EVALUATION';
        this._showScreen('eval');
        this._buildEvalTable();
    },

    _buildEvalTable() {
        const tbody = this.els.evalTbody;
        tbody.innerHTML = '';

        for (let catId = 1; catId <= 10; catId++) {
            const catName = ArabicUtil.categoryNames[catId] || '';
            const p1Stats = this.players[0].categoryStats[catId] || { correct: 0, wrong: 0 };
            const p2Stats = this.players[1].categoryStats[catId] || { correct: 0, wrong: 0 };

            const row = document.createElement('tr');
            row.innerHTML =
                `<td>${catName}</td>` +
                `<td>${p1Stats.correct} / ${p1Stats.correct + p1Stats.wrong}</td>` +
                `<td>${p2Stats.correct} / ${p2Stats.correct + p2Stats.wrong}</td>`;
            tbody.appendChild(row);
        }

        const totalRow = document.createElement('tr');
        totalRow.innerHTML =
            `<td><b>المجموع</b></td>` +
            `<td><b>${this.players[0].correct} / ${this.players[0].correct + this.players[0].wrong}</b></td>` +
            `<td><b>${this.players[1].correct} / ${this.players[1].correct + this.players[1].wrong}</b></td>`;
        tbody.appendChild(totalRow);

        const imagesContainer = this.els.evalImages;
        imagesContainer.innerHTML = '';

        [0, 1].forEach((playerIndex) => {
            const total = this.players[playerIndex].correct + this.players[playerIndex].wrong;
            const ratio = total > 0 ? this.players[playerIndex].correct / total : 0;
            const img = document.createElement('img');
            const sprite = this.tossPlayerImages[playerIndex];
            img.src = sprite && typeof sprite.toDataURL === 'function'
                ? sprite.toDataURL('image/png')
                : '';
            img.alt = this.players[playerIndex].name;
            img.title = `${this.players[playerIndex].name}: ${Math.round(ratio * 100)}%`;
            img.className = 'eval-player-sprite';
            imagesContainer.appendChild(img);
        });
    },

    _fullCleanup() {
        this._clearDoorPreview();
        this._stopTimer();
        MazeRenderer.stopLoop();
        MazeRenderer.onDoorClick = null;
        this._clearPendingSoundTimeouts();
        this._clearQuestionContext();
        this._stopQuestionCategoryAnimation();
        this.mazeWinnerIndex = null;
    },
};

document.addEventListener('DOMContentLoaded', () => {
    Game.init();
});
