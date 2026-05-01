// ========================================
// BANGLA ISLAMIC DAILY ASSISTANT
// Main JavaScript
// ========================================

// ========================================
// GLOBAL STATE
// ========================================

const app = {
    user: {
        isLoggedIn: false,
        isPremium: false,
        name: '',
        email: '',
        premiumExpiry: null,
        location: 'Dhaka',
    },
    theme: localStorage.getItem('theme') || 'light',
    currentSection: 'home',
    bookmarks: JSON.parse(localStorage.getItem('bookmarks')) || [],
    tasbihCount: parseInt(localStorage.getItem('tasbihCount')) || 0,
    currentSurah: null,
    surahCatalog: [],
    tafsirInitialized: false,
};

// Cities data for prayer times
const bangladeshCities = {
    dhaka: { name: 'ঢাকা', lat: 23.8103, lng: 90.4125 },
    chittagong: { name: 'চট্টগ্রাম', lat: 22.3569, lng: 91.7832 },
    sylhet: { name: 'সিলেট', lat: 24.8916, lng: 91.8687 },
    khulna: { name: 'খুলনা', lat: 22.8456, lng: 89.5403 },
    rajshahi: { name: 'রাজশাহী', lat: 24.3745, lng: 88.5952 },
    barisal: { name: 'বরিশাল', lat: 22.7010, lng: 90.3535 },
};

// Hadith collection
const hadiths = [
    {
        text: "রাসূলুল্লাহ (সা) বলেছেন: সবচেয়ে ভালো আমল হল আল্লাহর জন্য ভালোবাসা এবং তাঁর জন্য বিদ্বেষ করা।",
        reference: "বর্ণিত হয়েছে"
    },
    {
        text: "নিশ্চয় আল্লাহ ধৈর্যশীল সম্প্রদায়ের সাথে রয়েছেন।",
        reference: "কোরআন ৮:৪৬"
    },
    {
        text: "রাসূলুল্লাহ (সা) বলেছেন: সর্বোত্তম মানুষ হল তারা যারা তাদের পরিবারের কাছে সর্বোত্তম।",
        reference: "তিরমিজি"
    },
    {
        text: "জ্ঞান অর্জন করা প্রতিটি মুসলিম নর-নারীর জন্য বাধ্যতামূলক।",
        reference: "ইবন মাজাহ"
    },
    {
        text: "রাসূলুল্লাহ (সা) বলেছেন: কিয়ামত পর্যন্ত সব মানুষের মধ্যে সর্বোত্তম প্রজন্ম হল আমার যুগের মানুষ।",
        reference: "বুখারি ও মুসলিম"
    },
];

// Quranic verses
const quranVerses = [
    {
        surah: 1,
        ayah: 1,
        arabic: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
        bangla: "পরম করুণাময় অতি দয়াশীল আল্লাহর নামে শুরু করছি"
    },
    {
        surah: 112,
        ayah: 1,
        arabic: "قُلْ هُوَ اللَّهُ أَحَدٌ",
        bangla: "বলুন, তিনি আল্লাহ, একক ও অনন্য"
    },
    {
        surah: 2,
        ayah: 255,
        arabic: "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ",
        bangla: "আল্লাহ - তিনি ছাড়া কোনো উপাস্য নেই। তিনি চিরঞ্জীব, স্বনিয়ন্ত্রক।"
    },
];

// Bangla names for 114 surahs (index 0 => surah 1)
const surahBanglaNames = [
    'আল-ফাতিহা', 'আল-বাকারা', 'আল-ইমরান', 'আন-নিসা', 'আল-মায়িদা', 'আল-আনআম', 'আল-আরাফ', 'আল-আনফাল', 'আত-তাওবা', 'ইউনুস',
    'হুদ', 'ইউসুফ', 'আর-রাদ', 'ইব্রাহিম', 'আল-হিজর', 'আন-নাহল', 'ইসরা', 'আল-কাহফ', 'মারইয়াম', 'তাহা',
    'আন-আম্বিয়া', 'আল-হজ্জ', 'আল-মুমিনুন', 'আন-নুর', 'আল-ফুরকান', "আশ-শু'আরা", 'আন-নামল', 'আল-কাসাস', 'আন-আনকাবুত', 'আর-রুম',
    'লুকমান', 'আস-সাজদাহ', 'আল আহযাব', 'সাবা', 'ফাতির', 'ইয়াসিন', 'আস-সাফ্ফাত', 'সাদ', 'আজ-জুমার', 'গাফির',
    'ফুসিলাত', 'আশ-শুরা', 'আজ-জুখরুফ', 'আদ-দুখান', 'আল-জাথিয়া', 'আল-আহকাফ', 'মুহাম্মদ', 'আল-ফাতহ', 'আল-হুজুরাত', 'কাফ',
    'আদ-যারিয়াত', 'আত-তুর', 'আন-নাজম', 'আল-কামার', 'আর-রহমান', 'আল-ওয়াকিয়া', 'আল-হাদিৎ', 'আল-মুজাদিলা', 'আল-হাশর', 'আল-মুমতাহানা',
    'আস-সাফ', 'আল-জুমুআহ', 'আল-মুনাফিকুন', 'আত-তাগাবুন', 'আত-তালাক', 'আত-তাহরীম', 'আল-মুল্ক', 'আল-ক্বালাম', 'আল-হাক্কা', 'আল-মারিজ',
    'নূহ', 'আল-জিন', 'আল-মুজ্জাম্মিল', 'আল-মুদ্দাসসির', 'আল-কিয়ামাহ', 'আল-ইনসান', 'আল-মুর্সালাত', 'আন-নাবা', 'আন-নাজিয়াত', 'আবাসা',
    'আত-তাকভীর', 'আল-ইনফিতার', 'আল-মুতফিফ্ফীন', 'আল-ইনশিকাক', 'আল-বুরুজ', 'আত-তারিক', 'আল-আলা', 'আল-গাশিয়া', 'আল-ফজর', 'আল-বালাদ',
    'আশ-শামস', 'আল-লাইল', 'আদ-দুহা', 'আশ-শরহ', 'আত-তীন', 'আল-আলাক', 'আল-কদর', 'আল-বায়িন্নাহ', 'আজ-জালজালাহ', 'আল-আদিয়াত',
    'আল-কারিয়া', 'আত-তাকাতুর', 'আল-আসর', 'আল-হুমাজার', 'আল-ফিল', 'কুরাইশ', 'আল-মাউন', 'আল-কাওসার', 'আল-কাফিরুন', 'আন-নাসর',
    'আল-মাসাদ', 'আল-ইখলাস', 'আল-ফালাক', 'আন-নাস'
];

