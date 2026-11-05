// ==========================================
// 1. KONFIGURASI & UTILITY GLOBAL
// ==========================================
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyb_OOgWttzHudaz-ABYin9FNO7aP_fvEEMqvc0LSmAHj0rRe4uNuMuhecQuC0MqVF4/exec";

let globalData = [];
let growthChartInstance = null;
let existingAssetsMap = {};

function formatRupiah(number) {
  if (isNaN(number)) return "Rp 0";
  const absNum = Math.abs(number);
  const formatted = "Rp " + Number(absNum).toLocaleString("id-ID");
  return number < 0 ? "-" + formatted : formatted;
}

function formatInputRupiah(input) {
  let rawValue = input.value.replace(/[^0-9]/g, '');
  if (!rawValue) {
    input.value = '';
    return;
  }
  input.value = "Rp " + Number(rawValue).toLocaleString('id-ID');
}

function cleanRupiahToNumber(rupiahString) {
  if (!rupiahString) return 0;
  return Number(rupiahString.replace(/[^0-9]/g, '')) || 0;
}

function normalizeCategory(kat) {
  if (!kat) return '';
  const clean = String(kat).trim().toLowerCase().replace(/[-_ ]/g, '');
  if (clean.includes('sahamid') || clean.includes('sahamindonesia')) return 'saham_id';
  if (clean.includes('sahamus') || clean.includes('sahhamamerika')) return 'saham_us';
  if (clean.includes('cryptobluechip') || clean.includes('bluechip')) return 'crypto_bluechip';
  if (clean.includes('cryptoaltcoin') || clean.includes('altcoin')) return 'crypto_altcoin';
  if (clean.includes('nabung') || clean.includes('kas')) return 'nabung_biasa';
  if (clean.includes('lainnya') || clean.includes('emas') || clean.includes('rdpu')) return 'lainnya';
  return clean;
}

const tglInput = document.getElementById('tanggal');
if (tglInput) {
  tglInput.value = new Date().toISOString().split('T')[0];
}

document.addEventListener('input', function (e) {
  if (e.target && e.target.id === 'kodeAset') {
    e.target.value = e.target.value.toUpperCase();
  }
});

function filterNavMenu(searchInput) {
  const filter = searchInput.value.toLowerCase().trim();
  const navLinks = document.querySelectorAll('.navbar .nav-link');

  navLinks.forEach(link => {
    const text = link.textContent.toLowerCase();
    if (text.includes(filter)) {
      link.style.display = "inline-block";
    } else {
      link.style.display = "none";
    }
  });
}

// ==========================================
// 2. UTILITY CACHE LOCALSTORAGE
// ==========================================
function getLocalCache() {
  try {
    const raw = localStorage.getItem("INVESTMENT_CACHE");
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function setLocalCache(data) {
  try {
    if (Array.isArray(data)) {
      localStorage.setItem("INVESTMENT_CACHE", JSON.stringify(data));
    }
  } catch (e) {
    console.warn("Gagal update LocalCache", e);
  }
}

// ==========================================
// 3. FUNGSI HAPUS ASET (TOTAL & SPESIFIK)
// ==========================================
async function deleteAsset(kodeAset, kategori) {
  const confirmDelete = confirm(`Apakah Anda yakin ingin menghapus SELURUH riwayat aset '${kodeAset}' dari Spreadsheet?`);
  if (!confirmDelete) return;

  const targetKode = String(kodeAset).toUpperCase().trim();

  globalData = globalData.filter(item => 
    !(String(item.kode_aset).toUpperCase().trim() === targetKode && (normalizeCategory(item.kategori) === normalizeCategory(kategori) || !kategori))
  );
  setLocalCache(globalData);
  renderUI();

  try {
    const formData = new URLSearchParams();
    formData.append("action", "delete");
    formData.append("kode_aset", targetKode);
    formData.append("kategori", kategori || "");

    await fetch(SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors',
      body: formData
    });
  } catch (err) {
    console.error("Error Delete Total Background:", err);
  }
}

async function deleteSingleTransaction(tanggal, kodeAset, nominal, kategori) {
  const confirmDelete = confirm(`Hapus riwayat '${kodeAset}' sebesar ${formatRupiah(nominal)} pada tanggal ${tanggal}?`);
  if (!confirmDelete) return;

  const targetKode = String(kodeAset).toUpperCase().trim();

  const index = globalData.findIndex(item => 
    String(item.tanggal).split('T')[0] === String(tanggal).split('T')[0] && 
    String(item.kode_aset).toUpperCase().trim() === targetKode && 
    Number(item.nominal) === Number(nominal) &&
    (normalizeCategory(item.kategori) === normalizeCategory(kategori) || !kategori)
  );

  if (index !== -1) {
    globalData.splice(index, 1);
    setLocalCache(globalData);
    renderUI();
  }

  try {
    const formData = new URLSearchParams();
    formData.append("action", "delete_single");
    formData.append("tanggal", tanggal);
    formData.append("kode_aset", targetKode);
    formData.append("nominal", nominal);
    formData.append("kategori", kategori || "");

    await fetch(SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors',
      body: formData
    });
  } catch (err) {
    console.error("Error Delete Single Transaction:", err);
  }
}

