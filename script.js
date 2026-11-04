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

const tglInput = document.getElementById('tanggal');
if (tglInput) {
  tglInput.value = new Date().toISOString().split('T')[0];
}

// AUTO CAPSLOCK INPUT KODE ASET LIVE
document.addEventListener('input', function (e) {
  if (e.target && e.target.id === 'kodeAset') {
    e.target.value = e.target.value.toUpperCase();
  }
});

// FILTER MENU NAVBAR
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

// HAPUS ASET DENGAN SINKRONISASI PERFECT KE SPREADSHEET
async function deleteAsset(kodeAset, kategori) {
  const confirmDelete = confirm(`Apakah Anda yakin ingin menghapus seluruh riwayat aset '${kodeAset}' dari Spreadsheet?`);
  if (!confirmDelete) return;

  const targetKode = String(kodeAset).toUpperCase().trim();

  // Optimistic UI Update (0 Detik)
  globalData = globalData.filter(item => 
    !(String(item.kode_aset).toUpperCase().trim() === targetKode && (item.kategori === kategori || !kategori))
  );
  renderUI();

  try {
    const formData = new URLSearchParams();
    formData.append("action", "delete");
    formData.append("kode_aset", targetKode);
    formData.append("kategori", kategori || "");

    await fetch(SCRIPT_URL, {
      method: 'POST',
      body: formData
    });
  } catch (err) {
    console.error("Error Delete Background:", err);
  }
}

