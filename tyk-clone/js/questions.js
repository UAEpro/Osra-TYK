const QuestionManager = {
    /** All loaded questions, keyed by data file source */
    pool: [],

    /** Set of used question IDs to avoid repeats */
    usedIds: new Set(),

    /** Whether data has been loaded */
    loaded: false,

    /**
     * Category metadata: id, Arabic name, English name.
     * IDs 1-10 matching the original Sakhr category order.
     */
    categories: [
        { id: 1, nameAr: 'تاريخ',     nameEn: 'History' },
        { id: 2, nameAr: 'جغرافيا',   nameEn: 'Geography' },
        { id: 3, nameAr: 'أدب',       nameEn: 'Literature' },
        { id: 4, nameAr: 'رياضة',     nameEn: 'Sports' },
        { id: 5, nameAr: 'فنون',      nameEn: 'Arts' },
        { id: 6, nameAr: 'شخصيات',    nameEn: 'Characters' },
        { id: 7, nameAr: 'علوم',      nameEn: 'Science' },
        { id: 8, nameAr: 'معلومات عامة', nameEn: 'General Knowledge' },
        { id: 9, nameAr: 'دين',       nameEn: 'Religion' },
        { id: 10, nameAr: 'اختراعات', nameEn: 'Inventions' },
    ],

    /**
     * Load question JSON files from the data/ directory.
     * Expected files: mcl1.json, mcl2.json, tfl1.json, tfl2.json
     * Each file is an array of question objects with at least:
     *   { id, category, question, answers, correct }
     * For tfl: { id, category, question, correct } where correct is boolean
     */
    async init() {
        const files = [
            'data/questions_mcl1.json',
            'data/questions_mcl2.json',
            'data/questions_tfl1.json',
            'data/questions_tfl2.json',
        ];

        const loadPromises = files.map(async (file) => {
            try {
                const response = await fetch(file);
                if (!response.ok) {
                    console.warn(`QuestionManager: Failed to fetch ${file} (${response.status})`);
                    return [];
                }
                const data = await response.json();
                // Handle both array format and { questions: [...] } wrapper
                if (Array.isArray(data)) return data;
                if (data && Array.isArray(data.questions)) return data.questions;
                return [];
            } catch (e) {
                console.warn(`QuestionManager: Could not load ${file}.`, e);
                return [];
            }
        });

        const results = await Promise.allSettled(loadPromises);
        this.pool = [];
        results.forEach((result, i) => {
            const questions = result.status === 'fulfilled' ? result.value : [];
            // Tag each question with its source type and level derived from filename
            const fileName = files[i];
            const isMcl = fileName.includes('mcl');
            const level = fileName.includes('1.json') ? 1 : 2;
            questions.forEach((q) => {
                q._type = isMcl ? 'mcl' : 'tfl';
                q._level = level;
                q.category = Number.isInteger(q.category) && q.category > 0 ? q.category : 10;
                // Ensure each question has a unique id
                if (q.id == null) {
                    q.id = `${q._type}_${level}_${Math.random().toString(36).slice(2, 8)}`;
                }
            });
            this.pool.push(...questions);
        });

        this.loaded = true;
        console.log(`QuestionManager: Loaded ${this.pool.length} questions total.`);
    },

    /**
     * Get a random unused question matching the given level and type.
     * @param {number} level - 1 or 2
     * @param {string} type - 'mcl' (multiple choice) or 'tfl' (true/false)
     * @param {number|number[]} [categories] - Optional category id(s) to filter by
     * @returns {object|null} A question object, or null if none available.
     */
    getQuestion(level, type, categories) {
        let candidates = this.pool.filter((q) => {
            if (q._level !== level) return false;
            if (q._type !== type) return false;
            if (this.usedIds.has(q.id)) return false;
            if (categories != null) {
                const cats = Array.isArray(categories) ? categories : [categories];
                if (!cats.includes(q.category)) return false;
            }
            return true;
        });

        if (candidates.length === 0) {
            // If all questions of this type/level used, reset tracking for this subset
            console.warn('QuestionManager: Ran out of unused questions, recycling.');
            this.pool.forEach((q) => {
                if (q._level === level && q._type === type) {
                    this.usedIds.delete(q.id);
                }
            });
            // Retry without used filter
            candidates = this.pool.filter((q) => {
                if (q._level !== level) return false;
                if (q._type !== type) return false;
                if (categories != null) {
                    const cats = Array.isArray(categories) ? categories : [categories];
                    if (!cats.includes(q.category)) return false;
                }
                return true;
            });
        }

        if (candidates.length === 0) return null;

        const chosen = candidates[Math.floor(Math.random() * candidates.length)];
        this.usedIds.add(chosen.id);
        return chosen;
    },

    /**
     * Reset used question tracking for a new game.
     */
    reset() {
        this.usedIds.clear();
    },

    /**
     * Get total count of loaded questions.
     * @returns {number}
     */
    getTotalCount() {
        return this.pool.length;
    },

    /**
     * Get count of questions matching criteria.
     * @param {number} [level]
     * @param {string} [type]
     * @returns {number}
     */
    getCount(level, type) {
        return this.pool.filter((q) => {
            if (level != null && q._level !== level) return false;
            if (type != null && q._type !== type) return false;
            return true;
        }).length;
    },
};
