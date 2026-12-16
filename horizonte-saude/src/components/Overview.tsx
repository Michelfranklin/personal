import { IsoDate, daysBetween, formatAge, formatBr } from '../dates';
import { formatKg, formatPct, formatSignedKg } from '../numbers';
import { CENTRAL_SCENARIO, GoalVersion, finalKg, illustrativeKgAt } from '../scenarios';
import { SOURCE_LABEL, WeightRecord, fourWeekAverage, latest } from '../records';
import { WeightForm } from './WeightForm';

interface Props {
  goals: GoalVersion;
  records: WeightRecord[];
  today: IsoDate;
  onAdd: (r: WeightRecord) => void;
  onGoToEvolution: () => void;
}

const NEXT_REVIEW: IsoDate = '2027-02-15';

export function Overview({ goals, records, today, onAdd, onGoToEvolution }: Props) {
  const last = latest(records);
  const central = goals.scenarios.find((s) => s.id === CENTRAL_SCENARIO)!;
  const target = finalKg(central);
  const totalToLose = goals.baseKg - target;
  const avg = fourWeekAverage(records, today);
  const daysLeft = daysBetween(today, goals.deadline);
  const daysToReview = daysBetween(today, NEXT_REVIEW);

  const lost = last ? goals.baseKg - last.kg : 0;
  const progress = last ? Math.max(0, Math.min(1, lost / totalToLose)) : 0;
  const lastInCycle = last && daysBetween(goals.baseDate, last.date) >= 0;

  return (
    <div className="overview">
      <section className="tiles">
        <article className="card tile">
          <h3>Último peso</h3>
          {last ? (
            <>
              <p className="hero">{formatKg(last.kg)} <span className="unit">kg</span></p>
              <p className="meta">
                {formatBr(last.date)}{last.time ? `, ${last.time}` : ''} · {SOURCE_LABEL[last.source]} · {formatAge(last.date, today)}
              </p>
              {last.datePending && <p className="badge badge-warn">Data a confirmar</p>}
            </>
          ) : (
            <p className="empty">Nenhum peso registrado.</p>
          )}
        </article>

        <article className="card tile">
          <h3>Desde o início</h3>
          {last && lastInCycle ? (
            <>
              <p className="hero">{formatSignedKg(last.kg - goals.baseKg)} <span className="unit">kg</span></p>
              <p className="meta">Base: {formatKg(goals.baseKg)} kg em {formatBr(goals.baseDate)}</p>
            </>
          ) : (
            <p className="empty">Sem registro a partir de {formatBr(goals.baseDate)}.</p>
          )}
        </article>

        <article className="card tile tile-wide">
          <h3>Progresso até a meta central</h3>
          <p className="hero">
            {formatPct(progress * 100)} <span className="unit">de {formatKg(totalToLose, 0)} kg</span>
          </p>
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            <div className="progress-fill" style={{ width: `${progress * 100}%` }} />
          </div>
          <p className="meta">
            Meta central {formatKg(target, 0)} kg em {formatBr(goals.deadline)} · faltam {daysLeft} dias
          </p>
        </article>

        <article className="card tile">
          <h3>Média de 4 semanas</h3>
          {avg ? (
            <>
              <p className="hero">{formatKg(avg.mean)} <span className="unit">kg</span></p>
              <p className="meta">
                {avg.count} {avg.count === 1 ? 'registro' : 'registros'} · {formatBr(avg.from)}
                {avg.from !== avg.to ? ` a ${formatBr(avg.to)}` : ''}
              </p>
              {avg.count < 4 && <p className="meta muted">Poucos registros: leia como indicativo.</p>}
            </>
          ) : (
            <p className="empty">Dados insuficientes nas últimas 4 semanas.</p>
          )}
        </article>

        <article className="card tile">
          <h3>Cintura</h3>
          <p className="empty">Sem registro.</p>
          <p className="meta muted">Entra na tela Corpo, numa próxima versão.</p>
        </article>

        <article className="card tile">
          <h3>Última HbA1c</h3>
          <p className="empty">Sem registro.</p>
          <p className="meta muted">Entra na tela Exames, numa próxima versão.</p>
        </article>

        <article className="card tile">
          <h3>Próxima revisão</h3>
          <p className="hero hero-sm">{formatBr(NEXT_REVIEW)}</p>
          <p className="meta">{daysToReview >= 0 ? `em ${daysToReview} dias` : 'data passada'} · depois a cada 8 semanas</p>
        </article>
      </section>

      {last && lastInCycle && (
        <section className="card">
          <div className="card-head">
            <h2>Posição frente aos cenários em {formatBr(last.date)}</h2>
            <button className="btn-link" onClick={onGoToEvolution}>Ver gráfico →</button>
          </div>
          <table className="table">
            <thead>
              <tr>
                <th>Cenário</th>
                <th className="num">Referência na data</th>
                <th className="num">Seu peso − referência</th>
                <th className="num">Meta 31/12/2027</th>
              </tr>
            </thead>
            <tbody>
              {goals.scenarios.map((s) => {
                const ref = illustrativeKgAt(s, last.date);
                return (
                  <tr key={s.id}>
                    <td><span className={`swatch swatch-${s.id}`} aria-hidden /> {s.label}</td>
                    <td className="num">{ref === null ? '—' : `${formatKg(ref)} kg`}</td>
                    <td className="num">{ref === null ? '—' : `${formatSignedKg(last.kg - ref)} kg`}</td>
                    <td className="num">{formatKg(finalKg(s), 0)} kg</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="footnote">
            Entre os marcos trimestrais, a referência é uma trajetória ilustrativa (ligação reta entre marcos), não uma
            previsão de perda linear. Cenários são hipóteses de planejamento, não metas clínicas.
          </p>
        </section>
      )}

      <WeightForm records={records} today={today} onAdd={onAdd} />
    </div>
  );
}
