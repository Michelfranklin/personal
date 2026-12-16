import { describe, expect, it } from 'vitest';
import { findDate, findWeightCandidates } from './extract';

describe('findWeightCandidates', () => {
  it('encontra peso com vírgula decimal e data completa', () => {
    const c = findWeightCandidates('Data: 09/01/2026 10:12\nPeso 123,4 kg', 2026);
    expect(c).toHaveLength(1);
    expect(c[0].kg).toBe(123.4);
    expect(c[0].date).toBeUndefined(); // data está em outra linha
  });

  it('marca o ano como deduzido quando o print mostra só dia e mês', () => {
    const [c] = findWeightCandidates('11/12 07:38  121.9kg', 2026);
    expect(c).toMatchObject({ kg: 121.9, date: '2026-12-11', yearInferred: true, time: '07:38', original: '121.9' });
  });

  it('ignora valores fora da faixa e não duplica a mesma linha', () => {
    const c = findWeightCandidates('Peso 121,9 kg\nÁgua 0 kg\nGordura 5 kg', 2026);
    expect(c.map((x) => x.kg)).toEqual([121.9]);
  });

  it('não sugere massa muscular ou gordura como peso', () => {
    const c = findWeightCandidates('Muscle Mass 72,0 kg\nMassa de gordura 45,0 kg\n121,9 kg', 2026);
    expect(c.map((x) => x.kg)).toEqual([121.9]);
  });

  it('não inventa data inválida', () => {
    expect(findDate('31/02/2026', 2026).date).toBeUndefined();
    expect(findDate('2026-01-09', 2025)).toEqual({ date: '2026-01-09' });
  });
});
