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
    initialized: false,
    width: 640,
    height: 440,

    ORIG_W: 626,
    ORIG_H: 347,

    bgImages: { 1: null, 2: null },
    doorImages: {},
    playerImages: {},

    drawX: 0,
    drawY: 0,
    drawW: 640,
    drawH: 440,
    scale: 1,

    stateMap: new Map(),
    doorMap: new Map(),
    doorTransitions: new Map(),
    doorStatus: new Map(),

    players: [],
    activePlayerIndex: 0,
    displayScreen: 1,

    animFrameId: null,
    onDoorClick: null,

    async init(canvas) {
        if (!this.initialized) {
            await Promise.allSettled([
                this._loadBackgrounds(),
                this._loadDoorSprites(),
                this._loadPlayerSprites(),
                this._loadMazeData(),
            ]);

            this._onResize = () => this._resizeCanvas();
            window.addEventListener('resize', this._onResize);
            window.addEventListener('orientationchange', this._onResize);
            if (window.visualViewport) {
                this._onViewportResize = () => this._resizeCanvas();
                window.visualViewport.addEventListener('resize', this._onViewportResize);
                window.visualViewport.addEventListener('scroll', this._onViewportResize);
            }
            this.initialized = true;
        }

        if (this.canvas !== canvas) {
            if (this.canvas && this._onActivate) {
                this.canvas.removeEventListener('pointerup', this._onActivate);
                this.canvas.removeEventListener('click', this._onActivate);
            }
            this.canvas = canvas;
            this.ctx = canvas.getContext('2d');
            this.ctx.imageSmoothingEnabled = false;
            this._onActivate = (e) => this._handleClick(e);
            if (window.PointerEvent) {
                this.canvas.addEventListener('pointerup', this._onActivate);
            } else {
                this.canvas.addEventListener('click', this._onActivate);
            }
        }

        this._resizeCanvas();
        this._startLoop();
    },

    async _loadBackgrounds() {
        this.bgImages[1] = await this._loadImage('assets/maze/maze_maze11.png').catch(() => null);
        this.bgImages[2] = await this._loadImage('assets/maze/maze_maze12.png').catch(() => null);
    },

    async _loadDoorSprites() {
        const paths = {
            cdoor1: 'assets/sprites/chdoors_cdoor1',
            cdoor2: 'assets/sprites/chdoors_cdoor2',
            cdoor3: 'assets/sprites/chdoors_cdoor3',
            cdoor4: 'assets/sprites/chdoors_cdoor4',
            cdoor5: 'assets/sprites/chdoors_cdoor5',
            odoor1: 'assets/sprites/chdoors_odoor1',
            odoor2: 'assets/sprites/chdoors_odoor2',
            odoor3: 'assets/sprites/chdoors_odoor3',
            odoor4: 'assets/sprites/chdoors_odoor4',
            odoor5: 'assets/sprites/chdoors_odoor5',
            odoor6: 'assets/sprites/chdoors_odoor6',
        };

        const entries = await Promise.all(Object.entries(paths).map(async ([key, path]) => {
            const image = await this._loadMaskedSprite(`${path}m1.png`, `${path}m2.png`).catch(() => null);
            return [key, image];
        }));

        this.doorImages = Object.fromEntries(entries);
    },

    async _loadPlayerSprites() {
        const paths = {
            blueFront1: 'assets/sprites/chdoors_boya1',
            blueFront2: 'assets/sprites/chdoors_boya10',
            blueSide1: 'assets/sprites/chdoors_boya3',
            blueSide2: 'assets/sprites/chdoors_boya5',
            blueBack1: 'assets/sprites/chdoors_boya8',
            blueBack2: 'assets/sprites/chdoors_boya15',
            redFront1: 'assets/sprites/chdoors_boyb1',
            redFront2: 'assets/sprites/chdoors_boyb10',
            redSide1: 'assets/sprites/chdoors_boyb3',
            redSide2: 'assets/sprites/chdoors_boyb5',
            redBack1: 'assets/sprites/chdoors_boyb8',
            redBack2: 'assets/sprites/chdoors_boyb15',
        };

        const entries = await Promise.all(Object.entries(paths).map(async ([key, path]) => {
            const image = await this._loadMaskedSprite(`${path}m1.png`, `${path}m2.png`).catch(() => null);
            return [key, image];
        }));

        this.playerImages = Object.fromEntries(entries);
    },

    async _loadMazeData() {
        const response = await fetch('data/maze_layout.json');
        if (!response.ok) {
            throw new Error(`Failed to load maze layout (${response.status})`);
        }
        const raw = await response.json();
        this._parseMazeData(raw);
    },

    _parseMazeData(raw) {
        this.stateMap.clear();
        this.doorMap.clear();
        this.doorTransitions.clear();

        const registerState = (name, values) => {
            const state = this._createState(name, values);
            this.stateMap.set(name, state);

            state.records.forEach((record) => {
                if (!this.doorMap.has(record.id)) {
                    this.doorMap.set(record.id, {
                        id: record.id,
                        x: record.x,
                        y: record.y,
                        w: record.w,
                        h: record.h,
                        kind: record.kind,
                        screen: record.screen,
                    });
                }
            });

            const match = /^M1_Q(\d+)([AB])$/.exec(name);
            if (match) {
                const doorId = parseInt(match[1], 10);
                const side = match[2];
                const transition = this.doorTransitions.get(doorId) || {};
                transition[side] = {
                    name,
                    signature: state.signature,
                    doorIds: state.doorIds.slice(),
                };
                this.doorTransitions.set(doorId, transition);
            }
        };

        registerState(raw.ini.name, raw.ini.values);
        raw.doors.forEach((entry) => registerState(entry.name, entry.values));
    },

    _createState(name, values) {
        const count = values[0];
        const records = [];

        for (let i = 0; i < count; i++) {
            const offset = 1 + i * 7;
            const [id, x, y, w, h, kind] = values.slice(offset, offset + 6);
            records.push({
                id,
                x,
                y,
                w,
                h,
                kind,
                screen: id <= 26 ? 1 : 2,
            });
        }

        const doorIds = records.map((record) => record.id);
        const screen = this._resolveStateScreen(records);
        const anchor = this._computeStateAnchor(records, screen);

        return {
            name,
            records,
            doorIds,
            signature: this._signature(doorIds),
            screen,
            anchor,
        };
    },

    _resolveStateScreen(records) {
        const counts = { 1: 0, 2: 0 };
        records.forEach((record) => {
            counts[record.screen] += 1;
        });
        return counts[2] > counts[1] ? 2 : 1;
    },

    _computeStateAnchor(records, screen) {
        if (records.length === 0) {
            return { x: this.ORIG_W / 2, y: screen === 1 ? 290 : 160 };
        }

        const sum = records.reduce((acc, record) => {
            acc.x += record.x;
            acc.y += record.y;
            return acc;
        }, { x: 0, y: 0 });

        const anchor = {
            x: sum.x / records.length,
            y: sum.y / records.length,
        };

        if (screen === 1 && anchor.y > 220) {
            anchor.y += 8;
        }

        if (screen === 2 && anchor.y < 80) {
            anchor.y -= 16;
        }

        return anchor;
    },

    _signature(doorIds) {
        return doorIds.slice().sort((a, b) => a - b).join(',');
    },

    _resizeCanvas() {
        if (!this.canvas) return;
        const hudBar = document.getElementById('hud-bar');
        const hudHeight = hudBar ? hudBar.offsetHeight : 74;
        const viewportWidth = window.visualViewport ? window.visualViewport.width : window.innerWidth;
        const viewportHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        this.width = Math.max(240, Math.round(viewportWidth));
        this.height = Math.max(200, Math.round(viewportHeight - hudHeight));
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        if (this.ctx) this.ctx.imageSmoothingEnabled = false;
        this._calcDrawRect();
    },

    _calcDrawRect() {
        const imageAspect = this.ORIG_W / this.ORIG_H;
        const canvasAspect = this.width / this.height;

        if (canvasAspect > imageAspect) {
            this.drawH = this.height;
            this.drawW = this.height * imageAspect;
            this.drawX = (this.width - this.drawW) / 2;
            this.drawY = 0;
        } else {
            this.drawW = this.width;
            this.drawH = this.width / imageAspect;
            this.drawX = 0;
            this.drawY = (this.height - this.drawH) / 2;
        }

        this.scale = this.drawW / this.ORIG_W;
    },

    _toCanvas(x, y) {
        return {
            x: this.drawX + x * this.scale,
            y: this.drawY + y * this.scale,
        };
    },

    _getPlayerOffset(index) {
        return index === 0 ? { x: -6, y: 4 } : { x: 6, y: 0 };
    },

    _getStateAnchor(state, index) {
        const offset = this._getPlayerOffset(index);
        return {
            x: state.anchor.x + offset.x,
            y: state.anchor.y + offset.y,
        };
    },

    _fromPlayer(player, index, previous, immediate) {
        const state = this.stateMap.get(player.mazeState) || this.stateMap.get('M1_INI');
        const anchor = this._getStateAnchor(state, index);
        const targetX = anchor.x;
        const targetY = anchor.y;

        return {
            name: player.name,
            spriteKey: index === 0 ? 'blue' : 'red',
            stateName: state.name,
            stateSignature: state.signature,
            screen: state.screen,
            targetX,
            targetY,
            renderX: immediate || !previous ? targetX : previous.renderX,
            renderY: immediate || !previous ? targetY : previous.renderY,
            lastFacing: previous ? previous.lastFacing : 'front',
            lastFlip: previous ? previous.lastFlip : false,
            isMoving: false,
        };
    },

    reset(players) {
        this.doorStatus = new Map();
        this.doorMap.forEach((_, doorId) => {
            this.doorStatus.set(doorId, 'closed');
        });
        this.syncPlayers(players, 0, true);
    },

    syncPlayers(players, activePlayerIndex, immediate = false) {
        const nextPlayers = players.map((player, index) => {
            const previous = this.players[index];
            return this._fromPlayer(player, index, previous, immediate);
        });

        this.players = nextPlayers;
        this.activePlayerIndex = activePlayerIndex;
        this.displayScreen = this._resolveDisplayScreenForPlayer(activePlayerIndex);
    },

    getDoor(doorId) {
        return this.doorMap.get(doorId) || null;
    },

    getDoorStatus(doorId) {
        return this.doorStatus.get(doorId) || 'closed';
    },

    setDoorStatus(doorId, status) {
        if (!this.doorMap.has(doorId)) return;
        this.doorStatus.set(doorId, status);
    },

    getState(stateName) {
        return this.stateMap.get(stateName) || null;
    },

    getTransitionStateName(currentStateName, doorId) {
        const currentState = this.getState(currentStateName);
        const transition = this.doorTransitions.get(doorId);
        if (!currentState || !transition || !transition.A || !transition.B) {
            return null;
        }

        if (transition.A.signature === transition.B.signature) {
            return transition.A.name;
        }

        if (currentState.signature === transition.A.signature) {
            return transition.B.name;
        }

        if (currentState.signature === transition.B.signature) {
            return transition.A.name;
        }

        return null;
    },

    getActiveDoorChoicesForPlayer(playerIndex) {
        const player = this.players[playerIndex];
        const startState = player ? this.getState(player.stateName) : null;
        if (!startState) return [];

        const queue = [startState];
        const visited = new Set([startState.name]);
        const frontier = new Map();

        while (queue.length > 0) {
            const state = queue.shift();
            state.doorIds.forEach((doorId) => {
                const status = this.getDoorStatus(doorId);
                if (status === 'open') {
                    const nextStateName = this.getTransitionStateName(state.name, doorId);
                    if (nextStateName && !visited.has(nextStateName)) {
                        const nextState = this.getState(nextStateName);
                        if (nextState) {
                            visited.add(nextStateName);
                            queue.push(nextState);
                        }
                    }
                    return;
                }

                if (status !== 'closed' || frontier.has(doorId)) {
                    return;
                }

                frontier.set(doorId, {
                    doorId,
                    door: this.getDoor(doorId),
                    status,
                    fromStateName: state.name,
                });
            });
        }

        return Array.from(frontier.values());
    },

    getActiveDoorIdsForPlayer(playerIndex) {
        return this.getActiveDoorChoicesForPlayer(playerIndex).map((choice) => choice.doorId);
    },

    playerHasMoves(playerIndex) {
        return this.getActiveDoorIdsForPlayer(playerIndex).length > 0;
    },

    isDoorActiveForPlayer(playerIndex, doorId) {
        return this.getActiveDoorIdsForPlayer(playerIndex).includes(doorId);
    },

    isWinningState(stateName) {
        const state = this.getState(stateName);
        return !!state && state.screen === 2 && state.signature === '44,49,50';
    },

    _resolveDisplayScreenForPlayer(playerIndex) {
        const player = this.players[playerIndex];
        const state = player ? this.getState(player.stateName) : null;
        if (!state) return 1;

        const activeChoices = this.getActiveDoorChoicesForPlayer(playerIndex);
        if (activeChoices.length === 0) {
            return state.screen;
        }

        if (activeChoices.some((choice) => choice.door && choice.door.screen === state.screen)) {
            return state.screen;
        }

        const firstDoor = activeChoices[0].door;
        return firstDoor ? firstDoor.screen : state.screen;
    },

    _getDoorRenderMetrics(door, status) {
        const sprite = this._getDoorSprite(door, status);
        const position = this._toCanvas(door.x, door.y);
        const width = door.w * this.scale;
        const height = door.h * this.scale;
        const left = position.x;
        const top = position.y;

        return { sprite, position, width, height, left, top };
    },

    _getDoorApproachTarget(door, anchor) {
        const doorCenter = {
            x: door.x + door.w / 2,
            y: door.y + door.h / 2,
        };

        if (door.kind === 1 || door.kind === 2) {
            const fromBelow = anchor.y >= doorCenter.y;
            return {
                x: doorCenter.x,
                y: fromBelow ? door.y + door.h - 6 : door.y + 14,
                facing: fromBelow ? 'back' : 'front',
                flip: false,
            };
        }

        const fromLeft = anchor.x <= doorCenter.x;
        return {
            x: fromLeft ? door.x - 8 : door.x + door.w + 8,
            y: door.y + door.h - 6,
            facing: 'side',
            flip: !fromLeft,
        };
    },

    previewPlayerDoorApproach(playerIndex, doorId, fromStateName = null) {
        const player = this.players[playerIndex];
        const door = this.getDoor(doorId);
        const state = this.getState(fromStateName || (player ? player.stateName : null));
        if (!player || !door || !state) return false;

        const anchor = this._getStateAnchor(state, playerIndex);
        const preview = this._getDoorApproachTarget(door, anchor);

        player.stateName = state.name;
        player.stateSignature = state.signature;
        player.screen = state.screen;
        player.targetX = preview.x;
        player.targetY = preview.y;
        player.lastFacing = preview.facing;
        player.lastFlip = preview.flip;

        this.displayScreen = this._resolveDisplayScreenForPlayer(this.activePlayerIndex);
        return true;
    },

    _handleClick(e) {
        if (!this.onDoorClick || !this.canvas) return;

        const activeChoices = this.getActiveDoorChoicesForPlayer(this.activePlayerIndex);
        if (activeChoices.length === 0) return;

        const rect = this.canvas.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;
        const hitPadding = this._getDoorHitPadding();

        for (const choice of activeChoices) {
            const door = choice.door || this.getDoor(choice.doorId);
            if (!door || door.screen !== this.displayScreen) continue;

            const { left, top, width, height } = this._getDoorRenderMetrics(
                door,
                choice.status,
            );

            if (
                clickX >= left - hitPadding &&
                clickX <= left + width + hitPadding &&
                clickY >= top - hitPadding &&
                clickY <= top + height + hitPadding
            ) {
                this.onDoorClick({
                    door,
                    status: choice.status,
                    fromStateName: choice.fromStateName,
                });
                return;
            }
        }
    },

    _getDoorHitPadding() {
        const coarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        if (coarsePointer || this.width <= 700) {
            return Math.max(16, 20 * this.scale);
        }
        return Math.max(4, 8 * this.scale);
    },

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
    },

    render() {
        const ctx = this.ctx;
        if (!ctx) return;

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, this.width, this.height);

        const bg = this.bgImages[this.displayScreen];
        if (bg) {
            ctx.drawImage(bg, this.drawX, this.drawY, this.drawW, this.drawH);
        }

        this._renderDoors(ctx);
        this._renderPlayers(ctx);
        this._renderTurnIndicator(ctx);
    },

    _renderDoors(ctx) {
        const activeDoorIds = new Set(
            this.getActiveDoorChoicesForPlayer(this.activePlayerIndex).map((choice) => choice.doorId),
        );

        this.doorMap.forEach((door) => {
            if (door.screen !== this.displayScreen) return;

            const status = this.getDoorStatus(door.id);
            const isActive = activeDoorIds.has(door.id);
            const { sprite, position, width, height, left, top } = this._getDoorRenderMetrics(door, status);
            if (sprite) {
                ctx.save();
                ctx.globalAlpha = isActive || status !== 'closed' ? 1 : 0.4;
                ctx.drawImage(sprite, left, top, width, height);
                ctx.restore();
            } else {
                ctx.fillStyle = status === 'open' ? 'rgba(34, 197, 94, 0.75)' : 'rgba(120, 53, 15, 0.8)';
                ctx.beginPath();
                ctx.roundRect(left, top, width, height, 4);
                ctx.fill();
            }

            if (status === 'cracked') {
                this._renderCrack(ctx, { x: left + width / 2, y: top + height / 2 }, width, height);
            }

            if (isActive) {
                ctx.save();
                ctx.strokeStyle = `rgba(251, 191, 36, ${0.45 + 0.25 * Math.sin(Date.now() / 220)})`;
                ctx.lineWidth = Math.max(2, this.scale * 2);
                ctx.beginPath();
                ctx.roundRect(left - 3, top - 3, width + 6, height + 6, 6);
                ctx.stroke();
                ctx.restore();
            }
        });
    },

    _renderCrack(ctx, position, width, height) {
        ctx.save();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.95)';
        ctx.lineWidth = Math.max(2, this.scale * 2);
        ctx.beginPath();
        ctx.moveTo(position.x - width * 0.35, position.y - height * 0.35);
        ctx.lineTo(position.x + width * 0.1, position.y - height * 0.05);
        ctx.lineTo(position.x - width * 0.08, position.y + height * 0.1);
        ctx.lineTo(position.x + width * 0.3, position.y + height * 0.35);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(position.x + width * 0.22, position.y - height * 0.28);
        ctx.lineTo(position.x - width * 0.05, position.y + height * 0.05);
        ctx.lineTo(position.x + width * 0.12, position.y + height * 0.22);
        ctx.stroke();
        ctx.restore();
    },

    _getDoorSprite(door, status) {
        const isLeft = door.x + (door.w / 2) < this.ORIG_W / 2;

        if (status === 'open') {
            if (door.kind === 2) return isLeft ? this.doorImages.odoor2 : this.doorImages.odoor1;
            if (door.kind === 1) return isLeft ? this.doorImages.odoor5 : this.doorImages.odoor6;
            if (door.kind === 3) return this.doorImages.odoor3;
            if (door.kind === 4) return this.doorImages.odoor4;
        }

        if (door.kind === 2) return isLeft ? this.doorImages.cdoor1 : this.doorImages.cdoor2;
        if (door.kind === 1) return this.doorImages.cdoor5;
        if (door.kind === 3) return this.doorImages.cdoor3;
        if (door.kind === 4) return this.doorImages.cdoor4;

        return this.doorImages.cdoor1 || null;
    },

    _renderPlayers(ctx) {
        const now = Date.now();

        this.players.forEach((player, index) => {
            if (player.screen !== this.displayScreen) return;

            const dx = player.targetX - player.renderX;
            const dy = player.targetY - player.renderY;
            const moving = Math.abs(dx) > 0.75 || Math.abs(dy) > 0.75;
            if (moving) {
                player.renderX += dx * 0.18;
                player.renderY += dy * 0.18;
            } else {
                player.renderX = player.targetX;
                player.renderY = player.targetY;
            }

            player.isMoving = moving;
            if (moving) {
                if (Math.abs(dx) > Math.abs(dy)) {
                    player.lastFacing = 'side';
                    player.lastFlip = dx < 0;
                } else if (dy < 0) {
                    player.lastFacing = 'back';
                } else {
                    player.lastFacing = 'front';
                }
            }

            const sprite = this._getPlayerSprite(player, now);
            const position = this._toCanvas(player.renderX, player.renderY);

            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
            ctx.beginPath();
            ctx.ellipse(position.x, position.y + 14 * this.scale, 8 * this.scale, 4 * this.scale, 0, 0, Math.PI * 2);
            ctx.fill();

            if (index === this.activePlayerIndex) {
                ctx.strokeStyle = player.spriteKey === 'blue' ? '#60a5fa' : '#f87171';
                ctx.lineWidth = Math.max(2, this.scale * 2);
                ctx.beginPath();
                ctx.arc(position.x, position.y + 2 * this.scale, 14 * this.scale, 0, Math.PI * 2);
                ctx.stroke();
            }

            if (sprite && sprite.image) {
                const width = sprite.image.width * this.scale;
                const height = sprite.image.height * this.scale;
                this._drawSprite(ctx, sprite.image, position.x, position.y + 6 * this.scale, width, height, sprite.flip);
            } else {
                ctx.fillStyle = player.spriteKey === 'blue' ? '#2563eb' : '#dc2626';
                ctx.beginPath();
                ctx.arc(position.x, position.y, 10 * this.scale, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();
        });
    },

    _getPlayerSprite(player, now) {
        const frame = player.isMoving ? Math.floor(now / 180) % 2 : 0;
        const prefix = player.spriteKey === 'blue' ? 'blue' : 'red';

        if (player.lastFacing === 'back') {
            return {
                image: this.playerImages[frame === 0 ? `${prefix}Back1` : `${prefix}Back2`],
                flip: false,
            };
        }

        if (player.lastFacing === 'side') {
            return {
                image: this.playerImages[frame === 0 ? `${prefix}Side1` : `${prefix}Side2`],
                flip: !!player.lastFlip,
            };
        }

        return {
            image: this.playerImages[frame === 0 ? `${prefix}Front1` : `${prefix}Front2`],
            flip: false,
        };
    },

    _drawSprite(ctx, image, x, y, width, height, flip) {
        ctx.save();
        if (flip) {
            ctx.translate(x + width / 2, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(image, -width / 2, y - height, width, height);
        } else {
            ctx.drawImage(image, x - width / 2, y - height, width, height);
        }
        ctx.restore();
    },

    _renderTurnIndicator(ctx) {
        const player = this.players[this.activePlayerIndex];
        if (!player) return;

        const label = `دور ${player.name}`;
        const color = player.spriteKey === 'blue' ? '#60a5fa' : '#f87171';

        ctx.save();
        const fontSize = Math.max(14, Math.round(16 * this.scale));
        ctx.font = `bold ${fontSize}px Tajawal, Tahoma, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';

        const metrics = ctx.measureText(label);
        const boxWidth = metrics.width + 26;
        const boxHeight = fontSize + 14;
        const x = this.width / 2;
        const y = 8;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.beginPath();
        ctx.roundRect(x - boxWidth / 2, y, boxWidth, boxHeight, boxHeight / 2);
        ctx.fill();

        ctx.fillStyle = color;
        ctx.fillText(label, x, y + 6);
        ctx.restore();
    },

    _loadImage(src) {
        return new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error(`Failed to load ${src}`));
            image.src = src;
        });
    },

    async _loadMaskedSprite(colorSrc, maskSrc) {
        const [colorImage, maskImage] = await Promise.all([
            this._loadImage(colorSrc),
            this._loadImage(maskSrc),
        ]);

        return this._buildMaskedSprite(colorImage, maskImage);
    },

    _buildMaskedSprite(colorImage, maskImage) {
        const width = colorImage.width;
        const height = colorImage.height;
        const colorCanvas = document.createElement('canvas');
        colorCanvas.width = width;
        colorCanvas.height = height;

        const maskCanvas = document.createElement('canvas');
        maskCanvas.width = width;
        maskCanvas.height = height;

        const colorCtx = colorCanvas.getContext('2d');
        const maskCtx = maskCanvas.getContext('2d');
        if (!colorCtx || !maskCtx) return colorImage;

        colorCtx.imageSmoothingEnabled = false;
        maskCtx.imageSmoothingEnabled = false;
        colorCtx.drawImage(colorImage, 0, 0);
        maskCtx.drawImage(maskImage, 0, 0);

        const colorData = colorCtx.getImageData(0, 0, width, height);
        const maskData = maskCtx.getImageData(0, 0, width, height);
        const pixels = colorData.data;
        const maskPixels = maskData.data;

        for (let i = 0; i < pixels.length; i += 4) {
            const isMaskBackground =
                maskPixels[i] >= 250 &&
                maskPixels[i + 1] >= 250 &&
                maskPixels[i + 2] >= 250;

            if (isMaskBackground) {
                pixels[i + 3] = 0;
            }
        }

        colorCtx.putImageData(colorData, 0, 0);
        return colorCanvas;
    },
};