// Islamic quotes
const islamicQuotes = [
    "আল্লাহ যাদের ভালোবাসেন, তারা কখনো হারায় না, আর যারা আল্লাহকে হারায়, তারা সবকিছু হারায়।",
    "ধৈর্য হল সুখ এবং সমৃদ্ধির চাবিকাঠি।",
    "প্রতিটি কঠিন পরিস্থিতির সাথে সহজ আসে।",
    "আপনার ভাই বা বোনকে সাহায্য করা আপনার সবচেয়ে বড় দায়িত্ব।",
    "জ্ঞান হল শক্তি, এবং ধার্মিকতা হল সাফল্যের মাপকাঠি।",
];

// Dua collection
const duas = [
    {
        title: "সকালের দোয়া",
        category: "morning",
        content: "আল্লাহুম্মা বিক আসবাহনা ওয়া বিক আমসাইনা...",
        bengaliMeaning: "হে আল্লাহ, আমরা এবং সকালে তোমার সাথে প্রবেश করি এবং সন্ধ্যায় তোমার সাথে প্রবেশ করি..."
    },
    {
        title: "সন্ধ্যার দোয়া",
        category: "evening",
        content: "আল্লাহুম্মা আস্সি থুমালহু ওয়া সিয়ানাহু...",
        bengaliMeaning: "হে আল্লাহ, আমরা এই দিনকে তোমার সুরক্ষায় সমাপ্ত করছি..."
    },
    {
        title: "নামাজের পরের দোয়া",
        category: "prayer",
        content: "আস্তাগফিরুল্লাহ আস্তাগফিরুল্লাহ আস্তাগফিরুল্লাহ...",
        bengaliMeaning: "আমি আল্লাহর কাছে ক্ষমা চাই, আমি আল্লাহর কাছে ক্ষমা চাই..."
    },
    {
        title: "রমজানের দোয়া",
        category: "ramadan",
        content: "আল্লাহুম্মা ইন্নাকা আফুউন তুহিব্বুল আফওয়া ফাআফু আন্না...",
        bengaliMeaning: "হে আল্লাহ, তুমি ক্ষমাশীল এবং ক্ষমা করতে ভালোবাসো..."
    },
    {
        title: "ভ্রমণের দোয়া",
        category: "travel",
        content: "বিসমিল্লাহি আরকাবু ওয়া আনজেহা...",
        bengaliMeaning: "আল্লাহর নামে আমরা চড়ি এবং নেমে আসি..."
    },
];

// Prayer times fallback data (used when API is unavailable)
const prayerTimesFallback = {
    dhaka: {
        fajr: '05:30',
        dhuhr: '12:30',
        asr: '16:30',
        maghrib: '18:45',
        isha: '20:00'
    },
    chittagong: {
        fajr: '05:35',
        dhuhr: '12:35',
        asr: '16:35',
        maghrib: '18:50',
        isha: '20:05'
    },
    sylhet: {
        fajr: '05:25',
        dhuhr: '12:25',
        asr: '16:25',
        maghrib: '18:40',
        isha: '19:55'
    },
    khulna: {
        fajr: '05:40',
        dhuhr: '12:40',
        asr: '16:40',
        maghrib: '18:55',
        isha: '20:10'
    },
};

const prayerApiConfig = {
    dhaka: { city: 'Dhaka' },
    chittagong: { city: 'Chittagong' },
    sylhet: { city: 'Sylhet' },
    khulna: { city: 'Khulna' },
    rajshahi: { city: 'Rajshahi' },
    barisal: { city: 'Barisal' },
};

const prayerTimeOrder = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
let prayerTimerId = null;
const prayerCache = {};
const BANGLADESH_TIMEZONE_OFFSET_MINUTES = 6 * 60;

function getBangladeshNow() {
    const localNow = new Date();
    const utcMillis = localNow.getTime() + (localNow.getTimezoneOffset() * 60000);
    return new Date(utcMillis + (BANGLADESH_TIMEZONE_OFFSET_MINUTES * 60000));
}

// ========================================
// INITIALIZATION
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

function initApp() {
    applyTheme();
    setupEventListeners();
    loadSurahList();
    updateDashboard();
    updateNavigation();
    loadBookmarks();
    updateTasbihCounter();
    setupScrollToTop();
    updateIslamicDate();
    updateRealtimeClock();
    loadDuas();
    setupAuthListeners();
    setupFAQ();
    // Initialize tafsir section after surah list loads
    setTimeout(() => initTafsirSection(), 500);
}

// ========================================
// THEME MANAGEMENT
// ========================================

function toggleTheme() {
    const newTheme = app.theme === 'light' ? 'dark' : 'light';
    app.theme = newTheme;
    localStorage.setItem('theme', newTheme);
    applyTheme();
}

function applyTheme() {
    const html = document.documentElement;
    const themeBtn = document.getElementById('themeToggle');
    
    if (app.theme === 'dark') {
        document.body.classList.add('dark-mode');
        themeBtn.textContent = '☀️';
    } else {
        document.body.classList.remove('dark-mode');
        themeBtn.textContent = '🌙';
    }
}

// ========================================
// EVENT LISTENERS SETUP
// ========================================

function setupEventListeners() {
    // Theme toggle
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    
    // Auth button
    document.getElementById('authBtn').addEventListener('click', () => openModal('authModal'));
    
    // Navigation
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const sectionId = link.getAttribute('href').substring(1);
            navigateToSection(sectionId);
        });
    });
    
    // Refresh buttons
    document.querySelectorAll('.refresh-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.target;
            if (target === 'dailyVerse') refreshVerse();
            if (target === 'dailyHadith') refreshHadith();
            if (target === 'dailyQuote') refreshQuote();
        });
    });
    
    // Tasbih counter
    document.getElementById('tasbihBtn').addEventListener('click', incrementTasbih);
    document.getElementById('resetTasbih').addEventListener('click', resetTasbih);
    
    // City selector
    document.getElementById('citySelect').addEventListener('change', (e) => {
        loadPrayerTimes(e.target.value);
    });

    const prayerCityInput = document.getElementById('prayerCityInput');
    if (prayerCityInput) {
        prayerCityInput.addEventListener('change', (e) => {
            loadPrayerTimes(e.target.value);
            const homeSelector = document.getElementById('citySelect');
            if (homeSelector) homeSelector.value = e.target.value;
        });
    }
    
    // Quran surah selector (populated dynamically) — open surah in dedicated page
    const surahSelectEl = document.getElementById('surahSelect');
    if (surahSelectEl) {
        surahSelectEl.addEventListener('change', (e) => {
            const val = e.target.value;
            if (val) {
                // navigate to a dedicated surah page for long surahs
                window.location.href = `surah.html?surah=${val}`;
            }
        });
    }

    // Search and filters
    document.getElementById('duaSearch').addEventListener('input', filterDuas);
    document.getElementById('duaCategory').addEventListener('change', filterDuas);
}

