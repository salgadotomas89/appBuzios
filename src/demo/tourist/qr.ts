/* eslint-disable no-bitwise -- aritmética de GF(256) y bits del estándar QR */
// Generador QR mínimo en TypeScript puro para los comprobantes de la DEMO (códigos «BZ-XXXX-XXXX»).
// ISO/IEC 18004: modo byte, nivel de corrección M, versiones 1 a 4 (hasta 62 bytes), las 8 máscaras con la
// penalización estándar. Sin dependencias: se dibuja con react-native-svg en QrCode.tsx.

export type QrMatrix = {
  version: number;
  size: number;
  mask: number;
  /** modules[fila][columna]: true = módulo oscuro. */
  modules: boolean[][];
};

// Nivel M, por versión (índice 0 = versión 1).
const EC_CODEWORDS_PER_BLOCK = [10, 16, 26, 18];
const NUM_BLOCKS = [1, 1, 1, 2];
const TOTAL_CODEWORDS = [26, 44, 70, 100];
const ALIGNMENT_CENTERS: number[][] = [[], [6, 18], [6, 22], [6, 26]];
const MAX_VERSION = 4;
const EC_LEVEL_M_BITS = 0; // L=01, M=00, Q=11, H=10

export function dataCodewords(version: number): number {
  const i = version - 1;
  return TOTAL_CODEWORDS[i] - EC_CODEWORDS_PER_BLOCK[i] * NUM_BLOCKS[i];
}

/** Bytes de carga que caben en modo byte (4 bits de modo + 8 de longitud). */
export function byteCapacity(version: number): number {
  return Math.floor((dataCodewords(version) * 8 - 12) / 8);
}

export function utf8Bytes(text: string): number[] {
  const out: number[] = [];
  for (const char of text) {
    const cp = char.codePointAt(0) ?? 0;
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 63));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
  }
  return out;
}

// ---- Reed-Solomon sobre GF(256), polinomio 0x11D ----