// ==========================================
// 4. KONTROL FORM DUAL MODE & DROPDOWN ASET
// ==========================================
function handleFormModeChange() {
  const tipe = document.querySelector('input[name="tipeTransaksi"]:checked')?.value || 'setor';
  const mode = document.querySelector('input[name="modeAset"]:checked')?.value || 'lama';
  
  const wrapperModeAset = document.getElementById('wrapperModeAset');
  const groupLama = document.getElementById('groupSahamLama');
  const rowKodeNama = document.getElementById('rowKodeNama');
  const labelNominal = document.getElementById('labelNominal');
  const nominalInput = document.getElementById('nominal');
  const btnSubmit = document.getElementById('btnSubmit');

  const kodeInput = document.getElementById('kodeAset');
  const namaInput = document.getElementById('namaAset');
  const selectLama = document.getElementById('selectSahamLama');
  const hasExistingAssets = selectLama && selectLama.options.length > 1;

  if (tipe === 'update_nilai') {
    if (wrapperModeAset) wrapperModeAset.style.display = 'none';
    if (groupLama) groupLama.style.display = 'block';
    if (rowKodeNama) rowKodeNama.style.display = 'none';
    
    if (labelNominal) labelNominal.innerText = "Nilai Portofolio Terkini (Rp)";
    if (nominalInput) nominalInput.placeholder = "Contoh: Rp 900.000";
    if (btnSubmit) btnSubmit.innerText = "Update Nilai Terkini";

    autoFillSahamLama();
  } else {
    if (wrapperModeAset) wrapperModeAset.style.display = 'flex';
    if (labelNominal) labelNominal.innerText = "Jumlah Modal Setoran (Rp)";
    if (nominalInput) nominalInput.placeholder = "Contoh: Rp 500.000";
    if (btnSubmit) btnSubmit.innerText = "Simpan Setoran Modal";

    if (mode === 'lama' && hasExistingAssets) {
      if (groupLama) groupLama.style.display = 'block';
      if (rowKodeNama) rowKodeNama.style.display = 'none';
      autoFillSahamLama();
    } else {
      if (groupLama) groupLama.style.display = 'none';
      if (rowKodeNama) rowKodeNama.style.display = 'flex';
      
      if (kodeInput) kodeInput.value = '';
      if (namaInput) namaInput.value = '';
    }
  }
}

function autoFillSahamLama() {
  const select = document.getElementById('selectSahamLama');
  if (!select) return;
  const kodeSelect = select.value;

  const kodeInput = document.getElementById('kodeAset');
  const namaInput = document.getElementById('namaAset');

  if (kodeSelect && existingAssetsMap[kodeSelect]) {
    if (kodeInput) kodeInput.value = kodeSelect;
    if (namaInput) namaInput.value = existingAssetsMap[kodeSelect];
  } else {
    if (kodeInput) kodeInput.value = '';
    if (namaInput) namaInput.value = '';
  }
}

function updateDropdownSahamLama(portfolioMap) {
  const select = document.getElementById('selectSahamLama');
  if (!select) return;

  select.innerHTML = '<option value="">-- Pilih Aset Dimiliki --</option>';
  existingAssetsMap = {};

  for (const [kode, asset] of Object.entries(portfolioMap)) {
    existingAssetsMap[kode] = asset.nama;
    const option = document.createElement('option');
    option.value = kode;
    option.textContent = `${kode} - ${asset.nama}`;
    select.appendChild(option);
  }

  select.selectedIndex = 0;
  
  const kodeInput = document.getElementById('kodeAset');
  const namaInput = document.getElementById('namaAset');
  if (kodeInput) kodeInput.value = '';
  if (namaInput) namaInput.value = '';
}