// ========================================
// NAVIGATION
// ========================================

function navigateToSection(sectionId) {
    app.currentSection = sectionId;
    
    // Update nav links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href') === `#${sectionId}`) {
            link.classList.add('active');
        }
    });
    
    // Scroll to section
    const section = document.getElementById(sectionId);
    if (section) {
        section.scrollIntoView({ behavior: 'smooth' });
    }
}

function updateNavigation() {
    // Mobile: add navigation to sticky bottom
    if (window.innerWidth <= 768) {
        // Could implement bottom nav for mobile
    }
}

// ========================================
// DASHBOARD UPDATES
// ========================================

function updateDashboard() {
    refreshVerse();
    refreshHadith();
    refreshQuote();
    loadPrayerTimes('dhaka');
    updateHijriDate();
}

function refreshVerse() {
    const verse = quranVerses[Math.floor(Math.random() * quranVerses.length)];
    const container = document.getElementById('dailyVerse');
    container.innerHTML = `
        <p class="arabic">${verse.arabic}</p>
        <p class="bangla">${verse.bangla}</p>
    `;
}

function refreshHadith() {
    const hadith = hadiths[Math.floor(Math.random() * hadiths.length)];
    const container = document.getElementById('dailyHadith');
    container.innerHTML = `
        <p class="hadith-text">"${hadith.text}"</p>
        <p class="hadith-reference">— ${hadith.reference}</p>
    `;
}

function refreshQuote() {
    const quote = islamicQuotes[Math.floor(Math.random() * islamicQuotes.length)];
    document.getElementById('dailyQuote').innerHTML = `<p class="quote-text">"${quote}"</p>`;
}

// ========================================
// Prayer times
// ========================================

async function loadPrayerTimes(city = 'dhaka') {
    const cityKey = prayerApiConfig[city] ? city : 'dhaka';
    const cityName = bangladeshCities[cityKey]?.name || 'ঢাকা';
    const fallback = prayerTimesFallback[cityKey] || prayerTimesFallback.dhaka;

    if (prayerCache[cityKey]?.timings) {
        renderPrayerTimes(cityKey, prayerCache[cityKey].timings, cityName, prayerCache[cityKey].meta);
    }

    try {
        const apiCity = prayerApiConfig[cityKey].city;
        const response = await fetch(`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(apiCity)}&country=Bangladesh&method=2`);
        const data = await response.json();
        const timings = data?.data?.timings;
        const readableDate = data?.data?.date?.readable || '';
        if (!timings) throw new Error('Missing timings');

        prayerCache[cityKey] = { timings, meta: readableDate };
        renderPrayerTimes(cityKey, timings, cityName, readableDate);
    } catch (error) {
        console.error('Prayer API failed, using fallback:', error);
        renderPrayerTimes(cityKey, fallback, cityName, 'Fallback');
    }
}

function renderPrayerTimes(cityKey, timings, cityName, metaText = '') {
    const fajr = timings.Fajr || timings.fajr || '05:30';
    const dhuhr = timings.Dhuhr || timings.dhuhr || '12:30';
    const asr = timings.Asr || timings.asr || '16:30';
    const maghrib = timings.Maghrib || timings.maghrib || '18:45';
    const isha = timings.Isha || timings.isha || '20:00';

    const fieldMap = {
        fajrTime: formatPrayerDisplayTime(fajr),
        dhuhrTime: formatPrayerDisplayTime(dhuhr),
        asrTime: formatPrayerDisplayTime(asr),
        maghribTime: formatPrayerDisplayTime(maghrib),
        ishaTime: formatPrayerDisplayTime(isha),
    };

    Object.entries(fieldMap).forEach(([id, value]) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    });

    const locationEl = document.getElementById('userLocation');
    if (locationEl) {
        locationEl.textContent = metaText ? `${cityName}, বাংলাদেশ • ${metaText}` : `${cityName}, বাংলাদেশ`;
    }

    updateNextPrayer({ fajr, dhuhr, asr, maghrib, isha }, cityKey);
}

function updateNextPrayer(times, cityKey = 'dhaka') {
    const now = getBangladeshNow();
    const prayerList = buildPrayerTimeline(times, now);
    // Sort by target time to ensure correct order
    prayerList.sort((a, b) => a.target.getTime() - b.target.getTime());
    const nextPrayer = prayerList.find(item => item.target > now) || prayerList[0];
    const nextCountdown = document.getElementById('nextPrayerCountdown');
    const nextPrayerInfo = document.getElementById('nextPrayerInfo');
    const remaining = nextPrayer ? formatTimeRemaining(nextPrayer.target.getTime() - now.getTime()) : '00:00:00';

    if (nextCountdown) {
        nextCountdown.innerHTML = `
            <div class="countdown-item">
                <span class="prayer-name">পরবর্তী নামাজ: ${nextPrayer ? nextPrayer.name : '-'}</span>
                <span class="prayer-time">${nextPrayer ? formatPrayerDisplayTime(nextPrayer.time) : '-'}</span>
            </div>
        `;
    }

    if (nextPrayerInfo) {
        nextPrayerInfo.textContent = nextPrayer
            ? `${nextPrayer.name} • ${formatPrayerDisplayTime(nextPrayer.time)} • বাকি ${remaining}`
            : 'কোনো নামাজের তথ্য নেই';
    }
}

function buildPrayerTimeline(times, baseDate = new Date()) {
    const entries = [
        { name: 'ফজর', time: times.fajr || times.Fajr },
        { name: 'যোহর', time: times.dhuhr || times.Dhuhr },
        { name: 'আসর', time: times.asr || times.Asr },
        { name: 'মাগরিব', time: times.maghrib || times.Maghrib },
        { name: 'ইশা', time: times.isha || times.Isha },
    ].filter(item => item.time);

    return entries.map(entry => ({
        ...entry,
        target: parsePrayerTime(entry.time, baseDate),
    }));
}

function parsePrayerTime(timeString, baseDate = new Date()) {
    const [hourPart, minutePart] = String(timeString).split(':');
    const hours = Number(hourPart);
    const minutes = Number(String(minutePart).split(' ')[0]);
    const target = new Date(baseDate);
    target.setSeconds(0, 0);
    target.setHours(hours, minutes, 0, 0);
    if (target < baseDate) {
        target.setDate(target.getDate() + 1);
    }
    return target;
}

function formatTimeRemaining(ms) {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
    const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
}

function formatPrayerDisplayTime(timeString) {
    const timeParts = String(timeString).trim().split(' ');
    const [hoursPart, minutesPart] = timeParts[0].split(':');
    let hours = Number(hoursPart);
    const minutes = String(Number(minutesPart)).padStart(2, '0');
    const meridiem = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    if (hours === 0) hours = 12;
    return `${String(hours).padStart(2, '0')}:${minutes} ${meridiem}`;
}

