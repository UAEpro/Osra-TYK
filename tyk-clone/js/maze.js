// roundRect polyfill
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
    doorClosedImgs: [],
    doorOpenImgs: [],

    drawX: 0, drawY: 0, drawW: 640, drawH: 440, scale: 1,

    currentPlayerIndex: 0,
    doors: [],
    _doorAnims: [],

    // Track which doors are available (unlocked by answering adjacent door)
    activeDoorIds: new Set(),

    animFrameId: null,
    bgLoaded: false,

    async init(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.ctx.imageSmoothingEnabled = false;

        this._resizeCanvas();
        this._onResize = () => this._resizeCanvas();
        window.addEventListener('resize', this._onResize);

        this._onClick = (e) => this._handleClick(e);
        this.canvas.addEventListener('click', this._onClick);

        await Promise.allSettled([
            this._loadBackground(),
            this._loadDoorSprites(),
        ]);

        this._buildMaze();
        this._startLoop();
    },

    _resizeCanvas() {
        const hudHeight = 64;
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

    onDoorClick: null,

    _handleClick(e) {
        if (!this.onDoorClick) return;
        const rect = this.canvas.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;

        for (const door of this.doors) {
            if (door.open || door.cracked) continue;
            if (!this.activeDoorIds.has(door.id)) continue; // Only active doors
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

    /* ------ Maze Building (corridor-based like original) ------ */

    _buildMaze() {
        // Build corridors from bottom to top, matching original game structure
        // 5 horizontal corridors, doors along each, branching paths
        this.doors = [];
        let id = 1;

        // Corridor layout: rows from bottom (y=0.9) to top (y=0.08)
        const corridors = [
            { y: 0.88, doors: [0.3, 0.5, 0.7] },                    // Row 1 (bottom - start)
            { y: 0.70, doors: [0.15, 0.35, 0.55, 0.75, 0.9] },     // Row 2
            { y: 0.52, doors: [0.2, 0.4, 0.6, 0.8] },              // Row 3
            { y: 0.34, doors: [0.15, 0.35, 0.55, 0.75, 0.9] },     // Row 4
            { y: 0.16, doors: [0.25, 0.5, 0.75] },                  // Row 5 (top - finish)
        ];

        for (let r = 0; r < corridors.length; r++) {
            const corr = corridors[r];
            for (let c = 0; c < corr.doors.length; c++) {
                const door = {
                    id: id,
                    row: r,
                    col: c,
                    nx: corr.doors[c],
                    ny: corr.y,
                    nw: 0.06,
                    nh: 0.13,
                    open: false,
                    cracked: false,
                    // Next doors unlocked when this one opens
                    unlocksRow: r + 1,
                };
                this.doors.push(door);
                id++;
            }
        }

        // Activate first row of doors
        this.activeDoorIds = new Set();
        this.doors.filter(d => d.row === 0).forEach(d => this.activeDoorIds.add(d.id));
    },

    /* ------ Asset Loading ------ */

    async _loadBackground() {
        try {
            this.bgImage = await this._loadImage('assets/maze/maze_maze11.png');
            this.bgLoaded = true;
        } catch (e) {}
    },

    async _loadDoorSprites() {
        for (let i = 1; i <= 5; i++) {
            try { this.doorClosedImgs.push(await this._loadImage(`assets/sprites/chdoors_cdoor${i}m1.png`)); }
            catch (e) { this.doorClosedImgs.push(null); }
            try { this.doorOpenImgs.push(await this._loadImage(`assets/sprites/chdoors_odoor${i}m1.png`)); }
            catch (e) { this.doorOpenImgs.push(null); }
        }
    },

    _loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`Failed: ${src}`));
            img.src = src;
        });
    },

    /* ------ Render ------ */

    _startLoop() {
        if (this.animFrameId != null) return;
        const loop = () => { this.render(); this.animFrameId = requestAnimationFrame(loop); };
        this.animFrameId = requestAnimationFrame(loop);
    },

    stopLoop() {
        if (this.animFrameId != null) { cancelAnimationFrame(this.animFrameId); this.animFrameId = null; }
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
            const isActive = this.activeDoorIds.has(door.id);

            if (door.open) {
                const img = this.doorOpenImgs[(door.id - 1) % this.doorOpenImgs.length];
                if (img) {
                    ctx.globalAlpha = 0.9;
                    ctx.drawImage(img, pos.x - w/2, pos.y - h/2, w, h);
                    ctx.globalAlpha = 1;
                } else {
                    ctx.fillStyle = 'rgba(34, 197, 94, 0.5)';
                    ctx.beginPath(); ctx.roundRect(pos.x - w/2, pos.y - h/2, w, h, 4); ctx.fill();
                    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.moveTo(pos.x - w/5, pos.y);
                    ctx.lineTo(pos.x, pos.y + h/6);
                    ctx.lineTo(pos.x + w/4, pos.y - h/6);
                    ctx.stroke(); ctx.lineWidth = 1;
                }
            } else if (door.cracked) {
                ctx.fillStyle = 'rgba(239, 68, 68, 0.5)';
                ctx.beginPath(); ctx.roundRect(pos.x - w/2, pos.y - h/2, w, h, 4); ctx.fill();
                ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(pos.x - w/3, pos.y - h/3);
                ctx.lineTo(pos.x + w/3, pos.y + h/3);
                ctx.moveTo(pos.x + w/3, pos.y - h/3);
                ctx.lineTo(pos.x - w/3, pos.y + h/3);
                ctx.stroke(); ctx.lineWidth = 1;
            } else {
                // Closed door
                const img = this.doorClosedImgs[(door.id - 1) % this.doorClosedImgs.length];
                if (img) {
                    ctx.globalAlpha = isActive ? 1 : 0.35;
                    ctx.drawImage(img, pos.x - w/2, pos.y - h/2, w, h);
                    ctx.globalAlpha = 1;
                } else {
                    ctx.fillStyle = isActive ? '#92400e' : '#4a3520';
                    ctx.beginPath(); ctx.roundRect(pos.x - w/2, pos.y - h/2, w, h, 4); ctx.fill();
                    ctx.strokeStyle = isActive ? '#fbbf24' : '#666';
                    ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
                    ctx.fillStyle = isActive ? '#fbbf24' : '#888';
                    ctx.beginPath();
                    ctx.arc(pos.x + w/5, pos.y, 3 * this.scale, 0, Math.PI * 2);
                    ctx.fill();
                }

                // Glow on active doors
                if (isActive) {
                    ctx.strokeStyle = `rgba(251, 191, 36, ${0.4 + 0.3 * Math.sin(Date.now() / 400)})`;
                    ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.roundRect(pos.x - w/2 - 3, pos.y - h/2 - 3, w + 6, h + 6, 6); ctx.stroke();
                    ctx.lineWidth = 1;
                }
            }
        }
    },

    _renderAnims(ctx) {
        const now = Date.now();
        this._doorAnims = this._doorAnims.filter(a => {
            const elapsed = now - a.startTime;
            if (elapsed > 1000) return false;
            const pos = this._toCanvas(a.door.nx, a.door.ny);
            const w = a.door.nw * this.drawW;
            const progress = Math.min(elapsed / 1000, 1);
            if (a.type === 'open') {
                ctx.strokeStyle = `rgba(34, 197, 94, ${1 - progress})`;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, (w/2 + 30) * progress, 0, Math.PI * 2);
                ctx.stroke(); ctx.lineWidth = 1;
            } else {
                const shake = Math.sin(elapsed / 25) * (6 * (1 - progress));
                ctx.fillStyle = `rgba(239, 68, 68, ${0.5 * (1 - progress)})`;
                const h = a.door.nh * this.drawH;
                ctx.fillRect(pos.x - w/2 + shake, pos.y - h/2, w, h);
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
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        const metrics = ctx.measureText(label);
        const px = this.width / 2, py = 8;
        const pw = metrics.width + 24, ph = fontSize + 12;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.beginPath(); ctx.roundRect(px - pw/2, py, pw, ph, ph/2); ctx.fill();
        ctx.fillStyle = color;
        ctx.fillText(label, px, py + 6);
        ctx.restore();
    },

    /* ------ Door Actions ------ */

    openDoor(door) {
        door.open = true;
        this._doorAnims.push({ door, type: 'open', startTime: Date.now() });
        // Unlock next row doors
        if (door.unlocksRow != null) {
            this.doors.filter(d => d.row === door.unlocksRow).forEach(d => {
                this.activeDoorIds.add(d.id);
            });
        }
    },

    showCrack(door) {
        door.cracked = true;
        this._doorAnims.push({ door, type: 'crack', startTime: Date.now() });
        // Still unlock next row (wrong answer cracks the door but player can continue)
        if (door.unlocksRow != null) {
            this.doors.filter(d => d.row === door.unlocksRow).forEach(d => {
                this.activeDoorIds.add(d.id);
            });
        }
    },

    movePlayer() { return null; },

    /* ------ Reset ------ */

    reset() {
        this._resizeCanvas();
        this.currentPlayerIndex = 0;
        this._doorAnims = [];
        this._buildMaze();
    },
};
