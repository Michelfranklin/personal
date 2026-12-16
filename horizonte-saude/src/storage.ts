import { SEED_RECORDS, WeightRecord } from './records';

/**
 * Armazenamento dos registros de peso.
 *
 * - Publicado como web app do Google Apps Script: lê e grava na planilha
 *   "Horizonte 2027 – Dados" do Google Drive (via google.script.run).
 * - Em desenvolvimento local (npm run dev): usa o localStorage do navegador.
 */
export interface WeightStore {
  /** Onde os dados ficam, para exibir na interface. */
  readonly label: string;
  list(): Promise<WeightRecord[]>;
  add(record: WeightRecord): Promise<void>;
  /** Exclusão lógica: na planilha a linha é marcada como excluída e o histórico registra o motivo. */
  remove(id: string, reason: string): Promise<void>;
}

/* ---------- Google Apps Script ---------- */

interface GasRunner {
  withSuccessHandler(fn: (value: unknown) => void): GasRunner;
  withFailureHandler(fn: (error: Error) => void): GasRunner;
  [fn: string]: unknown;
}

function gasRunner(): GasRunner | null {
  const g = (globalThis as { google?: { script?: { run?: GasRunner } } }).google;
  return g?.script?.run ?? null;
}

function callGas<T>(fn: string, ...args: unknown[]): Promise<T> {
  const run = gasRunner();
  if (!run) return Promise.reject(new Error('Google Apps Script indisponível.'));
  return new Promise<T>((resolve, reject) => {
    const r = run.withSuccessHandler((v) => resolve(v as T)).withFailureHandler(reject);
    (r[fn] as (...a: unknown[]) => void)(...args);
  });
}

export const sheetStore: WeightStore = {
  label: 'dados na sua planilha do Google Drive',
  list: () => callGas<WeightRecord[]>('api_listarPesos'),
  add: (record) => callGas<void>('api_adicionarPeso', record),
  remove: (id, reason) => callGas<void>('api_excluirPeso', id, reason),
};

/* ---------- localStorage (desenvolvimento) ---------- */

const KEY = 'horizonte-saude:weights:v1';

function readLocal(): WeightRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return SEED_RECORDS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WeightRecord[]) : SEED_RECORDS;
  } catch {
    return SEED_RECORDS;
  }
}

function writeLocal(records: WeightRecord[]): void {
  localStorage.setItem(KEY, JSON.stringify(records));
}

export const localStore: WeightStore = {
  label: 'dados apenas neste navegador (modo de desenvolvimento)',
  list: async () => readLocal(),
  add: async (record) => writeLocal([...readLocal(), record]),
  remove: async (id) => writeLocal(readLocal().filter((r) => r.id !== id)),
};

export function chooseStore(): WeightStore {
  return gasRunner() ? sheetStore : localStore;
}

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `r-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
