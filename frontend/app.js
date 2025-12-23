// frontend/app.js (ES module)
const API_BASE = 'http://localhost:3001/api';

const fileInput = document.getElementById('fileInput');
const btnUpload = document.getElementById('btnUpload');
const btnValidate = document.getElementById('btnValidate');
const btnExportInvalid = document.getElementById('btnExportInvalid');
const btnAppend = document.getElementById('btnAppend');

const statusEl = document.getElementById('status');
const summaryEl = document.getElementById('summary');
const tblHead = document.getElementById('tblHead');
const tblBody = document.getElementById('tblBody');
const logEl = document.getElementById('log');

let currentRows = []; // in-memory preview after upload or validation

function log(msg, type = 'info') {
  const t = new Date().toLocaleTimeString();
  const color =
    type === 'error' ? 'text-red-400' :
    type === 'warn'  ? 'text-yellow-400' :
                       'text-green-400';

  logEl.innerHTML =
    `<div class="${color}">[${t}] ${escapeHtml(msg)}</div>` +
    logEl.innerHTML;
}

function setStatus(t) {
  statusEl.textContent = t;
}

function enableButtons({ validate = false, exportInvalid = false, append = false } = {}) {
  btnValidate.disabled = !validate;
  btnExportInvalid.disabled = !exportInvalid;
  btnAppend.disabled = !append;
}

function renderTable(rows) {
  tblHead.innerHTML = '';
  tblBody.innerHTML = '';

  if (!rows || rows.length === 0) {
    summaryEl.textContent = 'No data';
    return;
  }

  const cols = [
    'noterima','kodenav','namabarang',
    'unit','harga','tglterima','kd_supp'
  ];
  
// build header
  let headHtml = '<tr>';
  headHtml += `<th class="p-2 sticky top-0 text-left bg-slate-100">#</th>`;
  cols.forEach(c => headHtml += `<th class="p-2 sticky top-0 text-left bg-slate-100">${c}</th>`);
  headHtml += `<th class="p-2 sticky top-0 bg-slate-100">status</th>`;
  headHtml += '</tr>';
  tblHead.innerHTML = headHtml;

  // body
  rows.forEach((r,i) => {
    const status = r.status || '';
    const cls = (status && status !== 'OK') ? 'bg-red-50' : '';
    let tr = `<tr class="${cls}">`;
    tr += `<td class="p-2 align-top">${i+1}</td>`;
    cols.forEach(col => {
      const v = r[col] ?? '';
      tr += `<td class="p-2 align-top"><div class="whitespace-pre-wrap">${escapeHtml(String(v))}</div></td>`;
    });
    tr += `<td class="p-2 align-top font-mono">${escapeHtml(status)}</td>`;
    tr += '</tr>';
    tblBody.insertAdjacentHTML('beforeend', tr);
  });

  const total = rows.length;
  const missing = rows.filter(r => r.status && r.status !== 'OK').length;
  summaryEl.textContent = `Rows: ${total} | Not found: ${missing}`;
  enableButtons({ validate: true, exportInvalid: missing > 0, append: total > 0 });
}

function escapeHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

/* ---------- Upload ---------- */
btnUpload.addEventListener('click', async () => {
  const file = fileInput.files[0];
  if (!file) {
    alert('Pilih file Excel terlebih dahulu!');
    return;
  }
  setStatus('Uploading...');
  log('Start upload file: ' + file.name);
  const fd = new FormData();
  fd.append('file', file);

  try {
    const res = await fetch(`${API_BASE}/upload`, { method: 'POST', body: fd });
    const j = await res.json();
    if (!j.rows) {
      setStatus('Upload failed');
      log('Upload error: invalid response');
      return;
    }
    currentRows = j.rows;
    renderTable(currentRows);
    setStatus(`Uploaded ${j.rowsCount} rows`);
    log(`Upload finished: ${j.rowsCount} rows`);
    btnValidate.disabled = false;
    btnAppend.disabled = false;
  } catch (err) {
    setStatus('Upload error');
    log('Upload error: ' + err.message);
    alert('Upload failed: ' + err.message);
  }
});

/* ---------- Validate ---------- */
btnValidate.addEventListener('click', async () => {
  if (!currentRows || currentRows.length === 0) return alert('No data to validate.');
  setStatus('Validating...');
  log('Start validation vs stok.dbf');
  try {
    const res = await fetch(`${API_BASE}/validate`, { method: 'POST' });
    const j = await res.json();
    if (!j.rows) {
      setStatus('Validate failed');
      log('Validate error: invalid response');
      return;
    }
    currentRows = j.rows;
    renderTable(currentRows);
    setStatus('Validation complete');
    log(`Validation complete. Not found: ${j.summary.notFound}`);
    btnExportInvalid.disabled = j.summary.notFound <= 0;
  } catch (err) {
    setStatus('Validation error');
    log('Validation error: ' + err.message);
    alert('Validation failed: ' + err.message);
  }
});

/* ---------- Export Invalid ---------- */
btnExportInvalid.addEventListener('click', async () => {
  setStatus('Exporting invalid...');
  log('Exporting invalid rows...');
  try {
    const res = await fetch(`${API_BASE}/export-invalid`, { method: 'POST' });
    const j = await res.json();
    if (!j.ok) {
      setStatus('Export failed');
      log('Export failed: ' + (j.error || JSON.stringify(j)));
      alert('Export failed: ' + (j.error || 'unknown'));
      return;
    }
    setStatus('Export saved: ' + j.path);
    log('Export saved: ' + j.path);
    alert('Export berhasil: ' + j.path);
  } catch (err) {
    setStatus('Export error');
    log('Export error: ' + err.message);
    alert('Export failed: ' + err.message);
  }
});

/* ---------- Append to DBF ---------- */
btnAppend.addEventListener('click', async () => {
  if (!confirm('Append to terima.dbf (unique noterima) and terimad.dbf (all rows)? Make sure you have backups. Continue?')) return;
  setStatus('Appending to DBF...');
  log('Start append to DBF');
  try {
    const res = await fetch(`${API_BASE}/append`, { method: 'POST' });
    const j = await res.json();
    if (!j.ok) {
      setStatus('Append failed');
      log('Append failed: ' + (j.error || JSON.stringify(j)));
      alert('Append failed: ' + (j.error || 'unknown'));
      return;
    }
    setStatus('Append finished');
    log('Append finished: ' + JSON.stringify(j.results || 'ok'));
    alert('Append selesai. Periksa DBF dan backup.');
  } catch (err) {
    setStatus('Append error');
    log('Append error: ' + err.message);
    alert('Append failed: ' + err.message);
  }
});
