import { IsoDate, toDayNumber } from './dates';

export type ScenarioId = 'otimista' | 'realista' | 'pessimista';

export interface Milestone {
  date: IsoDate;
  kg: number;
}

export interface Scenario {
  id: ScenarioId;
  label: string;
  milestones: Milestone[];
}

/** Versão de metas (o contexto pede versionamento; o MVP ainda só tem a v1). */
export interface GoalVersion {
  version: number;
  createdOn: IsoDate;
  reason: string;
  baseDate: IsoDate;
  baseKg: number;
  deadline: IsoDate;
  scenarios: Scenario[];
}

const BASE: Milestone = { date: '2026-12-16', kg: 120 };

export const GOALS_V1: GoalVersion = {
  version: 1,
  createdOn: '2026-12-16',
  reason: 'Planejamento inicial do Horizonte 2027',
  baseDate: BASE.date,
  baseKg: BASE.kg,
  deadline: '2027-12-31',
  scenarios: [
    {
      id: 'otimista',
      label: 'Otimista',
      milestones: [BASE, { date: '2027-03-31', kg: 114 }, { date: '2027-06-30', kg: 109 }, { date: '2027-09-30', kg: 105 }, { date: '2027-12-31', kg: 102 }],
    },
    {
      id: 'realista',
      label: 'Realista',
      milestones: [BASE, { date: '2027-03-31', kg: 116 }, { date: '2027-06-30', kg: 112 }, { date: '2027-09-30', kg: 109 }, { date: '2027-12-31', kg: 106 }],
    },
    {
      id: 'pessimista',
      label: 'Pessimista',
      milestones: [BASE, { date: '2027-03-31', kg: 118 }, { date: '2027-06-30', kg: 116 }, { date: '2027-09-30', kg: 114 }, { date: '2027-12-31', kg: 112 }],
    },
  ],
};

/** Cenário usado como meta central nos indicadores de progresso. */
export const CENTRAL_SCENARIO: ScenarioId = 'realista';

/**
 * Valor ilustrativo entre marcos (interpolação linear). NÃO é previsão:
 * serve apenas para posicionar uma medição em relação ao planejamento.
 * Retorna null fora do intervalo planejado.
 */
export function illustrativeKgAt(s: Scenario, date: IsoDate): number | null {
  const t = toDayNumber(date);
  const ms = s.milestones;
  if (t < toDayNumber(ms[0].date) || t > toDayNumber(ms[ms.length - 1].date)) return null;
  for (let i = 0; i < ms.length - 1; i++) {
    const a = ms[i];
    const b = ms[i + 1];
    const ta = toDayNumber(a.date);
    const tb = toDayNumber(b.date);
    if (t >= ta && t <= tb) {
      return a.kg + ((b.kg - a.kg) * (t - ta)) / (tb - ta);
    }
  }
  return null;
}

export function finalKg(s: Scenario): number {
  return s.milestones[s.milestones.length - 1].kg;
}
