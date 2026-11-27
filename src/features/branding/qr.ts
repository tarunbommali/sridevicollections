/**
 * Minimal ISO/IEC 18004 QR Code generator (Byte mode, ECC Level L, Versions 1-4).
 * Supports URLs up to 78 UTF-8 bytes without external dependencies or network calls.
 */

const VERSION_CONFIG = [
  { version: 1, size: 21, dataCodewords: 19, eccCodewords: 7, align: [] as number[] },
  { version: 2, size: 25, dataCodewords: 34, eccCodewords: 10, align: [18] },
  { version: 3, size: 29, dataCodewords: 55, eccCodewords: 15, align: [22] },
  { version: 4, size: 33, dataCodewords: 80, eccCodewords: 20, align: [26] },
] as const;

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: Uint8Array, eccLen: number): Uint8Array {
  const gen = rsGeneratorPoly(eccLen);
  const res = new Uint8Array(data.length + eccLen);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

function buildCodewords(bytes: Uint8Array, dataCapacity: number, eccLen: number): Uint8Array {
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Byte mode indicator (0100) + 8-bit character count (Versions 1-9)
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = dataCapacity * 8;
  pushBits(0, Math.min(4, maxBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(dataCapacity);
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i + b];
    data[i / 8] = byte;
  }

  const padBytes = [0xec, 0x11];
  for (let i = bits.length / 8, p = 0; i < dataCapacity; i++, p = (p + 1) % 2) {
    data[i] = padBytes[p];
  }

  const ecc = rsEncode(data, eccLen);
  const all = new Uint8Array(dataCapacity + eccLen);
  all.set(data);
  all.set(ecc, dataCapacity);
  return all;
}

function bchFormatInfo(mask: number): number {
  // ECC Level L = 01
  const data = (0b01 << 3) | mask;
  let d = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((d >>> i) & 1) d ^= poly << (i - 10);
  }
  return ((data << 10) | d) ^ 0b101010000010010;
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const cfg = VERSION_CONFIG.find((c) => bytes.length + 2 <= c.dataCodewords);
  if (!cfg) {
    throw new Error("QR payload exceeds supported length.");
  }

  const size = cfg.size;
  const codewords = buildCodewords(bytes, cfg.dataCodewords, cfg.eccCodewords);

  const createGrid = () => Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const reserved = createGrid();
  const base = createGrid();

  const setFixed = (r: number, c: number, val: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      base[r][c] = val;
      reserved[r][c] = true;
    }
  };

  const placeFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setFixed(top + r, left + c, inside && (border || center));
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  for (const center of cfg.align) {
    for (let r = -2; r <= 2; r++) {
      for (let c = -2; c <= 2; c++) {
        const val = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
        setFixed(center + r, center + c, val);
      }
    }
  }

  for (let i = 8; i < size - 8; i++) {
    setFixed(6, i, i % 2 === 0);
    setFixed(i, 6, i % 2 === 0);
  }

  // Reserve format info strips + dark module
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = true;
    reserved[size - 1 - i][8] = true;
  }
  setFixed(size - 8, 8, true);

  // Place data bits in zigzag columns
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  const dataCoords: Array<[number, number]> = [];
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    const upward = ((size - 1 - col) / 2) % 2 === 0;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (const c of [col, col - 1]) {
        if (!reserved[r][c]) {
          const bit =
            bitIdx < totalBits
              ? ((codewords[bitIdx >> 3] >>> (7 - (bitIdx & 7))) & 1) === 1
              : false;
          base[r][c] = bit;
          dataCoords.push([r, c]);
          bitIdx++;
        }
      }
    }
  }

  const maskFn = (mask: number, r: number, c: number): boolean => {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
  };

  let bestGrid = base;
  let bestPenalty = Infinity;

  for (let mask = 0; mask < 8; mask++) {
    const grid = base.map((row) => [...row]);
    for (const [r, c] of dataCoords) {
      if (maskFn(mask, r, c)) grid[r][c] = !grid[r][c];
    }

    const fmt = bchFormatInfo(mask);
    const fmtBit = (idx: number) => ((fmt >>> idx) & 1) === 1;
    // Top-left format strips
    for (let i = 0; i <= 5; i++) grid[8][i] = fmtBit(14 - i);
    grid[8][7] = fmtBit(8);
    grid[8][8] = fmtBit(7);
    grid[7][8] = fmtBit(6);
    for (let i = 0; i <= 5; i++) grid[5 - i][8] = fmtBit(i);
    // Top-right & bottom-left format strips
    for (let i = 0; i < 8; i++) grid[8][size - 1 - i] = fmtBit(i);
    for (let i = 0; i < 7; i++) grid[size - 1 - i][8] = fmtBit(14 - i);

    // Penalty rule 1 (runs of 5+ same color) + rule 3 (1:1:3:1:1 finder-like)
    let penalty = 0;
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (grid[r][c] === grid[r][c - 1]) {
          run++;
          if (run === 5) penalty += 3;
          else if (run > 5) penalty += 1;
        } else {
          run = 1;
        }
      }
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (grid[r][c] === grid[r - 1][c]) {
          run++;
          if (run === 5) penalty += 3;
          else if (run > 5) penalty += 1;
        } else {
          run = 1;
        }
      }
    }

    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestGrid = grid;
    }
  }

  return bestGrid;
}

export function qrMatrixToSvg(matrix: boolean[][], quietZone = 4): string {
  const size = matrix.length + quietZone * 2;
  const rects: string[] = [];
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (matrix[r][c]) {
        rects.push(`<rect x="${c + quietZone}" y="${r + quietZone}" width="1" height="1"/>`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#FFFFFF"/><g fill="#211A1D">${rects.join("")}</g></svg>`;
}
