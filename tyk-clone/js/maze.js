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

    ORIG_W: 626,
    ORIG_H: 347,

    bgImage: null,
    doorClosedImg: null,
    doorOpenImg: null,

    drawX: 0, drawY: 0, drawW: 640, drawH: 440, scale: 1,

    // Current player index (0 or 1) — set by game.js
    currentPlayerIndex: 0,

    // Doors
    doors: [],

    // Door animations
    _doorAnims: [], // { door, type:'open'|'crack', frame, startTime }

    // Animation
    animFrameId: null,
    bgLoaded: false,

    async init(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.ctx.imageSmoothingEnabled = false;

        this._resizeCanvas();
        this._onResize = () => this._resizeCanvas();
        window.addEventListener('resize', this._onResize);

        // Click handler for doors
        this._onClick = (e) => this._handleClick(e);
        this.canvas.addEventListener('click', this._onClick);

        await Promise.allSettled([
            this._loadBackground(),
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

    _toCanvas(nx, ny) {
        return { x: this.drawX + nx * this.drawW, y: this.drawY + ny * this.drawH };
    },

    /* ------ Click handling ------ */

    // onDoorClick callback — set by game.js
    onDoorClick: null,

    _handleClick(e) {
        if (!this.onDoorClick) return;
        const rect = this.canvas.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;

        // Check if click is on a closed door
        for (const door of this.doors) {
            if (door.open || door.cracked) continue;
            const pos = this._toCanvas(door.nx, door.ny);
            const w = door.nw * this.drawW;
            const h = door.nh * this.drawH;
            if (cx >= pos.x - w/2 && cx <= pos.x + w/2 &&
                cy >= pos.y - h/2 && cy <= pos.y + h/2) {
                this.onDoorClick(door);
                return;
            }
        }
    },

    /* ------ Door Generation ------ */

    _generateDoors() {
        const cols = 5;
        const rows = 4;
        const xPad = 0.1;
        const yPad = 0.08;
        const xRange = 1 - 2 * xPad;
        const yRange = 0.82 - yPad;

        this.doors = [];
        let id = 1;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const nx = xPad + (c / (cols - 1)) * xRange;
                const ny = yPad + (r / (rows - 1)) * yRange;
                this.doors.push({
                    id: id++,
                    nx, ny,
                    nw: 0.065,
                    nh: 0.16,
                    open: false,
                    cracked: false,
                });
            }
        }
    },

    /* ------ Asset Loading ------ */

    async _loadBackground() {
        try {
            this.bgImage = await this._loadImage('assets/maze/maze_maze11.png');
            this.bgLoaded = true;
        } catch (e) { console.warn('MazeRenderer: bg failed', e); }
    },

    async _loadDoorSprites() {
        try { this.doorClosedImg = await this._loadImage('assets/sprites/chdoors_cdoor1m1.png'); } catch (e) {}
        try { this.doorOpenImg = await this._loadImage('assets/sprites/chdoors_odoor1m1.png'); } catch (e) {}
    },

    _loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`Failed: ${src}`));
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
        if (this._onClick) this.canvas.removeEventListener('click', this._onClick);
    },

    render() {
        const ctx = this.ctx;
        if (!ctx) return;

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, this.width, this.height);

        if (this.bgLoaded && this.bgImage) {
            ctx.drawImage(this.bgImage, this.drawX, this.drawY, this.drawW, this.drawH);
        }

        this._renderDoors(ctx);
        this._renderAnims(ctx);
        this._renderTurnIndicator(ctx);
    },

    _renderDoors(ctx) {
        for (const door of this.doors) {
            const pos = this._toCanvas(door.nx, door.ny);
            const w = door.nw * this.drawW;
            const h = door.nh * this.drawH;

            if (door.open) {
                if (this.doorOpenImg) {
                    ctx.globalAlpha = 0.9;
                    ctx.drawImage(this.doorOpenImg, pos.x - w/2, pos.y - h/2, w, h);
                    ctx.globalAlpha = 1;
                } else {
                    ctx.fillStyle = 'rgba(34, 197, 94, 0.5)';
                    ctx.beginPath();
                    ctx.roundRect(pos.x - w/2, pos.y - h/2, w, h, 4);
                    ctx.fill();
                    // Checkmark
                    ctx.strokeStyle = '#fff';
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.moveTo(pos.x - w/5, pos.y);
                    ctx.lineTo(pos.x, pos.y + h/6);
                    ctx.lineTo(pos.x + w/4, pos.y - h/6);
                    ctx.stroke();
                    ctx.lineWidth = 1;
                }
            } else if (door.cracked) {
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
                // Closed door — interactive
                if (this.doorClosedImg) {
                    ctx.drawImage(this.doorClosedImg, pos.x - w/2, pos.y - h/2, w, h);
                } else {
                    ctx.fillStyle = '#92400e';
                    ctx.beginPath();
                    ctx.roundRect(pos.x - w/2, pos.y - h/2, w, h, 4);
                    ctx.fill();
                    ctx.strokeStyle = '#fbbf24';
                    ctx.lineWidth = 2;
                    ctx.stroke();
                    ctx.lineWidth = 1;
                    ctx.fillStyle = '#fbbf24';
                    ctx.beginPath();
                    ctx.arc(pos.x + w/5, pos.y, 3 * this.scale, 0, Math.PI * 2);
                    ctx.fill();
                }
                // Hover glow cursor hint
                this.canvas.style.cursor = 'pointer';
            }
        }
    },

    _renderAnims(ctx) {
        const now = Date.now();
        this._doorAnims = this._doorAnims.filter(a => {
            const elapsed = now - a.startTime;
            if (elapsed > 1200) return false; // Animation done

            const pos = this._toCanvas(a.door.nx, a.door.ny);
            const w = a.door.nw * this.drawW;
            const h = a.door.nh * this.drawH;
            const progress = Math.min(elapsed / 1200, 1);

            if (a.type === 'open') {
                // Green expanding ring
                ctx.strokeStyle = `rgba(34, 197, 94, ${1 - progress})`;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, (w/2 + 20) * progress, 0, Math.PI * 2);
                ctx.stroke();
                ctx.lineWidth = 1;
            } else {
                // Red shake / crack effect
                const shake = Math.sin(elapsed / 30) * (5 * (1 - progress));
                ctx.fillStyle = `rgba(239, 68, 68, ${0.6 * (1 - progress)})`;
                ctx.beginPath();
                ctx.roundRect(pos.x - w/2 + shake, pos.y - h/2, w, h, 4);
                ctx.fill();
            }
            return true;
        });
    },

    _renderTurnIndicator(ctx) {
        const label = this.currentPlayerIndex === 0 ? 'دور اللاعب الأول' : 'دور اللاعب الثاني';
        const color = this.currentPlayerIndex === 0 ? '#3b82f6' : '#ef4444';

        ctx.save();
        const fontSize = Math.max(14, Math.round(16 * this.scale));
        ctx.font = `bold ${fontSize}px Tajawal, Tahoma, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';

        const metrics = ctx.measureText(label);
        const px = this.width / 2;
        const py = 8;
        const pw = metrics.width + 24;
        const ph = fontSize + 12;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.beginPath();
        ctx.roundRect(px - pw/2, py, pw, ph, ph/2);
        ctx.fill();

        ctx.fillStyle = color;
        ctx.fillText(label, px, py + 6);
        ctx.restore();
    },

    /* ------ Door Actions ------ */

    openDoor(door) {
        door.open = true;
        this._doorAnims.push({ door, type: 'open', startTime: Date.now() });
    },

    showCrack(door) {
        door.cracked = true;
        this._doorAnims.push({ door, type: 'crack', startTime: Date.now() });
    },

    // Unused but kept for API compat
    movePlayer() { return null; },

    /* ------ Reset ------ */

    reset() {
        this._resizeCanvas();
        this.currentPlayerIndex = 0;
        this._doorAnims = [];
        this._generateDoors();
    },
};
