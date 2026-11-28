/**
 * Minimal ISO/IEC 18004 QR Code generator (Byte mode, ECC Levels L & H, Versions 1-6).
 * Supports URLs without external dependencies or network calls.
 */

export type QrEccLevel = "L" | "H";

interface VersionBlockGroup {
  count: number;
  data: number;
  ecc: number;
}

interface VersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  blocks: readonly VersionBlockGroup[];
  align: readonly number[];
}

const VERSION_CONFIG: Record<QrEccLevel, readonly VersionSpec[]> = {
  L: [
    { version: 1, size: 21, dataCodewords: 19, blocks: [{ count: 1, data: 19, ecc: 7 }], align: [] },
    { version: 2, size: 25, dataCodewords: 34, blocks: [{ count: 1, data: 34, ecc: 10 }], align: [18] },
    { version: 3, size: 29, dataCodewords: 55, blocks: [{ count: 1, data: 55, ecc: 15 }], align: [22] },
    { version: 4, size: 33, dataCodewords: 80, blocks: [{ count: 1, data: 80, ecc: 20 }], align: [26] },
  ],
  H: [
    { version: 1, size: 21, dataCodewords: 9, blocks: [{ count: 1, data: 9, ecc: 17 }], align: [] },
    { version: 2, size: 25, dataCodewords: 16, blocks: [{ count: 1, data: 16, ecc: 28 }], align: [18] },
    { version: 3, size: 29, dataCodewords: 26, blocks: [{ count: 2, data: 13, ecc: 22 }], align: [22] },
    { version: 4, size: 33, dataCodewords: 36, blocks: [{ count: 4, data: 9, ecc: 16 }], align: [26] },
    {
      version: 5,
      size: 37,
      dataCodewords: 46,
      blocks: [
        { count: 2, data: 11, ecc: 22 },
        { count: 2, data: 12, ecc: 22 },
      ],
      align: [30],
    },
    { version: 6, size: 41, dataCodewords: 60, blocks: [{ count: 4, data: 15, ecc: 28 }], align: [34] },
  ],
};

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

function buildCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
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

  const maxBits = spec.dataCodewords * 8;
  pushBits(0, Math.min(4, maxBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(spec.dataCodewords);
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i + b];
    data[i / 8] = byte;
  }

  const padBytes = [0xec, 0x11];
  for (let i = bits.length / 8, p = 0; i < spec.dataCodewords; i++, p = (p + 1) % 2) {
    data[i] = padBytes[p];
  }

  const dataBlocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];
  let offset = 0;
  for (const group of spec.blocks) {
    for (let i = 0; i < group.count; i++) {
      const blockData = data.slice(offset, offset + group.data);
      offset += group.data;
      dataBlocks.push(blockData);
      eccBlocks.push(rsEncode(blockData, group.ecc));
    }
  }

  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  const eccLen = eccBlocks[0].length;
  const totalLen = spec.dataCodewords + eccBlocks.length * eccLen;
  const interleaved = new Uint8Array(totalLen);
  let idx = 0;
  for (let col = 0; col < maxDataLen; col++) {
    for (const block of dataBlocks) {
      if (col < block.length) interleaved[idx++] = block[col];
    }
  }
  for (let col = 0; col < eccLen; col++) {
    for (const block of eccBlocks) {
      interleaved[idx++] = block[col];
    }
  }
  return interleaved;
}

function bchFormatInfo(mask: number, ecc: QrEccLevel): number {
  const eccBits = ecc === "H" ? 0b10 : 0b01;
  const data = (eccBits << 3) | mask;
  let d = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((d >>> i) & 1) d ^= poly << (i - 10);
  }
  return ((data << 10) | d) ^ 0b101010000010010;
}

