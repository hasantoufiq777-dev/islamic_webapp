// ==========================================================================
// ISLAMIC ASSISTANT - CLIENT APPLICATION SCRIPT
// ==========================================================================

const STATE = {
    token: localStorage.getItem('token') || null,
    user: JSON.parse(localStorage.getItem('user')) || null,
    settings: {
        theme: 'light',
        default_city: 'dhaka',
        translation_pref: 'bn'
    },
    currentSection: 'dashboard',
    
    // Caches and local sync fallbacks (used when logged out)
    bookmarks: JSON.parse(localStorage.getItem('bookmarks_guest')) || [],
    reflections: JSON.parse(localStorage.getItem('reflections_guest')) || [],
    prayerLogs: JSON.parse(localStorage.getItem('prayer_logs_guest')) || [],
    tasbihCount: parseInt(localStorage.getItem('tasbih_count_guest')) || 0,
    tasbihLogs: JSON.parse(localStorage.getItem('tasbih_logs_guest')) || [],
    zakatLogs: JSON.parse(localStorage.getItem('zakat_logs_guest')) || [],
    
    // Quran reader state
    surahCatalog: [],
    currentSurah: null,
    activeAyah: null, // Selected { surah, ayah, text } for Tafsir/Reflections
    tafsirCache: {}
};

// Bangladesh Cities coordinates
const BANGLADESH_CITIES = {
    dhaka: { name: 'ঢাকা', lat: 23.8103, lng: 90.4125, apiCity: 'Dhaka' },
    chittagong: { name: 'চট্টগ্রাম', lat: 22.3569, lng: 91.7832, apiCity: 'Chittagong' },
    sylhet: { name: 'সিলেট', lat: 24.8916, lng: 91.8687, apiCity: 'Sylhet' },
    khulna: { name: 'খুলনা', lat: 22.8456, lng: 89.5403, apiCity: 'Khulna' },
    rajshahi: { name: 'রাজশাহী', lat: 24.3745, lng: 88.5952, apiCity: 'Rajshahi' },
    barisal: { name: 'বরিশাল', lat: 22.7010, lng: 90.3535, apiCity: 'Barisal' }
};

// fallback local prayer times (Dhaka Standard)
const PRAYER_FALLBACK = {
    Fajr: '05:00',
    Dhuhr: '12:30',
    Asr: '16:30',
    Maghrib: '18:45',
    Isha: '20:00'
};

const PRAYER_NAMES_BN = {
    Fajr: 'ফজর',
    Dhuhr: 'যোহর',
    Asr: 'আসর',
    Maghrib: 'মাগরিব',
    Isha: 'ইশা'
};

const STATUS_OPTIONS = ['none', 'prayed', 'congregation', 'missed'];
const BANGLADESH_TIMEZONE_OFFSET = 6 * 60; // UTC+6

// API Base configuration
const API_BASE = window.location.origin;

// ==========================================================================
// CORE INITIALIZATION
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

async function initApp() {
    setupTheme();
    setupNavigation();
    setupAuthListeners();
    setupDuaLibrary();
    setupDuaFilters();
    setupTasbihCounter();
    setupZakatLedger();
    setupQibla();
    setupWorkspaceTabs();
    setupQuranSearch();
    
    // Global timers
    setInterval(updateClocksAndTimers, 1000);
    
    // Load baseline data
    await loadSurahCatalog();
    
    if (STATE.token) {
        await syncWithServer();
    } else {
        updateGuestUI();
    }
    
    // Trigger initial calculation/load
    await updateDashboardData();
    
    console.log('Islamic Assistant Workspace initialized.');
}

// Helper: Get Bangladesh Current Time
function getBangladeshNow() {
    const localNow = new Date();
    const utc = localNow.getTime() + (localNow.getTimezoneOffset() * 60000);
    return new Date(utc + (BANGLADESH_TIMEZONE_OFFSET * 60000));
}

// ==========================================================================
// API CLIENT IMPLEMENTATION
// ==========================================================================

async function apiCall(endpoint, method = 'GET', body = null) {
    const headers = { 'Content-Type': 'application/json' };
    if (STATE.token) {
        headers['Authorization'] = `Bearer ${STATE.token}`;
    }
    
    const config = { method, headers };
    if (body) {
        config.body = JSON.stringify(body);
    }
    
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, config);
        const data = await response.json();
        
        if (!response.ok) {
            if (response.status === 401) {
                // Handle unauthorized / token expired
                handleLogout();
                showNotification('সেশন শেষ হয়েছে, অনুগ্রহ করে আবার লগইন করুন।', 'warning');
            }
            throw new Error(data.error || `HTTP error ${response.status}`);
        }
        return data;
    } catch (err) {
        console.error(`API Call failed to ${endpoint}:`, err);
        throw err;
    }
}

// Sync local cache with backend
async function syncWithServer() {
    try {
        // 1. Get Me / User profile
        const user = await apiCall('/api/auth/me');
        STATE.user = user;
        localStorage.setItem('user', JSON.stringify(user));
        
        // 2. Get Settings
        const settings = await apiCall('/api/settings');
        STATE.settings = settings;
        
        // Apply default city select
        const citySelect = document.getElementById('globalCitySelect');
        const settingsCity = document.getElementById('settingsDefaultCity');
        if (citySelect) citySelect.value = settings.default_city;
        if (settingsCity) settingsCity.value = settings.default_city;
        
        // Apply default translation select
        const settingsTrans = document.getElementById('settingsTranslation');
        if (settingsTrans) settingsTrans.value = settings.translation_pref;
        
        // Apply theme
        if (settings.theme !== STATE.settings.theme) {
            setupTheme(settings.theme);
        }

        // 3. Load user-specific database tables
        STATE.bookmarks = await apiCall('/api/bookmarks');
        STATE.reflections = await apiCall('/api/reflections');
        STATE.tasbihLogs = await apiCall('/api/tasbih');
        STATE.zakatLogs = await apiCall('/api/zakat');
        
        updateAuthUI();
        showNotification('সার্ভার সিঙ্ক সফল হয়েছে।', 'success');
    } catch (err) {
        console.warn('Sync failed, using guest session:', err);
        updateGuestUI();
    }
}

function updateGuestUI() {
    STATE.token = null;
    STATE.user = null;
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    updateAuthUI();
}

// ==========================================================================
// NAVIGATION & VIEW SWITCHING
// ==========================================================================

function setupNavigation() {
    // Desktop & Mobile Navigation Switcher
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const targetSection = item.getAttribute('data-section');
            navigateToSection(targetSection);
        });
    });
    
    // Mobile Drawer Toggle
    const mobileToggle = document.getElementById('mobileToggle');
    const sidebar = document.getElementById('sidebar');
    if (mobileToggle && sidebar) {
        mobileToggle.addEventListener('click', () => {
            sidebar.classList.toggle('open');
        });
    }
    
    // Close sidebar clicking outside on mobile
    document.addEventListener('click', (e) => {
        if (sidebar && sidebar.classList.contains('open')) {
            if (!sidebar.contains(e.target) && e.target !== mobileToggle) {
                sidebar.classList.remove('open');
            }
        }
    });

    // Handle Global City Select changes
    const globalCitySelect = document.getElementById('globalCitySelect');
    if (globalCitySelect) {
        globalCitySelect.addEventListener('change', async (e) => {
            const city = e.target.value;
            STATE.settings.default_city = city;
            
            // Sync setting with backend if logged in
            if (STATE.token) {
                try {
                    await apiCall('/api/settings', 'POST', { default_city: city });
                } catch (e) {
                    console.error('Failed to sync city change', e);
                }
            }
            
            // Re-render relevant dashboards
            await updateDashboardData();
            showNotification(`নামাজের সময়সূচী ${BANGLADESH_CITIES[city].name} অনুযায়ী পরিবর্তিত হয়েছে।`);
        });
    }
}

async function navigateToSection(sectionId) {
    STATE.currentSection = sectionId;
    
    // Update active nav items in sidebar
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('data-section') === sectionId) {
            item.classList.add('active');
        }
    });
    
    // Toggle active sections in viewport
    const sections = document.querySelectorAll('.workspace-section');
    sections.forEach(sec => {
        sec.classList.remove('active');
        if (sec.getAttribute('id') === sectionId) {
            sec.classList.add('active');
        }
    });
    
    // Change Page Title in Header
    const pageTitles = {
        'dashboard': 'ড্যাশবোর্ড',
        'prayer-tracker': 'নামাজ ট্র্যাকার',
        'quran-workspace': 'কোরআন ও তাফসীর',
        'dua-library': 'দোয়া লাইব্রেরি',
        'tasbih-counter': 'তাসবীহ কাউন্টার',
        'zakat-ledger': 'জাকাত লেজার',
        'reflections-list': 'সংরক্ষিত অনুধাবনসমূহ',
        'settings': 'অ্যাপলিকেশন সেটিংস'
    };
    
    const titleEl = document.getElementById('pageTitle');
    if (titleEl) {
        titleEl.textContent = pageTitles[sectionId] || 'Islamic Assistant';
    }
    
    // Load section-specific view logic
    if (sectionId === 'prayer-tracker') {
        renderWeeklyPrayerGrid();
    } else if (sectionId === 'tasbih-counter') {
        renderTasbihHistory();
    } else if (sectionId === 'zakat-ledger') {
        renderZakatHistory();
    } else if (sectionId === 'reflections-list') {
        renderGlobalReflections();
    } else if (sectionId === 'dashboard') {
        await updateDashboardData();
    }
    
    // Close sidebar on mobile after navigating
    const sidebar = document.getElementById('sidebar');
    if (sidebar) sidebar.classList.remove('open');
}

