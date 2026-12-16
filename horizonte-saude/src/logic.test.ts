import { describe, expect, it } from 'vitest';
import { parseDecimalBr } from './numbers';
import { GOALS_V1, illustrativeKgAt } from './scenarios';
import { SEED_RECORDS, findPossibleDuplicate, fourWeekAverage, latest } from './records';
import { formatAge } from './dates';

const realista = GOALS_V1.scenarios.find((s) => s.id === 'realista')!;

describe('cenários', () => {
  it('reproduz os marcos exatos', () => {
    expect(illustrativeKgAt(realista, '2026-12-16')).toBe(120);
    expect(illustrativeKgAt(realista, '2027-03-31')).toBe(116);
    expect(illustrativeKgAt(realista, '2027-12-31')).toBe(106);
  });
  it('fica entre marcos e retorna null fora do ciclo', () => {
    const v = illustrativeKgAt(realista, '2027-02-15')!;
    expect(v).toBeLessThan(120);
    expect(v).toBeGreaterThan(116);
    expect(illustrativeKgAt(realista, '2026-12-11')).toBeNull();
    expect(illustrativeKgAt(realista, '2028-01-01')).toBeNull();
  });
});

describe('registros', () => {
  it('mantém 120 kg manual e 121,9 kg Fitdays como registros separados', () => {
    expect(SEED_RECORDS.filter((r) => r.date === '2026-12-16' && r.kg === 120 && r.source === 'manual')).toHaveLength(1);
    expect(SEED_RECORDS.filter((r) => r.date === '2026-12-11' && r.kg === 121.9 && r.source === 'fitdays')).toHaveLength(1);
    expect(latest(SEED_RECORDS)!.kg).toBe(120);
  });
  it('avisa duplicidade só com mesma data, fonte e valor', () => {
    expect(findPossibleDuplicate(SEED_RECORDS, { date: '2026-12-16', source: 'manual', kg: 120 })).toBeDefined();
    expect(findPossibleDuplicate(SEED_RECORDS, { date: '2026-12-16', source: 'fitdays', kg: 120 })).toBeUndefined();
    expect(findPossibleDuplicate(SEED_RECORDS, { date: '2026-12-17', source: 'manual', kg: 120 })).toBeUndefined();
  });
  it('média de 4 semanas usa só registros existentes', () => {
    const avg = fourWeekAverage(SEED_RECORDS, '2026-12-16')!;
    expect(avg.count).toBe(2);
    expect(avg.mean).toBeCloseTo(120.95);
  });
});

describe('formatos', () => {
  it('aceita vírgula decimal', () => {
    expect(parseDecimalBr('121,9')).toBe(121.9);
    expect(parseDecimalBr('121.9')).toBe(121.9);
    expect(parseDecimalBr('abc')).toBeNull();
    expect(parseDecimalBr('')).toBeNull();
  });
  it('mostra idade do resultado', () => {
    expect(formatAge('2026-12-16', '2026-12-16')).toBe('hoje');
    expect(formatAge('2026-01-09', '2026-12-16')).toBe('há 11 meses');
  });
});
