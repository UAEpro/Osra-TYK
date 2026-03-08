const MazeRenderer = {
    canvas: null,
    ctx: null,
    width: 640,
    height: 440,   // 480 - 40px HUD bar

    // Loaded images
    bgImage: null,
    playerSprites: { a: [], b: [] },   // Walking frames for direction A and B
    doorSprites: { open: [], closed: [] },
    crackSprites: [],

    // Maze layout (loaded from JSON)
    doors: [],          // Array of door objects: { id, x, y, w, h, category, open, cracked }

    // Player state
    player: {
        x: 320,
        y: 220,
        dir: 'a',       // 'a' = right-to-left, 'b' = left-to-right
        frame: 0,
        moving: false,
        speed: 4,
        character: 1,   // 1 = boy (default), 2 = boy2
    },

    // Animation
    animFrameId: null,
    frameCounter: 0,
    spritesLoaded: false,
    bgLoaded: false,
    layoutLoaded: false,

    /**
     * Initialize the maze renderer with a canvas element.
     * @param {HTMLCanvasElement} canvas
     */
    async init(canvas) {
        this.canvas = canvas;
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        this.ctx = canvas.getContext('2d');
        this.ctx.imageSmoothingEnabled = false;

        // Load everything in parallel
        await Promise.allSettled([
            this._loadBackground(),
            this._loadPlayerSprites(),
            this._loadDoorSprites(),
            this._loadCrackSprites(),
            this._loadLayout(),
        ]);

        // Start render loop
        this._startLoop();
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
        const character = this.player.character;
        const prefix = character === 2 ? 'boy2' : 'boy';
        const totalFrames = 15;

        try {
            // Direction A sprites
            const aPromises = [];
            for (let i = 1; i <= totalFrames; i++) {
                aPromises.push(
                    this._loadImage(`assets/sprites/chdoors_${prefix}a${i}m1.png`)
                );
            }
            this.playerSprites.a = await Promise.all(aPromises);

            // Direction B sprites
            const bPromises = [];
            for (let i = 1; i <= totalFrames; i++) {
                bPromises.push(
                    this._loadImage(`assets/sprites/chdoors_${prefix}b${i}m1.png`)
                );
            }
            this.playerSprites.b = await Promise.all(bPromises);

            this.spritesLoaded = true;
        } catch (e) {
            console.warn('MazeRenderer: Some player sprites failed to load.', e);
            // Partial load is okay - fallback to rectangles for missing frames
        }
    },

    async _loadDoorSprites() {
        const doorCount = 6;
        try {
            const openPromises = [];
            const closedPromises = [];
            for (let i = 1; i <= doorCount; i++) {
                openPromises.push(
                    this._loadImage(`assets/sprites/chdoors_odoor${i}m1.png`)
                );
                closedPromises.push(
                    this._loadImage(`assets/sprites/chdoors_cdoor${i}m1.png`)
                );
            }
            // cdoor6 doesn't exist (only 5 closed doors) - allSettled handles gracefully
            const openResults = await Promise.allSettled(openPromises);
            const closedResults = await Promise.allSettled(closedPromises);

            this.doorSprites.open = openResults.map(r =>
                r.status === 'fulfilled' ? r.value : null
            );
            this.doorSprites.closed = closedResults.map(r =>
                r.status === 'fulfilled' ? r.value : null
            );
        } catch (e) {
            console.warn('MazeRenderer: Door sprites failed to load.', e);
        }
    },

    async _loadCrackSprites() {
        // Crack animation sprites: crack1{1-6}, crack2{1-3}, etc.
        // We load the first door's crack sequence as the general crack animation
        const crackFrames = 8;
        try {
            const promises = [];
            for (let i = 1; i <= crackFrames; i++) {
                promises.push(
                    this._loadImage(`assets/sprites/chdoors_crack1${i}.png`)
                );
            }
            const results = await Promise.allSettled(promises);
            this.crackSprites = results.map(r =>
                r.status === 'fulfilled' ? r.value : null
            ).filter(Boolean);
        } catch (e) {
            console.warn('MazeRenderer: Crack sprites failed to load.', e);
        }
    },

    async _loadLayout() {
        try {
            const response = await fetch('data/maze_layout.json');
            if (!response.ok) {
                console.warn(`MazeRenderer: maze_layout.json not found (${response.status}). Using defaults.`);
                this._useDefaultLayout();
                return;
            }
            const data = await response.json();
            if (Array.isArray(data.doors)) {
                // Parse door data from extracted values arrays
                // Each door has: values[0]=record_count, then 7-value records:
                // [record_id, x, y, w, h, type, padding]
                this.doors = data.doors.map((d, idx) => {
                    const v = d.values || [];
                    // Use first record's position (indices 2-5: x, y, w, h)
                    // Scale coordinates to fit 640x440 canvas
                    const rawX = v[2] || 0;
                    const rawY = v[3] || 0;
                    const rawW = v[4] || 32;
                    const rawH = v[5] || 48;
                    return {
                        id: idx + 1,
                        name: d.name,
                        x: Math.min(rawX, this.width - rawW),
                        y: Math.min(rawY, this.height - rawH),
                        w: Math.max(rawW, 20),
                        h: Math.max(rawH, 30),
                        category: 0,
                        open: false,
                        cracked: false,
                        crackFrame: 0,
                        cracking: false,
                    };
                });
            }
            // Set player start from ini data
            if (data.ini && data.ini.values) {
                const ini = data.ini.values;
                this.player.x = ini[2] || 320;
                this.player.y = ini[3] || 220;
            }
            this.layoutLoaded = true;
        } catch (e) {
            console.warn('MazeRenderer: Could not load maze layout.', e);
            this._useDefaultLayout();
        }
    },

    _useDefaultLayout() {
        // Fallback door positions if layout JSON is missing
        this.doors = [
            { id: 1, x: 100, y: 180, w: 40, h: 64, category: 0, open: false, cracked: false, crackFrame: 0, cracking: false },
            { id: 2, x: 220, y: 180, w: 40, h: 64, category: 0, open: false, cracked: false, crackFrame: 0, cracking: false },
            { id: 3, x: 340, y: 180, w: 40, h: 64, category: 0, open: false, cracked: false, crackFrame: 0, cracking: false },
            { id: 4, x: 460, y: 180, w: 40, h: 64, category: 0, open: false, cracked: false, crackFrame: 0, cracking: false },
            { id: 5, x: 160, y: 320, w: 40, h: 64, category: 0, open: false, cracked: false, crackFrame: 0, cracking: false },
            { id: 6, x: 400, y: 320, w: 40, h: 64, category: 0, open: false, cracked: false, crackFrame: 0, cracking: false },
        ];
        this.layoutLoaded = true;
    },

    /**
     * Load a single image and return a promise.
     * @param {string} src
     * @returns {Promise<HTMLImageElement>}
     */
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
    },

    /**
     * Main render method. Draws background, doors, cracks, and player.
     */
    render() {
        const ctx = this.ctx;
        if (!ctx) return;

        // Clear
        ctx.clearRect(0, 0, this.width, this.height);

        // Background
        if (this.bgLoaded && this.bgImage) {
            ctx.drawImage(this.bgImage, 0, 0, this.width, this.height);
        } else {
            // Fallback: dark grey background
            ctx.fillStyle = '#404040';
            ctx.fillRect(0, 0, this.width, this.height);
        }

        // Doors
        this._renderDoors(ctx);

        // Player
        this._renderPlayer(ctx);

        // Crack animations (on top)
        this._renderCracks(ctx);

        this.frameCounter++;
    },

    _renderDoors(ctx) {
        for (const door of this.doors) {
            if (door.open) {
                // Draw open door sprite (cycle through available sprites)
                const openSprites = this.doorSprites.open.filter(Boolean);
                const sprite = openSprites.length > 0
                    ? openSprites[(door.id - 1) % openSprites.length]
                    : null;
                if (sprite) {
                    ctx.drawImage(sprite, door.x, door.y, door.w, door.h);
                } else {
                    ctx.fillStyle = '#006600';
                    ctx.fillRect(door.x, door.y, door.w, door.h);
                }
            } else if (!door.cracked) {
                // Draw closed door sprite (cycle through available sprites)
                const closedSprites = this.doorSprites.closed.filter(Boolean);
                const sprite = closedSprites.length > 0
                    ? closedSprites[(door.id - 1) % closedSprites.length]
                    : null;
                if (sprite) {
                    ctx.drawImage(sprite, door.x, door.y, door.w, door.h);
                } else {
                    ctx.fillStyle = '#8B4513';
                    ctx.fillRect(door.x, door.y, door.w, door.h);
                    ctx.strokeStyle = '#000';
                    ctx.strokeRect(door.x, door.y, door.w, door.h);
                }
            }
        }
    },

    _renderPlayer(ctx) {
        const p = this.player;
        const sprites = this.playerSprites[p.dir];

        if (sprites && sprites.length > 0 && sprites[p.frame]) {
            const sprite = sprites[p.frame];
            // Center the sprite on player position
            ctx.drawImage(
                sprite,
                p.x - sprite.width / 2,
                p.y - sprite.height,
                sprite.width,
                sprite.height
            );
        } else {
            // Fallback: colored rectangle
            ctx.fillStyle = '#0000FF';
            ctx.fillRect(p.x - 10, p.y - 30, 20, 30);
        }
    },

    _renderCracks(ctx) {
        for (const door of this.doors) {
            if (door.cracking && this.crackSprites.length > 0) {
                const frameIdx = Math.min(door.crackFrame, this.crackSprites.length - 1);
                const sprite = this.crackSprites[frameIdx];
                if (sprite) {
                    ctx.drawImage(sprite, door.x, door.y, door.w, door.h);
                }
            } else if (door.cracked) {
                // Show final crack frame
                const last = this.crackSprites[this.crackSprites.length - 1];
                if (last) {
                    ctx.drawImage(last, door.x, door.y, door.w, door.h);
                } else {
                    ctx.fillStyle = '#333';
                    ctx.fillRect(door.x, door.y, door.w, door.h);
                    // Draw X for crack
                    ctx.strokeStyle = '#FF0000';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(door.x, door.y);
                    ctx.lineTo(door.x + door.w, door.y + door.h);
                    ctx.moveTo(door.x + door.w, door.y);
                    ctx.lineTo(door.x, door.y + door.h);
                    ctx.stroke();
                    ctx.lineWidth = 1;
                }
            }
        }
    },

    /* ------ Player Movement ------ */

    /**
     * Move the player by (dx, dy) pixels (multiples of speed).
     * Returns the door object if the player collides with a closed door, null otherwise.
     * @param {number} dx - Horizontal movement (-1, 0, or 1 for direction)
     * @param {number} dy - Vertical movement (-1, 0, or 1 for direction)
     * @returns {object|null} Door object on collision, null otherwise
     */
    movePlayer(dx, dy) {
        const p = this.player;
        const step = p.speed;

        // Update direction based on horizontal movement
        if (dx > 0) p.dir = 'b';   // Moving left-to-right
        if (dx < 0) p.dir = 'a';   // Moving right-to-left

        const newX = p.x + dx * step;
        const newY = p.y + dy * step;

        // Bounds checking
        if (newX < 15 || newX > this.width - 15) return null;
        if (newY < 30 || newY > this.height - 5) return null;

        // Check collision with closed doors
        const playerRect = {
            x: newX - 10,
            y: newY - 30,
            w: 20,
            h: 30,
        };

        for (const door of this.doors) {
            if (door.open || door.cracked) continue;
            if (this._rectsOverlap(playerRect, door)) {
                // Collision with a closed door - don't move, return the door
                return door;
            }
        }

        // No collision - update position
        p.x = newX;
        p.y = newY;

        // Advance walking animation
        if (dx !== 0 || dy !== 0) {
            p.moving = true;
            p.frame = (p.frame + 1) % 15;
        } else {
            p.moving = false;
            p.frame = 0;
        }

        return null;
    },

    /**
     * Check if two rectangles overlap.
     */
    _rectsOverlap(a, b) {
        return (
            a.x < b.x + b.w &&
            a.x + a.w > b.x &&
            a.y < b.y + b.h &&
            a.y + a.h > b.y
        );
    },

    /* ------ Door Actions ------ */

    /**
     * Open a door (correct answer). Triggers the open sprite.
     * @param {object} door - The door object to open.
     */
    openDoor(door) {
        const d = this.doors.find((dd) => dd.id === door.id);
        if (d) {
            d.open = true;
            d.cracked = false;
            d.cracking = false;
        }
    },

    /**
     * Show crack animation on a door (wrong answer).
     * @param {object} door - The door object to crack.
     */
    showCrack(door) {
        const d = this.doors.find((dd) => dd.id === door.id);
        if (!d) return;

        d.cracking = true;
        d.crackFrame = 0;

        const totalFrames = Math.max(this.crackSprites.length, 6);
        const interval = setInterval(() => {
            d.crackFrame++;
            if (d.crackFrame >= totalFrames) {
                clearInterval(interval);
                d.cracking = false;
                d.cracked = true;
            }
        }, 100);
    },

    /* ------ Reset ------ */

    /**
     * Reset the maze for a new game.
     */
    reset() {
        this.doors.forEach((d) => {
            d.open = false;
            d.cracked = false;
            d.cracking = false;
            d.crackFrame = 0;
        });
        this.player.x = 320;
        this.player.y = 220;
        this.player.dir = 'a';
        this.player.frame = 0;
        this.player.moving = false;
    },

    /**
     * Set the player character (1 = boy, 2 = boy2) and reload sprites.
     * @param {number} charId
     */
    async setCharacter(charId) {
        this.player.character = charId;
        await this._loadPlayerSprites();
    },
};
