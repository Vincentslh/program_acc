// utils/dateFix.js
export function excelSerialToYYYYMMDD(val) {
  if (val === null || val === undefined || val === '') return '';

  // Excel serial number
  if (typeof val === 'number') {
    const utc_days = Math.floor(val - 25569);
    const utc_value = utc_days * 86400;
    const d = new Date(utc_value * 1000);

    return (
      d.getUTCFullYear().toString() +
      String(d.getUTCMonth() + 1).padStart(2, '0') +
      String(d.getUTCDate()).padStart(2, '0')
    );
  }

  // String: paksa parse manual YYYY-MM-DD atau DD/MM/YYYY
  const s = String(val).trim();

  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return s.replace(/-/g, '');
  }

  // DD/MM/YYYY
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [dd, mm, yyyy] = s.split('/');
    return `${yyyy}${mm}${dd}`;
  }

  return '';
}

export function parseAccountingNumber(v) {
  if (v === null || v === undefined || v === '') return 0;

  // kalau sudah number dari excel
  if (typeof v === 'number') return v;

  let s = String(v).trim();

  // accounting negative (xxx)
  let negative = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    negative = true;
    s = s.slice(1, -1);
  }

  // buang Rp, spasi, dll
  s = s
    .replace(/rp/gi, '')
    .replace(/\s/g, '')
    .replace(/\./g, '')
    .replace(',', '.');

  const n = Number(s);
  if (isNaN(n)) return 0;

  return negative ? -n : n;
}
