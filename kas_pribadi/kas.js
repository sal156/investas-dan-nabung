const KAS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbz7LTUVyvGZLtbadv_sSRgFM9VXodT8HqkKwJOteEbud6RPnPzXhP31EDQA5hKITCaojQ/exec";

let kasData = [];
let kasChartInstance = null;
let currentBudgetStrategy = '503020';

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

function cleanDateDisplay(rawDate) {
  if (!rawDate) return '-';
  if (rawDate.includes('T')) return rawDate.split('T')[0];
  if (rawDate.includes('GMT') || rawDate.includes('00:00:00')) {
    const d = new Date(rawDate);
    if (!isNaN(d.getTime())) {
      const year = d.getFullYear();
      const month = ("0" + (d.getMonth() + 1)).slice(-2);
      const day = ("0" + d.getDate()).slice(-2);
      return `${year}-${month}-${day}`;
    }
  }
  return rawDate;
}

const tglInput = document.getElementById('tanggal');
if (tglInput) tglInput.value = new Date().toISOString().split('T')[0];

function toggleKasFormMode() {
  const jenis = document.getElementById('jenis').value;
  const groupKategori = document.getElementById('groupKategori');
  const btnSubmit = document.getElementById('btnSubmit');
  const katInput = document.getElementById('kategori');

  if (jenis === 'Pemasukan') {
    if (groupKategori) groupKategori.style.display = 'none';
    if (katInput) {
      katInput.value = 'Pemasukan';
      katInput.removeAttribute('required');
    }
    if (btnSubmit) btnSubmit.innerText = 'Simpan Pemasukan Kas';
  } else {
    if (groupKategori) groupKategori.style.display = 'flex';
    if (katInput) {
      if (katInput.value === 'Pemasukan') katInput.value = '';
      katInput.setAttribute('required', 'true');
    }
    if (btnSubmit) btnSubmit.innerText = 'Simpan Pengeluaran Kas';
  }
}

function setBudgetStrategy(strategyKey) {
  currentBudgetStrategy = strategyKey;
  document.getElementById('btnMethod503020')?.classList.remove('active');
  document.getElementById('btnMethodMenengah')?.classList.remove('active');
  document.getElementById('btnMethodFrugal')?.classList.remove('active');

  if (strategyKey === '503020') document.getElementById('btnMethod503020')?.classList.add('active');
  if (strategyKey === 'menengah') document.getElementById('btnMethodMenengah')?.classList.add('active');
  if (strategyKey === 'frugal') document.getElementById('btnMethodFrugal')?.classList.add('active');

  renderKasUI();
}