// ==========================================================================
// DESIGN SYSTEM & THEME
// ==========================================================================

function setupTheme(themeOverride = null) {
    const themeBtn = document.getElementById('themeToggleBtn');
    const root = document.body;
    
    let currentTheme = themeOverride || localStorage.getItem('theme') || 'light';
    STATE.settings.theme = currentTheme;
    localStorage.setItem('theme', currentTheme);
    
    if (currentTheme === 'dark') {
        root.classList.add('dark-mode');
        if (themeBtn) themeBtn.textContent = '☀️';
    } else {
        root.classList.remove('dark-mode');
        if (themeBtn) themeBtn.textContent = '🌙';
    }
    
    if (themeBtn && !themeOverride) {
        themeBtn.addEventListener('click', async () => {
            const nextTheme = root.classList.contains('dark-mode') ? 'light' : 'dark';
            setupTheme(nextTheme);
            
            if (STATE.token) {
                try {
                    await apiCall('/api/settings', 'POST', { theme: nextTheme });
                } catch (e) {
                    console.error('Failed to sync theme settings');
                }
            }
        });
    }
}

// ==========================================================================
// USER AUTHENTICATION & SECURITY
// ==========================================================================

function setupAuthListeners() {
    const authBtn = document.getElementById('sidebarAuthBtn');
    const authModal = document.getElementById('authModal');
    const closeModal = document.getElementById('closeAuthModal');
    
    if (authBtn) {
        authBtn.addEventListener('click', () => {
            if (STATE.token) {
                if (confirm('আপনি কি নিশ্চিত যে লগআউট করতে চান?')) {
                    handleLogout();
                }
            } else {
                openAuthModal();
            }
        });
    }
    
    if (closeModal) {
        closeModal.addEventListener('click', () => {
            if (authModal) authModal.classList.remove('active');
        });
    }
    
    // Login Submit
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('loginEmail').value;
            const password = document.getElementById('loginPassword').value;
            
            try {
                const response = await apiCall('/api/auth/register', 'POST'); // just fallback
            } catch (err) {}
            
            try {
                const res = await apiCall('/api/auth/login', 'POST', { email, password });
                STATE.token = res.token;
                STATE.user = res.user;
                localStorage.setItem('token', res.token);
                localStorage.setItem('user', JSON.stringify(res.user));
                
                await syncWithServer();
                if (authModal) authModal.classList.remove('active');
                showNotification(`স্বাগতম, ${res.user.name}! আপনি সফলভাবে লগইন করেছেন।`, 'success');
                loginForm.reset();
            } catch (err) {
                showNotification(err.message || 'লগইন ব্যর্থ হয়েছে। সঠিক ইমেইল ও পাসওয়ার্ড প্রদান করুন।', 'danger');
            }
        });
    }
    
    // Register Submit
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('registerName').value;
            const email = document.getElementById('registerEmail').value;
            const password = document.getElementById('registerPassword').value;
            const confirmPass = document.getElementById('registerConfirmPassword').value;
            
            if (password !== confirmPass) {
                showNotification('পাসওয়ার্ড দুটি মেলেনি!', 'danger');
                return;
            }
            
            try {
                const res = await apiCall('/api/auth/register', 'POST', { name, email, password });
                STATE.token = res.token;
                STATE.user = res.user;
                localStorage.setItem('token', res.token);
                localStorage.setItem('user', JSON.stringify(res.user));
                
                await syncWithServer();
                if (authModal) authModal.classList.remove('active');
                showNotification(`নিবন্ধন সফল হয়েছে, স্বাগতম ${name}!`, 'success');
                registerForm.reset();
            } catch (err) {
                showNotification(err.message || 'নিবন্ধন ব্যর্থ হয়েছে।', 'danger');
            }
        });
    }
    
    // Close modal clicking outside
    document.addEventListener('click', (e) => {
        if (e.target === authModal) {
            authModal.classList.remove('active');
        }
    });
}

function openAuthModal() {
    const authModal = document.getElementById('authModal');
    if (authModal) {
        authModal.classList.add('active');
        setAuthTab('login');
    }
}

function setAuthTab(tab) {
    const btnLogin = document.getElementById('tabBtnLogin');
    const btnRegister = document.getElementById('tabBtnRegister');
    const formLogin = document.getElementById('loginForm');
    const formRegister = document.getElementById('registerForm');
    const modalTitle = document.getElementById('authModalTitle');
    
    if (tab === 'login') {
        btnLogin.classList.add('active');
        btnRegister.classList.remove('active');
        formLogin.classList.add('active');
        formRegister.classList.remove('active');
        modalTitle.textContent = 'অ্যাকাউন্টে লগইন';
    } else {
        btnLogin.classList.remove('active');
        btnRegister.classList.add('active');
        formLogin.classList.remove('active');
        formRegister.classList.add('active');
        modalTitle.textContent = 'নতুন অ্যাকাউন্ট খুলুন';
    }
}

function updateAuthUI() {
    const nameEl = document.getElementById('profileName');
    const roleEl = document.getElementById('profileRole');
    const avatarEl = document.getElementById('userAvatar');
    const authBtn = document.getElementById('sidebarAuthBtn');
    
    if (STATE.token && STATE.user) {
        nameEl.textContent = STATE.user.name;
        roleEl.textContent = STATE.user.is_premium ? 'প্রিমিয়াম সদস্য' : 'ফ্রি সংস্করণ';
        avatarEl.textContent = STATE.user.name.charAt(0).toUpperCase();
        authBtn.textContent = 'লগআউট';
    } else {
        nameEl.textContent = 'অতিথি ব্যবহারকারী';
        roleEl.textContent = 'লগইন করুন';
        avatarEl.textContent = 'G';
        authBtn.textContent = 'লগইন করুন';
    }
}

function handleLogout() {
    STATE.token = null;
    STATE.user = null;
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    
    // Clear caching
    STATE.bookmarks = [];
    STATE.reflections = [];
    STATE.prayerLogs = [];
    STATE.tasbihLogs = [];
    STATE.zakatLogs = [];
    
    updateAuthUI();
    navigateToSection('dashboard');
    showNotification('সফলভাবে লগআউট করা হয়েছে।');
}

// Simulate Premium Subscription
async function handleSimulatePremium(plan) {
    if (!STATE.token) {
        openAuthModal();
        showNotification('প্রিমিয়াম সংস্করণ ব্যবহারের জন্য প্রথমে লগইন করুন।', 'warning');
        return;
    }
    
    try {
        const res = await apiCall('/api/auth/simulate-premium', 'POST', { plan });
        STATE.user.is_premium = 1;
        STATE.user.premium_expiry = res.premium_expiry;
        localStorage.setItem('user', JSON.stringify(STATE.user));
        
        updateAuthUI();
        
        // Update settings premium display banner
        const banner = document.getElementById('settingsPremiumStatus');
        if (banner) {
            const expiryDate = new Date(res.premium_expiry).toLocaleDateString('bn-BD');
            banner.innerHTML = `<p style="color:var(--success-text);">অ্যাক্টিভ: <strong>প্রিমিয়াম সদস্যপদ</strong></p>
                                <small class="text-muted">মেয়াদ শেষ হবে: ${expiryDate}</small>`;
        }
        showNotification('ধন্যবাদ! প্রিমিয়াম সাবস্ক্রিপশন সফলভাবে অনুকরণ করা হয়েছে।', 'success');
    } catch (e) {
        showNotification('সাবস্ক্রিপশন সফল হয়নি, পরে আবার চেষ্টা করুন।', 'danger');
    }
}

// ==========================================================================
// PRAYER TIMES ENGINE (ALADHAN INTEGRATION & LOGS)
// ==========================================================================

const prayerCache = {};
async function getPrayerTimesForDate(cityKey, dateStr) {
    // dateStr in YYYY-MM-DD format
    // aladhan timing expects city, country, method
    const config = BANGLADESH_CITIES[cityKey] || BANGLADESH_CITIES.dhaka;
    const cacheKey = `${cityKey}_${dateStr}`;
    
    if (prayerCache[cacheKey]) {
        return prayerCache[cacheKey];
    }
    
    try {
        // Parse date for API call (DD-MM-YYYY)
        const parts = dateStr.split('-');
        const formattedDate = `${parts[2]}-${parts[1]}-${parts[0]}`;
        const url = `https://api.aladhan.com/v1/timings/${formattedDate}?city=${encodeURIComponent(config.apiCity)}&country=Bangladesh&method=2`;
        const res = await fetch(url);
        const data = await res.json();
        
        if (data && data.data && data.data.timings) {
            const timings = data.data.timings;
            // Clean up unneeded keys
            const cleanTimings = {
                Fajr: timings.Fajr,
                Dhuhr: timings.Dhuhr,
                Asr: timings.Asr,
                Maghrib: timings.Maghrib,
                Isha: timings.Isha
            };
            prayerCache[cacheKey] = cleanTimings;
            return cleanTimings;
        }
        throw new Error('Invalid response structure');
    } catch (e) {
        console.warn('Prayer times API failed, using fallback:', e);
        return PRAYER_FALLBACK;
    }
}

