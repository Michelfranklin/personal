/** Aceita vírgula ou ponto decimal ("121,9" ou "121.9"). Retorna null se inválido. */
export function parseDecimalBr(input: string): number | null {
  const s = input.trim().replace(/\s/g, '');
  if (!/^\d+([.,]\d+)?$/.test(s)) return null;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export function formatKg(n: number, digits = 1): string {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function formatSignedKg(n: number): string {
  const sign = n > 0 ? '+' : n < 0 ? '−' : '';
  return `${sign}${formatKg(Math.abs(n))}`;
}

export function formatPct(n: number, digits = 0): string {
  return `${n.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}
