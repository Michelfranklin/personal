/** Datas do app são strings ISO "AAAA-MM-DD" (data civil, America/Sao_Paulo). */
export type IsoDate = string;

const MS_DAY = 86_400_000;

export function toDayNumber(iso: IsoDate): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / MS_DAY;
}

export function fromDayNumber(n: number): IsoDate {
  return new Date(Math.round(n) * MS_DAY).toISOString().slice(0, 10);
}

export function daysBetween(a: IsoDate, b: IsoDate): number {
  return toDayNumber(b) - toDayNumber(a);
}

export function formatBr(iso: IsoDate): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function formatMonthShort(iso: IsoDate): string {
  const [y, m] = iso.split('-').map(Number);
  return `${MESES[m - 1]}/${String(y).slice(2)}`;
}

/** Hoje no fuso America/Sao_Paulo. */
export function todaySaoPaulo(now: Date = new Date()): IsoDate {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** "há 3 dias", "hoje", "há 11 meses" */
export function formatAge(fromIso: IsoDate, today: IsoDate): string {
  const d = daysBetween(fromIso, today);
  if (d < 0) return 'data futura';
  if (d === 0) return 'hoje';
  if (d === 1) return 'ontem';
  if (d < 45) return `há ${d} dias`;
  const months = Math.round(d / 30.44);
  if (months < 18) return `há ${months} meses`;
  return `há ${(d / 365.25).toFixed(1).replace('.', ',')} anos`;
}
