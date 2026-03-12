const ArabicUtil = {
    categoryNames: {
        1: 'تاريخ',
        2: 'جغرافيا',
        3: 'أدب',
        4: 'رياضة',
        5: 'فنون',
        6: 'شخصيات',
        7: 'علوم',
        8: 'معلومات عامة',
        9: 'دين',
        10: 'اختراعات',
    },

    strings: {
        gameTitle: 'اختبر معلوماتك',
        settings: 'إعدادات اللعبة',
        chooseSubjects: 'اختيار المواد',
        chooseCharacter: 'اختيار الشخصية',
        chooseTime: 'اختيار الزمن',
        useSound: 'استخدام الصوت',
        whiteCard: 'البطاقة البيضاء',
        startGame: 'ابدأ اللعبة',
        player1: 'اللاعب الأول',
        player2: 'اللاعب الثاني',
        playerStuck: 'لا توجد أبواب متاحة',
        score: 'النتيجة',
        time: 'الوقت',
        correct: 'إجابة صحيحة',
        wrong: 'إجابة خاطئة',
        moved: 'تم عبور الباب',
        gameOver: 'انتهت اللعبة',
        results: 'النتائج',
        playAgain: 'لعب مرة أخرى',
        coinToss: 'القرعة',
        joker: 'جوكر',
        generalKnowledge: 'معلومات عامة',
        true_: 'صح',
        false_: 'خطأ',
        level1: 'المستوى الأول',
        level2: 'المستوى الثاني',
        minutes: 'دقيقة',
        soundOn: 'تشغيل',
        soundOff: 'إيقاف',
    },

    formatTime(seconds) {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    },

    toArabicDigits(value) {
        return String(value).replace(/\d/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)]);
    },
};