// Convert YYYY-MM-DD and HH:MM to local Date Object
function parsePrayerDateTime(dateString, timeString) {
    const [year, month, day] = dateString.split('-').map(Number);
    const [hour, minute] = timeString.split(':').map(Number);
    // Base timezone offset config
    const targetDate = new Date();
    targetDate.setUTCFullYear(year, month - 1, day);
    targetDate.setUTCHours(hour - 6, minute, 0, 0); // Convert BD time to UTC
    return targetDate;
}

// Real-time top bar date and prayer countdowns
async function updateClocksAndTimers() {
    const now = getBangladeshNow();
    
    // Top Bar Clock Display
    const dateStr = now.toLocaleDateString('bn-BD', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const gregEl = document.getElementById('gregorianDateStr');
    if (gregEl) gregEl.textContent = dateStr;
    
    // Hijri Conversion Display
    const hijri = gregorianToHijri(now);
    const hijriMonths = ['মুহাররম', 'সফর', 'রবিউল আউয়াল', 'রবিউল সানি', 'জুমাদা আউয়াল', 'জুমাদা সানি', 'রজব', 'শা\'বান', 'রমজান', 'শাওয়াল', 'জুল কাইদাহ', 'জুল হিজ্জাহ'];
    const hijriStr = `${toBengaliDigits(hijri.day)} ${hijriMonths[hijri.month - 1]} ${toBengaliDigits(hijri.year)} হিজরী`;
    const hijriEl = document.getElementById('hijriDateStr');
    if (hijriEl) hijriEl.textContent = hijriStr;
    
    // Next prayer calculations on Dashboard
    const city = STATE.settings.default_city;
    const todayStr = formatLocalDateKey(now);
    const timings = await getPrayerTimesForDate(city, todayStr);
    
    // Build Timeline
    const timeline = [];
    Object.entries(timings).forEach(([name, val]) => {
        timeline.push({
            name,
            timeStr: val,
            dateObj: parsePrayerDateTime(todayStr, val)
        });
    });
    
    // Sort timeline chronological
    timeline.sort((a,b) => a.dateObj - b.dateObj);
    
    // Find next prayer
    let nextIndex = timeline.findIndex(item => item.dateObj > now);
    let nextPrayer = null;
    let timeDiffMs = 0;
    let totalWindowMs = 0;
    
    if (nextIndex !== -1) {
        nextPrayer = timeline[nextIndex];
        const prevPrayer = nextIndex > 0 ? timeline[nextIndex - 1] : null;
        timeDiffMs = nextPrayer.dateObj - now;
        
        if (prevPrayer) {
            totalWindowMs = nextPrayer.dateObj - prevPrayer.dateObj;
        } else {
            // between midnight and Fajr
            const yesterdayStr = formatLocalDateKey(new Date(now.getTime() - 86400000));
            const yestTimings = await getPrayerTimesForDate(city, yesterdayStr);
            const yestIsha = parsePrayerDateTime(yesterdayStr, yestTimings.Isha);
            totalWindowMs = nextPrayer.dateObj - yestIsha;
        }
    } else {
        // past Isha, next is tomorrow's Fajr
        const tomorrowStr = formatLocalDateKey(new Date(now.getTime() + 86400000));
        const tomTimings = await getPrayerTimesForDate(city, tomorrowStr);
        nextPrayer = {
            name: 'Fajr',
            timeStr: tomTimings.Fajr,
            dateObj: parsePrayerDateTime(tomorrowStr, tomTimings.Fajr)
        };
        timeDiffMs = nextPrayer.dateObj - now;
        
        const todayIsha = timeline[timeline.length - 1].dateObj;
        totalWindowMs = nextPrayer.dateObj - todayIsha;
    }
    
    // Update Dashboard UI
    const nameEl = document.getElementById('dashNextPrayerName');
    const timerEl = document.getElementById('dashNextPrayerCountdown');
    const timeEl = document.getElementById('dashNextPrayerTime');
    const progressEl = document.getElementById('dashNextPrayerProgress');
    const cityEl = document.getElementById('activeCityBadge');
    
    if (nameEl) nameEl.textContent = PRAYER_NAMES_BN[nextPrayer.name];
    if (timeEl) timeEl.textContent = `সময়সূচী: ${formatMeridiemTime(nextPrayer.timeStr)}`;
    if (cityEl) cityEl.textContent = BANGLADESH_CITIES[city].name;
    
    if (timerEl) {
        const totalSeconds = Math.max(0, Math.floor(timeDiffMs / 1000));
        const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
        const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
        const seconds = String(totalSeconds % 60).padStart(2, '0');
        timerEl.textContent = `${hours}:${minutes}:${seconds}`;
    }
    
    if (progressEl && totalWindowMs > 0) {
        const elapsed = totalWindowMs - timeDiffMs;
        const ratio = Math.max(0, Math.min(100, (elapsed / totalWindowMs) * 100));
        progressEl.style.width = `${ratio}%`;
    }
}

// Load and populate Dashboard and Tracker elements
async function updateDashboardData() {
    // Verse & Hadith setup
    if (document.getElementById('dashVerseBody').children[0].textContent === 'Loading...') {
        refreshVerse();
        refreshHadith();
    }
    
    // Render Today Checklist (for quick logging)
    await renderTodayChecklist();
    
    // Render stats
    updateDashboardStats();
}

async function renderTodayChecklist() {
    const container = document.getElementById('dashPrayerChecklist');
    if (!container) return;
    
    const now = getBangladeshNow();
    const todayStr = formatLocalDateKey(now);
    
    // Fetch logs from server/guest cache
    let logs = [];
    if (STATE.token) {
        try {
            logs = await apiCall(`/api/prayer-logs?startDate=${todayStr}&endDate=${todayStr}`);
        } catch (e) {
            logs = STATE.prayerLogs.filter(l => l.date === todayStr);
        }
    } else {
        logs = STATE.prayerLogs.filter(l => l.date === todayStr);
    }
    
    // Loop over checklist rows in HTML
    const rows = container.querySelectorAll('.checklist-row');
    rows.forEach(row => {
        const prayer = row.getAttribute('data-prayer');
        const currentLog = logs.find(l => l.prayer.toLowerCase() === prayer.toLowerCase());
        const activeStatus = currentLog ? currentLog.status : 'none';
        
        const options = row.querySelectorAll('.chk-opt');
        options.forEach(opt => {
            const status = opt.getAttribute('data-status');
            opt.classList.remove('active');
            if (status === activeStatus) {
                opt.classList.add('active');
            }
            
            // Re-bind click listener
            opt.onclick = async () => {
                const nextStatus = opt.classList.contains('active') ? 'none' : status;
                await logPrayerStatus(todayStr, prayer, nextStatus);
                await renderTodayChecklist();
                updateDashboardStats();
            };
        });
    });
}

async function logPrayerStatus(dateStr, prayer, status) {
    if (STATE.token) {
        try {
            await apiCall('/api/prayer-logs', 'POST', { date: dateStr, prayer, status });
            // Update cache
            const index = STATE.prayerLogs.findIndex(l => l.date === dateStr && l.prayer.toLowerCase() === prayer.toLowerCase());
            if (index !== -1) {
                STATE.prayerLogs[index].status = status;
            } else {
                STATE.prayerLogs.push({ date: dateStr, prayer, status });
            }
        } catch (e) {
            showNotification('নামাজ লগ সিঙ্ক করা যায়নি।', 'danger');
        }
    } else {
        // Guest mode fallback
        const index = STATE.prayerLogs.findIndex(l => l.date === dateStr && l.prayer.toLowerCase() === prayer.toLowerCase());
        if (index !== -1) {
            STATE.prayerLogs[index].status = status;
        } else {
            STATE.prayerLogs.push({ date: dateStr, prayer, status });
        }
        localStorage.setItem('prayer_logs_guest', JSON.stringify(STATE.prayerLogs));
        showNotification('লগ অফলাইনে সংরক্ষণ করা হয়েছে। অ্যাকাউন্টে সিঙ্ক করতে লগইন করুন।', 'warning');
    }
}

// Generate Monday-Sunday range for grid view
async function renderWeeklyPrayerGrid() {
    const tbody = document.getElementById('weeklyPrayerTableBody');
    if (!tbody) return;
    
    tbody.innerHTML = '<tr><td colspan="6" class="text-center">লোড হচ্ছে...</td></tr>';
    
    const now = getBangladeshNow();
    
    // Calculate start of week (Sunday)
    const sunday = new Date(now.getTime());
    const dayOfWeek = sunday.getDay(); // 0 is Sunday, 6 is Saturday
    sunday.setDate(sunday.getDate() - dayOfWeek);
    
    // Create 7 dates list
    const dates = [];
    for (let i = 0; i < 7; i++) {
        const d = new Date(sunday.getTime());
        d.setDate(d.getDate() + i);
        dates.push(formatLocalDateKey(d));
    }
    
    // Fetch logs range
    let logs = [];
    if (STATE.token) {
        try {
            logs = await apiCall(`/api/prayer-logs?startDate=${dates[0]}&endDate=${dates[6]}`);
            STATE.prayerLogs = logs; // sync cache
        } catch (e) {
            logs = STATE.prayerLogs;
        }
    } else {
        logs = STATE.prayerLogs;
    }
    
    // Render rows
    let tableHtml = '';
    let completedCount = 0;
    const totalPrayers = 7 * 5;
    
    dates.forEach(dStr => {
        const dateObj = new Date(dStr);
        const dayLabel = dateObj.toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'numeric' });
        const isToday = dStr === formatLocalDateKey(now);
        
        tableHtml += `<tr class="${isToday ? 'bg-primary-light font-weight-bold' : ''}">
            <td>${dayLabel}</td>
        `;
        
        ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].forEach(pr => {
            const match = logs.find(l => l.date === dStr && l.prayer.toLowerCase() === pr.toLowerCase());
            const status = match ? match.status : 'none';
            
            if (status === 'prayed' || status === 'congregation') {
                completedCount++;
            }
            
            const badgeClass = `status-${status}`;
            const labelMap = { none: 'লগ করুন', prayed: 'আদায়', congregation: 'জামাত', missed: 'কাজা' };
            
            tableHtml += `
                <td>
                    <button class="log-cell-btn ${badgeClass}" onclick="cyclePrayerCellStatus('${dStr}', '${pr}', '${status}')">
                        ${labelMap[status]}
                    </button>
                </td>
            `;
        });
        
        tableHtml += '</tr>';
    });
    
    tbody.innerHTML = tableHtml;
    
    // Update stats highlight
    const ratio = Math.round((completedCount / totalPrayers) * 100);
    const ratioEl = document.getElementById('weeklyCompletionRatio');
    if (ratioEl) ratioEl.textContent = `${toBengaliDigits(ratio)}%`;
}

