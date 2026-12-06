// Aleatoriedad DETERMINISTA para los datos y estadísticas de la demo (Park–Miller, sin operaciones de bits):
// la misma semilla da siempre los mismos números, en el teléfono y en las pruebas.

export type Random = {
  /** Real en [0, 1). */
  next(): number;
  /** Entero en [min, max], ambos incluidos. */
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
};

const MODULUS = 2147483647;
const MULTIPLIER = 48271;

export function createRandom(seed: number): Random {
  let state = Math.abs(Math.floor(seed)) % MODULUS;
  if (state === 0) {
    state = 1;
  }
  const next = () => {
    state = (state * MULTIPLIER) % MODULUS;
    return (state - 1) / (MODULUS - 1);
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: items => items[Math.floor(next() * items.length)],
  };
}

/** Semilla estable a partir de un texto (p. ej. el id de un establecimiento). */
export function seedFrom(text: string): number {
  let hash = 7;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) % MODULUS;
  }
  return hash || 1;
}