// ==========================================
// 5. FETCH DATA & RENDER UI
// ==========================================
async function loadData() {
  const localData = getLocalCache();
  if (localData.length > 0) {
    globalData = localData;
    renderUI();
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(SCRIPT_URL, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (res.ok) {
      const serverData = await res.json();
      if (Array.isArray(serverData) && serverData.length > 0) {
        globalData = serverData;
        setLocalCache(serverData);
        renderUI();
      }
    }
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn("Menggunakan data cache lokal:", err);
    if (!Array.isArray(globalData) || globalData.length === 0) {
      globalData = getLocalCache();
    }
    renderUI();
  }
}

function renderUI() {
  const pageType = document.body.getAttribute('data-page') || 'Global';
  const portfolioContainer = document.getElementById('portfolioList');
  const historyTbody = document.getElementById('historyTableBody');

  if (!portfolioContainer || !historyTbody) return;

  if (pageType === 'Global') {
    renderGlobalCategorySummary();
    return;
  }

  const normalizedPageType = normalizeCategory(pageType);

  const filteredData = Array.isArray(globalData) 
    ? globalData.filter(item => item && normalizeCategory(item.kategori) === normalizedPageType) 
    : [];

  if (!filteredData || filteredData.length === 0) {
    document.getElementById('globalTotalModal').innerText = "Rp 0";
    document.getElementById('totalJumlahAset').innerText = "0";
    if (document.getElementById('totalProfitLoss')) document.getElementById('totalProfitLoss').innerText = "Rp 0";
    portfolioContainer.innerHTML = `<div class="empty-state">Belum ada catatan modal pada halaman ini.</div>`;
    historyTbody.innerHTML = `<tr><td colspan="6" class="text-center">Belum ada data transaksi</td></tr>`;
    if (document.getElementById('growthChart')) renderChart([]);
    updateDropdownSahamLama({});
    handleFormModeChange();
    return;
  }

  let totalModalSegment = 0;
  let totalValuasiSegment = 0;
  const portfolioMap = {};

  filteredData.forEach(item => {
    const nominal = Number(item.nominal) || 0;
    const kode = String(item.kode_aset || "").toUpperCase().trim();
    if (!kode) return;

    const isValuasiUpdate = item.catatan && String(item.catatan).includes('Valuasi Terkini');

    if (!portfolioMap[kode]) {
      portfolioMap[kode] = { kategori: item.kategori, nama: item.nama_aset || kode, totalModal: 0, nilaiTerkini: 0 };
    }

    if (isValuasiUpdate) {
      portfolioMap[kode].nilaiTerkini = nominal;
    } else {
      portfolioMap[kode].totalModal += nominal;
      totalModalSegment += nominal;
    }
  });

  Object.values(portfolioMap).forEach(asset => {
    totalValuasiSegment += (asset.nilaiTerkini > 0 ? asset.nilaiTerkini : asset.totalModal);
  });

  const totalPL = totalValuasiSegment - totalModalSegment;
  const totalPLPercent = totalModalSegment > 0 ? ((totalPL / totalModalSegment) * 100).toFixed(2) : 0;
  const plColor = totalPL >= 0 ? '#22c55e' : '#ef4444';
  const sign = totalPL >= 0 ? '+' : '';

  document.getElementById('globalTotalModal').innerText = formatRupiah(totalModalSegment);
  document.getElementById('totalJumlahAset').innerText = Object.keys(portfolioMap).length;
  
  const plElement = document.getElementById('totalProfitLoss');
  const plDescElement = document.getElementById('descProfitLoss');
  if (plElement) {
    plElement.innerText = `${sign}${formatRupiah(totalPL)}`;
    plElement.style.color = plColor;
  }
  if (plDescElement) {
    plDescElement.innerText = `Floating P/L: ${sign}${totalPLPercent}%`;
    plDescElement.style.color = plColor;
  }

  // RENDER PORTOFOLIO ASET
  portfolioContainer.innerHTML = '';
  for (const [kode, asset] of Object.entries(portfolioMap)) {
    const percentage = totalModalSegment > 0 ? ((asset.totalModal / totalModalSegment) * 100).toFixed(1) : 0;
    const currentVal = asset.nilaiTerkini > 0 ? asset.nilaiTerkini : asset.totalModal;
    const diff = currentVal - asset.totalModal;
    const assetPLPercent = asset.totalModal > 0 ? ((diff / asset.totalModal) * 100).toFixed(2) : 0;
    const itemPLColor = diff >= 0 ? '#22c55e' : '#ef4444';
    const itemSign = diff >= 0 ? '+' : '';

    const div = document.createElement('div');
    div.className = 'portfolio-item';
    div.style.flexDirection = 'column';
    div.style.alignItems = 'stretch';
    div.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start;">
        <div>
          <div style="display:flex; align-items:center; gap:8px;">
            <strong>${kode}</strong> 
            <span class="badge">${String(asset.kategori).replace('_', ' ')}</span>
            <button class="btn-delete-asset" onclick="deleteAsset('${kode}', '${asset.kategori}')" title="Hapus seluruh riwayat aset ini">
              <svg viewBox="0 0 24 24">
                <path d="M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"/>
              </svg>
              Hapus Total
            </button>
          </div>
          <div style="font-size:0.75rem; color:#94a3b8; margin-top:2px;">${asset.nama}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:0.75rem; color:#94a3b8">Modal: ${formatRupiah(asset.totalModal)}</div>
          <div class="asset-total" style="font-size:1rem; font-weight:bold;">Valuasi: ${formatRupiah(currentVal)}</div>
          <div style="font-size:0.75rem; color:${itemPLColor}; font-weight:bold;">${itemSign}${formatRupiah(diff)} (${itemSign}${assetPLPercent}%)</div>
        </div>
      </div>
      <div class="progress-bar-bg" style="margin-top:8px;">
        <div class="progress-bar-fill" style="width: ${percentage}%"></div>
      </div>
    `;
    portfolioContainer.appendChild(div);
  }

  updateDropdownSahamLama(portfolioMap);
  handleFormModeChange();

  // RENDER TABEL RIWAYAT TRANSAKSI (PEMBEDAN VISUAL MODAL VS VALUASI)
  historyTbody.innerHTML = '';
  const recentHistory = [...filteredData].reverse().slice(0, 20);
  recentHistory.forEach(item => {
    const cleanDate = String(item.tanggal).split('T')[0];
    const isValuasi = item.catatan && String(item.catatan).includes('Valuasi Terkini');
    
    // BADGE PEMBEDA RIWAYAT (SETOR VS VALUASI)
    const typeBadge = isValuasi 
      ? `<span class="badge badge-valuasi">📈 Valuasi</span>` 
      : `<span class="badge badge-setor">💵 Setor</span>`;

    const labelNominalColor = isValuasi ? '#38bdf8' : '#f8fafc';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${cleanDate}</td>
      <td>${typeBadge}</td>
      <td><strong>${item.kode_aset}</strong></td>
      <td style="color:${labelNominalColor}; font-weight:${isValuasi ? 'bold' : 'normal'};">${formatRupiah(item.nominal)}</td>
      <td>
        <button class="btn-delete-asset" onclick="deleteSingleTransaction('${cleanDate}', '${item.kode_aset}', ${item.nominal}, '${item.kategori}')" title="Hapus transaksi ini saja">
          <svg viewBox="0 0 24 24"><path d="M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"/></svg>
          Hapus
        </button>
      </td>
    `;
    historyTbody.appendChild(tr);
  });

  if (document.getElementById('growthChart')) renderChart(filteredData);
}

