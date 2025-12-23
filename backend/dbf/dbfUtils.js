import fs from "fs";

/* ================= PAD ================= */

function padChar(v, l) {
  if (v === null || v === undefined) return " ".repeat(l);
  return String(v).slice(0, l).padEnd(l, " ");
}

function padNum(v, l, d) {
  if (v === null || v === undefined || v === "") return " ".repeat(l);
  const n = Number(v);
  if (isNaN(n)) return " ".repeat(l);
  const s = n.toFixed(d || 0);
  return s.length > l ? s.slice(-l) : s.padStart(l, " ");
}

export function padDateYYYYMMDD(v, l) {
  if (!v) return " ".repeat(l);
  const s = String(v);
  if (!/^\d{8}$/.test(s)) return " ".repeat(l);
  return s;
}

export function readAllRecords(file) {
  const { buf, numRecords, headerLen, recordLen, fields } = readHeader(file);
  const records = [];

  let offset = headerLen;

  for (let i = 0; i < numRecords; i++) {
    const row = {};
    let pos = offset + 1; // skip delete flag

    fields.forEach(f => {
      const raw = buf
        .toString("latin1", pos, pos + f.length)
        .trim();
      row[f.name.toLowerCase()] = raw;
      pos += f.length;
    });

    records.push(row);
    offset += recordLen;
  }

  return { records };
}

/* ================= READ HEADER ================= */

export function readHeader(file) {
  const buf = fs.readFileSync(file);
  const numRecords = buf.readUInt32LE(4);
  const headerLen = buf.readUInt16LE(8);
  const recordLen = buf.readUInt16LE(10);

  let off = 32;
  const fields = [];

  while (buf[off] !== 0x0d) {
    fields.push({
      name: buf.toString("ascii", off, off + 11).replace(/\0/g, "").replace(/[^A-Z0-9_]/gi, "").trim(),
      type: String.fromCharCode(buf[off + 11]),
      length: buf[off + 16],
      decimals: buf[off + 17],
    });
    off += 32;
  }

  return { buf, numRecords, headerLen, recordLen, fields };
}

/* ================= APPEND ================= */

export function appendToDbf(file, rows) {
  const { buf, numRecords, recordLen, fields } = readHeader(file);

  const recBuf = Buffer.alloc(rows.length * recordLen, 0x20);

  rows.forEach((r, i) => {
    const rec = Buffer.alloc(recordLen, 0x20);
    rec[0] = 0x20; // not deleted
    let pos = 1;

    fields.forEach(f => {
      // ✅ FIX DI SINI
      const value = r[f.name.toLowerCase()];

      let out;
      if (f.type === 'C') out = padChar(value, f.length);
      else if (f.type === 'N') out = padNum(value, f.length, f.decimals);
      else if (f.type === 'D') out = padDateYYYYMMDD(value, f.length);
      else out = padChar(value, f.length);

      rec.write(out, pos, f.length, 'latin1');
      pos += f.length;
    });

    rec.copy(recBuf, i * recordLen);
  });

  const eof = buf.lastIndexOf(0x1A);
  const newBuf = Buffer.concat([
    buf.slice(0, eof),
    recBuf,
    Buffer.from([0x1A])
  ]);

  newBuf.writeUInt32LE(numRecords + rows.length, 4);
  fs.writeFileSync(file, newBuf);

  return { appended: rows.length };
}