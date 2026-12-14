/**
 * Self-contained ISO/IEC 18004 Byte-mode QR Code SVG generator (Versions 1-10, EC Level M).
 * Zero runtime dependencies so downloaded HTML records embed real, scannable QR codes offline.
 */

interface VersionSpec {
  version: number;
  size: number;
  totalDataCodewords: number;
  ecPerBlock: number;
  blocks: Array<{ count: number; dataCodewords: number }>;
  alignmentCenters: number[];
}

// ISO/IEC 18004 Table 9 specs for Versions 1..10 at Error Correction Level M
const VERSION_SPECS_M: VersionSpec[] = [
  { version: 1, size: 21, totalDataCodewords: 16, ecPerBlock: 10, blocks: [{ count: 1, dataCodewords: 16 }], alignmentCenters: [] },
  { version: 2, size: 25, totalDataCodewords: 28, ecPerBlock: 16, blocks: [{ count: 1, dataCodewords: 28 }], alignmentCenters: [6, 18] },
  { version: 3, size: 29, totalDataCodewords: 44, ecPerBlock: 26, blocks: [{ count: 1, dataCodewords: 44 }], alignmentCenters: [6, 22] },
  { version: 4, size: 33, totalDataCodewords: 64, ecPerBlock: 18, blocks: [{ count: 2, dataCodewords: 32 }], alignmentCenters: [6, 26] },
  { version: 5, size: 37, totalDataCodewords: 86, ecPerBlock: 24, blocks: [{ count: 2, dataCodewords: 43 }], alignmentCenters: [6, 30] },
  { version: 6, size: 41, totalDataCodewords: 108, ecPerBlock: 16, blocks: [{ count: 4, dataCodewords: 27 }], alignmentCenters: [6, 34] },
  { version: 7, size: 45, totalDataCodewords: 124, ecPerBlock: 18, blocks: [{ count: 4, dataCodewords: 31 }], alignmentCenters: [6, 22, 38] },
  { version: 8, size: 49, totalDataCodewords: 154, ecPerBlock: 22, blocks: [{ count: 2, dataCodewords: 38 }, { count: 2, dataCodewords: 39 }], alignmentCenters: [6, 24, 42] },
  { version: 9, size: 53, totalDataCodewords: 182, ecPerBlock: 22, blocks: [{ count: 3, dataCodewords: 36 }, { count: 2, dataCodewords: 37 }], alignmentCenters: [6, 26, 46] },
  { version: 10, size: 57, totalDataCodewords: 216, ecPerBlock: 26, blocks: [{ count: 4, dataCodewords: 43 }, { count: 1, dataCodewords: 44 }], alignmentCenters: [6, 28, 50] },
];

// GF(256) with primitive polynomial 0x11d (x^8 + x^4 + x^3 + x^2 + 1)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecCount: number): Uint8Array {
  let poly: number[] = [1];
  for (let i = 0; i < ecCount; i += 1) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return Uint8Array.from(poly);
}

function rsRemainder(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j += 1) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return res;
}

function encodeUtf8Bytes(input: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(input);
  }
  const encoded = unescape(encodeURIComponent(input));
  const out = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i += 1) {
    out[i] = encoded.charCodeAt(i);
  }
  return out;
}

function selectVersion(byteLength: number): VersionSpec {
  for (const spec of VERSION_SPECS_M) {
    const charCountBits = spec.version <= 9 ? 8 : 16;
    const overheadBytes = Math.ceil((4 + charCountBits) / 8);
    if (byteLength + overheadBytes <= spec.totalDataCodewords) {
      return spec;
    }
  }
  return VERSION_SPECS_M[VERSION_SPECS_M.length - 1];
}

function buildDataCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const bitBuffer: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bitBuffer.push((val >>> i) & 1);
    }
  };

  const charCountBits = spec.version <= 9 ? 8 : 16;
  const maxBytes = spec.totalDataCodewords - Math.ceil((4 + charCountBits) / 8);
  const payload = bytes.length > maxBytes ? bytes.subarray(0, maxBytes) : bytes;

  // Byte mode indicator (0100) + character count
  pushBits(0b0100, 4);
  pushBits(payload.length, charCountBits);
  for (let i = 0; i < payload.length; i += 1) {
    pushBits(payload[i], 8);
  }

  const totalDataBits = spec.totalDataCodewords * 8;
  const terminatorLen = Math.min(4, totalDataBits - bitBuffer.length);
  pushBits(0, terminatorLen);

  while (bitBuffer.length % 8 !== 0) {
    bitBuffer.push(0);
  }

  const out = new Uint8Array(spec.totalDataCodewords);
  let byteIdx = 0;
  for (let i = 0; i < bitBuffer.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j += 1) {
      b = (b << 1) | bitBuffer[i + j];
    }
    out[byteIdx++] = b;
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (byteIdx < spec.totalDataCodewords) {
    out[byteIdx++] = padBytes[padIdx % 2];
    padIdx += 1;
  }
  return out;
}

