const AudioManager = {
    ctx: null,
    buffers: {},
    enabled: true,
    loaded: false,
    activeSources: new Set(),
    initPromise: null,

    // Map logical names to WAV filenames
    soundFiles: {
        mopen:  'mopen.wav',
        mslam:  'mslam.wav',
        dopen:  'dopen.wav',
        crack:  'crack.wav',
        pass:   'pass.wav',
        knock:  'knock.wav',
        click:  'click.wav',
        logo:   'logo.wav',
        to:     'to.wav',
        evm:    'evm.wav',
        // Original game loads these by the TOPCH%d%d resource naming pattern.
        cat1_right: 'topch11.wav', cat1_wrong: 'topch12.wav',
        cat2_right: 'topch21.wav', cat2_wrong: 'topch22.wav',
        cat3_right: 'topch31.wav', cat3_wrong: 'topch32.wav',
        cat4_right: 'topch41.wav', cat4_wrong: 'topch42.wav',
        cat5_right: 'topch51.wav', cat5_wrong: 'topch52.wav',
        cat6_right: 'topch61.wav', cat6_wrong: 'topch62.wav',
        cat7_right: 'topch71.wav', cat7_wrong: 'topch72.wav',
        cat8_right: 'topch81.wav', cat8_wrong: 'topch82.wav',
        cat9_right: 'topch91.wav', cat9_wrong: 'topch92.wav',
        cat10_right: 'topch101.wav', cat10_wrong: 'topch102.wav',
    },

    async init() {
        if (this.loaded) return;
        if (this.initPromise) return this.initPromise;

        this.initPromise = (async () => {
            try {
                this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            } catch (e) {
                console.warn('AudioManager: Web Audio API not available.', e);
                return;
            }

            const basePath = 'assets/audio/';
            const loadPromises = Object.entries(this.soundFiles).map(
                async ([name, file]) => {
                    try {
                        const response = await fetch(basePath + file);
                        if (!response.ok) {
                            console.warn(`AudioManager: Failed to fetch ${file} (${response.status})`);
                            return;
                        }
                        const arrayBuffer = await response.arrayBuffer();
                        this.buffers[name] = await this.ctx.decodeAudioData(arrayBuffer);
                    } catch (e) {
                        console.warn(`AudioManager: Could not load sound "${name}" (${file}).`, e);
                    }
                }
            );

            await Promise.allSettled(loadPromises);
            this.loaded = true;
            console.log('AudioManager: Loaded sounds:', Object.keys(this.buffers).join(', '));
        })().finally(() => {
            if (!this.loaded) {
                this.initPromise = null;
            }
        });

        return this.initPromise;
    },

    /**
     * Resume the AudioContext if it was suspended (browser autoplay policy).
     * Call this from a user gesture handler.
     */
    async resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            try {
                await this.ctx.resume();
            } catch (e) {
                console.warn('AudioManager: Could not resume AudioContext.', e);
            }
        }
    },

    /**
     * Play a sound by its logical name.
     * @param {string} name - One of the keys in soundFiles.
     */
    play(name) {
        if (!this.enabled || !this.ctx || !this.buffers[name]) return;

        // Attempt to resume if suspended (e.g. first interaction)
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }

        try {
            const source = this.ctx.createBufferSource();
            source.buffer = this.buffers[name];
            source.connect(this.ctx.destination);
            source.onended = () => {
                this.activeSources.delete(source);
            };
            this.activeSources.add(source);
            source.start(0);
            return source;
        } catch (e) {
            console.warn(`AudioManager: Error playing "${name}".`, e);
        }
        return null;
    },

    /**
     * Toggle sound on/off. Returns the new enabled state.
     * @returns {boolean}
     */
    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    },

    /**
     * Set sound enabled state directly.
     * @param {boolean} on
     */
    setEnabled(on) {
        this.enabled = !!on;
    },

    stopAll() {
        this.activeSources.forEach((source) => {
            try {
                source.stop();
            } catch (e) {
                // Ignore sources that already ended.
            }
        });
        this.activeSources.clear();
    },
};
