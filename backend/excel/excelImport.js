import xlsx from "xlsx";
import { excelSerialToYYYYMMDD, parseAccountingNumber } from "../utils/dateFix.js";

function normalizeRow(row) {
  const out = {};
  Object.keys(row).forEach(k => {
    out[k.trim().toLowerCase()] = row[k];
  });
  return out;
}

export function importExcel(file) {
  const wb = xlsx.readFile(file);

  /* ===== SHEET HEADER ===== */
  const headerRows = xlsx.utils.sheet_to_json(
    wb.Sheets["Header"], 
    { defval: null, raw: true }
  ).map(r => {
    const row = normalizeRow(r);

    return {
    noterima: row.noterima,
    tglterima: excelSerialToYYYYMMDD(row.tglterima),
    kd_supp: row.kd_supp || "MIN",
    rp_sisa: parseAccountingNumber(row.rp_sisa),
    ppn: parseAccountingNumber(row.ppn),
    jumlah: parseAccountingNumber(row.jumlah),
    };
  });

  /* ===== SHEET DETAIL ===== */
  const detailRows = xlsx.utils.sheet_to_json(
  wb.Sheets["Detail"],
  { defval: null, raw: true }
).map(r => {
  const row = normalizeRow(r);

  return {
    noterima: row.noterima,
    kodenav: String(row.kodebarang || '').trim(),
    namabarang: row.namabarang,
    unit: Number(row.unit || 0),
    harga: parseAccountingNumber(row.harga),
    tglterima: excelSerialToYYYYMMDD(r.Tglterima),
    kd_supp: row.kd_supp || 'MIN'
  };
});

  return { headerRows, detailRows };
}