function openPrayerTimes() {
    navigateToSection('prayer');
}

// ========================================
// REALTIME CLOCK
// ========================================

function updateRealtimeClock() {
    const now = getBangladeshNow();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const clockDisplay = document.getElementById('realtimeClock');
    if (clockDisplay) {
        clockDisplay.textContent = `${hours}:${minutes}:${seconds}`;
    }
}

// ========================================
// QIBLA FINDER
// ========================================

function getQiblaDirection() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                const qiblaDirection = calculateQibla(latitude, longitude);
                updateQiblaCompass(qiblaDirection);
                document.getElementById('qiblaDirection').textContent = 
                    `কিবলার দিক: ${qiblaDirection.toFixed(1)}° (${getDirectionName(qiblaDirection)})`;
            },
            () => {
                document.getElementById('qiblaDirection').textContent = 
                    'অবস্থান অ্যাক্সেস পাওয়া যায়নি। ঢাকার জন্য সেট করা হয়েছে।';
                const dhakaQibla = 291; // Approximate
                updateQiblaCompass(dhakaQibla);
            }
        );
    }
}

function calculateQibla(lat, lng) {
    // Kaaba coordinates
    const kaabaLat = 21.4225;
    const kaabaLng = 39.8262;
    
    // Convert degrees to radians
    const lat1 = lat * Math.PI / 180;
    const lng1 = lng * Math.PI / 180;
    const lat2 = kaabaLat * Math.PI / 180;
    const lng2 = kaabaLng * Math.PI / 180;
    
    const deltaLng = lng2 - lng1;
    
    const y = Math.sin(deltaLng) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - 
              Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLng);
    
    const qibla = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    return qibla;
}

function updateQiblaCompass(angle) {
    const needle = document.getElementById('qiblaNeedle');
    needle.style.transform = `rotate(${angle}deg)`;
}

function getDirectionName(angle) {
    const directions = ['উত্তর', 'উত্তর-পূর্ব', 'পূর্ব', 'দক্ষিণ-পূর্ব', 
                       'দক্ষিণ', 'দক্ষিণ-পশ্চিম', 'পশ্চিম', 'উত্তর-পশ্চিম'];
    const index = Math.round(angle / 45) % 8;
    return directions[index];
}

// ========================================
// ZAKAT CALCULATOR
// ========================================

function calculateZakat() {
    const cash = parseFloat(document.getElementById('cashInput').value) || 0;
    const gold = parseFloat(document.getElementById('goldInput').value) || 0;
    const silver = parseFloat(document.getElementById('silverInput').value) || 0;
    const business = parseFloat(document.getElementById('businessInput').value) || 0;
    
    // Nisab values (2024 estimates)
    const goldNisab = 87.48; // grams
    const silverNisab = 612.36; // grams
    const goldPrice = 6000; // BDT per gram (approximate)
    const silverPrice = 100; // BDT per gram (approximate)
    
    const totalValue = cash + (gold * goldPrice) + (silver * silverPrice) + business;
    const nisabValue = Math.min(goldNisab * goldPrice, silverNisab * silverPrice);
    
    if (totalValue >= nisabValue) {
        const zakat = totalValue * 0.025; // 2.5%
        const result = document.getElementById('zakatResult');
        result.classList.add('active');
        result.innerHTML = `
            <strong>আপনার জাকাত:</strong><br>
            ৳${zakat.toFixed(2)}<br>
            <small>(মোট সম্পদ: ৳${totalValue.toFixed(2)})</small>
        `;
    } else {
        const result = document.getElementById('zakatResult');
        result.classList.add('active');
        result.innerHTML = `
            <strong>দুঃখের বিষয়:</strong><br>
            আপনি এখনও নিসাব পরিমাণ সম্পদের মালিক নন।<br>
            <small>নিসাব মূল্য: ৳${nisabValue.toFixed(2)}</small>
        `;
    }
}

// ========================================
// TASBIH COUNTER
// ========================================

function incrementTasbih() {
    app.tasbihCount++;
    updateTasbihCounter();
    saveTasbihCount();
    
    // Add visual feedback
    const btn = document.getElementById('tasbihBtn');
    btn.style.transform = 'scale(0.95)';
    setTimeout(() => { btn.style.transform = 'scale(1)'; }, 100);
}

function resetTasbih() {
    if (confirm('আপনি কি সত্যিই তাসবীহ গণনা রিসেট করতে চান?')) {
        app.tasbihCount = 0;
        updateTasbihCounter();
        saveTasbihCount();
    }
}

function updateTasbihCounter() {
    document.getElementById('tasbihCount').textContent = app.tasbihCount;
}

function saveTasbihCount() {
    localStorage.setItem('tasbihCount', app.tasbihCount);
}

// ========================================
// ISLAMIC DATE
// ========================================

function updateIslamicDate() {
    const gregorian = new Date();
    const hijri = gregorianToHijri(gregorian);
    
    const hijriMonths = ['মুহাররম', 'সফর', 'রবিউল আউয়াল', 'রবিউল সানি', 
                        'জুমাদা আউয়াল', 'জুমাদা সানি', 'রজব', 'শা\'বান',
                        'রমজান', 'শাওয়াল', 'জুল কাইদাহ', 'জুল হিজ্জাহ'];
    
    const hijriDate = `${hijri.day} ${hijriMonths[hijri.month - 1]} ${hijri.year} হি.`;
    const gregorianDate = gregorian.toLocaleDateString('bn-BD');
    
    document.getElementById('hijriDate').textContent = hijriDate;
    document.getElementById('hijriDisplay').textContent = hijriDate;
    document.getElementById('gregorianDisplay').textContent = gregorianDate;
}

function updateHijriDate() {
    updateIslamicDate();
}

function gregorianToHijri(gregorian) {
    const g_d = gregorian.getDate();
    const g_m = gregorian.getMonth() + 1;
    const g_y = gregorian.getFullYear();
    
    // Calculate Julian Day Number
    const a = Math.floor((14 - g_m) / 12);
    const y = g_y + 4800 - a;
    const m = g_m + 12 * a - 3;
    
    const jdn = g_d + Math.floor((153 * m + 2) / 5) + 365 * y + 
                Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
    
    // Convert JDN to Hijri
    const n = jdn - 1948440 + 0.5;
    const q = Math.floor(n / 10631.5);
    const r = n % 10631.5;
    
    const a2 = Math.floor(r / 354.36667);
    const w = Math.floor((30 * r + 15.5918) / 10631.5918);
    
    const h_y = 30 * q + a2 + 1;
    const h_m = Math.floor((11 * w + 3) / 11) + 1;
    const h_d = Math.floor(r - 29.5001 * (h_m - 1)) + 1;
    
    return {
        day: Math.max(1, Math.min(30, h_d)),
        month: Math.max(1, Math.min(12, h_m)),
        year: h_y
    };
}