async function cyclePrayerCellStatus(dateStr, prayer, currentStatus) {
    const currentIndex = STATUS_OPTIONS.indexOf(currentStatus);
    const nextStatus = STATUS_OPTIONS[(currentIndex + 1) % STATUS_OPTIONS.length];
    
    await logPrayerStatus(dateStr, prayer, nextStatus);
    await renderWeeklyPrayerGrid();
}

function updateDashboardStats() {
    const countEl = document.getElementById('dashTodayTasbihCount');
    if (countEl) {
        if (STATE.token) {
            // Count total log count for today
            const todayStr = formatLocalDateKey(getBangladeshNow());
            const todayCount = STATE.tasbihLogs
                .filter(l => l.date === todayStr)
                .reduce((sum, item) => sum + item.count, 0);
            countEl.textContent = toBengaliDigits(todayCount);
        } else {
            countEl.textContent = toBengaliDigits(STATE.tasbihCount);
        }
    }
    
    // Dashboard reflections
    const reflContainer = document.getElementById('dashReflectionsList');
    if (reflContainer) {
        if (STATE.reflections.length === 0) {
            reflContainer.innerHTML = '<p class="empty-text text-muted">কোনো অনুধাবন সংরক্ষণ করা হয়নি।</p>';
        } else {
            const list = STATE.reflections.slice(0, 3).map(r => `
                <div class="compact-list-item" onclick="navigateToSection('reflections-list')">
                    <strong>সূরা ${r.surah}:${r.ayah}</strong>
                    <p class="text-muted text-truncate">${r.text.substring(0, 60)}...</p>
                </div>
            `).join('');
            reflContainer.innerHTML = list;
        }
    }
}

// ==========================================================================
// QURAN WORKSPACE & SPLIT PANE READER
// ==========================================================================

async function loadSurahCatalog() {
    try {
        const res = await fetch('https://api.alquran.cloud/v1/surah');
        const json = await res.json();
        
        // Map Arabic catalog into Bangla display catalog
        const chapters = json.data || [];
        const surahBanglaNames = [
            'আল-ফাতিহা', 'আল-বাকারা', 'আল-ইমরান', 'আন-নিসা', 'আল-মায়িদা', 'আল-আনআম', 'আল-আরাফ', 'আল-আনফাল', 'আত-তাওবা', 'ইউনুস',
            'হুদ', 'ইউসুফ', 'আর-রাদ', 'ইব্রাহিম', 'আল-হিজর', 'আন-নাহল', 'ইসরা', 'আল-কাহফ', 'মারইয়াম', 'তাহা',
            'আন-আম্বিয়া', 'আল-হজ্জ', 'আল-মুমিনুন', 'আন-নুর', 'আল-ফুরকান', "আশ-শু'আরা", 'আন-নামল', 'আল-কাসাস', 'আন-আনকাবুত', 'আর-রুম',
            'লুকমান', 'আস-সাজদাহ', 'আল আহযাব', 'সাবা', 'ফাতির', 'ইয়াসিন', 'আস-সাফ্ফাত', 'সাদ', 'আজ-জুমার', 'গাফির',
            'ফুসিলাত', 'আশ-শুরা', 'আজ-জুখরুফ', 'আদ-দুখান', 'আল-জাথিয়া', 'আল-আহকাফ', 'মুহাম্মদ', 'আল-ফাতহ', 'আল-হুজুরাত', 'কাফ',
            'আদ-যারিয়াত', 'আত-তুর', 'আন-নাজম', 'আল-কামার', 'আর-রহমান', 'আল-ওয়াকিয়া', 'আল-হাদিৎ', 'আল-মুজাদিলা', 'আল-হাশর', 'আল-মুমতাহানা',
            'আস-সাফ', 'আল-জুমুআহ', 'আল-মুনাফিকুন', 'আত-তাগাবুন', 'আত-তালাক', 'আত-তাহরীম', 'আল-মুল্ক', 'আল-ক্বালাম', 'আল-হাক্কা', 'আল-মারিজ',
            'নূহ', 'আল-জিন', 'আল-মুজ্জাম্মিল', 'আল-মুদ্দাসসির', 'আল-কিয়ামাহ', 'আল-ইনসান', 'আল-মুর্সালাত', 'আন-নাবা', 'আন-নাজিয়াত', 'আবাসা',
            'আত-তាកভীর', 'আল-ইনফিতার', 'আল-মুতফিফ্ফীন', 'আল-ইনশিকাক', 'আল-বুরুজ', 'আত-তারিক', 'আল-আলা', 'আল-গাশিয়া', 'আল-ফজর', 'আল-বালাদ',
            'আশ-শামস', 'আল-লাইল', 'আদ-দুহা', 'আশ-শরহ', 'আত-তীন', 'আল-আলাক', 'আল-কদর', 'আল-বায়িন্নাহ', 'আজ-জালজালাহ', 'আল-আদিয়াত',
            'আল-কারিয়া', 'আত-তাকাতুর', 'আল-আসর', 'আল-হুমাজার', 'আল-ফিল', 'কুরাইশ', 'আল-মাউন', 'আল-কাওসার', 'আল-কাফিরুন', 'আন-নাসর',
            'আল-মাসাদ', 'আল-ইখলাস', 'আল-ফালাক', 'আন-নাস'
        ];
        
        STATE.surahCatalog = chapters.map(ch => ({
            number: ch.number,
            banglaName: surahBanglaNames[ch.number - 1] || ch.name,
            englishName: ch.englishName,
            englishMeaning: ch.englishNameTranslation || '',
            arabicName: ch.name,
            ayahCount: ch.numberOfAyahs
        }));
        
        populateSurahSelectors();
    } catch (e) {
        console.error('Failed to load surah catalog:', e);
        showNotification('কোরআনের সূচীপত্র লোড করা যায়নি। অফলাইন মুডে রয়েছেন।', 'danger');
    }
}

function populateSurahSelectors() {
    const selector = document.getElementById('surahSelector');
    if (!selector) return;
    
    selector.innerHTML = '<option value="">সূরা নির্বাচন করুন</option>';
    STATE.surahCatalog.forEach(ch => {
        const opt = document.createElement('option');
        opt.value = ch.number;
        opt.textContent = `${ch.number}. ${ch.banglaName} (${ch.englishName})`;
        selector.appendChild(opt);
    });
    
    selector.onchange = (e) => {
        if (e.target.value) {
            loadSurahWorkspace(e.target.value);
        }
    };
}