function gfMultiply(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

function reedSolomonDivisor(degree: number): number[] {
  const result = new Array<number>(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMultiply(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = gfMultiply(root, 0x02);
  }
  return result;
}

/** Bytes de corrección de errores de un bloque (exportado para las pruebas con vectores conocidos). */
export function reedSolomonRemainder(data: number[], degree: number): number[] {
  const divisor = reedSolomonDivisor(degree);
  const result = new Array<number>(degree).fill(0);
  for (const b of data) {
    const factor = b ^ (result.shift() as number);
    result.push(0);
    divisor.forEach((coef, i) => {
      result[i] ^= gfMultiply(coef, factor);
    });
  }
  return result;
}

/** 15 bits de formato (nivel M + máscara) con BCH(15,5) y la máscara 0x5412. */
export function formatBits(mask: number): number {
  const data = (EC_LEVEL_M_BITS << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}

function encodeCodewords(bytes: number[], version: number): number[] {
  const capacityBits = dataCodewords(version) * 8;
  const bits: number[] = [];
  const append = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  append(0b0100, 4);
  append(bytes.length, 8);
  bytes.forEach(b => append(b, 8));
  append(0, Math.min(4, capacityBits - bits.length));
  append(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capacityBits; pad ^= 0xec ^ 0x11) append(pad, 8);

  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  const blocks = NUM_BLOCKS[version - 1];
  const ecLen = EC_CODEWORDS_PER_BLOCK[version - 1];
  const blockLen = data.length / blocks; // en M, v1..v4 todos los bloques tienen el mismo tamaño
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  for (let b = 0; b < blocks; b++) {
    const block = data.slice(b * blockLen, (b + 1) * blockLen);
    dataBlocks.push(block);
    ecBlocks.push(reedSolomonRemainder(block, ecLen));
  }
  const result: number[] = [];
  for (let i = 0; i < blockLen; i++) dataBlocks.forEach(block => result.push(block[i]));
  for (let i = 0; i < ecLen; i++) ecBlocks.forEach(block => result.push(block[i]));
  return result;
}

function maskApplies(mask: number, row: number, col: number): boolean {
  switch (mask) {
    case 0: return (row + col) % 2 === 0;
    case 1: return row % 2 === 0;
    case 2: return col % 3 === 0;
    case 3: return (row + col) % 3 === 0;
    case 4: return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5: return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6: return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    default: return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
  }
}

class Builder {
  readonly modules: boolean[][];
  readonly isFunction: boolean[][];

  constructor(readonly version: number, readonly size = version * 4 + 17) {
    this.modules = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
    this.isFunction = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
    this.drawFunctionPatterns();
  }

  setFunction(row: number, col: number, dark: boolean) {
    this.modules[row][col] = dark;
    this.isFunction[row][col] = true;
  }

  drawFunctionPatterns() {
    const { size } = this;
    for (let i = 0; i < size; i++) {
      this.setFunction(6, i, i % 2 === 0);
      this.setFunction(i, 6, i % 2 === 0);
    }
    this.drawFinder(3, 3);
    this.drawFinder(3, size - 4);
    this.drawFinder(size - 4, 3);
    const centers = ALIGNMENT_CENTERS[this.version - 1];
    const last = centers.length - 1;
    centers.forEach((r, i) =>
      centers.forEach((c, j) => {
        if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
        for (let dr = -2; dr <= 2; dr++)
          for (let dc = -2; dc <= 2; dc++) this.setFunction(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
      }),
    );
    this.drawFormat(0); // reserva las zonas; se reescribe con la máscara elegida
  }

  drawFinder(centerRow: number, centerCol: number) {
    for (let dr = -4; dr <= 4; dr++) {
      for (let dc = -4; dc <= 4; dc++) {
        const r = centerRow + dr;
        const c = centerCol + dc;
        if (r < 0 || c < 0 || r >= this.size || c >= this.size) continue;
        const dist = Math.max(Math.abs(dr), Math.abs(dc));
        this.setFunction(r, c, dist !== 2 && dist !== 4);
      }
    }
  }

  drawFormat(mask: number) {
    const bits = formatBits(mask);
    const bit = (i: number) => ((bits >>> i) & 1) === 1;
    const { size } = this;
    // Primera copia, alrededor del buscador superior izquierdo.
    for (let i = 0; i <= 5; i++) this.setFunction(i, 8, bit(i));
    this.setFunction(7, 8, bit(6));
    this.setFunction(8, 8, bit(7));
    this.setFunction(8, 7, bit(8));
    for (let i = 9; i < 15; i++) this.setFunction(8, 14 - i, bit(i));
    // Segunda copia, repartida entre los otros dos buscadores.
    for (let i = 0; i < 8; i++) this.setFunction(8, size - 1 - i, bit(i));
    for (let i = 8; i < 15; i++) this.setFunction(size - 15 + i, 8, bit(i));
    this.setFunction(size - 8, 8, true); // módulo oscuro fijo
  }

  placeData(codewords: number[]) {
    const { size } = this;
    let i = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const upward = ((right + 1) & 2) === 0;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const col = right - j;
          const row = upward ? size - 1 - vert : vert;
          if (!this.isFunction[row][col] && i < codewords.length * 8) {
            this.modules[row][col] = ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
            i++;
          }
        }
      }
    }
  }

  applyMask(mask: number) {
    for (let r = 0; r < this.size; r++)
      for (let c = 0; c < this.size; c++)
        if (!this.isFunction[r][c] && maskApplies(mask, r, c)) this.modules[r][c] = !this.modules[r][c];
  }
}

/** Penalización estándar (reglas N1–N4) para escoger la máscara. */
export function penalty(modules: boolean[][]): number {
  const size = modules.length;
  let score = 0;
  const lineScore = (get: (i: number) => boolean) => {
    let s = 0;
    let run = 1;
    for (let i = 1; i <= size; i++) {
      if (i < size && get(i) === get(i - 1)) run++;
      else {
        if (run >= 5) s += 3 + (run - 5);
        run = 1;
      }
    }
    const pattern = [true, false, true, true, true, false, true];
    for (let i = 0; i + 7 <= size; i++) {
      if (!pattern.every((p, k) => get(i + k) === p)) continue;
      const lightBefore = [1, 2, 3, 4].every(k => i - k < 0 || !get(i - k));
      const lightAfter = [0, 1, 2, 3].every(k => i + 7 + k >= size || !get(i + 7 + k));
      if (lightBefore || lightAfter) s += 40;
    }
    return s;
  };
  for (let r = 0; r < size; r++) score += lineScore(i => modules[r][i]);
  for (let c = 0; c < size; c++) score += lineScore(i => modules[i][c]);
  for (let r = 0; r + 1 < size; r++)
    for (let c = 0; c + 1 < size; c++) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) score += 3;
    }
  const dark = modules.reduce((sum, row) => sum + row.filter(Boolean).length, 0);
  score += 10 * Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5);
  return score;
}

export function encodeQr(text: string): QrMatrix {
  const bytes = utf8Bytes(text);
  let version = 1;
  while (version <= MAX_VERSION && bytes.length > byteCapacity(version)) version++;
  if (version > MAX_VERSION) throw new Error(`QR demo: máximo ${byteCapacity(MAX_VERSION)} bytes`);

  const codewords = encodeCodewords(bytes, version);
  let best: QrMatrix | undefined;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const builder = new Builder(version);
    builder.placeData(codewords);
    builder.applyMask(mask);
    builder.drawFormat(mask);
    const score = penalty(builder.modules);
    if (score < bestScore) {
      bestScore = score;
      best = { version, size: builder.size, mask, modules: builder.modules };
    }
  }
  return best as QrMatrix;
}

/** Formato del comprobante: BZ-XXXX-XXXX (mayúsculas y dígitos, sin caracteres ambiguos obligatorios). */
export const RECEIPT_CODE_PATTERN = /^BZ-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
