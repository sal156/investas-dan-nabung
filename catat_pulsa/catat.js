// ==========================================
// 1. KONFIGURASI GLOBAL
// ==========================================
const PULSA_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzfbjmFNbRsvayAPLff76nfNFFhmhHc_fZfsGmBSQrKBuKn7t9NL4sl7pZOkP_piWTY/exec";
const GOOGLE_FORM_URL = "https://docs.google.com/forms/d/e/1FAIpQLSeC02E1nboBpB7UB8HQwuzAVO7AP3RN4KtTwwJ_8sbSBtiuzQ/viewform?usp=sf_link";

let globalPulsaData = [];

function openGoogleForm() {
  window.open(GOOGLE_FORM_URL, '_blank');
}

function formatRupiah(number) {
  if (isNaN(number) || number === 0) return "Rp 0";
  return "Rp " + Number(Math.abs(number)).toLocaleString("id-ID");
}

function formatInputRupiah(input) {
  let rawValue = input.value.replace(/[^0-9]/g, '');
  if (!rawValue) { input.value = ''; return; }
  input.value = "Rp " + Number(rawValue).toLocaleString('id-ID');
}

function cleanRupiahToNumber(str) {
  if (!str) return 0;
  return Number(String(str).replace(/[^0-9]/g, '')) || 0;
}

function sanitizeNoHp(no) {
  if (!no || no === 'undefined' || no === 'null' || no === '-') return "Umum";
  let strNo = String(no).trim();
  if (strNo === "Umum") return "Umum";
  if (strNo.startsWith("8")) {
    strNo = "0" + strNo;
  }
  return strNo;
}

// Format Tanggal ke DD/MM/YYYY agar mudah dibaca (Tgl/Bln/Thn)
function formatTanggalIndo(dateStr) {
  if (!dateStr || dateStr === '-' || dateStr === 'undefined' || dateStr === 'null') return "-";
  const clean = String(dateStr).split('T')[0];
  const parts = clean.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return clean;
}

const tglInput = document.getElementById('tanggal');
if (tglInput) {
  tglInput.value = new Date().toISOString().split('T')[0];
}

// ==========================================
// 2. TOGGLE MODE FORM
// ==========================================
function handleFormModeChange() {
  const mode = document.querySelector('input[name="modeAset"]:checked')?.value || 'lama';
  const groupLama = document.getElementById('groupSahamLama');
  const rowKodeNama = document.getElementById('rowKodeNama');
  const kodeInput = document.getElementById('kodeAset');
  const namaInput = document.getElementById('namaAset');

  if (mode === 'lama') {
    if (groupLama) groupLama.style.display = 'flex';
    if (rowKodeNama) rowKodeNama.style.display = 'none';
    autoFillNoHp();
  } else {
    if (groupLama) groupLama.style.display = 'none';
    if (rowKodeNama) rowKodeNama.style.display = 'flex';
    if (kodeInput) kodeInput.value = '';
    if (namaInput) namaInput.value = '';
  }
}

function autoFillNoHp() {
  const select = document.getElementById('selectNoHpLama');
  const kodeInput = document.getElementById('kodeAset');
  if (select && kodeInput && select.value) {
    kodeInput.value = select.value;
  }
}

function updateDropdownNoHp(noHpMap) {
  const select = document.getElementById('selectNoHpLama');
  if (!select) return;
  select.innerHTML = '<option value="">-- Pilih Nomor HP (opsional) --</option>';

  for (const noHp of Object.keys(noHpMap)) {
    const opt = document.createElement('option');
    opt.value = noHp;
    opt.textContent = noHp;
    select.appendChild(opt);
  }
}

// ==========================================
// 3. LOAD & RENDER DATA
// ==========================================
async function loadPulsaData() {
  const cached = localStorage.getItem("PULSA_CACHE");
  if (cached) {
    try { 
      globalPulsaData = JSON.parse(cached); 
      renderPulsaUI(); 
    } catch (e) {}
  }

  try {
    const res = await fetch(PULSA_SCRIPT_URL);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        globalPulsaData = data;
        localStorage.setItem("PULSA_CACHE", JSON.stringify(data));
        renderPulsaUI();
      }
    }
  } catch (err) {
    renderPulsaUI();
  }
}