// ========================================
// QURAN SECTION
// ========================================

function searchQuran(e) {
    const query = (e.target.value || '').trim().toLowerCase();
    const select = document.getElementById('surahSelect');
    if (!select) return;

    if (!app.surahCatalog || app.surahCatalog.length === 0) {
        return;
    }

    if (!query) {
        renderSurahOptions(app.surahCatalog);
        return;
    }

    const filtered = app.surahCatalog.filter(ch => {
        const numberText = String(ch.number || '');
        const banglaName = String(ch.banglaName || '').toLowerCase();
        const englishName = String(ch.englishName || '').toLowerCase();
        const englishMeaning = String(ch.englishMeaning || '').toLowerCase();
        const arabicName = String(ch.arabicName || '').toLowerCase();

        return numberText.includes(query) ||
            banglaName.includes(query) ||
            englishName.includes(query) ||
            englishMeaning.includes(query) ||
            arabicName.includes(query);
    });

    renderSurahOptions(filtered);
}

function renderSurahOptions(chapters) {
    const select = document.getElementById('surahSelect');
    if (!select) return;

    select.innerHTML = '<option value="">সূরা নির্বাচন করুন</option>';

    if (!chapters || chapters.length === 0) {
        const empty = document.createElement('option');
        empty.value = '';
        empty.textContent = 'কোনো সূরা পাওয়া যায়নি';
        empty.disabled = true;
        select.appendChild(empty);
        return;
    }

    chapters.forEach(ch => {
        const opt = document.createElement('option');
        opt.value = ch.number;
        opt.textContent = `${ch.number}. ${ch.banglaName} — ${ch.englishMeaning}`;
        select.appendChild(opt);
    });
}

function addBookmark(surah, ayah, text) {
    const bookmark = { surah, ayah, text, date: new Date().toISOString() };
    if (!app.bookmarks.some(b => b.surah === surah && b.ayah === ayah)) {
        app.bookmarks.push(bookmark);
        localStorage.setItem('bookmarks', JSON.stringify(app.bookmarks));
        loadBookmarks();
        showNotification('বুকমার্ক যোগ করা হয়েছে!');
    }
}

function loadBookmarks() {
    const container = document.getElementById('bookmarksList');
    if (app.bookmarks.length === 0) {
        container.innerHTML = '<p class="empty-state">কোনো বুকমার্ক নেই। একটি আয়াত বুকমার্ক করুন</p>';
        return;
    }
    
    container.innerHTML = app.bookmarks.map(b => `
        <div class="bookmark-item">
            <p><strong>${b.surah}:${b.ayah}</strong></p>
            <p>${b.text}</p>
            <small>${new Date(b.date).toLocaleDateString('bn-BD')}</small>
        </div>
    `).join('');
}

// ========================================
// QURAN API INTEGRATION
// Fetch full surah list and surah verses (Arabic + Bangla translation)
// Uses https://api.alquran.cloud
// ========================================

async function loadSurahList() {
    try {
        const res = await fetch('https://api.alquran.cloud/v1/surah');
        const json = await res.json();
        const chapters = json.data || [];
        app.surahCatalog = chapters.map(ch => ({
            number: ch.number,
            banglaName: surahBanglaNames[ch.number - 1] || ch.name || '',
            englishName: ch.englishName || '',
            englishMeaning: ch.englishNameTranslation || ch.englishName || '',
            arabicName: ch.name || '',
        }));
        renderSurahOptions(app.surahCatalog);
        initTafsirSection();
    } catch (err) {
        console.error('Failed to load surah list:', err);
        showNotification('সূরা তালিকা লোড করা যায়নি — অনলাইন সংযোগ চেক করুন।');
    }
}

async function loadSurah(surahNumber) {
    const viewer = document.getElementById('quranViewer');
    if (viewer) viewer.innerHTML = '<p class="empty-state">লোড হচ্ছে...</p>';
    try {
        const [arabRes, bnRes] = await Promise.all([
            fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/quran-uthmani`),
            fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/bn.bengali`)
        ]);
        const [arabJson, bnJson] = await Promise.all([arabRes.json(), bnRes.json()]);
        const arabAyahs = (arabJson && arabJson.data && arabJson.data.ayahs) ? arabJson.data.ayahs : [];
        const bnAyahs = (bnJson && bnJson.data && bnJson.data.ayahs) ? bnJson.data.ayahs : [];
        const ayahs = arabAyahs.map((a, i) => ({
            numberInSurah: a.numberInSurah || a.number,
            number: a.number,
            arabic: a.text || '',
            translation: (bnAyahs[i] && bnAyahs[i].text) ? bnAyahs[i].text : '',
        }));

        const title = `${arabJson.data.englishName || ''} — ${arabJson.data.name || ''}`;
        app.currentSurah = { number: surahNumber, title, ayahs };
        renderSurah(title, ayahs);
    } catch (err) {
        console.error('Failed to load surah:', err);
        if (viewer) viewer.innerHTML = '<p class="empty-state">সূরা লোড করা যায়নি। পরে আবার চেষ্টা করুন।</p>';
        showNotification('সূরা লোড করা যায়নি — অনলাইন সংযোগ চেক করুন।');
    }
}

function renderSurah(title, ayahs, isSearchResults = false) {
    const container = document.getElementById('quranViewer');
    if (!container) return;
    const header = `<div class="ayah-card"><h3 style="color:var(--primary-green);">${title}</h3></div>`;
    if (!ayahs || ayahs.length === 0) {
        container.innerHTML = header + '<p class="empty-state">কোনো আয়াত পাওয়া যায়নি।</p>';
        return;
    }

    container.innerHTML = header + ayahs.map(a => `
        <div class="ayah-card">
            <div class="ayah-number">${app.currentSurah.number}:${a.numberInSurah}</div>
            <p class="arabic-text">${a.arabic}</p>
            <p class="bangla-translation">${a.translation || ''}</p>
            <div class="ayah-actions">
                <button class="icon-btn bookmark-btn" title="বুকমার্ক" onclick="addBookmark(${app.currentSurah.number}, ${a.numberInSurah}, '${(a.translation||a.arabic).replace(/'/g, "\\'")}')">🔖</button>
                <button class="icon-btn audio-btn" title="শুনুন">🔊</button>
            </div>
        </div>
    `).join('');
}

