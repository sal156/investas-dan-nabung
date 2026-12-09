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

// ==========================================
// 2. PARSER & FORMAT TANGGAL UMUM (DD/MM/YYYY)
// ==========================================
function parseToYMD(dateVal) {
  if (!dateVal || dateVal === '-' || dateVal === 'undefined' || dateVal === 'null') return "";
  const str = String(dateVal).trim();

  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.substring(0, 10);
  }

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    const [d, m, y] = str.split('/');
    return `${y}-${m}-${d}`;
  }

  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return "";
}

function formatTanggalIndo(dateVal) {
  const ymd = parseToYMD(dateVal);
  if (!ymd) return "-";
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y}`;
}

function getTodayYMD() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function setDefaultDates() {
  const today = getTodayYMD();
  const tglInput = document.getElementById('tanggal');
  const expInput = document.getElementById('masaBerlaku');
  if (tglInput) tglInput.value = today;
  if (expInput) expInput.value = today;
}

setDefaultDates();

// ==========================================
// 3. BACKUP TANGGAL PERMANEN (ANTI-HILANG SAAT REFRESH)
// ==========================================
function getDateBackupMap() {
  try {
    return JSON.parse(localStorage.getItem("PULSA_DATE_BACKUP") || "{}");
  } catch (e) {
    return {};
  }
}

function saveDateBackup(noHp, nominal, tanggal, masaBerlaku) {
  const map = getDateBackupMap();
  const key = `${sanitizeNoHp(noHp)}_${Number(nominal) || 0}`;
  map[key] = {
    tanggal: parseToYMD(tanggal) || getTodayYMD(),
    masa_berlaku: parseToYMD(masaBerlaku) || getTodayYMD()
  };
  localStorage.setItem("PULSA_DATE_BACKUP", JSON.stringify(map));
}

// ==========================================
// 4. TOGGLE MODE FORM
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
// 5. LOAD & RENDER DATA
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
      const serverData = await res.json();
      if (Array.isArray(serverData)) {
        const backupMap = getDateBackupMap();

        const mergedData = serverData.map(sItem => {
          const sNo = sanitizeNoHp(sItem.nomor_hp);
          const sNom = Number(sItem.nominal) || 0;
          const key = `${sNo}_${sNom}`;

          const rawServerTgl = sItem.tanggal || sItem.tgl_beli || sItem.Timestamp || "";
          const rawServerExp = sItem.masa_berlaku || sItem.berlaku_sampai || "";

          const validServerTgl = parseToYMD(rawServerTgl);
          const validServerExp = parseToYMD(rawServerExp);

          return {
            ...sItem,
            nomor_hp: sNo,
            tanggal: validServerTgl || backupMap[key]?.tanggal || "-",
            masa_berlaku: validServerExp || backupMap[key]?.masa_berlaku || "-"
          };
        });

        globalPulsaData = mergedData;
        localStorage.setItem("PULSA_CACHE", JSON.stringify(mergedData));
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
    if (parseToYMD(item.masa_berlaku)) {
      noHpMap[noHp].lastExp = item.masa_berlaku;
    }
  });

  if (document.getElementById('totalPulsaModal')) document.getElementById('totalPulsaModal').innerText = formatRupiah(totalPengeluaran);
  if (document.getElementById('totalNomorHp')) document.getElementById('totalNomorHp').innerText = Object.keys(noHpMap).length;
  if (document.getElementById('totalTransaksiPulsa')) document.getElementById('totalTransaksiPulsa').innerText = globalPulsaData.length;

  // Render Left Box
  listContainer.innerHTML = '';
  for (const [noHp, info] of Object.entries(noHpMap)) {
    const expFormatted = formatTanggalIndo(info.lastExp);
    const expDisplay = expFormatted !== '-' ? `Exp: ${expFormatted}` : 'Masa aktif belum diisi';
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
    const ymdBeli = parseToYMD(item.tanggal) || "-";
    const displayTglBeli = formatTanggalIndo(item.tanggal);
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
      <td style="white-space:nowrap;">${displayTglBeli}</td>
      <td style="color:#fbbf24; font-weight:600; white-space:nowrap;">${displayBerlaku}</td>
      <td><strong>${cleanNo}</strong></td>
      <td>${formatRupiah(item.nominal)}</td>
      <td>${item.catatan || '-'}</td>
      <td>${img1Html} ${img2Html}</td>
      <td>
        <button class="btn-delete-asset" onclick="deletePulsaTransaction('${ymdBeli}', '${cleanNo}', ${item.nominal})">
          Hapus
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// ==========================================
// 6. SUBMIT FORM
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
    const tanggal = document.getElementById('tanggal').value || getTodayYMD();
    const masaBerlaku = document.getElementById('masaBerlaku').value || getTodayYMD();

    // Simpan ke backup permanen browser agar tidak pernah hilang saat refresh
    saveDateBackup(noHp, nominal, tanggal, masaBerlaku);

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
    setDefaultDates();
    btn.innerText = "Tersimpan!";
    setTimeout(() => btn.innerText = originalText, 1500);

    try {
      await fetch(PULSA_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      setTimeout(() => loadPulsaData(), 2000);
    } catch (err) {
      console.error(err);
    }
  });
}

// ==========================================
// 7. HAPUS TRANSAKSI
// ==========================================
async function deletePulsaTransaction(tanggal, nomor_hp, nominal) {
  const targetNoHp = sanitizeNoHp(nomor_hp);
  const targetNominal = Number(nominal) || 0;
  const targetTgl = parseToYMD(tanggal);

  if (!confirm(`Hapus transaksi pulsa ${targetNoHp} sebesar ${formatRupiah(targetNominal)}?`)) return;

  const idx = globalPulsaData.findIndex(item => {
    const itemTgl = parseToYMD(item.tanggal);
    const itemNo = sanitizeNoHp(item.nomor_hp).toLowerCase();
    const itemNominal = Number(item.nominal || 0);

    return (itemTgl === targetTgl || !targetTgl || !itemTgl) &&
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
  setDefaultDates();
  handleFormModeChange();
});

loadPulsaData();