function interleaveCodewords(data: Uint8Array, spec: VersionSpec): Uint8Array {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  let maxDataLen = 0;

  for (const group of spec.blocks) {
    for (let c = 0; c < group.count; c += 1) {
      const slice = data.subarray(offset, offset + group.dataCodewords);
      offset += group.dataCodewords;
      dataBlocks.push(slice);
      ecBlocks.push(rsRemainder(slice, spec.ecPerBlock));
      if (slice.length > maxDataLen) maxDataLen = slice.length;
    }
  }

  const out: number[] = [];
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const block of dataBlocks) {
      if (i < block.length) out.push(block[i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    for (const ec of ecBlocks) {
      out.push(ec[i]);
    }
  }
  return Uint8Array.from(out);
}

function bchFormatBits(mask: number): number {
  // Error correction M = 00
  const data = (0b00 << 3) | (mask & 0b111);
  let rem = data << 10;
  const poly = 0x537;
  for (let bit = 14; bit >= 10; bit -= 1) {
    if ((rem >>> bit) & 1) {
      rem ^= poly << (bit - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function golayVersionBits(version: number): number {
  let rem = version << 12;
  const poly = 0x1f25;
  for (let bit = 17; bit >= 12; bit -= 1) {
    if ((rem >>> bit) & 1) {
      rem ^= poly << (bit - 12);
    }
  }
  return (version << 12) | rem;
}

function createBaseMatrix(spec: VersionSpec): {
  modules: Uint8Array;
  isFunction: Uint8Array;
} {
  const n = spec.size;
  const modules = new Uint8Array(n * n);
  const isFunction = new Uint8Array(n * n);

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= n || c < 0 || c >= n) return;
    const idx = r * n + c;
    modules[idx] = dark ? 1 : 0;
    isFunction[idx] = 1;
  };

  const drawFinder = (topR: number, leftC: number) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = topR + r;
        const cc = leftC + c;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        const inSeparator = r === -1 || r === 7 || c === -1 || c === 7;
        const inOuter = r === 0 || r === 6 || c === 0 || c === 6;
        const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setFunc(rr, cc, !inSeparator && (inOuter || inCenter));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Alignment patterns
  const centers = spec.alignmentCenters;
  for (const cr of centers) {
    for (const cc of centers) {
      const overlapsFinder =
        (cr <= 8 && cc <= 8) ||
        (cr <= 8 && cc >= n - 9) ||
        (cr >= n - 9 && cc <= 8);
      if (overlapsFinder) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const isDark =
            Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setFunc(cr + dr, cc + dc, isDark);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < n - 8; i += 1) {
    const dark = i % 2 === 0;
    setFunc(6, i, dark);
    setFunc(i, 6, dark);
  }

  // Dark module
  setFunc(4 * spec.version + 9, 8, true);

  // Reserve format info cells
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      setFunc(8, i, false);
      setFunc(i, 8, false);
    }
  }
  for (let i = 0; i < 8; i += 1) {
    setFunc(8, n - 1 - i, false);
  }
  for (let i = 0; i < 7; i += 1) {
    setFunc(n - 1 - i, 8, false);
  }

  // Version info (v >= 7)
  if (spec.version >= 7) {
    const vBits = golayVersionBits(spec.version);
    for (let i = 0; i < 18; i += 1) {
      const bit = ((vBits >>> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = (i % 3) + n - 11;
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  return { modules, isFunction };
}

function maskBit(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function applyDataAndMask(
  baseModules: Uint8Array,
  isFunction: Uint8Array,
  codewords: Uint8Array,
  n: number,
  mask: number
): Uint8Array {
  const mat = new Uint8Array(baseModules);
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;

  for (let rightCol = n - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol -= 1;
    for (let step = 0; step < n; step += 1) {
      const r = upward ? n - 1 - step : step;
      for (let dc = 0; dc < 2; dc += 1) {
        const c = rightCol - dc;
        const idx = r * n + c;
        if (isFunction[idx]) continue;
        let bit = false;
        if (bitIdx < totalBits) {
          bit = ((codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx += 1;
        }
        if (maskBit(mask, r, c)) bit = !bit;
        mat[idx] = bit ? 1 : 0;
      }
    }
    upward = !upward;
  }

  // Write format info
  const fmt = bchFormatBits(mask);
  const bitAt = (i: number) => ((fmt >>> i) & 1);
  // 0..5 -> (8, 0..5), 6 -> (8, 7), 7 -> (8, 8), 8 -> (7, 8), 9..14 -> (5..0, 8)
  for (let i = 0; i <= 5; i += 1) mat[8 * n + i] = bitAt(14 - i);
  mat[8 * n + 7] = bitAt(8);
  mat[8 * n + 8] = bitAt(7);
  mat[7 * n + 8] = bitAt(6);
  for (let i = 0; i <= 5; i += 1) mat[(5 - i) * n + 8] = bitAt(5 - i);

  // Second copy
  for (let i = 0; i < 7; i += 1) mat[(n - 1 - i) * n + 8] = bitAt(14 - i);
  for (let i = 0; i < 8; i += 1) mat[8 * n + (n - 8 + i)] = bitAt(7 - i);

  return mat;
}

function penaltyScore(mat: Uint8Array, n: number): number {
  let score = 0;

  // N1: 5+ adjacent same-color modules in row/col
  const scanLine = (isRow: boolean) => {
    for (let i = 0; i < n; i += 1) {
      let runVal = -1;
      let runLen = 0;
      for (let j = 0; j < n; j += 1) {
        const val = isRow ? mat[i * n + j] : mat[j * n + i];
        if (val === runVal) {
          runLen += 1;
        } else {
          if (runLen >= 5) score += 3 + (runLen - 5);
          runVal = val;
          runLen = 1;
        }
      }
      if (runLen >= 5) score += 3 + (runLen - 5);
    }
  };
  scanLine(true);
  scanLine(false);

  // N2: 2x2 same color blocks
  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const v = mat[r * n + c];
      if (
        v === mat[r * n + c + 1] &&
        v === mat[(r + 1) * n + c] &&
        v === mat[(r + 1) * n + c + 1]
      ) {
        score += 3;
      }
    }
  }

  // N3: 1:1:3:1:1 finder-like ratio with 4 light modules
  const p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j <= n - 11; j += 1) {
      let matchR1 = true;
      let matchR2 = true;
      let matchC1 = true;
      let matchC2 = true;
      for (let k = 0; k < 11; k += 1) {
        const rv = mat[i * n + j + k];
        const cv = mat[(j + k) * n + i];
        if (rv !== p1[k]) matchR1 = false;
        if (rv !== p2[k]) matchR2 = false;
        if (cv !== p1[k]) matchC1 = false;
        if (cv !== p2[k]) matchC2 = false;
      }
      if (matchR1 || matchR2) score += 40;
      if (matchC1 || matchC2) score += 40;
    }
  }

  // N4: dark ratio balance
  let dark = 0;
  for (let i = 0; i < mat.length; i += 1) dark += mat[i];
  const pct = (dark * 100) / mat.length;
  const k = Math.floor(Math.abs(pct - 50) / 5);
  score += k * 10;

  return score;
}

export interface QrMatrix {
  size: number;
  version: number;
  modules: Uint8Array;
}

export function encodeQrMatrix(text: string): QrMatrix {
  const bytes = encodeUtf8Bytes(text || 'CivicCare');
  const spec = selectVersion(bytes.length);
  const data = buildDataCodewords(bytes, spec);
  const interleaved = interleaveCodewords(data, spec);
  const { modules: base, isFunction } = createBaseMatrix(spec);

  let bestMask = 0;
  let bestScore = Infinity;
  let bestMatrix = applyDataAndMask(base, isFunction, interleaved, spec.size, 0);

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate =
      mask === 0 ? bestMatrix : applyDataAndMask(base, isFunction, interleaved, spec.size, mask);
    const s = penaltyScore(candidate, spec.size);
    if (s < bestScore) {
      bestScore = s;
      bestMask = mask;
      bestMatrix = candidate;
    }
  }
  void bestMask;

  return { size: spec.size, version: spec.version, modules: bestMatrix };
}

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Renders a crisp inline SVG with a 4-module white quiet zone and run-length merged path.
 */
export function buildQrSvg(
  value: string,
  options?: { size?: number; ariaLabel?: string; darkColor?: string }
): string {
  const pxSize = options?.size ?? 96;
  const darkColor = options?.darkColor ?? '#131a2e';
  const ariaLabel = options?.ariaLabel ?? `QR code for ${value}`;
  const { size, modules } = encodeQrMatrix(value);
  const quiet = 4;
  const total = size + quiet * 2;

  // Merge adjacent dark cells per row into horizontal segments so SVG renders cleanly at any DPI
  const pathParts: string[] = [];
  for (let r = 0; r < size; r += 1) {
    let runStart = -1;
    for (let c = 0; c <= size; c += 1) {
      const dark = c < size && modules[r * size + c] === 1;
      if (dark && runStart === -1) {
        runStart = c;
      } else if (!dark && runStart !== -1) {
        const w = c - runStart;
        pathParts.push(`M${runStart + quiet} ${r + quiet}h${w}v1h-${w}z`);
        runStart = -1;
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pxSize}" height="${pxSize}" viewBox="0 0 ${total} ${total}" role="img" aria-label="${escapeAttr(ariaLabel)}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff" /><path d="${pathParts.join('')}" fill="${darkColor}" /></svg>`;
}
