import { useEffect, useMemo, useRef, useState } from 'react';
import { IsoDate, formatBr, formatMonthShort, fromDayNumber, toDayNumber } from '../dates';
import { formatKg } from '../numbers';
import { GoalVersion, Scenario, ScenarioId, illustrativeKgAt } from '../scenarios';
import { SOURCE_LABEL, WeightRecord, WeightSource, sortByDate } from '../records';

interface Props {
  goals: GoalVersion;
  records: WeightRecord[];
  from: IsoDate;
  to: IsoDate;
  today: IsoDate;
  visibleScenarios: ScenarioId[];
}

const HEIGHT = 380;
const M = { top: 16, right: 112, bottom: 32, left: 44 };

export const SOURCE_ORDER: WeightSource[] = ['manual', 'fitdays', 'inbody', 'outra'];

/** Forma do marcador por fonte: a fonte nunca é codificada só por cor. */
export function SourceMarker({ source, x, y, hollow }: { source: WeightSource; x: number; y: number; hollow?: boolean }) {
  const cls = `obs-marker${hollow ? ' obs-marker-hollow' : ''}`;
  switch (source) {
    case 'manual':
      return <circle className={cls} cx={x} cy={y} r={5} />;
    case 'fitdays':
      return <rect className={cls} x={x - 4.5} y={y - 4.5} width={9} height={9} rx={1.5} />;
    case 'inbody':
      return <path className={cls} d={`M${x},${y - 6} L${x + 6},${y} L${x},${y + 6} L${x - 6},${y} Z`} />;
    default:
      return <path className={cls} d={`M${x},${y - 6} L${x + 6},${y + 4.5} L${x - 6},${y + 4.5} Z`} />;
  }
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(720);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function monthTicks(from: IsoDate, to: IsoDate): IsoDate[] {
  const out: IsoDate[] = [];
  let [y, m] = from.split('-').map(Number);
  // primeiro dia do mês seguinte (ou o próprio, se from for dia 1)
  if (Number(from.slice(8)) !== 1) m += 1;
  for (;;) {
    if (m > 12) { m = 1; y += 1; }
    const iso = `${y}-${String(m).padStart(2, '0')}-01`;
    if (toDayNumber(iso) > toDayNumber(to)) break;
    out.push(iso);
    m += 1;
  }
  return out;
}

export function WeightChart({ goals, records, from, to, today, visibleScenarios }: Props) {
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [hoverDay, setHoverDay] = useState<number | null>(null);

  const x0 = toDayNumber(from);
  const x1 = toDayNumber(to);
  const innerW = width - M.left - M.right;
  const innerH = HEIGHT - M.top - M.bottom;

  const scenarios = goals.scenarios.filter((s) => visibleScenarios.includes(s.id));
  const obs = useMemo(
    () => sortByDate(records).filter((r) => toDayNumber(r.date) >= x0 && toDayNumber(r.date) <= x1),
    [records, x0, x1],
  );

  // Escala Y a partir do que está visível (cenários recortados ao período + observados)
  const [yMin, yMax] = useMemo(() => {
    const vals: number[] = obs.map((r) => r.kg);
    for (const s of scenarios) {
      for (const ms of s.milestones) if (toDayNumber(ms.date) >= x0 && toDayNumber(ms.date) <= x1) vals.push(ms.kg);
      for (const d of [from, to]) {
        const v = illustrativeKgAt(s, d);
        if (v !== null) vals.push(v);
      }
    }
    if (vals.length === 0) vals.push(goals.baseKg);
    const lo = Math.floor((Math.min(...vals) - 1) / 2) * 2;
    const hi = Math.ceil((Math.max(...vals) + 1) / 2) * 2;
    return [lo, Math.max(hi, lo + 4)];
  }, [obs, scenarios, from, to, x0, x1, goals.baseKg]);

  const sx = (day: number) => M.left + ((day - x0) / (x1 - x0)) * innerW;
  const sy = (kg: number) => M.top + ((yMax - kg) / (yMax - yMin)) * innerH;

  const yStep = yMax - yMin > 16 ? 4 : 2;
  const yTicks: number[] = [];
  for (let v = yMin; v <= yMax; v += yStep) yTicks.push(v);

  const months = monthTicks(from, to);
  const monthEvery = Math.max(1, Math.ceil(months.length / Math.max(2, Math.floor(innerW / 52))));

  /** Segmento de cenário recortado ao período, com marcos visíveis. */
  function scenarioPath(s: Scenario): { d: string; end: { x: number; y: number; kg: number } | null } {
    const pts: { day: number; kg: number }[] = [];
    const lo = Math.max(x0, toDayNumber(s.milestones[0].date));
    const hi = Math.min(x1, toDayNumber(s.milestones[s.milestones.length - 1].date));
    if (lo > hi) return { d: '', end: null };
    pts.push({ day: lo, kg: illustrativeKgAt(s, fromDayNumber(lo))! });
    for (const ms of s.milestones) {
      const d = toDayNumber(ms.date);
      if (d > lo && d < hi) pts.push({ day: d, kg: ms.kg });
    }
    pts.push({ day: hi, kg: illustrativeKgAt(s, fromDayNumber(hi))! });
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.day).toFixed(1)},${sy(p.kg).toFixed(1)}`).join(' ');
    const last = pts[pts.length - 1];
    return { d, end: { x: sx(last.day), y: sy(last.kg), kg: last.kg } };
  }

  // Rótulos no fim das linhas de cenário, afastados se colidirem
  const ends = scenarios
    .map((s) => ({ s, ...scenarioPath(s) }))
    .filter((e) => e.end);
  const labelYs = (() => {
    const items = ends.map((e) => ({ id: e.s.id, y: e.end!.y })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < items.length; i++) if (items[i].y - items[i - 1].y < 30) items[i].y = items[i - 1].y + 30;
    return Object.fromEntries(items.map((i) => [i.id, i.y]));
  })();

  // Linhas observadas: uma por fonte (métodos diferentes não são ligados entre si)
  const bySource = SOURCE_ORDER.map((src) => ({ src, pts: obs.filter((r) => r.source === src) })).filter((g) => g.pts.length);

  const todayDay = toDayNumber(today);
  const todayVisible = todayDay >= x0 && todayDay <= x1;

  // Hover: dia mais próximo; destaca registros observados dentro de ±3 dias
  const hover = (() => {
    if (hoverDay === null) return null;
    const date = fromDayNumber(hoverDay);
    const near = obs.filter((r) => Math.abs(toDayNumber(r.date) - hoverDay) <= 3);
    const scen = scenarios.map((s) => {
      const v = illustrativeKgAt(s, date);
      const isMilestone = s.milestones.some((m) => m.date === date);
      return { s, v, isMilestone };
    });
    return { date, near, scen };
  })();

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const rect = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
    const px = e.clientX - rect.left;
    let day = Math.round(x0 + ((px - M.left) / innerW) * (x1 - x0));
    day = Math.max(x0, Math.min(x1, day));
    // encaixa em registro ou marco próximo (até 4 px)
    const snaps = [...obs.map((r) => toDayNumber(r.date)), ...scenarios.flatMap((s) => s.milestones.map((m) => toDayNumber(m.date)))];
    const snap = snaps.find((d) => Math.abs(sx(d) - sx(day)) <= 6);
    setHoverDay(snap ?? day);
  }

  const hx = hoverDay !== null ? sx(hoverDay) : 0;
  const tipLeft = hx + 12 + 220 > width ? hx - 12 - 220 : hx + 12;

  return (
    <div className="chart-wrap" ref={wrapRef}>
      <svg width={width} height={HEIGHT} role="img" aria-label="Peso observado comparado aos três cenários de planejamento">
        {/* grade */}
        {yTicks.map((v) => (
          <g key={v}>
            <line className="grid" x1={M.left} x2={M.left + innerW} y1={sy(v)} y2={sy(v)} />
            <text className="axis-label" x={M.left - 8} y={sy(v)} dy="0.32em" textAnchor="end">{v}</text>
          </g>
        ))}
        {months.map((m, i) =>
          i % monthEvery === 0 ? (
            <text key={m} className="axis-label" x={sx(toDayNumber(m))} y={HEIGHT - M.bottom + 20} textAnchor="middle">
              {formatMonthShort(m)}
            </text>
          ) : null,
        )}
        <line className="axis" x1={M.left} x2={M.left + innerW} y1={M.top + innerH} y2={M.top + innerH} />

        {/* hoje */}
        {todayVisible && (
          <g>
            <line className="ref-line" x1={sx(todayDay)} x2={sx(todayDay)} y1={M.top} y2={M.top + innerH} />
            <text className="axis-label" x={sx(todayDay) + 4} y={M.top + 10}>hoje</text>
          </g>
        )}

        {/* cenários: trajetória ilustrativa tracejada, marcos sólidos */}
        {ends.map(({ s, d }) => (
          <g key={s.id} className={`scn scn-${s.id}`}>
            <path className="scn-line" d={d} />
            {s.milestones
              .filter((m) => toDayNumber(m.date) >= x0 && toDayNumber(m.date) <= x1)
              .map((m) => (
                <circle key={m.date} className="scn-dot" cx={sx(toDayNumber(m.date))} cy={sy(m.kg)} r={4} />
              ))}
          </g>
        ))}
        {ends.map(({ s, end }) => (
          <g key={`lbl-${s.id}`}>
            {Math.abs(labelYs[s.id] - end!.y) > 2 && (
              <line className="leader" x1={end!.x + 6} y1={end!.y} x2={end!.x + 14} y2={labelYs[s.id]} />
            )}
            <circle className={`key-dot scn-${s.id}`} cx={end!.x + 20} cy={labelYs[s.id] - 5} r={4} />
            <text className="end-label" x={end!.x + 28} y={labelYs[s.id] - 5} dy="0.32em">{s.label}</text>
            <text className="end-value" x={end!.x + 28} y={labelYs[s.id] + 9} dy="0.32em">{formatKg(end!.kg, end!.kg % 1 ? 1 : 0)} kg</text>
          </g>
        ))}

        {/* observado */}
        {bySource.map(({ src, pts }) => (
          <g key={src}>
            {pts.length > 1 && (
              <path className="obs-line" d={pts.map((r, i) => `${i ? 'L' : 'M'}${sx(toDayNumber(r.date))},${sy(r.kg)}`).join(' ')} />
            )}
            {pts.map((r) => (
              <SourceMarker key={r.id} source={src} x={sx(toDayNumber(r.date))} y={sy(r.kg)} hollow={r.datePending} />
            ))}
          </g>
        ))}

        {/* crosshair */}
        {hover && (
          <g pointerEvents="none">
            <line className="crosshair" x1={hx} x2={hx} y1={M.top} y2={M.top + innerH} />
            {hover.scen.map(({ s, v }) => (v === null ? null : <circle key={s.id} className={`hover-dot scn-${s.id}`} cx={hx} cy={sy(v)} r={4} />))}
          </g>
        )}

        <rect
          x={M.left}
          y={M.top}
          width={innerW}
          height={innerH}
          fill="transparent"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHoverDay(null)}
        />
      </svg>

      {hover && (
        <div className="tooltip" style={{ left: tipLeft, top: M.top + 8 }}>
          <div className="tt-date">{formatBr(hover.date)}</div>
          {hover.near.length > 0 ? (
            hover.near.map((r) => (
              <div key={r.id} className="tt-row">
                <span>
                  <svg width="14" height="14" aria-hidden><SourceMarker source={r.source} x={7} y={7} hollow={r.datePending} /></svg>
                  {SOURCE_LABEL[r.source]}{r.date !== hover.date ? ` (${formatBr(r.date)})` : ''}
                </span>
                <strong>{formatKg(r.kg)} kg</strong>
              </div>
            ))
          ) : (
            <div className="tt-row muted">Sem medição nesta data</div>
          )}
          {hover.scen.some((x) => x.v !== null) && <div className="tt-sep" />}
          {hover.scen.map(({ s, v, isMilestone }) =>
            v === null ? null : (
              <div key={s.id} className="tt-row">
                <span><i className={`swatch swatch-${s.id}`} aria-hidden /> {s.label}{isMilestone ? ' · marco' : ''}</span>
                <span>{formatKg(v)} kg</span>
              </div>
            ),
          )}
          {hover.scen.some((x) => x.v !== null && !x.isMilestone) && <div className="tt-note">Entre marcos: valor ilustrativo</div>}
        </div>
      )}
    </div>
  );
}