function escapeHtml(text) {
    return (text || '').replace(/`/g, '\\`').replace(/\$/g, '\\$');
}

// ========================================
// DUA SECTION
// ========================================

function loadDuas() {
    const container = document.getElementById('duasContainer');
    container.innerHTML = duas.map((dua, index) => `
        <div class="dua-card" data-category="${dua.category}">
            <div class="dua-title">${dua.title}</div>
            <div class="dua-category">${dua.category}</div>
            <div class="dua-content">
                <p><strong>আরবি:</strong> ${dua.content}</p>
                <p><strong>অর্থ:</strong> ${dua.bengaliMeaning}</p>
            </div>
        </div>
    `).join('');
    
    // Add click handlers
    document.querySelectorAll('.dua-card').forEach(card => {
        card.addEventListener('click', function() {
            this.classList.toggle('active');
        });
    });
}

function filterDuas() {
    const searchTerm = document.getElementById('duaSearch').value.toLowerCase();
    const category = document.getElementById('duaCategory').value;
    
    document.querySelectorAll('.dua-card').forEach(card => {
        const categoryMatch = category === 'all' || card.dataset.category === category;
        const titleMatch = card.querySelector('.dua-title').textContent.toLowerCase().includes(searchTerm);
        
        card.style.display = categoryMatch && titleMatch ? 'block' : 'none';
    });
}

// ========================================
// PREMIUM SECTION
// ========================================

function subscribePremium(plan) {
    if (!app.user.isLoggedIn) {
        openModal('authModal');
        return;
    }
    
    const message = `
        আপনি ${
            plan === 'daily' ? '৳2 দৈনিক' :
            plan === 'monthly' ? '৳50 মাসিক' :
            '৳500 বার্ষিক'
        } প্ল্যানের জন্য সাবস্ক্রাইব করতে চলেছেন।
        
        এটি একটি সিমুলেশন। বাস্তব পরিবেশে bKash/Nagad এর সাথে সংযোগ করা হবে।
    `;
    
    alert(message);
    
    // Simulate successful subscription
    app.user.isPremium = true;
    const daysToAdd = plan === 'daily' ? 1 : plan === 'monthly' ? 30 : 365;
    const expiry = new Date();
    expiry.setDate(expiry.getDate() + daysToAdd);
    app.user.premiumExpiry = expiry.toISOString();
    
    localStorage.setItem('user', JSON.stringify(app.user));
    
    showNotification('প্রিমিয়াম সদস্যপদ সফল হয়েছে!');
}

function openPremium() {
    navigateToSection('premium');
}

// ========================================
// AUTHENTICATION
// ========================================

function setupAuthListeners() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    loginForm.addEventListener('submit', handleLogin);
    registerForm.addEventListener('submit', handleRegister);
}

function handleLogin(e) {
    e.preventDefault();
    const email = e.target.querySelector('input[type="email"]').value;
    const password = e.target.querySelector('input[type="password"]').value;
    
    // Simulate login
    app.user.isLoggedIn = true;
    app.user.email = email;
    app.user.name = email.split('@')[0];
    
    localStorage.setItem('user', JSON.stringify(app.user));
    
    updateAuthUI();
    closeModal('authModal');
    showNotification(`স্বাগতম, ${app.user.name}!`);
}

function handleRegister(e) {
    e.preventDefault();
    const name = e.target.querySelector('input[type="text"]').value;
    const email = e.target.querySelectorAll('input[type="email"]')[0].value;
    const password = e.target.querySelectorAll('input[type="password"]')[0].value;
    const confirmPassword = e.target.querySelectorAll('input[type="password"]')[1].value;
    
    if (password !== confirmPassword) {
        alert('পাসওয়ার্ড মেলে না!');
        return;
    }
    
    // Simulate registration and login
    app.user.isLoggedIn = true;
    app.user.name = name;
    app.user.email = email;
    
    localStorage.setItem('user', JSON.stringify(app.user));
    
    updateAuthUI();
    closeModal('authModal');
    showNotification(`স্বাগতম, ${name}! আপনার অ্যাকাউন্ট তৈরি হয়েছে।`);
}

function updateAuthUI() {
    const authBtn = document.getElementById('authBtn');
    if (app.user.isLoggedIn) {
        authBtn.textContent = `${app.user.name} (লগআউট)`;
        authBtn.onclick = logout;
    } else {
        authBtn.textContent = 'লগইন';
        authBtn.onclick = () => openModal('authModal');
    }
}

function logout() {
    if (confirm('আপনি কি সত্যিই লগআউট করতে চান?')) {
        app.user.isLoggedIn = false;
        app.user.isPremium = false;
        localStorage.removeItem('user');
        updateAuthUI();
        showNotification('আপনি লগআউট হয়েছেন।');
    }
}

// ========================================
// MODALS
// ========================================

function openModal(modalId) {
    const modal = document.getElementById(modalId);
    modal.classList.add('active');
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    modal.classList.remove('active');
}

// Close modal when clicking outside
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) {
        e.target.classList.remove('active');
    }
});

function switchTab(tabName) {
    const forms = document.querySelectorAll('.auth-form');
    const buttons = document.querySelectorAll('.tab-btn');
    
    forms.forEach(f => f.classList.remove('active'));
    buttons.forEach(b => b.classList.remove('active'));
    
    if (tabName === 'login') {
        document.getElementById('loginForm').classList.add('active');
        buttons[0].classList.add('active');
    } else {
        document.getElementById('registerForm').classList.add('active');
        buttons[1].classList.add('active');
    }
}

// ========================================
// TAFSIR SECTION
// ========================================

function initTafsirSection() {
    if (app.tafsirInitialized) {
        return;
    }

    // Populate tafsir surah selector from catalog
    const tafsirSurahSelect = document.getElementById('tafsirSurahSelect');
    if (tafsirSurahSelect && app.surahCatalog && app.surahCatalog.length > 0) {
        tafsirSurahSelect.innerHTML = '<option value="">সূরা নির্বাচন করুন</option>';
        app.surahCatalog.forEach(ch => {
            const opt = document.createElement('option');
            opt.value = ch.number;
            opt.textContent = `${ch.number}. ${ch.banglaName} — ${ch.englishMeaning}`;
            tafsirSurahSelect.appendChild(opt);
        });

        // Add event listener to update ayah selector when surah changes
        tafsirSurahSelect.addEventListener('change', (e) => {
            const surahNum = e.target.value;
            if (surahNum) {
                loadTafsirAyahs(surahNum);
            } else {
                const ayahSelect = document.getElementById('tafsirAyahSelect');
                ayahSelect.innerHTML = '<option value="">আয়াত নির্বাচন করুন</option>';
            }
        });

        app.tafsirInitialized = true;
    }
}

function buildHadithbdTafsirUrl(surahNum, ayahNum = '') {
    const baseUrl = `https://www.hadithbd.com/quran/tafsir/?sura=${surahNum}`;
    return ayahNum ? `${baseUrl}#ayat-${ayahNum}` : baseUrl;
}