function renderBudgetAllocation(totalPemasukan) {
  const container = document.getElementById('budgetAllocationList');
  if (!container) return;

  let allocationConfig = [];
  if (currentBudgetStrategy === '503020') {
    allocationConfig = [
      { label: 'Kebutuhan Pokok (Makan, Tagihan, Cicilan)', pct: 50, color: '#ef4444' },
      { label: 'Keinginan & Lifestyle (Jajan, Hobi, Hiburan)', pct: 30, color: '#f59e0b' },
      { label: 'Tabungan & Investasi (Saham, Crypto, Kas)', pct: 20, color: '#22c55e' }
    ];
  } else if (currentBudgetStrategy === 'menengah') {
    allocationConfig = [
      { label: 'Kebutuhan Pokok & Operasional', pct: 65, color: '#ef4444' },
      { label: 'Keinginan & Lifestyle', pct: 15, color: '#f59e0b' },
      { label: 'Tabungan & Dana Darurat', pct: 20, color: '#22c55e' }
    ];
  } else if (currentBudgetStrategy === 'frugal') {
    allocationConfig = [
      { label: 'Kebutuhan Pokok Minimalis', pct: 35, color: '#ef4444' },
      { label: 'Keinginan (Strict Control)', pct: 5, color: '#f59e0b' },
      { label: 'Investasi & Kebebasan Finansial (FIRE)', pct: 60, color: '#22c55e' }
    ];
  }

  container.innerHTML = '';
  allocationConfig.forEach(item => {
    const nominalCalculated = (totalPemasukan * item.pct) / 100;
    const div = document.createElement('div');
    div.className = 'portfolio-item';
    div.style.flexDirection = 'column';
    div.style.alignItems = 'stretch';
    div.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <strong style="font-size:0.9rem; color:#f8fafc;">${item.label}</strong>
          <span class="badge" style="margin-left:8px; background:rgba(255,255,255,0.05); color:${item.color}; border:1px solid ${item.color};">${item.pct}%</span>
        </div>
        <div style="text-align:right;">
          <div class="asset-total" style="font-size:1rem; font-weight:bold; color:${item.color};">${formatRupiah(nominalCalculated)}</div>
          <div style="font-size:0.72rem; color:#64748b">${item.pct}% dari Total Pemasukan</div>
        </div>
      </div>
      <div class="progress-bar-bg" style="margin-top:8px;">
        <div class="progress-bar-fill" style="width: ${item.pct}%; background: ${item.color};"></div>
      </div>
    `;
    container.appendChild(div);
  });
}

// UPDATE DROPDOWN FILTER BULAN SECARA DINAMIS
function updateMonthFilterDropdown() {
  const select = document.getElementById('filterBulan');
  if (!select) return;

  const selectedValue = select.value || 'ALL';
  const monthSet = new Set();

  kasData.forEach(item => {
    const cleanedDate = cleanDateDisplay(item.tanggal);
    if (cleanedDate.length >= 7) {
      monthSet.add(cleanedDate.substring(0, 7)); // Format YYYY-MM
    }
  });

  const sortedMonths = Array.from(monthSet).sort().reverse();
  select.innerHTML = '<option value="ALL">Semua Bulan</option>';

  sortedMonths.forEach(ym => {
    const [year, month] = ym.split('-');
    const dateObj = new Date(year, month - 1, 1);
    const monthName = dateObj.toLocaleString('id-ID', { month: 'long', year: 'numeric' });

    const opt = document.createElement('option');
    opt.value = ym;
    opt.textContent = monthName;
    if (ym === selectedValue) opt.selected = true;
    select.appendChild(opt);
  });
}

async function loadKasData() {
  try {
    const res = await fetch(KAS_SCRIPT_URL);
    kasData = await res.json();
    updateMonthFilterDropdown();
    renderKasUI();
  } catch (err) {
    console.error("Gagal memuat data kas:", err);
  }
}

function renderKasUI() {
  const tableBody = document.getElementById('kasTableBody');
  if (!tableBody) return;

  const filterValue = document.getElementById('filterBulan')?.value || 'ALL';
  
  // Filter Data berdasarkan Bulan yang dipilih
  const filteredKas = filterValue === 'ALL' 
    ? kasData 
    : kasData.filter(item => cleanDateDisplay(item.tanggal).startsWith(filterValue));

  let totalMasuk = 0;
  let totalKeluar = 0;

  filteredKas.forEach(item => {
    const nom = Number(item.nominal) || 0;
    if (item.jenis === 'Pemasukan') {
      totalMasuk += nom;
    } else {
      totalKeluar += nom;
    }
  });

  const sisaSaldo = totalMasuk - totalKeluar;

  document.getElementById('totalSaldoKas').innerText = formatRupiah(sisaSaldo);
  document.getElementById('totalPemasukan').innerText = formatRupiah(totalMasuk);
  document.getElementById('totalPengeluaran').innerText = formatRupiah(totalKeluar);

  renderBudgetAllocation(totalMasuk);

  tableBody.innerHTML = '';
  if (filteredKas.length === 0) {
    tableBody.innerHTML = `<tr><td colspan="6" class="text-center">Belum ada catatan kas untuk periode ini.</td></tr>`;
  } else {
    const sortedHistory = [...filteredKas].reverse();
    sortedHistory.forEach(item => {
      const isMasuk = item.jenis === 'Pemasukan';
      const badgeColor = isMasuk ? '#22c55e' : '#ef4444';
      const nominalSign = isMasuk ? '+' : '-';
      const displayKat = isMasuk ? 'Pemasukan Kas' : item.kategori;
      const formattedDate = cleanDateDisplay(item.tanggal);

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${formattedDate}</td>
        <td><span class="badge" style="background:rgba(255,255,255,0.05); color:${badgeColor}; border:1px solid ${badgeColor};">${item.jenis}</span></td>
        <td><strong>${displayKat}</strong></td>
        <td style="color:${badgeColor}; font-weight:bold;">${nominalSign}${formatRupiah(item.nominal)}</td>
        <td>${item.catatan || '-'}</td>
        <td>
          <button class="btn-delete-asset" onclick="deleteKasRecord('${formattedDate}', ${item.nominal}, '${item.kategori}')">
            <svg viewBox="0 0 24 24"><path d="M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"/></svg>
            Hapus
          </button>
        </td>
      `;
      tableBody.appendChild(tr);
    });
  }

  renderKasChart(filteredKas);
}

