// =====================
// Konfigurasi (ganti sesuai milikmu)
const FIREBASE_HOST = "sablon-cup-c773a-default-rtdb.asia-southeast1.firebasedatabase.app"; // tanpa https://
const FIREBASE_AUTH = "AIzaSyBAnE3Bh3BWKpUHiqYLOBx2znWxuI-7sXY"; // legacy token dari sketch (jika pakai)
// =====================

const POLL_INTERVAL = 1000; // ms, sama seperti ESP mengirim data tiap 3 detik

// Helper: ambil data dari RTDB via REST
async function fetchNode(path) {
  const url = `https://${FIREBASE_HOST}${path}.json?auth=${FIREBASE_AUTH}`;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } catch (e) {
    console.error("fetchNode error", e);
    return null;
  }
}

// Update UI monitoring
function updateMonitoringUI(data) {
  const now = new Date();
  document.getElementById('last-updated').textContent = `Updated: ${now.toLocaleString()}`;
  if (!data) {
    document.getElementById('voltage').textContent = "-- V";
    document.getElementById('current').textContent = "-- A";
    document.getElementById('power').textContent = "-- W";
    document.getElementById('energy').textContent = "-- kWh";
    document.getElementById('pf').textContent = "--";
    document.getElementById('freq').textContent = "-- Hz";
    document.getElementById('cupcount').textContent = "--";
    return;
  }
  document.getElementById('voltage').textContent = (data.Voltage!=null) ? (Number(data.Voltage).toFixed(1) + " V") : "-- V";
  document.getElementById('current').textContent = (data.Current!=null) ? (Number(data.Current).toFixed(3) + " A") : "-- A";
  document.getElementById('power').textContent = (data.Power!=null) ? (Number(data.Power).toFixed(0) + " W") : "-- W";
  document.getElementById('energy').textContent = (data.EnergyNow!=null) ? (Number(data.EnergyNow).toFixed(3) + " kWh") : "-- kWh";
  document.getElementById('pf').textContent = (data.PowerFactor!=null) ? Number(data.PowerFactor).toFixed(2) : "--";
  document.getElementById('freq').textContent = (data.Frequency!=null) ? Number(data.Frequency).toFixed(1) + " Hz" : "-- Hz";
  document.getElementById('cupcount').textContent = (data.CupCount!=null) ? data.CupCount : "--";
}

// Render akumulasi list
function renderAkumulasi(data) {
  const container = document.getElementById('akumulasi-list');
  container.innerHTML = "";
  if (!data) {
    container.textContent = "Tidak ada data akumulasi.";
    return;
  }
  // data berupa object Jam_1, Jam_2, ...
  // urutkan berdasarkan nama key (Jam_1, Jam_2, ...)
  const entries = Object.entries(data).sort((a,b) => {
    // mencoba ambil nomor setelah "Jam_"
    const na = parseInt(a[0].split('_')[1] || "0");
    const nb = parseInt(b[0].split('_')[1] || "0");
    return na - nb;
  });

  entries.forEach(([key, val]) => {
    const div = document.createElement('div');
    div.className = 'ak-item';
    const left = document.createElement('div');
    left.innerHTML = `<strong>${key}</strong><br><small>${val.Timestamp ? val.Timestamp : ''}</small>`;
    const right = document.createElement('div');
    right.style.textAlign = "right";
    right.innerHTML = `<div><strong>Cup: ${val.Cup!=null ? val.Cup : '-'}</strong></div>
                       <div><small>Energy: ${val.Energy!=null ? Number(val.Energy).toFixed(3) : '-'}</small></div>`;
    div.appendChild(left);
    div.appendChild(right);
    container.appendChild(div);
  });
}

// Export akumulasi -> CSV
function exportAkumulasiToCsv(akumulasiObj) {
  if (!akumulasiObj) return;
  const rows = [["Jam", "Cup", "Energy"]];
  const entries = Object.entries(akumulasiObj).sort((a,b) => {
    const na = parseInt(a[0].split('_')[1] || "0");
    const nb = parseInt(b[0].split('_')[1] || "0");
    return na - nb;
  });
  entries.forEach(([key, val]) => {
    rows.push([key, val.Cup!=null ? String(val.Cup) : "", val.Energy!=null ? String(Number(val.Energy).toFixed(3)) : ""]);
  });
  const csvContent = rows.map(r => r.map(cell => `"${String(cell).replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rekap_akumulasi.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// Global cache for export
let lastAkumulasiCache = null;

// Polling function
async function pollOnce() {
  // Monitoring
  const mon = await fetchNode('/SablonCup/Monitoring');
  updateMonitoringUI(mon);

  // Akumulasi
  const akum = await fetchNode('/SablonCup/Akumulasi');
  renderAkumulasi(akum);
  lastAkumulasiCache = akum;
}

// Setup interval
let pollTimer = null;
function startPolling() {
  pollOnce(); // langsung
  pollTimer = setInterval(pollOnce, POLL_INTERVAL);
}

document.addEventListener('DOMContentLoaded', () => {
  startPolling();

  document.getElementById('refreshBtn').addEventListener('click', () => pollOnce());
  document.getElementById('exportCsvBtn').addEventListener('click', () => {
    if (!lastAkumulasiCache) {
      alert('Belum ada data akumulasi untuk di-export.');
      return;
    }
    exportAkumulasiToCsv(lastAkumulasiCache);
  });
});