function toBengaliDigits(value) {
    return String(value).replace(/\d/g, digit => '০১২৩৪৫৬৭৮৯'[digit]);
}

function extractHadithbdAyahBlock(pageText, surahNum, ayahNum) {
    const surahDigits = toBengaliDigits(surahNum);
    const ayahDigits = toBengaliDigits(ayahNum);
    const lines = pageText
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean);

    const currentHeaderPattern = new RegExp(`^\s*${surahDigits}\s*[:：]\s*${ayahDigits}\b`, 'u');
    const nextAyahPattern = new RegExp(`^\s*${surahDigits}\s*[:：]\s*${toBengaliDigits(Number(ayahNum) + 1)}\b`, 'u');

    const headerIndex = lines.findIndex(line => currentHeaderPattern.test(line));
    if (headerIndex === -1) {
        return null;
    }

    let endIndex = lines.length;
    for (let i = headerIndex + 1; i < lines.length; i++) {
        if (nextAyahPattern.test(lines[i])) {
            endIndex = i;
            break;
        }
    }

    const blockLines = lines.slice(headerIndex, endIndex);
    const blockText = blockLines.join('\n');

    const translations = [];
    const tafsirParagraphs = [];
    let currentTafsirSource = '';
    let sawTafsir = false;

    blockLines.forEach(line => {
        if (/^তাফসীরে\s+/u.test(line)) {
            currentTafsirSource = line.replace(/^তাফসীরে\s+/u, '').trim();
            sawTafsir = true;
            return;
        }

        if (!sawTafsir && /^(আল-বায়ান|তাইসিরুল|মুজিবুর রহমান|Sahih International)$/u.test(line)) {
            translations.push(line);
            return;
        }

        if (sawTafsir && currentTafsirSource) {
            const last = tafsirParagraphs[tafsirParagraphs.length - 1];
            if (last && last.source === currentTafsirSource && !/^\d+\./u.test(line) && !/^\[.*\]$/u.test(line)) {
                last.text += ` ${line}`;
            } else if (!/^(\d+\.|\[.*\])$/u.test(line)) {
                tafsirParagraphs.push({ source: currentTafsirSource, text: line });
            }
        }
    });

    const arabicLine = blockLines.find(line => /[\u0600-\u06FF]/.test(line)) || '';

    return {
        header: `${toBengaliDigits(surahNum)} : ${toBengaliDigits(ayahNum)}`,
        arabicLine,
        translations,
        tafsirParagraphs,
        sourceUrl: buildHadithbdTafsirUrl(surahNum, ayahNum),
    };
}

async function loadTafsirAyahs(surahNum) {
    try {
        const res = await fetch(`https://api.alquran.cloud/v1/surah/${surahNum}`);
        const json = await res.json();
        const surah = json.data;
        const ayahCount = surah.numberOfAyahs || 0;

        const ayahSelect = document.getElementById('tafsirAyahSelect');
        ayahSelect.innerHTML = '<option value="">আয়াত নির্বাচন করুন</option>';

        for (let i = 1; i <= ayahCount; i++) {
            const opt = document.createElement('option');
            opt.value = i;
            opt.textContent = `আয়াত ${i}`;
            ayahSelect.appendChild(opt);
        }
    } catch (err) {
        console.error('Failed to load ayahs:', err);
        showNotification('আয়াত লোড করা যায়নি।');
    }
}

async function loadTafsir() {
    const surahNum = document.getElementById('tafsirSurahSelect').value;
    const ayahNum = document.getElementById('tafsirAyahSelect').value;
    const tafsirContent = document.getElementById('tafsirContent');

    if (!surahNum || !ayahNum) {
        tafsirContent.innerHTML = '<div class="empty-state">সূরা এবং আয়াত নির্বাচন করুন।</div>';
        return;
    }

    tafsirContent.innerHTML = '<div class="empty-state">লোড হচ্ছে...</div>';

    try {
        const ayahKey = `${surahNum}:${ayahNum}`;

        const [ayahRes, translationRes, tafsirRes] = await Promise.all([
            fetch(`https://api.alquran.cloud/v1/ayah/${ayahKey}/quran-uthmani`),
            fetch(`https://api.alquran.cloud/v1/ayah/${ayahKey}/bn.bengali`),
            fetch(`https://api.alquran.cloud/v1/ayah/${ayahKey}/ar.muyassar`),
        ]);

        const ayahData = await ayahRes.json();
        const translationData = await translationRes.json();
        const tafsirData = await tafsirRes.json();

        const ayah = ayahData.data;
        const translation = translationData.data;
        const tafsirText = tafsirData.data ? tafsirData.data.text : null;

        if (!ayah) {
            tafsirContent.innerHTML = '<div class="empty-state">আয়াত খুঁজে পাওয়া যায়নি।</div>';
            return;
        }

        let tafsirHtml = '';

        if (tafsirText) {
            tafsirHtml = `<div class="tafsir-source-block">
                    <h4>তাফসীর</h4>
                    <p>${tafsirText}</p>
                </div>`;
        } else {
            // Fallback: try to fetch and parse HadithBD tafsir page and extract the ayah block
            try {
                const hadithUrl = buildHadithbdTafsirUrl(surahNum, ayahNum);
                const pageRes = await fetch(hadithUrl);
                const pageText = await pageRes.text();
                const block = extractHadithbdAyahBlock(pageText, surahNum, ayahNum);
                if (block && (block.tafsirParagraphs && block.tafsirParagraphs.length > 0)) {
                    const paragraphsHtml = block.tafsirParagraphs.map(p => `
                        <div class="tafsir-source-block">
                            <h4>${p.source}</h4>
                            <p>${p.text}</p>
                        </div>
                    `).join('');

                    tafsirHtml = `
                        <div class="tafsir-source-block">
                            <h4>তাফসীর (HadithBD)</h4>
                        </div>
                        ${paragraphsHtml}
                        <p class="tafsir-source-note">উৎস: <a href="${block.sourceUrl}" target="_blank" rel="noopener noreferrer">HadithBD</a></p>
                    `;
                } else if (block && block.translations && block.translations.length > 0) {
                    tafsirHtml = `<div class="tafsir-source-block">
                        <h4>তাফসীর (উৎসে সারসংক্ষেপ)</h4>
                        <p>${block.translations.join(' | ')}</p>
                        <p class="tafsir-source-note">উৎস: <a href="${block.sourceUrl}" target="_blank" rel="noopener noreferrer">HadithBD</a></p>
                    </div>`;
                } else {
                    tafsirHtml = '<div class="empty-state">তাফসীর উপলব্ধ নেই।</div>';
                }
            } catch (e) {
                console.warn('HadithBD fallback failed:', e);
                tafsirHtml = '<div class="empty-state">তাফসীর উপলব্ধ নেই।</div>';
            }
        }

        tafsirContent.innerHTML = `
            <div class="tafsir-card">
                <div class="tafsir-ayah-ref">
                    <strong>সূরা ${surahNum} • আয়াত ${ayahNum}</strong>
                </div>
                <p class="tafsir-source-note">তাফসীর উৎস: alQuran.cloud</p>
                <div class="tafsir-ayah-text" dir="rtl">${ayah.text || ''}</div>
                <div class="tafsir-translation-list">
                    <div class="tafsir-translation-line">${translation?.text || 'অনুবাদ পাওয়া যায়নি।'}</div>
                </div>
                <div class="tafsir-source-list">
                    ${tafsirHtml}
                </div>
                <div class="tafsir-actions">
                    <a class="btn btn-secondary" href="https://quran.com/${surahNum}:${ayahNum}" target="_blank" rel="noopener noreferrer">Quran.com এ খুলুন</a>
                </div>
            </div>
        `;
    } catch (err) {
        console.error('Failed to load tafsir:', err);
        tafsirContent.innerHTML = '<div class="empty-state">তাফসীর লোড করা যায়নি। পরে আবার চেষ্টা করুন।</div>';
    }
}

