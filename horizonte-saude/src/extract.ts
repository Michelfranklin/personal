import { IsoDate } from './dates';
import { parseDecimalBr } from './numbers';

/**
 * Sugestões de peso encontradas no texto extraído por OCR.
 * São apenas sugestões para a prévia: nada é salvo sem conferência humana.
 */
export interface WeightCandidate {
  /** Valor como aparece no texto (ex.: "121,9"). */
  original: string;
  kg: number;
  /** Data encontrada na mesma linha, se houver. */
  date?: IsoDate;
  /** true quando o texto traz só dia e mês e o ano foi deduzido. */
  yearInferred?: boolean;
  time?: string;
  /** Linha do texto de onde veio a sugestão. */
  line: string;
}

const KG = /(\d{2,3}(?:[.,]\d{1,2})?)\s*(?:kg|quilos?)\b/gi;
const PESO = /\b(?:peso|weight)\b[^\d\n]{0,20}(\d{2,3}(?:[.,]\d{1,2})?)/gi;
/** Linhas que falam de outros componentes (massa muscular, gordura, água…) não viram sugestão de peso. */
const OUTRO_COMPONENTE = /\b(muscle|m[úu]scul\w*|massa|gordura|fat|[áa]gua|water|prote[íi]na|protein|minera\w*|bone|[óo]ss\w*|lean|magra|visceral)\b/i;
const MENCIONA_PESO = /\b(peso|weight)\b/i;
const DATA_COMPLETA = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/;
const DATA_CURTA = /\b(\d{1,2})[/.-](\d{1,2})\b(?![/.-]\d)/;
const DATA_ISO = /\b(\d{4})[-./](\d{2})[-./](\d{2})\b/;
const HORA = /\b([01]?\d|2[0-3])[:h]([0-5]\d)\b/;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function validDate(y: number, m: number, d: number): IsoDate | undefined {
  if (m < 1 || m > 12 || d < 1 || d > 31) return undefined;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return undefined;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Procura data e hora numa linha. `fallbackYear` só é usado quando a linha traz apenas dia e mês. */
export function findDate(line: string, fallbackYear: number): { date?: IsoDate; yearInferred?: boolean; time?: string } {
  const out: { date?: IsoDate; yearInferred?: boolean; time?: string } = {};
  const iso = DATA_ISO.exec(line);
  const full = DATA_COMPLETA.exec(line);
  if (iso) out.date = validDate(+iso[1], +iso[2], +iso[3]);
  else if (full) {
    const y = full[3].length === 2 ? 2000 + +full[3] : +full[3];
    out.date = validDate(y, +full[2], +full[1]);
  } else {
    const short = DATA_CURTA.exec(line);
    if (short) {
      out.date = validDate(fallbackYear, +short[2], +short[1]);
      if (out.date) out.yearInferred = true;
    }
  }
  const h = HORA.exec(line);
  if (h) out.time = `${pad(+h[1])}:${h[2]}`;
  return out;
}

export function findWeightCandidates(text: string, fallbackYear: number): WeightCandidate[] {
  const found: WeightCandidate[] = [];
  const seen = new Set<string>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (OUTRO_COMPONENTE.test(line) && !MENCIONA_PESO.test(line)) continue;
    for (const re of [KG, PESO]) {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(line))) {
        const kg = parseDecimalBr(m[1]);
        if (kg === null || kg < 30 || kg > 300) continue;
        const key = `${line}|${kg}`;
        if (seen.has(key)) continue;
        seen.add(key);
        found.push({ original: m[1], kg, line, ...findDate(line, fallbackYear) });
      }
    }
  }
  return found;
}
