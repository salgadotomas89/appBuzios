/* eslint-disable no-bitwise */
// Verifica el generador QR de la demo con vectores públicos (Reed-Solomon y bits de formato de ISO/IEC 18004) y
// decodificando las matrices con un lector escrito aparte (tablas log/antilog, sin reutilizar el codificador).
import { byteCapacity, encodeQr, formatBits, reedSolomonRemainder, RECEIPT_CODE_PATTERN, type QrMatrix } from '../src/demo/tourist/qr';

// GF(256) con tablas, independiente de la multiplicación bit a bit del codificador.
const EXP: number[] = [];
const LOG: number[] = new Array(256).fill(0);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
}
const mul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[(LOG[a] + LOG[b]) % 255]);

function syndromesAreZero(block: number[], ecLen: number): boolean {
  for (let i = 0; i < ecLen; i++) {
    let s = 0;
    for (const c of block) s = mul(s, EXP[i]) ^ c;
    if (s !== 0) return false;
  }
  return true;
}

const ALIGN: Record<number, number[]> = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26] };
const EC = { 1: [10, 1], 2: [16, 1], 3: [26, 1], 4: [18, 2] } as Record<number, [number, number]>;

function functionMap(version: number): boolean[][] {
  const size = version * 4 + 17;
  const f = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const fill = (r0: number, c0: number, h: number, w: number) => {
    for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) if (r >= 0 && c >= 0 && r < size && c < size) f[r][c] = true;
  };
  fill(0, 0, 9, 9); // buscador + separador + formato
  fill(0, size - 8, 9, 8);
  fill(size - 8, 0, 8, 9);
  fill(6, 0, 1, size);
  fill(0, 6, size, 1);
  const a = ALIGN[version];
  a.forEach(r => a.forEach(c => {
    if (!f[r][c]) fill(r - 2, c - 2, 5, 5);
  }));
  return f;
}