async function loadSurahWorkspace(surahNumber) {
    const listContainer = document.getElementById('quranAyahsList');
    if (listContainer) {
        listContainer.innerHTML = '<div class="empty-state"><h4>লোড হচ্ছে...</h4></div>';
    }
    
    try {
        const isBn = STATE.settings.translation_pref === 'bn';
        const translationSet = isBn ? 'bn.bengali' : 'en.ahmedali';
        
        const [arabRes, bnRes] = await Promise.all([
            fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/quran-uthmani`),
            fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/${translationSet}`)
        ]);
        const [arabJson, bnJson] = await Promise.all([arabRes.json(), bnRes.json()]);
        
        const arabAyahs = (arabJson && arabJson.data) ? arabJson.data.ayahs : [];
        const bnAyahs = (bnJson && bnJson.data) ? bnJson.data.ayahs : [];
        
        const ayahs = arabAyahs.map((a, i) => ({
            numberInSurah: a.numberInSurah,
            number: a.number,
            arabic: a.text,
            translation: bnAyahs[i] ? bnAyahs[i].text : ''
        }));
        
        const catalogEntry = STATE.surahCatalog.find(s => s.number == surahNumber);
        STATE.currentSurah = {
            number: surahNumber,
            title: catalogEntry ? catalogEntry.banglaName : `সূরা ${surahNumber}`,
            ayahs
        };
        
        renderQuranAyahs(STATE.currentSurah.title, ayahs);
    } catch (e) {
        console.error('Failed to load surah verses', e);
        if (listContainer) {
            listContainer.innerHTML = '<div class="empty-state"><h3>লোড করা ব্যর্থ হয়েছে।</h3></div>';
        }
    }
}

function renderQuranAyahs(title, ayahs) {
    const container = document.getElementById('quranAyahsList');
    if (!container) return;
    
    let html = `<div class="surah-heading-card"><h3>${title}</h3></div>`;
    
    ayahs.forEach(a => {
        const isBookmarked = STATE.bookmarks.some(b => b.surah == STATE.currentSurah.number && b.ayah == a.numberInSurah);
        const hasNotes = STATE.reflections.some(r => r.surah == STATE.currentSurah.number && r.ayah == a.numberInSurah);
        
        html += `
            <div class="ayah-workspace-card" id="ayahCard-${a.numberInSurah}">
                <div class="ayah-header">
                    <span>${STATE.currentSurah.number}:${a.numberInSurah}</span>
                </div>
                <div class="ayah-arabic" dir="rtl">${a.arabic}</div>
                <div class="ayah-translation">${a.translation}</div>
                <div class="ayah-action-bar">
                    <button class="ayah-action-btn bookmark-btn ${isBookmarked ? 'active' : ''}" 
                        onclick="toggleBookmarkAction(${STATE.currentSurah.number}, ${a.numberInSurah}, '${escapeSingleQuotes(a.translation || a.arabic)}')">
                        ${isBookmarked ? '🔖 বুকমার্ক করা' : '🔖 বুকমার্ক'}
                    </button>
                    <button class="ayah-action-btn" onclick="selectTafsirAyah(${STATE.currentSurah.number}, ${a.numberInSurah})">📖 তাফসীর দেখুন</button>
                    <button class="ayah-action-btn ${hasNotes ? 'active' : ''}" onclick="selectReflectionAyah(${STATE.currentSurah.number}, ${a.numberInSurah})">📝 অনুধাবন / নোট</button>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

function escapeSingleQuotes(str) {
    return str.replace(/'/g, "\\'");
}

// Bookmark toggler
async function toggleBookmarkAction(surah, ayah, text) {
    const isBookmarked = STATE.bookmarks.some(b => b.surah == surah && b.ayah == ayah);
    
    if (isBookmarked) {
        // Delete
        if (STATE.token) {
            try {
                await apiCall(`/api/bookmarks/${surah}/${ayah}`, 'DELETE');
                STATE.bookmarks = STATE.bookmarks.filter(b => !(b.surah == surah && b.ayah == ayah));
            } catch (e) {
                showNotification('বুকমার্ক মুছে ফেলা যায়নি।', 'danger');
            }
        } else {
            STATE.bookmarks = STATE.bookmarks.filter(b => !(b.surah == surah && b.ayah == ayah));
            localStorage.setItem('bookmarks_guest', JSON.stringify(STATE.bookmarks));
        }
        showNotification('বুকমার্ক মুছে ফেলা হয়েছে।');
    } else {
        // Add
        if (STATE.token) {
            try {
                await apiCall('/api/bookmarks', 'POST', { surah, ayah, text });
                STATE.bookmarks.push({ surah, ayah, text });
            } catch (e) {
                showNotification('বুকমার্ক সংরক্ষণ করা যায়নি।', 'danger');
            }
        } else {
            STATE.bookmarks.push({ surah, ayah, text, created_at: new Date().toISOString() });
            localStorage.setItem('bookmarks_guest', JSON.stringify(STATE.bookmarks));
        }
        showNotification('বুকমার্ক সংরক্ষণ করা হয়েছে।', 'success');
    }
    
    // Re-render
    if (STATE.currentSurah && STATE.currentSurah.number == surah) {
        renderQuranAyahs(STATE.currentSurah.title, STATE.currentSurah.ayahs);
    }
}

// Workspace tab manager
function setupWorkspaceTabs() {
    const tabs = document.querySelectorAll('.pane-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            const tabId = tab.getAttribute('data-tab');
            document.querySelectorAll('.pane-tab-content').forEach(c => {
                c.classList.remove('active');
                if (c.getAttribute('id') === tabId) {
                    c.classList.add('active');
                }
            });
        });
    });
}

// Quran Search Engine
function setupQuranSearch() {
    const input = document.getElementById('quranSearchInput');
    if (!input) return;
    
    let debounceTimer = null;
    input.addEventListener('input', (e) => {
        clearTimeout(debounceTimer);
        const query = e.target.value.trim().toLowerCase();
        
        if (query.length < 2) {
            if (STATE.currentSurah) {
                renderQuranAyahs(STATE.currentSurah.title, STATE.currentSurah.ayahs);
            }
            return;
        }
        
        debounceTimer = setTimeout(() => {
            searchQuranContent(query);
        }, 300);
    });
}

function searchQuranContent(query) {
    if (!STATE.currentSurah) return;
    
    const filtered = STATE.currentSurah.ayahs.filter(a => {
        return a.translation.toLowerCase().includes(query) || 
               a.numberInSurah.toString().includes(query);
    });
    
    renderQuranAyahs(`${STATE.currentSurah.title} — অনুসন্ধান ফলাফল`, filtered);
}

// Tafsir Loading API
async function selectTafsirAyah(surah, ayah) {
    // Switch to Tafsir Tab
    const tabBtn = document.querySelector('.pane-tab[data-tab="tafsir-tab"]');
    if (tabBtn) tabBtn.click();
    
    const titleEl = document.getElementById('tafsirTitle');
    const bodyEl = document.getElementById('tafsirBody');
    const transBtn = document.getElementById('translateTafsirBtn');
    
    if (titleEl) titleEl.textContent = `সূরা ${surah} : আয়াত ${ayah}`;
    if (bodyEl) bodyEl.innerHTML = '<p class="text-muted">তাফসীর লোড হচ্ছে...</p>';
    if (transBtn) transBtn.disabled = true;
    
    STATE.activeAyah = { surah, ayah };
    
    try {
        const cacheKey = `${surah}:${ayah}`;
        let tafsirText = '';
        
        // Fetch Arabic Tafsir Al-Muyassar
        const res = await fetch(`https://api.alquran.cloud/v1/ayah/${cacheKey}/ar.muyassar`);
        const json = await res.json();
        
        if (json && json.data && json.data.text) {
            tafsirText = json.data.text;
            if (bodyEl) {
                bodyEl.innerHTML = `
                    <div class="tafsir-source-block">
                        <strong>তাফসীরে আল-মুয়াসসার (আরবি):</strong>
                        <p class="arabic-quote font-italic" dir="rtl" style="margin-top:10px;">${tafsirText}</p>
                    </div>
                `;
            }
            if (transBtn) transBtn.disabled = false;
        } else {
            bodyEl.innerHTML = '<p class="text-muted">দুঃখিত, তাফসীর পাওয়া যায়নি।</p>';
        }
    } catch (e) {
        console.error('Failed to load tafsir', e);
        bodyEl.innerHTML = '<p class="text-muted">তাফসীর লোড করতে অনলাইন সংযোগ চেক করুন।</p>';
    }
}

// Translation Tafsir API MyMemory
const translateTafsirBtn = document.getElementById('translateTafsirBtn');
if (translateTafsirBtn) {
    translateTafsirBtn.onclick = async () => {
        if (!STATE.activeAyah) return;
        
        const bodyEl = document.getElementById('tafsirBody');
        const arabicP = bodyEl.querySelector('.arabic-quote');
        
        if (!arabicP) return;
        
        translateTafsirBtn.disabled = true;
        translateTafsirBtn.textContent = 'অনুবাদ হচ্ছে...';
        
        const textToTranslate = arabicP.textContent;
        
        try {
            const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(textToTranslate)}&langpair=ar|bn`;
            const res = await fetch(url);
            const data = await res.json();
            
            if (data && data.responseData && data.responseData.translatedText) {
                // Remove old translation
                const oldT = bodyEl.querySelector('.tafsir-translated-bn');
                if (oldT) oldT.remove();
                
                const div = document.createElement('div');
                div.className = 'tafsir-translated-bn';
                div.style.cssText = 'margin-top:12px; padding:10px; border-left:3px solid var(--primary); background:var(--none-bg); font-size:11px;';
                div.innerHTML = `<strong>বঙ্গানুবাদ (স্বয়ংক্রিয়):</strong><p style="margin-top:4px;">${data.responseData.translatedText}</p>`;
                bodyEl.appendChild(div);
                
                showNotification('তাফসীর বাংলায় অনুবাদ করা হয়েছে।');
            }
        } catch (e) {
            showNotification('অনুবাদ ব্যর্থ হয়েছে।', 'danger');
        } finally {
            translateTafsirBtn.disabled = false;
            translateTafsirBtn.textContent = 'অনুবাদ করুন (MyMemory API)';
        }
    };
}

// Reflections / Note Editor
function selectReflectionAyah(surah, ayah) {
    const tabBtn = document.querySelector('.pane-tab[data-tab="notes-tab"]');
    if (tabBtn) tabBtn.click();
    
    const titleEl = document.getElementById('reflectionAyahTitle');
    const inputGroup = document.getElementById('reflectionInputGroup');
    const textArea = document.getElementById('reflectionTextArea');
    
    if (titleEl) titleEl.textContent = `আয়াত ${surah}:${ayah} সম্পর্কে অনুধাবন`;
    if (inputGroup) inputGroup.classList.remove('hidden');
    
    STATE.activeAyah = { surah, ayah };
    
    // Load existing reflection
    const match = STATE.reflections.find(r => r.surah == surah && r.ayah == ayah);
    if (textArea) {
        textArea.value = match ? match.text : '';
    }
    
    renderAyahReflectionHistory(surah, ayah);
}

function renderAyahReflectionHistory(surah, ayah) {
    const container = document.getElementById('reflectionHistoryList');
    if (!container) return;
    
    const match = STATE.reflections.find(r => r.surah == surah && r.ayah == ayah);
    if (!match) {
        container.innerHTML = '<p class="text-muted">এই আয়াতের উপরে কোনো নোট নেই।</p>';
    } else {
        container.innerHTML = `
            <div class="reflection-item-row" style="background:var(--none-bg); padding:10px; border-radius:4px;">
                <p class="reflection-item-text" style="font-size:12px;">${match.text}</p>
                <div style="display:flex; justify-content:space-between; margin-top:8px;">
                    <small class="text-muted">${new Date(match.created_at || new Date()).toLocaleDateString('bn-BD')}</small>
                    <button class="btn btn-danger btn-sm" onclick="deleteReflection(${surah}, ${ayah})">মুছুন</button>
                </div>
            </div>
        `;
    }
}

// Save Reflection click handler
const saveReflectionBtn = document.getElementById('saveReflectionBtn');
if (saveReflectionBtn) {
    saveReflectionBtn.onclick = async () => {
        if (!STATE.activeAyah) return;
        const textArea = document.getElementById('reflectionTextArea');
        const text = textArea.value.trim();
        const { surah, ayah } = STATE.activeAyah;
        
        if (!text) {
            showNotification('দয়া করে কিছু নোট টাইপ করুন।', 'warning');
            return;
        }
        
        if (STATE.token) {
            try {
                await apiCall('/api/reflections', 'POST', { surah, ayah, text });
                const index = STATE.reflections.findIndex(r => r.surah == surah && r.ayah == ayah);
                if (index !== -1) {
                    STATE.reflections[index].text = text;
                } else {
                    STATE.reflections.push({ surah, ayah, text, created_at: new Date().toISOString() });
                }
            } catch (e) {
                showNotification('অনুধাবন সংরক্ষণ করা যায়নি।', 'danger');
                return;
            }
        } else {
            const index = STATE.reflections.findIndex(r => r.surah == surah && r.ayah == ayah);
            if (index !== -1) {
                STATE.reflections[index].text = text;
            } else {
                STATE.reflections.push({ surah, ayah, text, created_at: new Date().toISOString() });
            }
            localStorage.setItem('reflections_guest', JSON.stringify(STATE.reflections));
        }
        
        showNotification('অনুধাবন সফলভাবে সংরক্ষিত হয়েছে।', 'success');
        renderAyahReflectionHistory(surah, ayah);
        updateDashboardStats();
        
        // Re-render ayah list to update button state
        if (STATE.currentSurah && STATE.currentSurah.number == surah) {
            renderQuranAyahs(STATE.currentSurah.title, STATE.currentSurah.ayahs);
        }
    };
}

async function deleteReflection(surah, ayah) {
    if (!confirm('আপনি কি এই নোটটি ডিলিট করতে চান?')) return;
    
    if (STATE.token) {
        try {
            await apiCall(`/api/reflections/${surah}/${ayah}`, 'DELETE');
            STATE.reflections = STATE.reflections.filter(r => !(r.surah == surah && r.ayah == ayah));
        } catch (e) {
            showNotification('নোটটি মোছা সম্ভব হয়নি।', 'danger');
            return;
        }
    } else {
        STATE.reflections = STATE.reflections.filter(r => !(r.surah == surah && r.ayah == ayah));
        localStorage.setItem('reflections_guest', JSON.stringify(STATE.reflections));
    }
    
    showNotification('নোটটি ডিলিট করা হয়েছে।');
    
    const textArea = document.getElementById('reflectionTextArea');
    if (textArea) textArea.value = '';
    
    renderAyahReflectionHistory(surah, ayah);
    updateDashboardStats();
    
    if (STATE.currentSurah && STATE.currentSurah.number == surah) {
        renderQuranAyahs(STATE.currentSurah.title, STATE.currentSurah.ayahs);
    }
}

// Render Global Reflections List view
function renderGlobalReflections() {
    const grid = document.getElementById('reflectionsListGrid');
    if (!grid) return;
    
    if (STATE.reflections.length === 0) {
        grid.innerHTML = '<p class="text-muted text-center">কোনো সংরক্ষিত অনুধাবন পাওয়া যায়নি।</p>';
        return;
    }
    
    const listHtml = STATE.reflections.map(r => `
        <div class="reflection-item-row" style="background:var(--bg-card); border:1px solid var(--border-color); border-radius:4px; padding:12px; margin-bottom:8px;">
            <div class="reflection-meta-label">সূরা ${r.surah} : আয়াত ${r.ayah}</div>
            <p class="reflection-item-text" style="margin-bottom:8px;">${r.text}</p>
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <small class="text-muted">${new Date(r.created_at || new Date()).toLocaleDateString('bn-BD')}</small>
                <div style="display:flex; gap:6px;">
                    <button class="btn btn-secondary btn-sm" onclick="openQuranWorkspaceToAyah(${r.surah}, ${r.ayah})">কোরআনে দেখুন</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteGlobalReflection(${r.surah}, ${r.ayah})">মুছুন</button>
                </div>
            </div>
        </div>
    `).join('');
    
    grid.innerHTML = listHtml;
}

async function deleteGlobalReflection(surah, ayah) {
    await deleteReflection(surah, ayah);
    renderGlobalReflections();
}

function openQuranWorkspaceToAyah(surah, ayah) {
    navigateToSection('quran-workspace');
    const selector = document.getElementById('surahSelector');
    if (selector) {
        selector.value = surah;
        loadSurahWorkspace(surah).then(() => {
            // Scroll to that ayah element
            const el = document.getElementById(`ayahCard-${ayah}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                el.classList.add('active');
                setTimeout(() => el.classList.remove('active'), 2000);
            }
        });
    }
}

