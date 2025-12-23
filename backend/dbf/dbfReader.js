import fs from "fs";
import { readHeader } from "./dbfUtils.js";

export function loadStokDBF(filePath) {
  const { buf, headerLen, recordLen, fields, numRecords } = readHeader(filePath);
  const records = [];

  for (let i = 0; i < numRecords; i++) {
    const pos = headerLen + i * recordLen;
    if (buf[pos] === 0x2A) continue; // deleted

    let p = pos + 1;
    const r = {};
    fields.forEach(f => {
      r[f.name.toLowerCase()] =
        buf.toString("latin1", p, p + f.length).trim();
      p += f.length;
    });
    records.push(r);
  }

  return records.map(r => ({
    kodenav: (r.kodenav || "").trim()
  }));
}
