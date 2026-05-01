// surah.js — loads and renders a full surah based on ?surah=NUMBER

function getQueryParam(name) {
    const params = new URLSearchParams(window.location.search);
    return params.get(name);
}

const surahNum = getQueryParam('surah') || '1';

const surahViewer = document.getElementById('quranViewer');
const surahTitleEl = document.getElementById('surahTitle');
const surahInfoEl = document.getElementById('surahInfo');

async function loadFullSurah(num) {
    try {
        surahTitleEl.textContent = 'লোড হচ্ছে...';
        surahViewer.innerHTML = '<p class="empty-state">লোড হচ্ছে...</p>';

        const [arabRes, bnRes, metaRes] = await Promise.all([
            fetch(`https://api.alquran.cloud/v1/surah/${num}/quran-uthmani`),
            fetch(`https://api.alquran.cloud/v1/surah/${num}/bn.bengali`),
            fetch(`https://api.alquran.cloud/v1/surah/${num}`)
        ]);
        const [arabJson, bnJson, metaJson] = await Promise.all([arabRes.json(), bnRes.json(), metaRes.json()]);
        const arab = (arabJson && arabJson.data && arabJson.data.ayahs) ? arabJson.data.ayahs : [];
        const bn = (bnJson && bnJson.data && bnJson.data.ayahs) ? bnJson.data.ayahs : [];
        const meta = (metaJson && metaJson.data) ? metaJson.data : null;

        const title = meta ? `${meta.name} — ${meta.englishNameTranslation || meta.englishName || ''}` : `সূরা ${num}`;
        surahTitleEl.textContent = title;
        if (meta) surahInfoEl.textContent = `${meta.englishNameTranslation || meta.englishName || ''} • ${meta.numberOfAyahs || ''} আয়াত`;

        const ayahs = arab.map((a, i) => ({
            numberInSurah: a.numberInSurah || a.number,
            arabic: a.text || '',
            translation: (bn[i] && bn[i].text) ? bn[i].text : ''
        }));

        surahViewer.innerHTML = ayahs.map(a => `
            <div class="ayah-card">
                <div class="ayah-number">${num}:${a.numberInSurah}</div>
                <p class="arabic-text">${a.arabic}</p>
                <p class="bangla-translation">${a.translation}</p>
            </div>
        `).join('');

        // Scroll to top
        window.scrollTo(0,0);
    } catch (err) {
        console.error('Failed to load surah:', err);
        surahViewer.innerHTML = '<p class="empty-state">সূরা লোড করা যায়নি — অনলাইন সংযোগ চেক করুন।</p>';
        surahTitleEl.textContent = 'ত্রুটি';
    }
}

loadFullSurah(surahNum);