// ==========================================================================
// DUA LIBRARY
// ==========================================================================

const DUAS_COLLECTION = [
    { title: "ঘুম থেকে ওঠার দোয়া", category: "morning", content: "الحمد لله الذي أحيانا بعد ما أماتنا وإليه النشور", meaning: "সমস্ত প্রশংসা আল্লাহর জন্য, যিনি আমাদেরকে মারার পর জীবিত করলেন, এবং তাঁর দিকেই পুনরুত্থান।" },
    { title: "ঘর থেকে বের হওয়ার দোয়া", category: "morning", content: "بسم الله توكلت على الله ولا حول ولا قوة إلا بالله", meaning: "আল্লাহর নামে, আল্লাহর ওপর ভরসা করলাম। আল্লাহর সাহায্য ছাড়া গুনাহ থেকে বাঁচার এবং নেক কাজ করার কোনো শক্তি নেই।" },
    { title: "সন্ধ্যার ইস্তিগফার", category: "evening", content: "اللهم أنت ربي لا إله إلا أنت خلقتني وأنا عبدك...", meaning: "হে আল্লাহ, তুমি আমার রব, তুমি ছাড়া কোনো উপাস্য নেই। তুমি আমাকে সৃষ্টি করেছ..." },
    { title: "সালাতের পর তাসবীহ", category: "prayer", content: "أستغفر الله، أستغفر الله، أستغفر الله...", meaning: "আমি আল্লাহর নিকট ক্ষমা প্রার্থনা করছি (তিনবার)..." },
    { title: "ইফতারের দোয়া", category: "ramadan", content: "ذهب الظمأ وابتلت العروق وثبت الأجر إن شاء الله", meaning: "পিপাসা দূরীভূত হয়েছে, শিরা উপশিরা সিক্ত হয়েছে এবং আল্লাহ চাহেন তো পুরস্কার নির্ধারিত হয়েছে।" },
    { title: "ভ্রমণ শুরুর দোয়া", category: "travel", content: "سبحان الذي سخر لنا هذا وما كنا له مقرنين...", meaning: "পবিত্র সেই মহান সত্তা, যিনি এগুলোকে আমাদের বশীভূত করে দিয়েছেন, অথচ আমরা একে বশীভূত করতে পারতাম না।" }
];

