import {
  TSRMMCHRC_FULL_LOGO_HEIGHT,
  TSRMMCHRC_FULL_LOGO_PNG_B64,
} from './hospital-logo-assets';

const ENC = new TextEncoder();

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function xmlEsc(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetters(idx: number): string {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function inlineCell(colIdx: number, rowNum: number, value: string, styleIdx: number): string {
  return `<c r="${colLetters(colIdx)}${rowNum}" t="inlineStr" s="${styleIdx}"><is><t xml:space="preserve">${xmlEsc(value)}</t></is></c>`;
}

interface ZipEntry {
  name: string;
  data: Uint8Array;
}

function buildStoreZip(entries: ZipEntry[]): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = ENC.encode(entry.name);
    const data = entry.data;
    const sum = crc32(data);

    // Local file header (30 + nameBytes.length)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, sum, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    localParts.push(lh, data);

    // Central directory header (46 + nameBytes.length)
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, sum, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);

    centralParts.push(ch);
    offset += lh.length + data.length;
  }

  const cdSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + cdSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

export interface BrandedExcelOptions {
  filename: string;
  sheetName?: string;
  title: string;
  subtitle?: string;
  headers: string[];
  rows: (string | number)[][];
}

export function buildBrandedExcelBytes(opts: BrandedExcelOptions): Uint8Array {
  const sheetName = (opts.sheetName || 'Report').replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Report';
  const pngBin = atob(TSRMMCHRC_FULL_LOGO_PNG_B64);
  const logoBytes = new Uint8Array(pngBin.length);
  for (let i = 0; i < pngBin.length; i += 1) {
    logoBytes[i] = pngBin.charCodeAt(i);
  }

  const colCount = Math.max(4, opts.headers.length);
  const colWidths = Array.from({ length: colCount }, (_, cIdx) => {
    const hLen = (opts.headers[cIdx] || '').length;
    const maxData = opts.rows.reduce((m, r) => Math.max(m, String(r[cIdx] ?? '').length), 0);
    return Math.min(48, Math.max(cIdx < 2 ? 18 : 14, hLen + 4, maxData + 4));
  });

  const colsXml = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w.toFixed(1)}" customWidth="1"/>`)
    .join('');

  // Rows:
  // 1..3: Logo sits at A1 (spans ~180px width across cols A..B, height ~76px across rows 1..3),
  //       Title & Hospital name start at C1..C3
  // 4: Spacer
  // 5: Table headers (style 3)
  // 6+: Data rows (style 4)
  const titleCol = 2; // Column C
  const rowXmls: string[] = [
    `<row r="1" ht="24" customHeight="1">${inlineCell(titleCol, 1, 'TRICHY SRM MEDICAL COLLEGE HOSPITAL AND RESEARCH CENTRE', 1)}</row>`,
    `<row r="2" ht="20" customHeight="1">${inlineCell(titleCol, 2, opts.title, 2)}</row>`,
    `<row r="3" ht="18" customHeight="1">${inlineCell(titleCol, 3, opts.subtitle || `Generated: ${new Date().toLocaleString()}`, 0)}</row>`,
    `<row r="4" ht="10" customHeight="1"/>`,
    `<row r="5" ht="22" customHeight="1">${opts.headers.map((h, i) => inlineCell(i, 5, h, 3)).join('')}</row>`,
  ];

  opts.rows.forEach((row, rIdx) => {
    const rowNum = 6 + rIdx;
    const cells = opts.headers.map((_, cIdx) => inlineCell(cIdx, rowNum, String(row[cIdx] ?? ''), 4)).join('');
    rowXmls.push(`<row r="${rowNum}">${cells}</row>`);
  });

  const emuPerPx = 9525;
  const cxEmu = Math.round(170 * emuPerPx);
  const cyEmu = Math.round((170 / 216) * TSRMMCHRC_FULL_LOGO_HEIGHT * emuPerPx);

  const files: ZipEntry[] = [
    {
      name: '[Content_Types].xml',
      data: ENC.encode(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Default Extension="png" ContentType="image/png"/>' +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
          '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
          '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' +
          '</Types>'
      ),
    },
    {
      name: '_rels/.rels',
      data: ENC.encode(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
          '</Relationships>'
      ),
    },
    {
      name: 'xl/workbook.xml',
      data: ENC.encode(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
          `<sheets><sheet name="${xmlEsc(sheetName)}" sheetId="1" r:id="rId1"/></sheets>` +
          '</workbook>'
      ),
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: ENC.encode(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
          '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
          '</Relationships>'
      ),
    },
    {
      name: 'xl/styles.xml',
      data: ENC.encode(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          '<fonts count="4">' +
          '<font><sz val="10"/><name val="Calibri"/></font>' +
          '<font><b/><sz val="13"/><color rgb="FF6B1D2F"/><name val="Calibri"/></font>' +
          '<font><b/><sz val="11"/><color rgb="FF1E293B"/><name val="Calibri"/></font>' +
          '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
          '</fonts>' +
          '<fills count="3">' +
          '<fill><patternFill patternType="none"/></fill>' +
          '<fill><patternFill patternType="gray125"/></fill>' +
          '<fill><patternFill patternType="solid"><fgColor rgb="FF6B1D2F"/></patternFill></fill>' +
          '</fills>' +
          '<borders count="2">' +
          '<border><left/><right/><top/><bottom/><diagonal/></border>' +
          '<border><left style="thin"><color rgb="FFD6D3D8"/></left><right style="thin"><color rgb="FFD6D3D8"/></right><top style="thin"><color rgb="FFD6D3D8"/></top><bottom style="thin"><color rgb="FFD6D3D8"/></bottom><diagonal/></border>' +
          '</borders>' +
          '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
          '<cellXfs count="5">' +
          '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
          '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
          '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
          '<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
          '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>' +
          '</cellXfs>' +
          '</styleSheet>'
      ),
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      data: ENC.encode(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
          `<cols>${colsXml}</cols>` +
          `<sheetData>${rowXmls.join('')}</sheetData>` +
          '<drawing r:id="rId1"/>' +
          '</worksheet>'
      ),
    },
    {
      name: 'xl/_rels/worksheets/sheet1.xml.rels',
      data: ENC.encode(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>' +
          '</Relationships>'
      ),
    },
    {
      name: 'xl/drawings/drawing1.xml',
      data: ENC.encode(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
          '<xdr:oneCellAnchor>' +
          '<xdr:from><xdr:col>0</xdr:col><xdr:colOff>60000</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>30000</xdr:rowOff></xdr:from>' +
          `<xdr:ext cx="${cxEmu}" cy="${cyEmu}"/>` +
          '<xdr:pic>' +
          '<xdr:nvPicPr><xdr:cNvPr id="1" name="TSRMMCHRC Logo"/><xdr:cNvPicPr/></xdr:nvPicPr>' +
          '<xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>' +
          '<xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>' +
          '</xdr:pic>' +
          '<xdr:clientData/>' +
          '</xdr:oneCellAnchor>' +
          '</xdr:wsDr>'
      ),
    },
    {
      name: 'xl/_rels/drawings/drawing1.xml.rels',
      data: ENC.encode(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/logo.png"/>' +
          '</Relationships>'
      ),
    },
    {
      name: 'xl/media/logo.png',
      data: logoBytes,
    },
  ];

  return buildStoreZip(files);
}

export function downloadBrandedExcel(opts: BrandedExcelOptions): void {
  const bytes = buildBrandedExcelBytes(opts);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = opts.filename.endsWith('.xlsx') ? opts.filename : `${opts.filename}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