// ========================================
// FAQ
// ========================================

async function translateTafsir() {
    const tafsirContent = document.getElementById('tafsirContent');

    if (!tafsirContent) return;

    // gather paragraphs inside source blocks (only tafsir, not verse)
    const paras = Array.from(tafsirContent.querySelectorAll('.tafsir-source-list .tafsir-source-block p'))
        .filter(p => p.textContent && p.textContent.trim().length > 0);

    if (paras.length === 0) {
        showNotification('কোন তাফসীর পাঠ উপলব্ধ নেই অনুবাদের জন্য।');
        return;
    }

    // translate using MyMemory API (free, no API key required)
    const origBtn = document.getElementById('tafsirTranslateBtn');
    if (origBtn) { origBtn.disabled = true; origBtn.textContent = 'অনুবাদ হচ্ছে...'; }

    try {
        for (const p of paras) {
            const arabicText = p.textContent.trim();
            
            // Split text into chunks under 500 chars (MyMemory free limit)
            const chunks = [];
            const MAX_CHUNK_SIZE = 450; // slightly under 500 for safety
            let currentChunk = '';
            const sentences = arabicText.split(/(?<=[.!?؟۔])\s+/);
            
            for (const sentence of sentences) {
                if ((currentChunk + sentence).length > MAX_CHUNK_SIZE) {
                    if (currentChunk) chunks.push(currentChunk);
                    currentChunk = sentence;
                } else {
                    currentChunk += (currentChunk ? ' ' : '') + sentence;
                }
            }
            if (currentChunk) chunks.push(currentChunk);
            
            // Translate each chunk and combine results
            const translations = [];
            for (const chunk of chunks) {
                try {
                    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=ar|bn`;
                    const res = await fetch(url);
                    const data = await res.json();
                    if (data && data.responseData && data.responseData.translatedText) {
                        translations.push(data.responseData.translatedText);
                    }
                } catch (e) {
                    console.error('Chunk translation failed:', e);
                }
            }
            
            if (translations.length > 0) {
                const fullTranslation = translations.join(' ');
                const existing = p.parentElement.querySelector('.tafsir-translated-bn');
                if (existing) existing.remove();
                const div = document.createElement('div');
                div.className = 'tafsir-translated-bn';
                div.style.marginTop = '8px';
                div.style.padding = '8px';
                div.style.background = '#f0f7f0';
                div.style.borderLeft = '4px solid #4CAF50';
                div.textContent = fullTranslation;
                p.parentElement.appendChild(div);
            }
        }
        showNotification('তাফসীর অনুবাদ করা হয়েছে।');
    } catch (err) {
        console.error('Translation failed', err);
        showNotification('অনুবাদ ব্যর্থ হয়েছে: ' + (err.message || 'ত্রুটি'));
    } finally {
        const btn = document.getElementById('tafsirTranslateBtn');
        if (btn) { btn.disabled = false; btn.textContent = 'অনুবাদ করুন'; }
    }
}

function setupFAQ() {
    document.querySelectorAll('.faq-question').forEach(btn => {
        btn.addEventListener('click', function() {
            const item = this.parentElement;
            item.classList.toggle('active');
        });
    });
}

// ========================================
// SCROLL TO TOP
// ========================================

function setupScrollToTop() {
    const scrollBtn = document.getElementById('scrollToTop');
    
    window.addEventListener('scroll', () => {
        if (window.pageYOffset > 300) {
            scrollBtn.classList.add('visible');
        } else {
            scrollBtn.classList.remove('visible');
        }
    });
}

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ========================================
// UTILITIES
// ========================================

function showNotification(message) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        background: linear-gradient(135deg, #1B5E20, #2E7D32);
        color: white;
        padding: 15px 25px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
        z-index: 3000;
        animation: slideIn 0.3s ease;
        font-family: 'Noto Sans Bengali', sans-serif;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// ========================================
// PERIODIC UPDATES
// ========================================

// Update prayer countdown and realtime clock every second and refresh city timings periodically
setInterval(() => {
    updateRealtimeClock();
    const city = document.getElementById('citySelect')?.value || document.getElementById('prayerCityInput')?.value || 'dhaka';
    const cached = prayerCache[city];
    if (cached?.timings) {
        updateNextPrayer({
            fajr: cached.timings.Fajr || cached.timings.fajr,
            dhuhr: cached.timings.Dhuhr || cached.timings.dhuhr,
            asr: cached.timings.Asr || cached.timings.asr,
            maghrib: cached.timings.Maghrib || cached.timings.maghrib,
            isha: cached.timings.Isha || cached.timings.isha,
        }, city);
    }
}, 1000);

setInterval(() => {
    const city = document.getElementById('citySelect')?.value || document.getElementById('prayerCityInput')?.value || 'dhaka';
    loadPrayerTimes(city);
}, 15 * 60 * 1000);

// Update Islamic date daily
setInterval(() => {
    updateIslamicDate();
}, 86400000); // 24 hours

// Load user from localStorage
function loadUser() {
    const saved = localStorage.getItem('user');
    if (saved) {
        app.user = { ...app.user, ...JSON.parse(saved) };
        updateAuthUI();
    }
}

// ========================================
// INITIALIZATION COMPLETION
// ========================================

// Load user data and update auth UI when page loads
window.addEventListener('load', () => {
    loadUser();
});

console.log('Bangla Islamic Daily Assistant loaded successfully!');
