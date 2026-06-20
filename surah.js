// surah.js — loads and renders a full surah in a clean standalone view
const PRAYER_NAMES_BN = [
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

function getQueryParam(name) {
    const params = new URLSearchParams(window.location.search);
    return params.get(name);
}

const surahNum = getQueryParam('surah') || '1';

const surahViewer = document.getElementById('quranViewer');
const surahTitleEl = document.getElementById('surahTitle');
const surahTitleHeader = document.getElementById('surahTitleHeader');
const surahInfoEl = document.getElementById('surahInfo');

function toBengaliDigits(num) {
    return String(num).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
}

async function loadFullSurah(num) {
    try {
        surahTitleEl.textContent = 'লোড হচ্ছে...';
        surahViewer.innerHTML = '<p class="text-center text-muted">লোড হচ্ছে...</p>';

        const [arabRes, bnRes, metaRes] = await Promise.all([
            fetch(`https://api.alquran.cloud/v1/surah/${num}/quran-uthmani`),
            fetch(`https://api.alquran.cloud/v1/surah/${num}/bn.bengali`),
            fetch(`https://api.alquran.cloud/v1/surah/${num}`)
        ]);
        const [arabJson, bnJson, metaJson] = await Promise.all([arabRes.json(), bnRes.json(), metaRes.json()]);
        
        const arab = (arabJson && arabJson.data && arabJson.data.ayahs) ? arabJson.data.ayahs : [];
        const bn = (bnJson && bnJson.data && bnJson.data.ayahs) ? bnJson.data.ayahs : [];
        const meta = (metaJson && metaJson.data) ? metaJson.data : null;

        const title = PRAYER_NAMES_BN[num - 1] || (meta ? meta.englishName : `সূরা ${num}`);
        
        surahTitleEl.textContent = title;
        if (surahTitleHeader) surahTitleHeader.textContent = `সূরা ${title}`;
        
        if (meta) {
            surahInfoEl.textContent = `${meta.englishName} • ${meta.revelationType === 'Meccan' ? 'মাক্কী' : 'মাদানী'} • ${toBengaliDigits(meta.numberOfAyahs)} আয়াত`;
        }

        const ayahs = arab.map((a, i) => ({
            numberInSurah: a.numberInSurah || a.number,
            arabic: a.text || '',
            translation: (bn[i] && bn[i].text) ? bn[i].text : ''
        }));

        surahViewer.innerHTML = ayahs.map(a => `
            <div class="ayah-workspace-card">
                <div class="ayah-header">
                    <span>${toBengaliDigits(num)}:${toBengaliDigits(a.numberInSurah)}</span>
                </div>
                <p class="ayah-arabic" dir="rtl">${a.arabic}</p>
                <p class="ayah-translation">${a.translation}</p>
            </div>
        `).join('');

        // Scroll to top
        window.scrollTo(0, 0);
    } catch (err) {
        console.error('Failed to load surah:', err);
        surahViewer.innerHTML = '<p class="text-center text-muted">সূরা লোড করা যায়নি — অনলাইন সংযোগ চেক করুন।</p>';
        surahTitleEl.textContent = 'ত্রুটি';
    }
}

loadFullSurah(surahNum);