export function generateQrMatrix(
  text: string,
  options: { ecc?: QrEccLevel } = {},
): boolean[][] {
  const ecc = options.ecc ?? "L";
  const bytes = new TextEncoder().encode(text);
  const cfg = VERSION_CONFIG[ecc].find((c) => bytes.length + 2 <= c.dataCodewords);
  if (!cfg) {
    throw new Error("QR payload exceeds supported length.");
  }

  const size = cfg.size;
  const codewords = buildCodewords(bytes, cfg);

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

    const fmt = bchFormatInfo(mask, ecc);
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

function isFinderModule(r: number, c: number, matrixSize: number): boolean {
  const topLeft = r < 7 && c < 7;
  const topRight = r < 7 && c >= matrixSize - 7;
  const bottomLeft = r >= matrixSize - 7 && c < 7;
  return topLeft || topRight || bottomLeft;
}

export interface QrRenderOptions {
  quietZone?: number;
  fill?: string;
  rounded?: boolean;
}

export function qrMatrixToSvg(
  matrix: boolean[][],
  options: number | QrRenderOptions = 4,
): string {
  const {
    quietZone = 4,
    fill = "#211A1D",
    rounded = false,
  } = typeof options === "number" ? { quietZone: options } : options;
  const matrixSize = matrix.length;
  const size = matrixSize + quietZone * 2;
  const rects: string[] = [];
  const rxAttr = rounded ? ' rx="0.28"' : "";

  for (let r = 0; r < matrixSize; r++) {
    for (let c = 0; c < matrixSize; c++) {
      if (rounded && isFinderModule(r, c, matrixSize)) continue;
      if (matrix[r][c]) {
        rects.push(`<rect x="${c + quietZone}" y="${r + quietZone}" width="1" height="1"${rxAttr}/>`);
      }
    }
  }

  const finders = rounded
    ? [
        [quietZone, quietZone],
        [quietZone + matrixSize - 7, quietZone],
        [quietZone, quietZone + matrixSize - 7],
      ]
        .map(
          ([x, y]) =>
            `<rect x="${x}" y="${y}" width="7" height="7" rx="1.2" fill="${fill}"/>` +
            `<rect x="${x + 1}" y="${y + 1}" width="5" height="5" rx="0.7" fill="#FFFFFF"/>` +
            `<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.5" fill="${fill}"/>`,
        )
        .join("")
    : "";

  const shapeAttr = rounded ? "" : ' shape-rendering="crispEdges"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"${shapeAttr}><rect width="${size}" height="${size}" fill="#FFFFFF"/><g fill="${fill}">${rects.join("")}</g>${finders}</svg>`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

export function qrMatrixToPngBlob(
  matrix: boolean[][],
  options: QrRenderOptions & { sizePx?: number } = {},
): Promise<Blob> {
  const {
    sizePx = 1024,
    quietZone = 4,
    fill = "#211A1D",
    rounded = false,
  } = options;
  const matrixSize = matrix.length;
  const cells = matrixSize + quietZone * 2;
  const scale = Math.max(4, Math.floor(sizePx / cells));
  const canvasSize = cells * scale;
  const canvas = document.createElement("canvas");
  canvas.width = canvasSize;
  canvas.height = canvasSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Canvas unavailable"));

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvasSize, canvasSize);
  ctx.fillStyle = fill;

  for (let r = 0; r < matrixSize; r++) {
    for (let c = 0; c < matrixSize; c++) {
      if (rounded && isFinderModule(r, c, matrixSize)) continue;
      if (matrix[r][c]) {
        const x = (c + quietZone) * scale;
        const y = (r + quietZone) * scale;
        if (rounded) {
          drawRoundedRect(ctx, x, y, scale, scale, scale * 0.28);
        } else {
          ctx.fillRect(x, y, scale, scale);
        }
      }
    }
  }

  if (rounded) {
    const origins = [
      [quietZone, quietZone],
      [quietZone + matrixSize - 7, quietZone],
      [quietZone, quietZone + matrixSize - 7],
    ];
    for (const [cx, cy] of origins) {
      const x = cx * scale;
      const y = cy * scale;
      ctx.fillStyle = fill;
      drawRoundedRect(ctx, x, y, 7 * scale, 7 * scale, 1.2 * scale);
      ctx.fillStyle = "#FFFFFF";
      drawRoundedRect(ctx, x + scale, y + scale, 5 * scale, 5 * scale, 0.7 * scale);
      ctx.fillStyle = fill;
      drawRoundedRect(ctx, x + 2 * scale, y + 2 * scale, 3 * scale, 3 * scale, 0.5 * scale);
    }
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to encode QR PNG"));
    }, "image/png");
  });
}
