// roundRect polyfill for older browsers
if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
        if (typeof r === 'number') r = [r, r, r, r];
        const [tl, tr, br, bl] = r;
        this.moveTo(x + tl, y);
        this.lineTo(x + w - tr, y);
        this.quadraticCurveTo(x + w, y, x + w, y + tr);
        this.lineTo(x + w, y + h - br);
        this.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
        this.lineTo(x + bl, y + h);
        this.quadraticCurveTo(x, y + h, x, y + h - bl);
        this.lineTo(x, y + tl);
        this.quadraticCurveTo(x, y, x + tl, y);
        this.closePath();
    };
}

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
    doorClosedImg: null,
    doorOpenImg: null,

    // Rendering offsets to letterbox the maze and center it
    drawX: 0,
    drawY: 0,
    drawW: 640,
    drawH: 440,
    scale: 1,

    // Player state (normalized 0-1 within the maze image area)
    player: {
        x: 0.5,
        y: 0.88,
        dir: 'a',
        frame: 0,
        moving: false,
    },

    // Current player index (0 or 1) — set by game.js
    currentPlayerIndex: 0,

    // Doors — placed at meaningful positions on the maze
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
            this._loadDoorSprites(),
        ]);

        this._generateDoors();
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
        const imgAspect = this.ORIG_W / this.ORIG_H;
        const canvasAspect = this.width / this.height;

        if (canvasAspect > imgAspect) {
            this.drawH = this.height;
            this.drawW = this.height * imgAspect;
            this.drawX = (this.width - this.drawW) / 2;
            this.drawY = 0;
        } else {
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

    // Convert canvas pixels to normalized (0-1)
    _toNorm(cx, cy) {
        return {
            x: (cx - this.drawX) / this.drawW,
            y: (cy - this.drawY) / this.drawH,
        };
    },

    /* ------ Door Generation ------ */

    _generateDoors() {
        // Place doors at grid positions across the maze
        // The maze image has corridors — we place doors at intersections
        const cols = 5;
        const rows = 4;
        const xPad = 0.1;
        const yPad = 0.08;
        const xRange = 1 - 2 * xPad;
        const yRange = 0.75 - yPad; // Leave bottom for player start

        this.doors = [];
        let id = 1;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const nx = xPad + (c / (cols - 1)) * xRange;
                const ny = yPad + (r / (rows - 1)) * yRange;
                this.doors.push({
                    id: id++,
                    nx: nx,       // normalized x
                    ny: ny,       // normalized y
                    nw: 0.04,     // normalized width
                    nh: 0.1,      // normalized height
                    open: false,
                    cracked: false,
                    cracking: false,
                    crackFrame: 0,
                });
            }
        }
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

    async _loadDoorSprites() {
        try {
            this.doorClosedImg = await this._loadImage('assets/sprites/chdoors_cdoor1m1.png');
        } catch (e) { /* fallback to drawn doors */ }
        try {
            this.doorOpenImg = await this._loadImage('assets/sprites/chdoors_odoor1m1.png');
        } catch (e) { /* fallback */ }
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
        if (this._onResize) window.removeEventListener('resize', this._onResize);
    },

    render() {
        const ctx = this.ctx;
        if (!ctx) return;

        // Clear
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, this.width, this.height);

        // Maze background
        if (this.bgLoaded && this.bgImage) {
            ctx.drawImage(this.bgImage, this.drawX, this.drawY, this.drawW, this.drawH);
        }

        // Doors
        this._renderDoors(ctx);

        // Player
        this._renderPlayer(ctx);

        // Turn indicator on canvas
        this._renderTurnIndicator(ctx);
    },

    _renderDoors(ctx) {
        for (const door of this.doors) {
            const pos = this._toCanvas(door.nx, door.ny);
            const w = door.nw * this.drawW;
            const h = door.nh * this.drawH;

            if (door.open) {
                // Open door — green glow
                if (this.doorOpenImg) {
                    ctx.globalAlpha = 0.85;
                    ctx.drawImage(this.doorOpenImg, pos.x - w/2, pos.y - h/2, w, h);
                    ctx.globalAlpha = 1;
                } else {
                    ctx.fillStyle = 'rgba(34, 197, 94, 0.6)';
                    ctx.beginPath();
                    ctx.roundRect(pos.x - w/2, pos.y - h/2, w, h, 4);
                    ctx.fill();
                }
            } else if (door.cracked) {
                // Cracked door — red X
                ctx.fillStyle = 'rgba(239, 68, 68, 0.5)';
                ctx.beginPath();
                ctx.roundRect(pos.x - w/2, pos.y - h/2, w, h, 4);
                ctx.fill();
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(pos.x - w/3, pos.y - h/3);
                ctx.lineTo(pos.x + w/3, pos.y + h/3);
                ctx.moveTo(pos.x + w/3, pos.y - h/3);
                ctx.lineTo(pos.x - w/3, pos.y + h/3);
                ctx.stroke();
                ctx.lineWidth = 1;
            } else {
                // Closed door — visible and clickable
                if (this.doorClosedImg) {
                    ctx.drawImage(this.doorClosedImg, pos.x - w/2, pos.y - h/2, w, h);
                } else {
                    // Fallback: draw a door shape
                    ctx.fillStyle = '#92400e';
                    ctx.beginPath();
                    ctx.roundRect(pos.x - w/2, pos.y - h/2, w, h, 4);
                    ctx.fill();
                    ctx.strokeStyle = '#fbbf24';
                    ctx.lineWidth = 2;
                    ctx.stroke();
                    ctx.lineWidth = 1;
                    // Doorknob
                    ctx.fillStyle = '#fbbf24';
                    ctx.beginPath();
                    ctx.arc(pos.x + w/5, pos.y, 3 * this.scale, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }
    },

    _renderPlayer(ctx) {
        const p = this.player;
        const pos = this._toCanvas(p.x, p.y);
        const sprites = this.playerSprites[p.dir];

        const spriteH = Math.round(40 * this.scale);
        const spriteW = Math.round(24 * this.scale);

        if (sprites && sprites.length > 0) {
            const frame = sprites[p.frame % sprites.length];
            ctx.drawImage(frame, pos.x - spriteW / 2, pos.y - spriteH, spriteW, spriteH);
        } else {
            // Fallback character
            const color = this.currentPlayerIndex === 0 ? '#3b82f6' : '#ef4444';
            ctx.fillStyle = color;
            ctx.fillRect(pos.x - spriteW / 2, pos.y - spriteH, spriteW, spriteH);
            ctx.beginPath();
            ctx.arc(pos.x, pos.y - spriteH - 4 * this.scale, 6 * this.scale, 0, Math.PI * 2);
            ctx.fill();
        }

        // Player indicator ring (blue for P1, red for P2)
        const ringColor = this.currentPlayerIndex === 0 ? '#3b82f6' : '#ef4444';
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y + 2, spriteW / 2 + 3, 4 * this.scale, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1;
    },

    _renderTurnIndicator(ctx) {
        // Show current player name at top of canvas
        const label = this.currentPlayerIndex === 0 ? 'دور اللاعب الأول' : 'دور اللاعب الثاني';
        const color = this.currentPlayerIndex === 0 ? '#3b82f6' : '#ef4444';

        ctx.save();
        ctx.font = `bold ${Math.round(16 * this.scale)}px Tajawal, Tahoma, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';

        // Background pill
        const metrics = ctx.measureText(label);
        const px = this.width / 2;
        const py = 8;
        const pw = metrics.width + 24;
        const ph = 28 * this.scale;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.beginPath();
        ctx.roundRect(px - pw/2, py, pw, ph, ph/2);
        ctx.fill();

        // Text
        ctx.fillStyle = color;
        ctx.fillText(label, px, py + 5);
        ctx.restore();
    },

    /* ------ Player Movement ------ */

    movePlayer(dx, dy) {
        const p = this.player;
        const step = 0.006;

        if (dx > 0) p.dir = 'b';
        if (dx < 0) p.dir = 'a';

        const newX = p.x + dx * step;
        const newY = p.y + dy * step;

        // Bounds
        if (newX < 0.03 || newX > 0.97) return null;
        if (newY < 0.05 || newY > 0.95) return null;

        // Check collision with closed doors
        for (const door of this.doors) {
            if (door.open || door.cracked) continue;
            const dHalfW = door.nw / 2 + 0.015;
            const dHalfH = door.nh / 2 + 0.015;
            if (Math.abs(newX - door.nx) < dHalfW && Math.abs(newY - door.ny) < dHalfH) {
                // Collision — return the door for a question
                return door;
            }
        }

        p.x = newX;
        p.y = newY;
        p.moving = true;
        p.frame = (p.frame + 1) % 15;

        return null;
    },

    /* ------ Door Actions ------ */

    openDoor(door) {
        door.open = true;
    },

    showCrack(door) {
        door.cracked = true;
    },

    /* ------ Reset ------ */

    reset() {
        this._resizeCanvas();
        this.player.x = 0.5;
        this.player.y = 0.88;
        this.player.dir = 'a';
        this.player.frame = 0;
        this.player.moving = false;
        this.currentPlayerIndex = 0;
        this._generateDoors();
    },
};
