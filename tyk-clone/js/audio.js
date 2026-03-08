const AudioManager = {
    ctx: null,
    buffers: {},
    enabled: true,
    loaded: false,

    // Map logical names to WAV filenames
    soundFiles: {
        mopen:  'mopen.wav',
        mslam:  'mslam.wav',
        dopen:  'dopen.wav',
        crack:  'crack.wav',
        pass:   'pass.wav',
        knock:  'knock.wav',
        click:  'click.wav',
        logo:   'to.wav',
        evm:    'evm.wav',
    },

    async init() {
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
            source.start(0);
        } catch (e) {
            console.warn(`AudioManager: Error playing "${name}".`, e);
        }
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
};
