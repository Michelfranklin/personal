import { FormEvent, useState } from 'react';
import { IsoDate, formatBr, toDayNumber } from '../dates';
import { formatKg, parseDecimalBr } from '../numbers';
import { SOURCE_LABEL, WeightRecord, WeightSource, findPossibleDuplicate } from '../records';
import { newId } from '../storage';

interface Props {
  records: WeightRecord[];
  today: IsoDate;
  onAdd: (r: WeightRecord) => void;
}

export function WeightForm({ records, today, onAdd }: Props) {
  const [date, setDate] = useState<IsoDate>(today);
  const [time, setTime] = useState('');
  const [kgText, setKgText] = useState('');
  const [source, setSource] = useState<WeightSource>('manual');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pendingDuplicate, setPendingDuplicate] = useState<WeightRecord | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  function reset() {
    setKgText('');
    setTime('');
    setNote('');
    setPendingDuplicate(null);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    setSaved(null);
    const kg = parseDecimalBr(kgText);
    if (kg === null) return setError('Informe o peso em kg, por exemplo 119,4.');
    if (kg < 30 || kg > 300) return setError('O valor parece fora da faixa esperada (30–300 kg). Confira antes de salvar.');
    if (!date) return setError('Informe a data da medição.');
    if (toDayNumber(date) > toDayNumber(today)) return setError('A data da medição está no futuro.');
    setError(null);

    const dup = findPossibleDuplicate(records, { date, source, kg });
    if (dup && pendingDuplicate?.id !== dup.id) {
      setPendingDuplicate(dup);
      return;
    }

    onAdd({
      id: newId(),
      date,
      time: time || undefined,
      kg,
      source,
      enteredOn: today,
      note: note.trim() || undefined,
    });
    setSaved(`${formatKg(kg)} kg em ${formatBr(date)} registrado.`);
    reset();
  }

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <h2>Registrar peso</h2>
      <div className="form-grid">
        <label>
          Peso (kg)
          <input
            inputMode="decimal"
            placeholder="ex.: 119,4"
            value={kgText}
            onChange={(e) => {
              setKgText(e.target.value);
              setPendingDuplicate(null);
            }}
            autoFocus
          />
        </label>
        <label>
          Data da medição
          <input type="date" value={date} max={today} onChange={(e) => { setDate(e.target.value); setPendingDuplicate(null); }} />
        </label>
        <label>
          Horário <span className="muted">(opc.)</span>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        <label>
          Fonte
          <select value={source} onChange={(e) => { setSource(e.target.value as WeightSource); setPendingDuplicate(null); }}>
            {(Object.keys(SOURCE_LABEL) as WeightSource[]).map((s) => (
              <option key={s} value={s}>{SOURCE_LABEL[s]}</option>
            ))}
          </select>
        </label>
        <label className="span-2">
          Observação <span className="muted">(opcional)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="ex.: em jejum, após acordar" />
        </label>
      </div>
      {error && <p className="msg msg-error" role="alert">{error}</p>}
      {pendingDuplicate && (
        <p className="msg msg-warn" role="alert">
          Possível duplicidade: já existe {formatKg(pendingDuplicate.kg)} kg em {formatBr(pendingDuplicate.date)} ({SOURCE_LABEL[pendingDuplicate.source]}).
          Clique em “Salvar mesmo assim” se for uma medição diferente.
        </p>
      )}
      {saved && <p className="msg msg-ok" role="status">{saved}</p>}
      <div className="form-actions">
        <button type="submit" className="btn-primary">{pendingDuplicate ? 'Salvar mesmo assim' : 'Salvar'}</button>
        <span className="muted small">Origem e data ficam registradas junto com o valor.</span>
      </div>
    </form>
  );
}
