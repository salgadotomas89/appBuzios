import { firstOpenDate } from '../src/data/catalog';

test('a real offer opens on the first future day with free units', () => {
  const free = { '2026-12-04': 0, '2026-12-03': 5, '2026-12-06': 2, '2026-12-05': 3 };
  expect(firstOpenDate(free, '2026-12-04')).toBe('2026-12-05');
  expect(firstOpenDate({ '2026-12-04': 1 }, '2026-12-04')).toBe('2026-12-04');
  expect(firstOpenDate({ '2026-12-01': 4 }, '2026-12-04')).toBeUndefined();
  expect(firstOpenDate(undefined, '2026-12-04')).toBeUndefined();
});