function setupDuaLibrary() {
    renderDuas(DUAS_COLLECTION);
}

function renderDuas(collection) {
    const grid = document.getElementById('duaGrid');
    if (!grid) return;
    
    grid.innerHTML = collection.map(d => `
        <div class="dua-card">
            <span class="dua-tag">${d.category}</span>
            <h3 class="dua-title">${d.title}</h3>
            <div class="dua-content">
                <p class="dua-arabic" dir="rtl">${d.content}</p>
                <p class="text-muted" style="margin-top:8px;">অর্থ: ${d.meaning}</p>
            </div>
        </div>
    `).join('');
}

function setupDuaFilters() {
    // Search
    const search = document.getElementById('duaSearchInput');
    const categories = document.getElementById('duaCategories');
    
    if (search) {
        search.oninput = (e) => {
            const query = e.target.value.toLowerCase().trim();
            const filtered = DUAS_COLLECTION.filter(d => d.title.toLowerCase().includes(query) || d.meaning.toLowerCase().includes(query));
            renderDuas(filtered);
        };
    }
    
    if (categories) {
        const chips = categories.querySelectorAll('.category-chip');
        chips.forEach(chip => {
            chip.onclick = () => {
                chips.forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
                
                const cat = chip.getAttribute('data-category');
                if (cat === 'all') {
                    renderDuas(DUAS_COLLECTION);
                } else {
                    const filtered = DUAS_COLLECTION.filter(d => d.category === cat);
                    renderDuas(filtered);
                }
            };
        });
    }
}

// ==========================================================================
// TASBIH COUNTER WORKSPACE
// ==========================================================================

function setupTasbihCounter() {
    const tapBtn = document.getElementById('tasbihTapBtn');
    const counterVal = document.getElementById('tasbihCounterVal');
    const resetBtn = document.getElementById('tasbihResetBtn');
    const saveBtn = document.getElementById('tasbihSaveBtn');
    
    if (tapBtn && counterVal) {
        tapBtn.onclick = () => {
            if (STATE.token) {
                // Cache locally, sync on save
                STATE.tasbihCount++;
                counterVal.textContent = STATE.tasbihCount;
            } else {
                STATE.tasbihCount++;
                counterVal.textContent = STATE.tasbihCount;
                localStorage.setItem('tasbih_count_guest', STATE.tasbihCount);
            }
        };
    }
    
    if (resetBtn && counterVal) {
        resetBtn.onclick = () => {
            if (confirm('আপনি কি কাউন্টার রিসেট করতে চান?')) {
                STATE.tasbihCount = 0;
                counterVal.textContent = 0;
                if (!STATE.token) localStorage.setItem('tasbih_count_guest', 0);
            }
        };
    }
    
    if (saveBtn) {
        saveBtn.onclick = async () => {
            if (STATE.tasbihCount === 0) {
                showNotification('সংরক্ষণ করার মতো কোনো জিকির সংখ্যা নেই।', 'warning');
                return;
            }
            
            const select = document.getElementById('dhikrSelect');
            const dhikr = select ? select.value : 'General Dhikr';
            const todayStr = formatLocalDateKey(getBangladeshNow());
            
            if (STATE.token) {
                try {
                    await apiCall('/api/tasbih', 'POST', { date: todayStr, dhikr, count: STATE.tasbihCount });
                    STATE.tasbihCount = 0;
                    if (counterVal) counterVal.textContent = 0;
                    
                    // Reload logs
                    STATE.tasbihLogs = await apiCall('/api/tasbih');
                    renderTasbihHistory();
                    updateDashboardStats();
                    showNotification('জিকির সেশন সফলভাবে ডাটাবেজে সংরক্ষণ করা হয়েছে।', 'success');
                } catch (e) {
                    showNotification('জিকির সেভ করতে সমস্যা হয়েছে।', 'danger');
                }
            } else {
                STATE.tasbihLogs.push({ date: todayStr, dhikr, count: STATE.tasbihCount });
                localStorage.setItem('tasbih_logs_guest', JSON.stringify(STATE.tasbihLogs));
                STATE.tasbihCount = 0;
                if (counterVal) counterVal.textContent = 0;
                localStorage.setItem('tasbih_count_guest', 0);
                
                renderTasbihHistory();
                updateDashboardStats();
                showNotification('জিকির অফলাইনে সেভ করা হয়েছে। ডাটাবেজে সিঙ্ক করার জন্য লগইন করুন।', 'warning');
            }
        };
    }
}

function renderTasbihHistory() {
    const tbody = document.getElementById('tasbihHistoryBody');
    if (!tbody) return;
    
    if (STATE.tasbihLogs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" class="text-center text-muted">কোনো রেকর্ড নেই</td></tr>';
        return;
    }
    
    const rows = STATE.tasbihLogs.map(l => `
        <tr>
            <td>${new Date(l.date).toLocaleDateString('bn-BD')}</td>
            <td>${l.dhikr}</td>
            <td>${toBengaliDigits(l.count)} বার</td>
        </tr>
    `).join('');
    tbody.innerHTML = rows;
}

// ==========================================================================
// ZAKAT LEDGER WORKSPACE
// ==========================================================================

const NISAB_GOLD_G = 87.48;
const NISAB_SILVER_G = 612.36;
const PRICE_GOLD_BDT = 11000;  // Modern estimates
const PRICE_SILVER_BDT = 150;

function setupZakatLedger() {
    const calcBtn = document.getElementById('calculateZakatBtn');
    if (calcBtn) {
        calcBtn.onclick = async () => {
            const gold = parseFloat(document.getElementById('goldWeightInput').value) || 0;
            const silver = parseFloat(document.getElementById('silverWeightInput').value) || 0;
            const cash = parseFloat(document.getElementById('cashValInput').value) || 0;
            const business = parseFloat(document.getElementById('businessValInput').value) || 0;
            const note = document.getElementById('zakatNoteInput').value.trim();
            
            const totalValue = cash + business + (gold * PRICE_GOLD_BDT) + (silver * PRICE_SILVER_BDT);
            const goldNisabValue = NISAB_GOLD_G * PRICE_GOLD_BDT;
            const silverNisabValue = NISAB_SILVER_G * PRICE_SILVER_BDT;
            const activeNisab = Math.min(goldNisabValue, silverNisabValue);
            
            const eligible = totalValue >= activeNisab;
            const zakatOwed = eligible ? totalValue * 0.025 : 0;
            
            const alertBox = document.getElementById('zakatResultAlert');
            if (alertBox) {
                if (eligible) {
                    alertBox.className = 'zakat-summary-alert eligible';
                    alertBox.innerHTML = `
                        <h3>আপনার যাকাত হিসাব</h3>
                        <p>আপনার মোট যাকাতযোগ্য সম্পদ নিসাব সীমা (৳${activeNisab.toLocaleString('bn-BD')}) অতিক্রম করেছে।</p>
                        <div class="zakat-highlight-amount">৳${zakatOwed.toLocaleString('bn-BD')}</div>
                        <p class="text-muted">আপনার প্রদেয় যাকাত (২.৫% হারে)</p>
                    `;
                } else {
                    alertBox.className = 'zakat-summary-alert';
                    alertBox.innerHTML = `
                        <h3>নিসাবে পৌঁছায়নি</h3>
                        <p>আপনার মোট সম্পদ (৳${totalValue.toLocaleString('bn-BD')}) নিসাব সীমার নিচে রয়েছে।</p>
                        <p class="text-muted">আপনার কোনো প্রদেয় যাকাত নেই।</p>
                    `;
                }
            }
            
            // Save calculation to DB or cache
            const todayStr = formatLocalDateKey(getBangladeshNow());
            const record = {
                date: todayStr,
                cash,
                gold,
                silver,
                business,
                total_value: totalValue,
                zakat_owed: zakatOwed,
                note
            };
            
            if (STATE.token) {
                try {
                    await apiCall('/api/zakat', 'POST', record);
                    STATE.zakatLogs = await apiCall('/api/zakat');
                } catch (e) {
                    showNotification('যাকাত লগ ডাটাবেজে সংরক্ষণ করা যায়নি।', 'danger');
                }
            } else {
                record.id = Date.now();
                STATE.zakatLogs.unshift(record);
                localStorage.setItem('zakat_logs_guest', JSON.stringify(STATE.zakatLogs));
                showNotification('যাকাত লগ অফলাইনে সেভ হয়েছে।', 'warning');
            }
            
            renderZakatHistory();
            document.getElementById('zakatNoteInput').value = '';
        };
    }
}

