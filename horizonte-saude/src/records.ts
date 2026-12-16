import { IsoDate, daysBetween, toDayNumber } from './dates';

/** Fonte/método do registro. Fontes diferentes não são unidas numa mesma linha. */
export type WeightSource = 'manual' | 'fitdays' | 'inbody' | 'outra';

export const SOURCE_LABEL: Record<WeightSource, string> = {
  manual: 'Relato manual',
  fitdays: 'Balança Fitdays',
  inbody: 'InBody',
  outra: 'Outra fonte',
};

/** Observado (medição/relato). Calculado e projetado ficam fora desta lista por definição. */
export interface WeightRecord {
  id: string;
  date: IsoDate;
  /** "HH:MM" opcional */
  time?: string;
  kg: number;
  source: WeightSource;
  /** Data em que foi lançado no app (separada da data da medição). */
  enteredOn: IsoDate;
  note?: string;
  /** Ex.: ano do print Fitdays inferido pelo contexto do envio. */
  datePending?: boolean;
  /** Arquivo original (aba Arquivos) de onde o valor foi conferido. */
  fileId?: string;
  /** 'pendente' para valores ainda não conferidos no documento original. */
  reviewStatus?: 'pendente' | 'confirmado';
}

export function sortByDate(records: WeightRecord[]): WeightRecord[] {
  return [...records].sort(
    (a, b) => toDayNumber(a.date) - toDayNumber(b.date) || (a.time ?? '').localeCompare(b.time ?? ''),
  );
}

export function latest(records: WeightRecord[]): WeightRecord | undefined {
  const s = sortByDate(records);
  return s[s.length - 1];
}

/** Possível duplicidade: mesma data, mesma fonte e mesmo valor. Apenas aviso, nunca exclusão. */
export function findPossibleDuplicate(
  records: WeightRecord[],
  candidate: Pick<WeightRecord, 'date' | 'source' | 'kg'>,
): WeightRecord | undefined {
  return records.find(
    (r) => r.date === candidate.date && r.source === candidate.source && Math.abs(r.kg - candidate.kg) < 0.05,
  );
}

export interface WindowAverage {
  mean: number;
  count: number;
  from: IsoDate;
  to: IsoDate;
}

/** Média dos registros reais nas 4 semanas até `today` (sem preencher dias vazios). */
export function fourWeekAverage(records: WeightRecord[], today: IsoDate): WindowAverage | null {
  const inWindow = records.filter((r) => {
    const d = daysBetween(r.date, today);
    return d >= 0 && d < 28;
  });
  if (inWindow.length === 0) return null;
  const s = sortByDate(inWindow);
  return {
    mean: s.reduce((acc, r) => acc + r.kg, 0) / s.length,
    count: s.length,
    from: s[0].date,
    to: s[s.length - 1].date,
  };
}

export const SEED_RECORDS: WeightRecord[] = [
  {
    id: 'seed-inbody-2026-01-09',
    date: '2026-01-09',
    kg: 123.4,
    source: 'inbody',
    enteredOn: '2026-12-16',
    note: 'Laudo InBody de 09/01/2026 (contexto do projeto)',
  },
  {
    id: 'seed-fitdays-2026-12-11',
    date: '2026-12-11',
    time: '07:38',
    kg: 121.9,
    source: 'fitdays',
    enteredOn: '2026-12-16',
    note: 'Print Fitdays: o print mostra só dia e mês; ano inferido pelo envio',
    datePending: true,
  },
  {
    id: 'seed-manual-2026-12-16',
    date: '2026-12-16',
    kg: 120,
    source: 'manual',
    enteredOn: '2026-12-16',
    note: 'Peso inicial do projeto informado pelo usuário',
  },
];
