import { SEED_RECORDS, WeightRecord } from './records';

const KEY = 'horizonte-saude:weights:v1';

/** MVP: os dados ficam apenas no navegador deste dispositivo (localStorage). */
export function loadRecords(): WeightRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return SEED_RECORDS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WeightRecord[]) : SEED_RECORDS;
  } catch {
    return SEED_RECORDS;
  }
}

export function saveRecords(records: WeightRecord[]): void {
  localStorage.setItem(KEY, JSON.stringify(records));
}

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `r-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