// FUNGSI HAPUS SATUAN
async function deleteKasRecord(tanggal, nominal, kategori) {
  if (!confirm(`Hapus catatan kas ini (${formatRupiah(nominal)})?`)) return;

  kasData = kasData.filter(item => !(cleanDateDisplay(item.tanggal) === tanggal && item.nominal === nominal && item.kategori === kategori));
  updateMonthFilterDropdown();
  renderKasUI();

  try {
    const formData = new URLSearchParams();
    formData.append("action", "delete");
    formData.append("tanggal", tanggal);
    formData.append("nominal", nominal);
    formData.append("kategori", kategori);

    await fetch(KAS_SCRIPT_URL, {
      method: 'POST',
      body: formData
    });
  } catch (err) {
    console.error("Error Delete Kas Background:", err);
  }
}

// FUNGSI HAPUS SEMUA TRANSAKSI KAS
async function deleteAllKasRecords() {
  const confirmFirst = confirm("⚠️ PERINGATAN: Apakah Anda yakin ingin menghapus SELURUH riwayat kas dari Spreadsheet?");
  if (!confirmFirst) return;

  const confirmSecond = confirm("Tindakan ini TIDAK DAPAT DIBATALKAN. Ketik OK untuk mengonfirmasi penghapusan total.");
  if (!confirmSecond) return;

  // Optimistic UI Clear 0 Detik
  kasData = [];
  updateMonthFilterDropdown();
  renderKasUI();

  try {
    const formData = new URLSearchParams();
    formData.append("action", "delete_all");

    await fetch(KAS_SCRIPT_URL, {
      method: 'POST',
      body: formData
    });
  } catch (err) {
    console.error("Error Delete All Kas Background:", err);
  }
}

// SUBMIT FORM KAS
const formKas = document.getElementById('formKas');
if (formKas) {
  formKas.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btnSubmit');
    const originalText = btn.innerText;

    const tanggal = document.getElementById('tanggal').value;
    const jenis = document.getElementById('jenis').value;
    const nominal = cleanRupiahToNumber(document.getElementById('nominal').value);
    const catatan = document.getElementById('catatan').value.trim();
    const kategori = jenis === 'Pemasukan' ? 'Pemasukan' : document.getElementById('kategori').value.trim();

    const newRecord = { tanggal, jenis, kategori, nominal, catatan };

    kasData.push(newRecord);
    updateMonthFilterDropdown();
    renderKasUI();

    if (document.getElementById('kategori')) document.getElementById('kategori').value = '';
    document.getElementById('nominal').value = '';
    document.getElementById('catatan').value = '';

    btn.innerText = "Tersimpan!";
    setTimeout(() => { btn.innerText = originalText; }, 1500);

    try {
      const formData = new URLSearchParams();
      formData.append("action", "save");
      formData.append("tanggal", tanggal);
      formData.append("jenis", jenis);
      formData.append("kategori", kategori);
      formData.append("nominal", nominal);
      formData.append("catatan", catatan);

      await fetch(KAS_SCRIPT_URL, {
        method: 'POST',
        body: formData
      });
    } catch (err) {
      console.error("Error Save Kas Background:", err);
    }
  });
}

// RENDER GRAFIK KAS BERTANGGA
function renderKasChart(dataList) {
  const canvas = document.getElementById('kasChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  if (kasChartInstance) kasChartInstance.destroy();
  if (!dataList || dataList.length === 0) return;

  const sorted = [...dataList].sort((a, b) => new Date(a.tanggal) - new Date(b.tanggal));
  const dateMap = {};
  let runningSaldo = 0;

  sorted.forEach(item => {
    const tgl = cleanDateDisplay(item.tanggal);
    const nom = Number(item.nominal) || 0;
    if (item.jenis === 'Pemasukan') {
      runningSaldo += nom;
    } else {
      runningSaldo -= nom;
    }
    dateMap[tgl] = runningSaldo;
  });

  const labels = Object.keys(dateMap);
  const values = Object.values(dateMap);

  kasChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Saldo Kas (Rp)',
        data: values,
        borderColor: '#38bdf8',
        borderWidth: 3,
        stepped: 'before',
        pointRadius: 4,
        pointBackgroundColor: '#38bdf8',
        fill: false
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: 'rgba(51, 65, 85, 0.4)' }, ticks: { color: '#94a3b8' } },
        y: { grid: { color: 'rgba(51, 65, 85, 0.4)' }, ticks: { color: '#94a3b8', callback: v => 'Rp ' + (v / 1000) + 'k' } }
      }
    }
  });
}

toggleKasFormMode();
loadKasData();