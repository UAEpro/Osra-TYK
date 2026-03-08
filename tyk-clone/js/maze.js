const MazeRenderer = {
    canvas: null,
    ctx: null,
    width: 640,
    height: 440,

    // Original maze image dimensions (626x347)
    ORIG_W: 626,
    ORIG_H: 347,

    // Loaded images
    bgImage: null,
    playerSprites: { a: [], b: [] },

    // Rendering offsets to letterbox the maze and center it
    drawX: 0,
    drawY: 0,
    drawW: 640,
    drawH: 440,
    scale: 1,

    // Player state
    player: {
        x: 0.7,   // normalized 0-1 position within the maze
        y: 0.85,
        dir: 'a',
        frame: 0,
        moving: false,
    },

    // Step counter — triggers question every N steps
    stepCount: 0,
    stepsPerQuestion: 12,
    nextDoorId: 1,

    // Door tracking (virtual — just for scoring)
    doors: [],

    // Animation
    animFrameId: null,
    spritesLoaded: false,
    bgLoaded: false,

    async init(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.ctx.imageSmoothingEnabled = false;

        this._resizeCanvas();
        this._onResize = () => this._resizeCanvas();
        window.addEventListener('resize', this._onResize);

        await Promise.allSettled([
            this._loadBackground(),
            this._loadPlayerSprites(),
        ]);

        this._startLoop();
    },

    _resizeCanvas() {
        const hudHeight = 56;
        this.width = window.innerWidth;
        this.height = window.innerHeight - hudHeight;
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        if (this.ctx) this.ctx.imageSmoothingEnabled = false;
        this._calcDrawRect();
    },

    _calcDrawRect() {
        // Fit maze image to canvas preserving aspect ratio
        const imgAspect = this.ORIG_W / this.ORIG_H;
        const canvasAspect = this.width / this.height;

        if (canvasAspect > imgAspect) {
            // Canvas is wider — fit to height
            this.drawH = this.height;
            this.drawW = this.height * imgAspect;
            this.drawX = (this.width - this.drawW) / 2;
            this.drawY = 0;
        } else {
            // Canvas is taller — fit to width
            this.drawW = this.width;
            this.drawH = this.width / imgAspect;
            this.drawX = 0;
            this.drawY = (this.height - this.drawH) / 2;
        }
        this.scale = this.drawW / this.ORIG_W;
    },

    // Convert normalized (0-1) position to canvas pixels
    _toCanvas(nx, ny) {
        return {
            x: this.drawX + nx * this.drawW,
            y: this.drawY + ny * this.drawH,
        };
    },

    /* ------ Asset Loading ------ */

    async _loadBackground() {
        try {
            this.bgImage = await this._loadImage('assets/maze/maze_maze11.png');
            this.bgLoaded = true;
        } catch (e) {
            console.warn('MazeRenderer: Could not load maze background.', e);
        }
    },

    async _loadPlayerSprites() {
        const prefix = 'boy';
        const totalFrames = 15;

        try {
            const aPromises = [];
            const bPromises = [];
            for (let i = 1; i <= totalFrames; i++) {
                aPromises.push(this._loadImage(`assets/sprites/chdoors_${prefix}a${i}m1.png`));
                bPromises.push(this._loadImage(`assets/sprites/chdoors_${prefix}b${i}m1.png`));
            }
            const aResults = await Promise.allSettled(aPromises);
            const bResults = await Promise.allSettled(bPromises);
            this.playerSprites.a = aResults.map(r => r.status === 'fulfilled' ? r.value : null).filter(Boolean);
            this.playerSprites.b = bResults.map(r => r.status === 'fulfilled' ? r.value : null).filter(Boolean);
            this.spritesLoaded = this.playerSprites.a.length > 0;
        } catch (e) {
            console.warn('MazeRenderer: Player sprites failed to load.', e);
        }
    },

    _loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`Failed to load: ${src}`));
            img.src = src;
        });
    },

    /* ------ Render Loop ------ */

    _startLoop() {
        if (this.animFrameId != null) return;
        const loop = () => {
            this.render();
            this.animFrameId = requestAnimationFrame(loop);
        };
        this.animFrameId = requestAnimationFrame(loop);
    },

    stopLoop() {
        if (this.animFrameId != null) {
            cancelAnimationFrame(this.animFrameId);
            this.animFrameId = null;
        }
        window.removeEventListener('resize', this._onResize);
    },

    render() {
        const ctx = this.ctx;
        if (!ctx) return;

        // Clear entire canvas
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, this.width, this.height);

        // Draw maze background (letterboxed)
        if (this.bgLoaded && this.bgImage) {
            ctx.drawImage(this.bgImage, this.drawX, this.drawY, this.drawW, this.drawH);
        }

        // Draw player
        this._renderPlayer(ctx);
    },

    _renderPlayer(ctx) {
        const p = this.player;
        const pos = this._toCanvas(p.x, p.y);
        const sprites = this.playerSprites[p.dir];

        // Scale sprite size to maze
        const spriteH = Math.round(40 * this.scale);
        const spriteW = Math.round(24 * this.scale);

        if (sprites && sprites.length > 0) {
            const frame = sprites[p.frame % sprites.length];
            ctx.drawImage(
                frame,
                pos.x - spriteW / 2,
                pos.y - spriteH,
                spriteW,
                spriteH
            );
        } else {
            // Fallback: colored rectangle
            ctx.fillStyle = '#3b82f6';
            ctx.fillRect(pos.x - spriteW / 2, pos.y - spriteH, spriteW, spriteH);
            // Head
            ctx.beginPath();
            ctx.arc(pos.x, pos.y - spriteH - 4, 6 * this.scale, 0, Math.PI * 2);
            ctx.fill();
        }
    },

    /* ------ Player Movement ------ */

    /**
     * Move the player. Returns a virtual door object when enough steps have been taken.
     */
    movePlayer(dx, dy) {
        const p = this.player;
        const step = 0.008; // normalized step size

        if (dx > 0) p.dir = 'b';
        if (dx < 0) p.dir = 'a';

        const newX = p.x + dx * step;
        const newY = p.y + dy * step;

        // Keep player within maze bounds (with some padding)
        if (newX < 0.02 || newX > 0.98) return null;
        if (newY < 0.05 || newY > 0.98) return null;

        p.x = newX;
        p.y = newY;
        p.moving = true;
        p.frame = (p.frame + 1) % 15;

        // Count steps and trigger question
        this.stepCount++;
        if (this.stepCount >= this.stepsPerQuestion) {
            this.stepCount = 0;
            const door = { id: this.nextDoorId, x: 0, y: 0, w: 0, h: 0, open: false, cracked: false };
            this.doors.push(door);
            this.nextDoorId++;
            return door;
        }

        return null;
    },

    /* ------ Door Actions (no-op visually, just state) ------ */

    openDoor(door) {
        door.open = true;
    },

    showCrack(door) {
        door.cracked = true;
    },

    /* ------ Reset ------ */

    reset() {
        this._resizeCanvas();
        this.player.x = 0.7;
        this.player.y = 0.85;
        this.player.dir = 'a';
        this.player.frame = 0;
        this.player.moving = false;
        this.stepCount = 0;
        this.nextDoorId = 1;
        this.doors = [];
    },
};
