import { useState } from 'react';
import { IsoDate, formatBr, fromDayNumber, toDayNumber } from '../dates';
import { formatKg } from '../numbers';
import { GoalVersion, ScenarioId } from '../scenarios';
import { SOURCE_LABEL, WeightRecord, WeightSource, sortByDate } from '../records';
import { SOURCE_ORDER, SourceMarker, WeightChart } from './WeightChart';

interface Props {
  goals: GoalVersion;
  records: WeightRecord[];
  today: IsoDate;
  onDelete: (id: string) => void;
}

type Period = 'ciclo' | 'ultimos90' | 'historico';

const PERIOD_LABEL: Record<Period, string> = {
  ciclo: 'Ciclo 2027',
  ultimos90: 'Últimos 90 dias',
  historico: 'Desde jan/2026',
};

export function Evolution({ goals, records, today, onDelete }: Props) {
  const [period, setPeriod] = useState<Period>('ciclo');
  const [scen, setScen] = useState<ScenarioId[]>(['otimista', 'realista', 'pessimista']);
  const presentSources = SOURCE_ORDER.filter((s) => records.some((r) => r.source === s));
  const [hiddenSources, setHiddenSources] = useState<WeightSource[]>([]);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [showMilestones, setShowMilestones] = useState(false);

  const range: [IsoDate, IsoDate] =
    period === 'ciclo'
      ? ['2026-12-01', goals.deadline]
      : period === 'ultimos90'
        ? [fromDayNumber(toDayNumber(today) - 90), fromDayNumber(toDayNumber(today) + 14)]
        : ['2026-01-01', goals.deadline];

  const visible = records.filter((r) => !hiddenSources.includes(r.source));
  const tableRows = sortByDate(visible).reverse();

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <div className="evolution">
      <section className="card">
        <div className="filters">
          <div className="seg" role="group" aria-label="Período">
            {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
              <button key={p} className={p === period ? 'on' : ''} aria-pressed={p === period} onClick={() => setPeriod(p)}>
                {PERIOD_LABEL[p]}
              </button>
            ))}
          </div>
          <div className="chips" role="group" aria-label="Cenários">
            {goals.scenarios.map((s) => (
              <label key={s.id} className="chip">
                <input type="checkbox" checked={scen.includes(s.id)} onChange={() => setScen(toggle(scen, s.id))} />
                <i className={`swatch swatch-${s.id}`} aria-hidden /> {s.label}
              </label>
            ))}
          </div>
          <div className="chips" role="group" aria-label="Fontes">
            {presentSources.map((src) => (
              <label key={src} className="chip">
                <input type="checkbox" checked={!hiddenSources.includes(src)} onChange={() => setHiddenSources(toggle(hiddenSources, src))} />
                <svg width="14" height="14" aria-hidden><SourceMarker source={src} x={7} y={7} /></svg> {SOURCE_LABEL[src]}
              </label>
            ))}
          </div>
        </div>

        <h2 className="chart-title">Peso (kg) observado × cenários de planejamento</h2>
        <WeightChart goals={goals} records={visible} from={range[0]} to={range[1]} today={today} visibleScenarios={scen} />

        <div className="legend-notes">
          <span><svg width="28" height="10" aria-hidden><line className="legend-dash" x1="0" x2="28" y1="5" y2="5" /></svg> trajetória ilustrativa entre marcos (não é previsão de perda linear)</span>
          <span><svg width="10" height="10" aria-hidden><circle className="legend-milestone" cx="5" cy="5" r="4" /></svg> marco trimestral planejado</span>
          <span><svg width="14" height="14" aria-hidden><circle className="obs-marker obs-marker-hollow" cx="7" cy="7" r="5" /></svg> data a confirmar</span>
          <span>Fontes diferentes não são ligadas na mesma linha.</span>
        </div>

        <button className="btn-link" onClick={() => setShowMilestones(!showMilestones)}>
          {showMilestones ? 'Ocultar' : 'Ver'} marcos em tabela
        </button>
        {showMilestones && (
          <table className="table">
            <thead>
              <tr>
                <th>Data</th>
                {goals.scenarios.map((s) => <th key={s.id} className="num">{s.label} (kg)</th>)}
              </tr>
            </thead>
            <tbody>
              {goals.scenarios[0].milestones.map((m, i) => (
                <tr key={m.date}>
                  <td>{formatBr(m.date)}</td>
                  {goals.scenarios.map((s) => <td key={s.id} className="num">{formatKg(s.milestones[i].kg, 0)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="footnote">Metas v{goals.version} de {formatBr(goals.createdOn)}: {goals.reason}.</p>
      </section>

      <section className="card">
        <h2>Registros de peso</h2>
        {tableRows.length === 0 ? (
          <p className="empty">Nenhum registro para as fontes selecionadas.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Data da medição</th>
                <th className="num">Peso</th>
                <th>Fonte</th>
                <th className="hide-sm">Lançado em</th>
                <th className="hide-sm">Observação</th>
                <th aria-label="Ações" />
              </tr>
            </thead>
            <tbody>
              {tableRows.map((r) => (
                <tr key={r.id}>
                  <td>
                    {formatBr(r.date)}{r.time ? `, ${r.time}` : ''}
                    {r.datePending && <span className="badge badge-warn">ano a confirmar</span>}
                  </td>
                  <td className="num">{formatKg(r.kg)} kg</td>
                  <td>{SOURCE_LABEL[r.source]}</td>
                  <td className="hide-sm">{formatBr(r.enteredOn)}</td>
                  <td className="hide-sm muted">{r.note ?? ''}</td>
                  <td className="actions">
                    {confirmId === r.id ? (
                      <>
                        <button className="btn-danger" onClick={() => { onDelete(r.id); setConfirmId(null); }}>Excluir</button>
                        <button className="btn-link" onClick={() => setConfirmId(null)}>Cancelar</button>
                      </>
                    ) : (
                      <button className="btn-link" onClick={() => setConfirmId(r.id)}>Excluir</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