// ==========================================
// 6. GLOBAL DASHBOARD SUMMARY
// ==========================================
function renderGlobalCategorySummary() {
  const portfolioContainer = document.getElementById('portfolioList');
  const historyTbody = document.getElementById('historyTableBody');

  if (!portfolioContainer || !historyTbody) return;

  const categorySummary = {
    'saham_id': { label: 'Saham Indonesia (ID)', totalModal: 0 },
    'saham_us': { label: 'Saham Amerika (US)', totalModal: 0 },
    'crypto_bluechip': { label: 'Crypto Bluechip', totalModal: 0 },
    'crypto_altcoin': { label: 'Crypto Altcoin', totalModal: 0 },
    'nabung_biasa': { label: 'Nabung / Kas Biasa', totalModal: 0 },
    'lainnya': { label: 'Lainnya / Emas / RDPU', totalModal: 0 }
  };

  let globalGrandTotal = 0;
  const uniqueAssets = new Set();

  if (Array.isArray(globalData)) {
    globalData.forEach(item => {
      const nominal = Number(item.nominal) || 0;
      const targetKey = normalizeCategory(item.kategori);
      const isValuasiUpdate = item.catatan && String(item.catatan).includes('Valuasi Terkini');

      if (!isValuasiUpdate) {
        globalGrandTotal += nominal;
        if (categorySummary[targetKey]) {
          categorySummary[targetKey].totalModal += nominal;
        } else {
          categorySummary['lainnya'].totalModal += nominal;
        }
      }
      if (item.kode_aset) uniqueAssets.add(String(item.kode_aset).toUpperCase().trim());
    });
  }

  document.getElementById('globalTotalModal').innerText = formatRupiah(globalGrandTotal);
  document.getElementById('totalJumlahAset').innerText = uniqueAssets.size;
  document.getElementById('totalJumlahTransaksi').innerText = globalData.length;

  portfolioContainer.innerHTML = '';
  for (const [key, cat] of Object.entries(categorySummary)) {
    const percentage = globalGrandTotal > 0 ? ((cat.totalModal / globalGrandTotal) * 100).toFixed(1) : 0;

    const div = document.createElement('div');
    div.className = 'portfolio-item';
    div.style.flexDirection = 'column';
    div.style.alignItems = 'stretch';
    div.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <strong style="font-size:0.95rem; color:#f8fafc;">${cat.label}</strong>
        </div>
        <div style="text-align:right;">
          <div class="asset-total" style="font-size:1rem; font-weight:bold;">${formatRupiah(cat.totalModal)}</div>
          <div style="font-size:0.75rem; color:#64748b">${percentage}% dari Total Global</div>
        </div>
      </div>
      <div class="progress-bar-bg" style="margin-top:8px;">
        <div class="progress-bar-fill" style="width: ${percentage}%"></div>
      </div>
    `;
    portfolioContainer.appendChild(div);
  }

  historyTbody.innerHTML = '';
  if (!globalData || globalData.length === 0) {
    historyTbody.innerHTML = `<tr><td colspan="5" class="text-center">Belum ada data transaksi</td></tr>`;
  } else {
    const recentHistory = [...globalData].reverse().slice(0, 20);
    recentHistory.forEach(item => {
      const cleanDate = String(item.tanggal).split('T')[0];
      const isValuasi = item.catatan && String(item.catatan).includes('Valuasi Terkini');

      const typeBadge = isValuasi 
        ? `<span class="badge badge-valuasi">📈 Valuasi</span>` 
        : `<span class="badge badge-setor">💵 Setor</span>`;

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${cleanDate}</td>
        <td>${typeBadge}</td>
        <td><strong>${item.kode_aset}</strong></td>
        <td style="color:${isValuasi ? '#38bdf8' : '#f8fafc'}; font-weight:${isValuasi ? 'bold' : 'normal'};">${formatRupiah(item.nominal)}</td>
        <td>
          <button class="btn-delete-asset" onclick="deleteSingleTransaction('${cleanDate}', '${item.kode_aset}', ${item.nominal}, '${item.kategori}')" title="Hapus transaksi ini saja">
            <svg viewBox="0 0 24 24"><path d="M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"/></svg>
            Hapus
          </button>
        </td>
      `;
      historyTbody.appendChild(tr);
    });
  }

  if (document.getElementById('growthChart')) renderChart(globalData);
}

