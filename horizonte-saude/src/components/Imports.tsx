import { ChangeEvent, useCallback, useEffect, useState } from 'react';
import { IsoDate, formatBr, toDayNumber } from '../dates';
import { findWeightCandidates } from '../extract';
import { formatKg, parseDecimalBr } from '../numbers';
import { SOURCE_LABEL, WeightRecord, WeightSource, findPossibleDuplicate } from '../records';
import { FileStatus, StoredFile, WeightStore, newId } from '../storage';

interface Props {
  store: WeightStore;
  records: WeightRecord[];
  today: IsoDate;
  onAdd: (r: WeightRecord) => Promise<void>;
}

const ACCEPT = 'image/png,image/jpeg,image/webp,application/pdf';
const MAX_BYTES = 10 * 1024 * 1024;

const STATUS_LABEL: Record<FileStatus, string> = {
  recebido: 'Recebido',
  texto_extraido: 'Texto extraído · aguarda conferência',
  conferido: 'Conferido',
  descartado: 'Descartado',
};

/** Linha da prévia editável. Nada é salvo até a confirmação. */
interface Draft {
  key: string;
  include: boolean;
  kgText: string;
  date: IsoDate;
  time: string;
  yearInferred: boolean;
  source: WeightSource;
  line: string;
}

async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  if (!crypto?.subtle) return ''; // o servidor calcula de qualquer forma
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function guessSource(name: string, text: string): WeightSource {
  const s = `${name} ${text}`.toLowerCase();
  if (s.includes('inbody')) return 'inbody';
  if (s.includes('fitdays')) return 'fitdays';
  return 'outra';
}