function renderPulsaUI() {
  const listContainer = document.getElementById('portfolioList');
  const tbody = document.getElementById('historyTableBody');
  if (!listContainer || !tbody) return;

  if (!globalPulsaData || globalPulsaData.length === 0) {
    if (document.getElementById('totalPulsaModal')) document.getElementById('totalPulsaModal').innerText = "Rp 0";
    if (document.getElementById('totalNomorHp')) document.getElementById('totalNomorHp').innerText = "0";
    if (document.getElementById('totalTransaksiPulsa')) document.getElementById('totalTransaksiPulsa').innerText = "0";
    listContainer.innerHTML = `<div class="empty-state">Belum ada catatan transaksi pulsa.</div>`;
    tbody.innerHTML = `<tr><td colspan="7" class="text-center">Belum ada data transaksi</td></tr>`;
    updateDropdownNoHp({});
    return;
  }

  let totalPengeluaran = 0;
  const noHpMap = {};

  globalPulsaData.forEach(item => {
    const nominal = Number(item.nominal) || 0;
    const noHp = sanitizeNoHp(item.nomor_hp);

    totalPengeluaran += nominal;
    if (!noHpMap[noHp]) {
      noHpMap[noHp] = { 
        operator: item.operator || '-', 
        totalSpent: 0,
        lastExp: '-'
      };
    }
    noHpMap[noHp].totalSpent += nominal;
    if (item.masa_berlaku && item.masa_berlaku !== '-') {
      noHpMap[noHp].lastExp = item.masa_berlaku;
    }
  });

  if (document.getElementById('totalPulsaModal')) document.getElementById('totalPulsaModal').innerText = formatRupiah(totalPengeluaran);
  if (document.getElementById('totalNomorHp')) document.getElementById('totalNomorHp').innerText = Object.keys(noHpMap).length;
  if (document.getElementById('totalTransaksiPulsa')) document.getElementById('totalTransaksiPulsa').innerText = globalPulsaData.length;

  // Render Left Box (Daftar Nomor HP & Masa Aktif Terakhir)
  listContainer.innerHTML = '';
  for (const [noHp, info] of Object.entries(noHpMap)) {
    const expDisplay = info.lastExp !== '-' ? `Exp: ${formatTanggalIndo(info.lastExp)}` : 'Masa aktif belum diisi';
    const div = document.createElement('div');
    div.className = 'portfolio-item';
    div.style.flexDirection = 'column';
    div.style.alignItems = 'stretch';
    div.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <strong>${noHp}</strong>
          <div style="font-size:0.75rem; color:#94a3b8;">${info.operator} • <span style="color:#fbbf24;">${expDisplay}</span></div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:1rem; font-weight:bold; color:#38bdf8;">${formatRupiah(info.totalSpent)}</div>
        </div>
      </div>
    `;
    listContainer.appendChild(div);
  }

  updateDropdownNoHp(noHpMap);

  // Render Right Table
  tbody.innerHTML = '';
  [...globalPulsaData].reverse().forEach(item => {
    const rawDate = (item.tanggal && item.tanggal !== '-') ? String(item.tanggal).split('T')[0] : "-";
    const displayTglBeli = formatTanggalIndo(rawDate);
    const displayBerlaku = formatTanggalIndo(item.masa_berlaku);
    const cleanNo = sanitizeNoHp(item.nomor_hp);
    
    const formatImageLink = (buktiVal, labelText, colorHex) => {
      if (!buktiVal || buktiVal === '-' || buktiVal === 'undefined' || buktiVal === 'null') return '-';
      return `<a href="${buktiVal}" target="_blank" rel="noopener noreferrer" style="color:${colorHex}; font-weight:bold;">[${labelText}]</a>`;
    };

    const img1Html = formatImageLink(item.bukti_1, '1', '#22c55e');
    const img2Html = formatImageLink(item.bukti_2, '2', '#38bdf8');

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${displayTglBeli}</td>
      <td style="color:#fbbf24; font-weight:600;">${displayBerlaku}</td>
      <td><strong>${cleanNo}</strong></td>
      <td>${formatRupiah(item.nominal)}</td>
      <td>${item.catatan || '-'}</td>
      <td>${img1Html} ${img2Html}</td>
      <td>
        <button class="btn-delete-asset" onclick="deletePulsaTransaction('${rawDate}', '${cleanNo}', ${item.nominal})">
          Hapus
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// ==========================================
// 4. SUBMIT FORM
// ==========================================
const formEl = document.getElementById('formPulsa');
if (formEl) {
  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('btnSubmit');
    const originalText = btn.innerText;

    let rawNoHp = document.getElementById('kodeAset').value.trim();
    if (!rawNoHp) {
      const selectLama = document.getElementById('selectNoHpLama');
      if (selectLama) rawNoHp = selectLama.value.trim();
    }
    const noHp = sanitizeNoHp(rawNoHp);

    const nominalRaw = document.getElementById('nominal').value;
    const nominal = cleanRupiahToNumber(nominalRaw);
    const operator = document.getElementById('namaAset').value.trim();
    const catatan = document.getElementById('catatan').value.trim();
    const tanggal = document.getElementById('tanggal').value || new Date().toISOString().split('T')[0];
    const masaBerlaku = document.getElementById('masaBerlaku').value || "-";

    btn.innerText = "Menyimpan ke Spreadsheet...";

    const payload = {
      action: "save",
      tanggal: tanggal,
      masa_berlaku: masaBerlaku,
      nomor_hp: noHp,
      operator: operator || "-",
      nominal: nominal,
      catatan: catatan || "-",
      bukti_1: "-",
      bukti_2: "-"
    };

    globalPulsaData.push(payload);
    localStorage.setItem("PULSA_CACHE", JSON.stringify(globalPulsaData));
    renderPulsaUI();

    formEl.reset();
    document.getElementById('tanggal').value = new Date().toISOString().split('T')[0];
    btn.innerText = "Tersimpan!";
    setTimeout(() => btn.innerText = originalText, 1500);

    try {
      await fetch(PULSA_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      setTimeout(() => loadPulsaData(), 1500);
    } catch (err) {
      console.error(err);
    }
  });
}

// ==========================================
// 5. HAPUS TRANSAKSI
// ==========================================
async function deletePulsaTransaction(tanggal, nomor_hp, nominal) {
  const targetNoHp = sanitizeNoHp(nomor_hp);
  const targetNominal = Number(nominal) || 0;
  const targetTgl = (tanggal && tanggal !== '-') ? String(tanggal).split('T')[0] : "";

  if (!confirm(`Hapus transaksi pulsa ${targetNoHp} sebesar ${formatRupiah(targetNominal)}?`)) return;

  const idx = globalPulsaData.findIndex(item => {
    const itemTgl = item.tanggal ? String(item.tanggal).split('T')[0] : "";
    const itemNo = sanitizeNoHp(item.nomor_hp).toLowerCase();
    const itemNominal = Number(item.nominal || 0);

    return (itemTgl === targetTgl || !targetTgl || itemTgl === "-") &&
           (itemNo === String(targetNoHp).trim().toLowerCase()) &&
           (itemNominal === targetNominal);
  });

  if (idx !== -1) {
    globalPulsaData.splice(idx, 1);
    localStorage.setItem("PULSA_CACHE", JSON.stringify(globalPulsaData));
    renderPulsaUI();
  }

  try {
    const payload = {
      action: "delete_single",
      tanggal: targetTgl,
      nomor_hp: targetNoHp,
      nominal: targetNominal
    };

    await fetch(PULSA_SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    console.error(err);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  handleFormModeChange();
});

loadPulsaData();