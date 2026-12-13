import {
  TSRMMCHRC_EMBLEM_HEIGHT,
  TSRMMCHRC_EMBLEM_JPEG_B64,
  TSRMMCHRC_EMBLEM_WIDTH,
} from './hospital-logo-assets';

export interface PdfRgb {
  r: number;
  g: number;
  b: number;
}

export interface PdfJpegAsset {
  id: string;
  bytes: Uint8Array;
  width: number;
  height: number;
}

export interface PdfTableColumn {
  label: string;
  width: number;
  align?: 'left' | 'center' | 'right';
}

export interface PdfCellSpec {
  text: string;
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
  colSpan?: number;
  fill?: PdfRgb;
  color?: PdfRgb;
  fontSize?: number;
  checkboxes?: { label: string; checked: boolean }[];
}

const ENC = new TextEncoder();

export function pdfSafeText(input: string): string {
  return String(input ?? '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2022|\u00b7/g, ' | ')
    .replace(/\u2192/g, '->')
    .replace(/\u2082/g, '2')
    .replace(/\u2083/g, '3')
    .replace(/[^\x20-\x7e\n]/g, ' ');
}

function pdfEscape(input: string): string {
  return pdfSafeText(input)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function approxCharWidth(ch: string, size: number, bold: boolean): number {
  const factor = bold ? 0.56 : 0.51;
  if ('ijlI.,:;|! '.includes(ch)) return size * (bold ? 0.3 : 0.27);
  if ('mwMW@%'.includes(ch)) return size * (bold ? 0.8 : 0.75);
  if (ch >= 'A' && ch <= 'Z') return size * (bold ? 0.66 : 0.62);
  return size * factor;
}

export function measurePdfText(text: string, size: number, bold = false): number {
  let w = 0;
  for (const ch of pdfSafeText(text)) {
    w += approxCharWidth(ch, size, bold);
  }
  return w;
}

export function wrapPdfText(text: string, maxWidth: number, size: number, bold = false): string[] {
  const safe = pdfSafeText(text);
  if (!safe.trim()) return [''];
  const out: string[] = [];
  for (const rawLine of safe.split('\n')) {
    const words = rawLine.trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measurePdfText(candidate, size, bold) <= maxWidth) {
        current = candidate;
      } else {
        if (current) out.push(current);
        if (measurePdfText(word, size, bold) <= maxWidth) {
          current = word;
        } else {
          // Hard split long token (e.g. Session IDs)
          let chunk = '';
          for (const ch of word) {
            if (measurePdfText(chunk + ch, size, bold) > maxWidth && chunk) {
              out.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) out.push(current);
  }
  return out.length ? out : [''];
}

export async function loadPdfJpeg(src: string, id: string): Promise<PdfJpegAsset | null> {
  if (!src || typeof document === 'undefined') return null;
  return new Promise(resolve => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      try {
        const maxDim = 480;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const width = Math.max(1, Math.round((img.naturalWidth || 160) * scale));
        const height = Math.max(1, Math.round((img.naturalHeight || 120) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        const b64 = dataUrl.split(',')[1] || '';
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) {
          bytes[i] = bin.charCodeAt(i);
        }
        resolve({ id, bytes, width, height });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

let cachedLogoAsset: PdfJpegAsset | null = null;

export function getHospitalLogoPdfAsset(): PdfJpegAsset {
  if (cachedLogoAsset) return cachedLogoAsset;
  const bin = atob(TSRMMCHRC_EMBLEM_JPEG_B64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  cachedLogoAsset = {
    id: 'img_tsrmmchrc_logo',
    bytes,
    width: TSRMMCHRC_EMBLEM_WIDTH,
    height: TSRMMCHRC_EMBLEM_HEIGHT,
  };
  return cachedLogoAsset;
}

export class PdfPageCanvas {
  private readonly ops: string[] = [];
  readonly usedImages = new Set<string>();
  logoAsset?: PdfJpegAsset;

  constructor(
    readonly width: number,
    readonly height: number
  ) {}

  private py(topY: number): number {
    return this.height - topY;
  }

  rect(
    x: number,
    topY: number,
    w: number,
    h: number,
    opts?: { fill?: PdfRgb; stroke?: PdfRgb; lineWidth?: number }
  ): void {
    const bottomY = this.height - (topY + h);
    const lw = opts?.lineWidth ?? 0.6;
    const cmds: string[] = ['q'];
    if (opts?.fill) {
      cmds.push(`${opts.fill.r.toFixed(3)} ${opts.fill.g.toFixed(3)} ${opts.fill.b.toFixed(3)} rg`);
    }
    if (opts?.stroke) {
      cmds.push(`${lw.toFixed(2)} w`);
      cmds.push(`${opts.stroke.r.toFixed(3)} ${opts.stroke.g.toFixed(3)} ${opts.stroke.b.toFixed(3)} RG`);
    }
    cmds.push(`${x.toFixed(2)} ${bottomY.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
    if (opts?.fill && opts?.stroke) cmds.push('B');
    else if (opts?.fill) cmds.push('f');
    else cmds.push('S');
    cmds.push('Q');
    this.ops.push(cmds.join('\n'));
  }

  line(x1: number, topY1: number, x2: number, topY2: number, stroke: PdfRgb = { r: 0.2, g: 0.2, b: 0.2 }, lineWidth = 0.6): void {
    this.ops.push(
      `q\n${lineWidth.toFixed(2)} w\n${stroke.r.toFixed(3)} ${stroke.g.toFixed(3)} ${stroke.b.toFixed(3)} RG\n` +
        `${x1.toFixed(2)} ${this.py(topY1).toFixed(2)} m ${x2.toFixed(2)} ${this.py(topY2).toFixed(2)} l S\nQ`
    );
  }

  circle(cx: number, topCy: number, r: number, opts?: { fill?: PdfRgb; stroke?: PdfRgb; lineWidth?: number }): void {
    const cy = this.py(topCy);
    const k = 0.5522847498 * r;
    const cmds: string[] = ['q'];
    if (opts?.fill) cmds.push(`${opts.fill.r.toFixed(3)} ${opts.fill.g.toFixed(3)} ${opts.fill.b.toFixed(3)} rg`);
    if (opts?.stroke) {
      cmds.push(`${(opts.lineWidth ?? 0.8).toFixed(2)} w`);
      cmds.push(`${opts.stroke.r.toFixed(3)} ${opts.stroke.g.toFixed(3)} ${opts.stroke.b.toFixed(3)} RG`);
    }
    cmds.push(`${(cx + r).toFixed(2)} ${cy.toFixed(2)} m`);
    cmds.push(`${(cx + r).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx + k).toFixed(2)} ${(cy + r).toFixed(2)} ${cx.toFixed(2)} ${(cy + r).toFixed(2)} c`);
    cmds.push(`${(cx - k).toFixed(2)} ${(cy + r).toFixed(2)} ${(cx - r).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx - r).toFixed(2)} ${cy.toFixed(2)} c`);
    cmds.push(`${(cx - r).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx - k).toFixed(2)} ${(cy - r).toFixed(2)} ${cx.toFixed(2)} ${(cy - r).toFixed(2)} c`);
    cmds.push(`${(cx + k).toFixed(2)} ${(cy - r).toFixed(2)} ${(cx + r).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx + r).toFixed(2)} ${cy.toFixed(2)} c`);
    if (opts?.fill && opts?.stroke) cmds.push('B');
    else if (opts?.fill) cmds.push('f');
    else cmds.push('S');
    cmds.push('Q');
    this.ops.push(cmds.join('\n'));
  }

  text(
    x: number,
    topY: number,
    str: string,
    opts?: { size?: number; bold?: boolean; color?: PdfRgb; align?: 'left' | 'center' | 'right' }
  ): void {
    const size = opts?.size ?? 9;
    const bold = opts?.bold ?? false;
    const color = opts?.color ?? { r: 0.1, g: 0.12, b: 0.16 };
    const safe = pdfSafeText(str);
    let drawX = x;
    if (opts?.align === 'center') drawX = x - measurePdfText(safe, size, bold) / 2;
    else if (opts?.align === 'right') drawX = x - measurePdfText(safe, size, bold);

    const fontRef = bold ? '/F2' : '/F1';
    this.ops.push(
      `q\nBT\n${fontRef} ${size.toFixed(1)} Tf\n${color.r.toFixed(3)} ${color.g.toFixed(3)} ${color.b.toFixed(3)} rg\n` +
        `1 0 0 1 ${drawX.toFixed(2)} ${this.py(topY).toFixed(2)} Tm\n(${pdfEscape(safe)}) Tj\nET\nQ`
    );
  }

  checkbox(x: number, topY: number, checked: boolean, size = 7.5): void {
    this.rect(x, topY, size, size, {
      fill: { r: 1, g: 1, b: 1 },
      stroke: { r: 0.25, g: 0.25, b: 0.25 },
      lineWidth: 0.7,
    });
    if (checked) {
      this.line(x + 1.5, topY + size * 0.52, x + size * 0.42, topY + size - 1.6, { r: 0.42, g: 0.11, b: 0.18 }, 1.1);
      this.line(x + size * 0.42, topY + size - 1.6, x + size - 1.4, topY + 1.6, { r: 0.42, g: 0.11, b: 0.18 }, 1.1);
    }
  }

  image(asset: PdfJpegAsset, x: number, topY: number, maxW: number, maxH: number): void {
    this.usedImages.add(asset.id);
    const scale = Math.min(maxW / asset.width, maxH / asset.height);
    const w = asset.width * scale;
    const h = asset.height * scale;
    const drawX = x + (maxW - w) / 2;
    const drawY = this.height - (topY + (maxH - h) / 2 + h);
    this.ops.push(`q\n${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${drawX.toFixed(2)} ${drawY.toFixed(2)} cm\n/${asset.id} Do\nQ`);
  }

  drawTableRow(
    x: number,
    topY: number,
    colWidths: number[],
    cells: PdfCellSpec[],
    opts?: { fontSize?: number; padX?: number; padY?: number; minHeight?: number; border?: PdfRgb }
  ): number {
    const defaultSize = opts?.fontSize ?? 8;
    const padX = opts?.padX ?? 5;
    const padY = opts?.padY ?? 4;
    const border = opts?.border ?? { r: 0.22, g: 0.22, b: 0.24 };

    // Calculate spans & wrapped lines
    const spans: { colIdx: number; width: number; cell: PdfCellSpec; lines: string[]; fontSize: number; lineHeight: number }[] = [];
    let colCursor = 0;
    let maxRowHeight = opts?.minHeight ?? 18;

    for (const cell of cells) {
      const spanCount = Math.max(1, cell.colSpan ?? 1);
      let cellWidth = 0;
      for (let i = 0; i < spanCount && colCursor + i < colWidths.length; i += 1) {
        cellWidth += colWidths[colCursor + i];
      }
      const fs = cell.fontSize ?? defaultSize;
      const lh = fs * 1.32;
      const lines = wrapPdfText(cell.text, Math.max(12, cellWidth - padX * 2), fs, cell.bold);
      const cbLines = cell.checkboxes?.length ? 12 : 0;
      const needed = padY * 2 + lines.length * lh + cbLines;
      if (needed > maxRowHeight) maxRowHeight = needed;
      spans.push({ colIdx: colCursor, width: cellWidth, cell, lines, fontSize: fs, lineHeight: lh });
      colCursor += spanCount;
    }

    let drawX = x;
    for (const s of spans) {
      this.rect(drawX, topY, s.width, maxRowHeight, {
        fill: s.cell.fill,
        stroke: border,
        lineWidth: 0.55,
      });
      let textTop = topY + padY + s.fontSize * 0.85;
      const align = s.cell.align ?? 'left';
      for (const ln of s.lines) {
        const tx =
          align === 'center'
            ? drawX + s.width / 2
            : align === 'right'
              ? drawX + s.width - padX
              : drawX + padX;
        this.text(tx, textTop, ln, {
          size: s.fontSize,
          bold: s.cell.bold,
          color: s.cell.color ?? { r: 0.1, g: 0.12, b: 0.16 },
          align,
        });
        textTop += s.lineHeight;
      }
      if (s.cell.checkboxes?.length) {
        let cbX = drawX + padX;
        const cbY = topY + padY + s.lines.length * s.lineHeight;
        for (const cb of s.cell.checkboxes) {
          this.checkbox(cbX, cbY, cb.checked, 7);
          this.text(cbX + 10, cbY + 6.2, cb.label, { size: s.fontSize - 0.5 });
          cbX += 16 + measurePdfText(cb.label, s.fontSize - 0.5) + 8;
        }
      }
      drawX += s.width;
    }
    return topY + maxRowHeight;
  }

  toContentStream(): string {
    return this.ops.join('\n');
  }
}

export class PdfDocumentBuilder {
  readonly pages: PdfPageCanvas[] = [];
  private readonly images = new Map<string, PdfJpegAsset>();
  private readonly logoAsset: PdfJpegAsset;

  constructor() {
    this.logoAsset = getHospitalLogoPdfAsset();
    this.images.set(this.logoAsset.id, this.logoAsset);
  }

  registerImage(asset: PdfJpegAsset | null): PdfJpegAsset | null {
    if (!asset) return null;
    this.images.set(asset.id, asset);
    return asset;
  }

  addPage(orientation: 'portrait' | 'landscape' = 'portrait'): PdfPageCanvas {
    const page = orientation === 'landscape' ? new PdfPageCanvas(842, 595) : new PdfPageCanvas(595, 842);
    page.logoAsset = this.logoAsset;
    this.pages.push(page);
    return page;
  }

  buildBytes(): Uint8Array {
    // Object ID layout:
    // 1: Catalog
    // 2: Pages
    // 3: Font Helvetica (/F1)
    // 4: Font Helvetica-Bold (/F2)
    // 5..4+images.size: Image XObjects
    // Next: Pairs of [PageObj, ContentObj] for each page
    const imageList = [...this.images.values()];
    const imageObjIds = new Map<string, number>();
    let nextId = 5;
    for (const img of imageList) {
      imageObjIds.set(img.id, nextId++);
    }

    const pageEntries: { pageObjId: number; contentObjId: number; page: PdfPageCanvas }[] = [];
    for (const p of this.pages) {
      pageEntries.push({ pageObjId: nextId++, contentObjId: nextId++, page: p });
    }

    const chunks: Uint8Array[] = [];
    const offsets: number[] = [];
    let byteOffset = 0;

    const pushStr = (s: string) => {
      const b = ENC.encode(s);
      chunks.push(b);
      byteOffset += b.length;
    };
    const pushBytes = (b: Uint8Array) => {
      chunks.push(b);
      byteOffset += b.length;
    };
    const startObj = (id: number) => {
      offsets[id] = byteOffset;
      pushStr(`${id} 0 obj\n`);
    };

    pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

    // 1: Catalog
    startObj(1);
    pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    // 2: Pages
    startObj(2);
    pushStr(`<< /Type /Pages /Kids [${pageEntries.map(e => `${e.pageObjId} 0 R`).join(' ')}] /Count ${pageEntries.length} >>\nendobj\n`);

    // 3 & 4: Fonts
    startObj(3);
    pushStr('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n');
    startObj(4);
    pushStr('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n');

    // Image XObjects
    for (const img of imageList) {
      const oid = imageObjIds.get(img.id)!;
      startObj(oid);
      pushStr(
        `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} ` +
          `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`
      );
      pushBytes(img.bytes);
      pushStr('\nendstream\nendobj\n');
    }

    // Pages & content streams
    for (const entry of pageEntries) {
      const xobjRefs = [...entry.page.usedImages]
        .filter(id => imageObjIds.has(id))
        .map(id => `/${id} ${imageObjIds.get(id)} 0 R`)
        .join(' ');
      const xobjDict = xobjRefs ? ` /XObject << ${xobjRefs} >>` : '';

      startObj(entry.pageObjId);
      pushStr(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${entry.page.width} ${entry.page.height}] ` +
          `/Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xobjDict} >> /Contents ${entry.contentObjId} 0 R >>\nendobj\n`
      );

      const streamBytes = ENC.encode(entry.page.toContentStream());
      startObj(entry.contentObjId);
      pushStr(`<< /Length ${streamBytes.length} >>\nstream\n`);
      pushBytes(streamBytes);
      pushStr('\nendstream\nendobj\n');
    }

    const xrefOffset = byteOffset;
    const totalObjs = nextId;
    pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
    for (let id = 1; id < totalObjs; id += 1) {
      pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
    }
    pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

    const totalLen = chunks.reduce((s, c) => s + c.length, 0);
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const c of chunks) {
      out.set(c, pos);
      pos += c.length;
    }
    return out;
  }

  download(filename: string): void {
    const bytes = this.buildBytes();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy.buffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function drawTsrmmchrcHeader(
  page: PdfPageCanvas,
  title: string,
  subtitle?: string,
  pageNote?: string
): number {
  const cx = page.width / 2;
  const maroon: PdfRgb = { r: 0.42, g: 0.11, b: 0.18 };
  const dark: PdfRgb = { r: 0.12, g: 0.14, b: 0.18 };
  const muted: PdfRgb = { r: 0.35, g: 0.38, b: 0.43 };

  // Official uploaded hospital emblem on the left; accreditation mark on the right
  const rightX = page.width - 48;
  if (page.logoAsset) {
    page.image(page.logoAsset, 30, 14, 36, 36);
  } else {
    const leftX = 48;
    page.circle(leftX, 34, 15, { fill: { r: 0.97, g: 0.93, b: 0.95 }, stroke: maroon, lineWidth: 1.2 });
    page.text(leftX, 37, 'SRM', { size: 7, bold: true, color: maroon, align: 'center' });
  }
  page.circle(rightX, 34, 15, { fill: { r: 0.97, g: 0.93, b: 0.95 }, stroke: maroon, lineWidth: 1.2 });
  page.text(rightX, 37, 'NABH', { size: 6.2, bold: true, color: maroon, align: 'center' });

  page.text(cx, 25, 'TRICHY SRM MEDICAL COLLEGE HOSPITAL AND RESEARCH CENTRE', {
    size: 10.5,
    bold: true,
    color: dark,
    align: 'center',
  });
  page.text(cx, 35, 'SRM Nagar, Trichy - Chennai Highways, Irungalur, Trichy - 621 105. (Accredited with NAAC A+ Grade)', {
    size: 6.8,
    color: muted,
    align: 'center',
  });
  page.text(cx, 45, 'TRICHY SRM MEDICAL COLLEGE HOSPITAL AND RESEARCH CENTRE | DIALYSIS SERVICES', {
    size: 7.4,
    bold: true,
    color: maroon,
    align: 'center',
  });
  page.line(30, 52, page.width - 30, 52, maroon, 0.9);

  let y = 65;
  page.text(cx, y, title, { size: 10, bold: true, color: dark, align: 'center' });
  if (pageNote) {
    page.text(page.width - 30, y, pageNote, { size: 7.2, bold: true, color: muted, align: 'right' });
  }
  y += 11;
  if (subtitle) {
    for (const ln of wrapPdfText(subtitle, page.width - 60, 7.5)) {
      page.text(30, y, ln, { size: 7.5, color: muted });
      y += 9.5;
    }
  }
  return y + 4;
}