// ==========================================
// 7. GRAFIK STEPPED LINE NEON
// ==========================================
function renderChart(dataList) {
  const chartCanvas = document.getElementById('growthChart');
  if (!chartCanvas) return;
  const ctx = chartCanvas.getContext('2d');
  
  if (growthChartInstance) growthChartInstance.destroy();
  if (!dataList || dataList.length === 0) return;

  const dateMap = {};
  const sortedData = [...dataList].sort((a, b) => new Date(a.tanggal) - new Date(b.tanggal));

  let runningTotal = 0;
  sortedData.forEach(item => {
    const isValuasiUpdate = item.catatan && String(item.catatan).includes('Valuasi Terkini');
    if (!isValuasiUpdate) {
      const tglKey = String(item.tanggal).split('T')[0] || 'Unknown';
      runningTotal += Number(item.nominal) || 0;
      dateMap[tglKey] = runningTotal;
    }
  });

  const labels = Object.keys(dateMap);
  const values = Object.values(dateMap);

  if (labels.length === 1) {
    const firstDate = new Date(labels[0]);
    firstDate.setDate(firstDate.getDate() - 1);
    const prevDateStr = firstDate.toISOString().split('T')[0];
    labels.unshift(prevDateStr);
    values.unshift(0);
  }

  const gradient = ctx.createLinearGradient(0, 0, 0, 250);
  gradient.addColorStop(0, 'rgba(34, 197, 94, 0.35)');
  gradient.addColorStop(1, 'rgba(34, 197, 94, 0.0)');

  growthChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Pertumbuhan Modal (Rp)',
        data: values,
        borderColor: '#22c55e',
        borderWidth: 3,
        stepped: 'before',
        pointRadius: 4,
        pointHoverRadius: 7,
        pointBackgroundColor: '#22c55e',
        pointBorderColor: '#0f172a',
        pointBorderWidth: 2,
        backgroundColor: gradient,
        fill: true
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { 
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1e293b',
          titleColor: '#94a3b8',
          bodyColor: '#22c55e',
          bodyFont: { weight: 'bold', size: 14 },
          borderColor: '#334155',
          borderWidth: 1,
          displayColors: false,
          callbacks: {
            label: function(context) {
              return 'Modal: ' + formatRupiah(context.raw);
            }
          }
        }
      },
      scales: {
        x: { 
          grid: { color: 'rgba(51, 65, 85, 0.4)' }, 
          ticks: { color: '#94a3b8', font: { size: 11 } } 
        },
        y: { 
          beginAtZero: true,
          grid: { color: 'rgba(51, 65, 85, 0.4)' }, 
          ticks: { 
            color: '#94a3b8', 
            font: { size: 11 },
            callback: v => 'Rp ' + (v >= 1000000 ? (v / 1000000) + 'M' : (v / 1000) + 'k') 
          } 
        }
      }
    }
  });
}