function maskBit(mask: number, r: number, c: number): boolean {
  return [
    (r + c) % 2 === 0,
    r % 2 === 0,
    c % 3 === 0,
    (r + c) % 3 === 0,
    (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    ((r * c) % 2) + ((r * c) % 3) === 0,
    (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ][mask];
}

function readFormat(m: boolean[][]): { first: number; second: number } {
  const size = m.length;
  const firstPositions: [number, number][] = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  // Bit 14 (MSB) primero según la figura 25 de la norma: fila 8 de izquierda a derecha y luego columna 8 hacia arriba.
  let first = 0;
  firstPositions.forEach(([r, c]) => (first = (first << 1) | (m[r][c] ? 1 : 0)));
  let second = 0;
  for (let r = size - 1; r >= size - 7; r--) second = (second << 1) | (m[r][8] ? 1 : 0);
  for (let c = size - 8; c < size; c++) second = (second << 1) | (m[8][c] ? 1 : 0);
  return { first, second };
}

function decode(qr: QrMatrix): string {
  const { modules: m, version } = qr;
  const size = m.length;
  const fmt = readFormat(m);
  expect(fmt.first).toBe(fmt.second);
  const raw = fmt.first ^ 0x5412;
  expect(raw >> 13).toBe(0); // nivel M = 00
  const mask = (raw >> 10) & 7;
  expect(mask).toBe(qr.mask);

  const func = functionMap(version);
  const bits: number[] = [];
  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let k = 0; k < size; k++) {
      const r = upward ? size - 1 - k : k;
      for (const c of [col, col - 1]) {
        if (func[r][c]) continue;
        bits.push((m[r][c] !== maskBit(mask, r, c)) ? 1 : 0);
      }
    }
    upward = !upward;
  }
  const [ecLen, blocks] = EC[version];
  const total = [26, 44, 70, 100][version - 1];
  const codewords: number[] = [];
  for (let i = 0; i < total; i++) codewords.push(parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
  const dataPer = (total - ecLen * blocks) / blocks;
  const data: number[] = [];
  for (let b = 0; b < blocks; b++) {
    const block: number[] = [];
    for (let i = 0; i < dataPer; i++) block.push(codewords[i * blocks + b]);
    for (let i = 0; i < ecLen; i++) block.push(codewords[dataPer * blocks + i * blocks + b]);
    expect(syndromesAreZero(block, ecLen)).toBe(true);
    data.push(...block.slice(0, dataPer));
  }
  const stream = data.map(b => b.toString(2).padStart(8, '0')).join('');
  expect(stream.slice(0, 4)).toBe('0100');
  const length = parseInt(stream.slice(4, 12), 2);
  const bytes: number[] = [];
  for (let i = 0; i < length; i++) bytes.push(parseInt(stream.slice(12 + i * 8, 20 + i * 8), 2));
  return decodeURIComponent(bytes.map(b => `%${b.toString(16).padStart(2, '0')}`).join(''));
}

function expectFinder(m: boolean[][], r0: number, c0: number) {
  for (let r = 0; r < 7; r++)
    for (let c = 0; c < 7; c++) {
      const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
      expect(m[r0 + r][c0 + c]).toBe(ring !== 2);
    }
}

describe('QR de la demo', () => {
  it('Reed-Solomon coincide con el vector público «HELLO WORLD» 1-M', () => {
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    expect(reedSolomonRemainder(data, 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  it('los bits de formato del nivel M coinciden con la tabla de la norma', () => {
    const table = [
      '101010000010010', '101000100100101', '101111001111100', '101101101001011',
      '100010111111001', '100000011001110', '100111110010111', '100101010100000',
    ];
    table.forEach((expected, mask) => expect(formatBits(mask).toString(2).padStart(15, '0')).toBe(expected));
  });

  it('un código BZ-XXXX-XXXX usa la versión 1 (21×21) con buscadores, temporización y módulo oscuro', () => {
    const code = 'BZ-7K2M-Q9XA';
    expect(code).toMatch(RECEIPT_CODE_PATTERN);
    const qr = encodeQr(code);
    expect(qr.version).toBe(1);
    expect(qr.size).toBe(21);
    const m = qr.modules;
    expectFinder(m, 0, 0);
    expectFinder(m, 0, 14);
    expectFinder(m, 14, 0);
    for (let i = 0; i < 8; i++) {
      // separadores claros
      expect(m[7][i]).toBe(false);
      expect(m[i][7]).toBe(false);
      expect(m[7][20 - i]).toBe(false);
      expect(m[20 - i][7]).toBe(false);
    }
    for (let i = 8; i <= 12; i++) {
      expect(m[6][i]).toBe(i % 2 === 0);
      expect(m[i][6]).toBe(i % 2 === 0);
    }
    expect(m[13][8]).toBe(true);
    expect(decode(qr)).toBe(code);
  });

  it.each(['BZ-0000-0001', 'BZ-ABCD-EFGH', 'Búzios Flow · demo', 'x'.repeat(26), 'y'.repeat(42), 'https://buziosflow.example/demo/o/oferta-larga-1234567'])(
    'decodifica «%s» con el lector independiente',
    text => {
      const qr = encodeQr(text);
      expect(decode(qr)).toBe(text);
    },
  );

  it('elige la versión mínima y rechaza cargas mayores que la versión 4', () => {
    expect([1, 2, 3, 4].map(byteCapacity)).toEqual([14, 26, 42, 62]);
    expect(encodeQr('a'.repeat(14)).version).toBe(1);
    expect(encodeQr('a'.repeat(15)).version).toBe(2);
    expect(encodeQr('a'.repeat(62)).version).toBe(4);
    expect(() => encodeQr('a'.repeat(63))).toThrow();
  });

  it('valida el formato del comprobante', () => {
    expect('BZ-AB12-CD34').toMatch(RECEIPT_CODE_PATTERN);
    expect('BZ-AB12-CD3').not.toMatch(RECEIPT_CODE_PATTERN);
    expect('bz-ab12-cd34').not.toMatch(RECEIPT_CODE_PATTERN);
  });
});