export function Imports({ store, records, today, onAdd }: Props) {
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'warn' | 'error'; text: string } | null>(null);
  const [pendingUpload, setPendingUpload] = useState<{ payload: Parameters<WeightStore['upload']>[0]; dup: StoredFile } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [text, setText] = useState<string>('');
  const [drafts, setDrafts] = useState<Draft[]>([]);

  const reload = useCallback(async () => {
    try {
      setFiles(await store.listFiles());
    } catch (e) {
      setMessage({ kind: 'error', text: (e as Error).message });
    }
  }, [store]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function run<T>(label: string, fn: () => Promise<T>): Promise<T | undefined> {
    setBusy(label);
    setMessage(null);
    try {
      return await fn();
    } catch (e) {
      setMessage({ kind: 'error', text: (e as Error).message });
      return undefined;
    } finally {
      setBusy(null);
    }
  }

  async function send(payload: Parameters<WeightStore['upload']>[0]) {
    const res = await run('Enviando para o Drive…', () => store.upload(payload));
    if (!res) return;
    if ('duplicateOf' in res) {
      setPendingUpload({ payload, dup: res.duplicateOf });
      return;
    }
    setPendingUpload(null);
    setMessage({ kind: 'ok', text: `${res.file.name} guardado na pasta Originais.` });
    await reload();
  }

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ACCEPT.split(',').includes(file.type)) {
      setMessage({ kind: 'error', text: 'Formato não aceito. Use PNG, JPEG, WebP ou PDF.' });
      return;
    }
    if (file.size > MAX_BYTES) {
      setMessage({ kind: 'error', text: 'Arquivo maior que 10 MB.' });
      return;
    }
    const buf = await file.arrayBuffer();
    await send({ name: file.name, mimeType: file.type, base64: toBase64(buf), sha256: await sha256Hex(buf) });
  }

  function openReview(f: StoredFile, extracted: string) {
    const year = Number(today.slice(0, 4));
    const source = guessSource(f.name, extracted);
    const candidates = findWeightCandidates(extracted, year);
    setOpenId(f.id);
    setText(extracted);
    setDrafts(
      candidates.length
        ? candidates.map((c, i) => ({
            key: `c${i}`,
            include: false,
            kgText: c.original,
            date: c.date ?? '',
            time: c.time ?? '',
            yearInferred: !!c.yearInferred,
            source,
            line: c.line,
          }))
        : [{ key: 'm0', include: true, kgText: '', date: '', time: '', yearInferred: false, source, line: '' }],
    );
  }

  async function extract(f: StoredFile) {
    const t = await run('Lendo o arquivo pelo OCR do Drive…', () => store.extractText(f.id));
    if (t === undefined) return;
    openReview(f, t);
    await reload();
  }

  function update(key: string, patch: Partial<Draft>) {
    setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  }

  async function confirm(f: StoredFile) {
    const chosen = drafts.filter((d) => d.include);
    if (!chosen.length) {
      setMessage({ kind: 'warn', text: 'Marque ao menos uma linha para salvar, ou descarte o arquivo.' });
      return;
    }
    const problems: string[] = [];
    const ready: WeightRecord[] = [];
    for (const d of chosen) {
      const kg = parseDecimalBr(d.kgText);
      if (kg === null || kg < 30 || kg > 300) problems.push(`Peso ilegível ou fora da faixa: "${d.kgText || 'vazio'}".`);
      else if (!d.date) problems.push(`Informe a data da medição de ${formatKg(kg)} kg. A data do envio não vale como data da medição.`);
      else if (toDayNumber(d.date) > toDayNumber(today)) problems.push(`A data ${formatBr(d.date)} está no futuro.`);
      else {
        const dup = findPossibleDuplicate(records, { date: d.date, source: d.source, kg });
        if (dup && !window.confirm(`Já existe ${formatKg(kg)} kg em ${formatBr(d.date)} (${SOURCE_LABEL[d.source]}). Salvar mesmo assim?`)) continue;
        ready.push({
          id: newId(),
          date: d.date,
          time: d.time || undefined,
          kg,
          source: d.source,
          enteredOn: today,
          note: `Conferido a partir de ${f.name}`,
          datePending: d.yearInferred || undefined,
          fileId: f.id,
        });
      }
    }
    if (problems.length) {
      setMessage({ kind: 'warn', text: problems.join(' ') });
      return;
    }
    await run('Salvando…', async () => {
      for (const r of ready) await onAdd(r);
      await store.markFile(f.id, 'conferido', `${ready.length} valor(es) confirmado(s)`);
    });
    setMessage({ kind: 'ok', text: `${ready.length} registro(s) salvo(s) com vínculo ao arquivo original.` });
    setOpenId(null);
    await reload();
  }

  async function discard(f: StoredFile) {
    await run('Atualizando…', () => store.markFile(f.id, 'descartado', 'Descartado na conferência'));
    setOpenId(null);
    await reload();
  }

  if (!store.supportsFiles) {
    return (
      <section className="card">
        <h2>Importações</h2>
        <p className="muted">O envio de arquivos e o OCR funcionam só no app publicado no Google Apps Script.</p>
      </section>
    );
  }

  const active = files.filter((f) => f.status !== 'descartado').reverse();

  return (
    <div className="imports">
      <section className="card">
        <h2>Enviar original</h2>
        <p className="muted small">
          PDF, PNG, JPEG ou WebP até 10 MB. O arquivo vai sem alteração para a pasta Originais do seu Drive. O texto é lido pelo OCR do
          próprio Google Drive (WebP não tem OCR) e nada é salvo como resultado antes da sua conferência.
        </p>
        <input type="file" accept={ACCEPT} onChange={(e) => void onPick(e)} disabled={!!busy} />
        {busy && <p className="muted small" role="status">{busy}</p>}
        {pendingUpload && (
          <div className="msg msg-warn" role="alert">
            Este arquivo é idêntico a <strong>{pendingUpload.dup.name}</strong>, enviado em {pendingUpload.dup.receivedAt.slice(0, 10).split('-').reverse().join('/')}.{' '}
            <button className="btn-link" onClick={() => void send({ ...pendingUpload.payload, forcar: true })}>Enviar mesmo assim</button>
            <button className="btn-link" onClick={() => setPendingUpload(null)}>Cancelar</button>
          </div>
        )}
        {message && <p className={`msg msg-${message.kind}`} role={message.kind === 'error' ? 'alert' : 'status'}>{message.text}</p>}
      </section>

      <section className="card">
        <h2>Arquivos</h2>
        {active.length === 0 ? (
          <p className="muted">Nenhum arquivo enviado ainda.</p>
        ) : (
          <ul className="file-list">
            {active.map((f) => (
              <li key={f.id}>
                <div className="file-row">
                  <div>
                    <a href={f.url} target="_blank" rel="noreferrer">{f.name}</a>
                    <div className="muted small">
                      {f.receivedAt.slice(0, 10).split('-').reverse().join('/')} · {STATUS_LABEL[f.status]}
                      {f.note ? ` · ${f.note}` : ''}
                    </div>
                  </div>
                  <div>
                    {f.ocr && (
                      <button className="btn-link" disabled={!!busy} onClick={() => void extract(f)}>
                        {f.status === 'recebido' ? 'Extrair texto' : 'Extrair de novo'}
                      </button>
                    )}
                    {!f.ocr && (
                      <button className="btn-link" disabled={!!busy} onClick={() => openReview(f, '')}>Conferir manualmente</button>
                    )}
                    {f.status !== 'conferido' && (
                      <button className="btn-link" disabled={!!busy} onClick={() => void discard(f)}>Descartar</button>
                    )}
                  </div>
                </div>

                {openId === f.id && (
                  <div className="review">
                    {text ? (
                      <details>
                        <summary className="small">Texto extraído pelo OCR</summary>
                        <pre className="ocr-text">{text}</pre>
                      </details>
                    ) : (
                      <p className="muted small">Sem texto extraído: abra o original e digite os valores.</p>
                    )}
                    <p className="small">
                      Confira cada linha com o original antes de salvar. Datas e anos ausentes ficam em branco: preencha só se tiver certeza.
                    </p>
                    <table className="review-table">
                      <thead>
                        <tr>
                          <th>Salvar</th>
                          <th>Peso (kg)</th>
                          <th>Data da medição</th>
                          <th>Hora</th>
                          <th>Fonte</th>
                          <th>Trecho</th>
                        </tr>
                      </thead>
                      <tbody>
                        {drafts.map((d) => (
                          <tr key={d.key}>
                            <td><input type="checkbox" aria-label="Salvar esta linha" checked={d.include} onChange={(e) => update(d.key, { include: e.target.checked })} /></td>
                            <td><input inputMode="decimal" value={d.kgText} onChange={(e) => update(d.key, { kgText: e.target.value })} /></td>
                            <td>
                              <input type="date" value={d.date} onChange={(e) => update(d.key, { date: e.target.value, yearInferred: false })} />
                              {d.yearInferred && <span className="badge badge-warn">ano deduzido</span>}
                              {!d.date && <span className="badge badge-warn">sem data</span>}
                            </td>
                            <td><input type="time" value={d.time} onChange={(e) => update(d.key, { time: e.target.value })} /></td>
                            <td>
                              <select value={d.source} onChange={(e) => update(d.key, { source: e.target.value as WeightSource })}>
                                {(Object.keys(SOURCE_LABEL) as WeightSource[]).map((s) => (
                                  <option key={s} value={s}>{SOURCE_LABEL[s]}</option>
                                ))}
                              </select>
                            </td>
                            <td className="muted small">{d.line || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="review-actions">
                      <button
                        className="btn-link"
                        onClick={() =>
                          setDrafts((ds) => [
                            ...ds,
                            { key: `m${ds.length}`, include: true, kgText: '', date: '', time: '', yearInferred: false, source: ds[0]?.source ?? 'outra', line: '' },
                          ])
                        }
                      >
                        + Adicionar linha
                      </button>
                      <button className="btn-primary" disabled={!!busy} onClick={() => void confirm(f)}>Confirmar e salvar</button>
                      <button className="btn-link" onClick={() => setOpenId(null)}>Fechar</button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