// ==========================================
// 8. SUBMIT FORM HANDLER
// ==========================================
const formEl = document.getElementById('formInvestasi');
if (formEl) {
  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btnSubmit');
    const originalBtnText = btn.innerText;

    const pageType = document.body.getAttribute('data-page') || 'Lainnya';
    const tipeTransaksi = document.querySelector('input[name="tipeTransaksi"]:checked')?.value || 'setor';
    const catatanInput = document.getElementById('catatan').value.trim();
    const nominalNumber = cleanRupiahToNumber(document.getElementById('nominal').value);
    
    let kodeAset = document.getElementById('kodeAset').value.toUpperCase().trim();
    if (!kodeAset) {
      const selectLama = document.getElementById('selectSahamLama');
      if (selectLama) kodeAset = selectLama.value.toUpperCase().trim();
    }

    if (!kodeAset) {
      alert("Silakan pilih atau masukkan Kode / Simbol Aset terlebih dahulu!");
      return;
    }

    const namaAset = document.getElementById('namaAset').value.trim();
    
    const katElement = document.getElementById('kategori');
    const kategori = (katElement && katElement.value) ? katElement.value : pageType;
    const tanggal = document.getElementById('tanggal').value;

    const catatanFinal = tipeTransaksi === 'update_nilai' 
      ? `[Valuasi Terkini] ${catatanInput}`.trim() 
      : catatanInput;

    const newTransaction = {
      tanggal: tanggal,
      kategori: kategori,
      kode_aset: kodeAset,
      nama_aset: namaAset,
      nominal: nominalNumber,
      catatan: catatanFinal
    };

    globalData.push(newTransaction);
    setLocalCache(globalData);
    renderUI();

    document.getElementById('kodeAset').value = '';
    document.getElementById('namaAset').value = '';
    document.getElementById('nominal').value = '';
    document.getElementById('catatan').value = '';

    btn.innerText = "Tersimpan!";
    setTimeout(() => { btn.innerText = originalBtnText; }, 1500);

    try {
      const formData = new URLSearchParams();
      formData.append("action", "save");
      formData.append("tanggal", tanggal);
      formData.append("kategori", kategori);
      formData.append("kode_aset", kodeAset);
      formData.append("nama_aset", namaAset);
      formData.append("nominal", nominalNumber);
      formData.append("catatan", catatanFinal);

      await fetch(SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        body: formData
      });
    } catch (err) {
      console.error("Error Save Background:", err);
    }
  });
}

loadData();