function renderZakatHistory() {
    const tbody = document.getElementById('zakatHistoryBody');
    if (!tbody) return;
    
    if (STATE.zakatLogs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">কোনো রেকর্ড নেই</td></tr>';
        return;
    }
    
    const rows = STATE.zakatLogs.map(l => `
        <tr>
            <td>${new Date(l.date).toLocaleDateString('bn-BD')}</td>
            <td>৳${l.total_value.toLocaleString('bn-BD')}</td>
            <td><strong>৳${l.zakat_owed.toLocaleString('bn-BD')}</strong></td>
            <td>${l.note || '-'}</td>
            <td>
                <button class="btn btn-danger btn-sm" onclick="deleteZakatLog(${l.id})">মুছুন</button>
            </td>
        </tr>
    `).join('');
    tbody.innerHTML = rows;
}

async function deleteZakatLog(id) {
    if (!confirm('আপনি কি যাকাত রেকর্ডটি মুছে ফেলতে চান?')) return;
    
    if (STATE.token) {
        try {
            await apiCall(`/api/zakat/${id}`, 'DELETE');
            STATE.zakatLogs = STATE.zakatLogs.filter(l => l.id !== id);
        } catch (e) {
            showNotification('মুছে ফেলা সম্ভব হয়নি।', 'danger');
            return;
        }
    } else {
        STATE.zakatLogs = STATE.zakatLogs.filter(l => l.id !== id);
        localStorage.setItem('zakat_logs_guest', JSON.stringify(STATE.zakatLogs));
    }
    
    showNotification('যাকাত হিসাব রেকর্ড মুছে ফেলা হয়েছে।');
    renderZakatHistory();
}

// ==========================================================================
// SETTINGS preference management
// ==========================================================================

const saveSettingsBtn = document.getElementById('saveSettingsBtn');
if (saveSettingsBtn) {
    saveSettingsBtn.onclick = async () => {
        const city = document.getElementById('settingsDefaultCity').value;
        const trans = document.getElementById('settingsTranslation').value;
        
        STATE.settings.default_city = city;
        STATE.settings.translation_pref = trans;
        
        // Sync City with top selection
        const globalCity = document.getElementById('globalCitySelect');
        if (globalCity) globalCity.value = city;
        
        if (STATE.token) {
            try {
                await apiCall('/api/settings', 'POST', { default_city: city, translation_pref: trans });
                showNotification('সেটিংস সফলভাবে সিঙ্ক ও সংরক্ষিত হয়েছে।', 'success');
            } catch (e) {
                showNotification('সেটিংস সিঙ্ক ব্যর্থ হয়েছে।', 'danger');
            }
        } else {
            showNotification('সেটিংস ব্রাউজারে সংরক্ষিত হয়েছে।', 'warning');
        }
        
        await updateDashboardData();
        if (STATE.currentSurah) {
            loadSurahWorkspace(STATE.currentSurah.number);
        }
    };
}

// ==========================================================================
// QIBLA COMPASS ENGINE (GEOLOCATION API)
// ==========================================================================

function setupQibla() {
    // Initial fetch
    triggerQiblaFetch();
}

function triggerQiblaFetch() {
    const textEl = document.getElementById('settingsQiblaText');
    if (!textEl) return;
    
    textEl.textContent = 'অবস্থান সন্ধান করছে...';
    
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const { latitude, longitude } = pos.coords;
                const angle = calculateQibla(latitude, longitude);
                
                const needle = document.getElementById('settingsQiblaNeedle');
                if (needle) needle.style.transform = `rotate(${angle}deg)`;
                textEl.textContent = `কিবলা কোণ: ${toBengaliDigits(angle.toFixed(1))}° (${getDirectionNameBn(angle)})`;
            },
            () => {
                // Fallback Dhaka
                const dhakaAngle = 291.5;
                const needle = document.getElementById('settingsQiblaNeedle');
                if (needle) needle.style.transform = `rotate(${dhakaAngle}deg)`;
                textEl.textContent = `অবস্থান পাওয়া যায়নি। ঢাকা (ডিফল্ট): ${toBengaliDigits(dhakaAngle.toFixed(1))}° (পশ্চিম-উত্তর)`;
            }
        );
    }
}

function calculateQibla(lat, lng) {
    const kaabaLat = 21.4225;
    const kaabaLng = 39.8262;
    
    const lat1 = lat * Math.PI / 180;
    const lng1 = lng * Math.PI / 180;
    const lat2 = kaabaLat * Math.PI / 180;
    const lng2 = kaabaLng * Math.PI / 180;
    
    const deltaLng = lng2 - lng1;
    const y = Math.sin(deltaLng) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLng);
    
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

function getDirectionNameBn(angle) {
    const directions = ['উত্তর', 'উত্তর-পূর্ব', 'পূর্ব', 'দক্ষিণ-পূর্ব', 'দক্ষিণ', 'দক্ষিণ-পশ্চিম', 'পশ্চিম', 'উত্তর-পশ্চিম'];
    const idx = Math.round(angle / 45) % 8;
    return directions[idx];
}

// ==========================================================================
// REFRESH VERSES & HADITHS DYNAMIC SELECTION
// ==========================================================================

const CORE_VERSES = [
    { arabic: "الحمد لله رب العالمين", translation: "সমস্ত প্রশংসা আল্লাহর জন্য, যিনি জগৎসমূহের প্রতিপালক।" },
    { arabic: "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ", translation: "আল্লাহ - তিনি ছাড়া কোনো সত্য উপাস্য নেই, তিনি চিরঞ্জীব, সর্বসত্তার ধারক।" },
    { arabic: "قُلْ هُوَ اللَّهُ أَحَدٌ", translation: "বলুন, তিনি আল্লাহ, একক-অদ্বিতীয়।" }
];

const CORE_HADITHS = [
    { text: "সবচেয়ে ভালো আমল হল আল্লাহর জন্য ভালোবাসা এবং তাঁর জন্য বিদ্বেষ করা।", ref: "বুখারী" },
    { text: "নিশ্চয়ই কাজের প্রতিদান নিয়তের ওপর নির্ভরশীল।", ref: "বুখারী ও মুসলিম" },
    { text: "জ্ঞান অর্জন করা প্রতিটি মুসলিম নর-নারীর জন্য ফরজ কর্তব্য।", ref: "ইবনে মাজাহ" }
];

function refreshVerse() {
    const v = CORE_VERSES[Math.floor(Math.random() * CORE_VERSES.length)];
    const arEl = document.querySelector('#dashVerseBody .arabic-quote');
    const bnEl = document.querySelector('#dashVerseBody .bengali-quote');
    if (arEl) arEl.textContent = v.arabic;
    if (bnEl) bnEl.textContent = v.translation;
}

function refreshHadith() {
    const h = CORE_HADITHS[Math.floor(Math.random() * CORE_HADITHS.length)];
    const txtEl = document.querySelector('#dashHadithBody .bengali-quote');
    const refEl = document.getElementById('dashHadithRef');
    if (txtEl) txtEl.textContent = `"${h.text}"`;
    if (refEl) refEl.textContent = `— ${h.ref}`;
}

// ==========================================================================
// GENERAL UTILITY FUNCTIONS
// ==========================================================================

function formatLocalDateKey(dateObj) {
    // Returns YYYY-MM-DD in local time
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function toBengaliDigits(num) {
    return String(num).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
}

function formatMeridiemTime(time24) {
    if (!time24) return '--:--';
    const [hStr, mStr] = time24.split(':');
    let h = parseInt(hStr);
    const m = mStr.padStart(2, '0');
    const period = h >= 12 ? 'অপরাহ্ন' : 'পূর্বাহ্ন';
    h = h % 12 || 12;
    return `${toBengaliDigits(h)}:${toBengaliDigits(m)} ${period}`;
}

function showNotification(message, type = 'success') {
    const toast = document.getElementById('toastNotification');
    if (!toast) return;
    
    toast.textContent = message;
    
    // Color coding border based on type
    const colors = {
        success: 'var(--success)',
        warning: 'var(--warning)',
        danger: 'var(--danger)',
        info: 'var(--primary)'
    };
    toast.style.borderLeftColor = colors[type] || colors.success;
    
    toast.classList.add('active');
    setTimeout(() => {
        toast.classList.remove('active');
    }, 3000);
}

// Hijri conversion algorithm
function gregorianToHijri(date) {
    const jd = Math.floor(date.getTime() / 86400000) + 2440588 - 0.5;
    const l = Math.floor(jd) - 1948440 + 385;
    const n = Math.floor((l - 1) / 10631);
    const r = l - 1 - 10631 * n;
    let y = 30 * n + Math.floor((30 * r + 15) / 10631) + 1;
    let m = Math.floor((11 * (r - Math.floor((10631 * (y - 30 * n - 1) + 15) / 30)) + 3) / 11) + 1;
    let d = r - Math.floor((10631 * (y - 30 * n - 1) + 15) / 30) - Math.floor((29.5001 * (m - 1))) + 1;
    
    return { day: Math.max(1, d), month: Math.max(1, m), year: y };
}
