import express from "express";
import multer from "multer";
import fs from "fs";
import xlsx from "xlsx";

import { STOK } from '../config.js';
import { importExcel } from "../excel/excelImport.js";
import { readAllRecords } from "../dbf/dbfUtils.js";
import { appendToDbf } from "../dbf/dbfUtils.js";
import { state } from '../state.js';
import {
  TERIMA, TERIMAD, EXPORT_PATH
} from '../config.js';

const router = express.Router();
const upload = multer({ dest: "uploads/" });

let validated = [];

/* ===== UPLOAD ===== */
router.post('/upload', upload.single('file'), (req, res) => {
  const { headerRows, detailRows } = importExcel(req.file.path);
  fs.unlinkSync(req.file.path);

  state.headerRows.length = 0;
  state.detailRows.length = 0;
  state.validatedRows.length = 0;

  state.headerRows.push(...headerRows);
  state.detailRows.push(...detailRows);
  state.validated = false;

  res.json({
    ok: true,
    headerCount: state.headerRows.length,
    detailCount: state.detailRows.length,
    rows: state.detailRows
  });
});

/* ===== VALIDATE ===== */
router.post('/validate', (req, res) => {
  const stok = readAllRecords(STOK).records;

  const kodeSet = new Set();
  stok.forEach(r => {
    Object.keys(r)
      .filter(k => k.toLowerCase().startsWith('kodenav'))
      .forEach(k => {
        const v = String(r[k] || '').trim().toLowerCase();
        if (v) kodeSet.add(v);
      });
  });

  state.validatedRows = state.detailRows.map(r => ({
    ...r,
    status: kodeSet.has(r.kodenav.toLowerCase()) ? 'OK' : 'NOT FOUND'
  }));

  state.validated = true;

  res.json({
    ok: true,
    rows: state.validatedRows,
    summary: {
      total: state.validatedRows.length,
      notFound: state.validatedRows.filter(r => r.status === 'NOT FOUND').length
    }
  });
});

/* ===== EXPORT INVALID ===== */
router.post("/export-invalid", (_, res) => {
  const bad = state.validatedRows.filter(r => r.status === "NOT FOUND");
  const wb = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(
    wb,
    xlsx.utils.json_to_sheet(bad),
    "INVALID"
  );

  const file = `d:/Hasil_Validasi/invalid_${Date.now()}.xlsx`;
  xlsx.writeFile(wb, file);
  res.json({ ok: true, path: file });
});

/* ===== APPEND ===== */
router.post('/append', (req, res) => {
  try {
    if (!state.validated) {
      return res.status(400).json({ ok:false, error:'Belum validasi' });
    }

    const validDetail = state.validatedRows.filter(r => r.status === 'OK');
    if (!validDetail.length) {
      return res.status(400).json({ ok:false, error:'Tidak ada data valid' });
    }

    // ===== TERIMA =====
    appendToDbf(TERIMA,
      state.headerRows.map(h => ({
        noterima: h.noterima,
        tglterima: h.tglterima,
        kd_suppa: h.kd_supp || 'MIN',
        totharga: h.jumlah,
        rp_bayar: null,
        rp_sisa: h.rp_sisa,
        credit: null,
        debet: null,
        retur: null,
        f_update: h.f_update || 'N',
        f_lunas: h.f_lunas || 'N',
        banyak: null,
        ppnak: h.ppn || 0,
        jumlah: h.jumlah,
        f_ppn: h.f_ppn || 'Y'
      }))
    );

    // ===== TERIMAD =====
    appendToDbf(TERIMAD,
      validDetail.map(r => ({
        noterima: r.noterima,
        kodebarang: r.kodenav,
        namabarang: r.namabarang,
        unit: r.unit,
        harga: r.harga,
        jumlah: null,
        f_update: null,
        tglterima: r.tglterima,
        kd_supp: r.kd_supp || 'MIN',
        retur_qty: null,
        status: null,
        ulang: null
      }))
    );

    res.json({ ok:true });

  } catch (e) {
    console.error(e);
    res.status(500).json({ ok:false, error:e.message });
  }
});

export default router;