// KONTROL FORM DUAL MODE
function handleFormModeChange() {
  const tipe = document.querySelector('input[name="tipeTransaksi"]:checked')?.value || 'setor';
  const mode = document.querySelector('input[name="modeAset"]:checked')?.value || 'lama';
  
  const wrapperModeAset = document.getElementById('wrapperModeAset');
  const groupLama = document.getElementById('groupSahamLama');
  const rowKodeNama = document.getElementById('rowKodeNama');
  const labelNominal = document.getElementById('labelNominal');
  const nominalInput = document.getElementById('nominal');
  const btnSubmit = document.getElementById('btnSubmit');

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

    if (mode === 'lama') {
      if (groupLama) groupLama.style.display = 'block';
      if (rowKodeNama) rowKodeNama.style.display = 'none';
      autoFillSahamLama();
    } else {
      if (groupLama) groupLama.style.display = 'none';
      if (rowKodeNama) rowKodeNama.style.display = 'flex';
      const kInput = document.getElementById('kodeAset');
      const nInput = document.getElementById('namaAset');
      if (kInput) kInput.value = '';
      if (nInput) nInput.value = '';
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

  if (Object.keys(portfolioMap).length > 0) {
    select.selectedIndex = 1;
    autoFillSahamLama();
  }
}

async function loadData() {
  try {
    const res = await fetch(SCRIPT_URL);
    globalData = await res.json();
    renderUI();
  } catch (err) {
    console.error("Gagal terhubung ke Google Sheets:", err);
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

  const filteredData = globalData.filter(item => item.kategori === pageType);

  if (!filteredData || filteredData.length === 0) {
    document.getElementById('globalTotalModal').innerText = "Rp 0";
    document.getElementById('totalJumlahAset').innerText = "0";
    if (document.getElementById('totalProfitLoss')) document.getElementById('totalProfitLoss').innerText = "Rp 0";
    portfolioContainer.innerHTML = `<div class="empty-state">Belum ada catatan modal pada halaman ini.</div>`;
    historyTbody.innerHTML = `<tr><td colspan="4" class="text-center">Belum ada data transaksi</td></tr>`;
    if (document.getElementById('growthChart')) renderChart([]);
    updateDropdownSahamLama({});
    return;
  }

  let totalModalSegment = 0;
  let totalValuasiSegment = 0;
  const portfolioMap = {};

  filteredData.forEach(item => {
    const nominal = Number(item.nominal) || 0;
    const kode = String(item.kode_aset).toUpperCase().trim();
    const isValuasiUpdate = item.catatan && item.catatan.includes('Valuasi Terkini');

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
            <span class="badge">${asset.kategori.replace('_', ' ')}</span>
            <button class="btn-delete-asset" onclick="deleteAsset('${kode}', '${asset.kategori}')" title="Hapus Aset Ini">
              <svg viewBox="0 0 24 24">
                <path d="M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"/>
              </svg>
              Hapus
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

  historyTbody.innerHTML = '';
  const recentHistory = [...filteredData].reverse().slice(0, 10);
  recentHistory.forEach(item => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${item.tanggal}</td>
      <td><span class="badge">${item.kategori.replace('_', ' ')}</span></td>
      <td><strong>${item.kode_aset}</strong></td>
      <td>${formatRupiah(item.nominal)}</td>
    `;
    historyTbody.appendChild(tr);
  });

  if (document.getElementById('growthChart')) renderChart(filteredData);
}

function renderGlobalCategorySummary() {
  const portfolioContainer = document.getElementById('portfolioList');
  const historyTbody = document.getElementById('historyTableBody');

  if (!portfolioContainer || !historyTbody) return;

  const categorySummary = {
    'Saham_ID': { label: 'Saham Indonesia (ID)', totalModal: 0 },
    'Saham_US': { label: 'Saham Amerika (US)', totalModal: 0 },
    'Crypto_Bluechip': { label: 'Crypto Bluechip', totalModal: 0 },
    'Crypto_Altcoin': { label: 'Crypto Altcoin', totalModal: 0 },
    'Nabung_Biasa': { label: 'Nabung / Kas Biasa', totalModal: 0 },
    'Lainnya': { label: 'Lainnya / Emas / RDPU', totalModal: 0 }
  };

  let globalGrandTotal = 0;
  const uniqueAssets = new Set();

  globalData.forEach(item => {
    const nominal = Number(item.nominal) || 0;
    const kat = item.kategori || 'Lainnya';
    const isValuasiUpdate = item.catatan && item.catatan.includes('Valuasi Terkini');

    if (!isValuasiUpdate) {
      globalGrandTotal += nominal;
      if (categorySummary[kat]) {
        categorySummary[kat].totalModal += nominal;
      } else {
        categorySummary['Lainnya'].totalModal += nominal;
      }
    }
    if (item.kode_aset) uniqueAssets.add(String(item.kode_aset).toUpperCase().trim());
  });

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
  if (globalData.length === 0) {
    historyTbody.innerHTML = `<tr><td colspan="4" class="text-center">Belum ada data transaksi</td></tr>`;
  } else {
    const recentHistory = [...globalData].reverse().slice(0, 10);
    recentHistory.forEach(item => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${item.tanggal}</td>
        <td><span class="badge">${(item.kategori || 'Lainnya').replace('_', ' ')}</span></td>
        <td><strong>${item.kode_aset}</strong></td>
        <td>${formatRupiah(item.nominal)}</td>
      `;
      historyTbody.appendChild(tr);
    });
  }

  if (document.getElementById('growthChart')) renderChart(globalData);
}

// GRAFIK STEPPED LINE NEON PORTFOLIO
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
    const isValuasiUpdate = item.catatan && item.catatan.includes('Valuasi Terkini');
    if (!isValuasiUpdate) {
      const tglKey = item.tanggal || 'Unknown';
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

// SUBMIT FORM DENGAN SINKRONISASI PERFECT KE SPREADSHEET
const formEl = document.getElementById('formInvestasi');
if (formEl) {
  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btnSubmit');
    const originalBtnText = btn.innerText;

    const tipeTransaksi = document.querySelector('input[name="tipeTransaksi"]:checked')?.value || 'setor';
    const catatanInput = document.getElementById('catatan').value.trim();
    const nominalNumber = cleanRupiahToNumber(document.getElementById('nominal').value);
    const kodeAset = document.getElementById('kodeAset').value.toUpperCase().trim();
    const namaAset = document.getElementById('namaAset').value.trim();
    const kategori = document.getElementById('kategori').value;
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

    // Optimistic UI Update (0 Detik)
    globalData.push(newTransaction);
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
        body: formData
      });
    } catch (err) {
      console.error("Error Save Background:", err);
    }
  });
}

loadData();