import { useEffect, useState } from 'react';
import { todaySaoPaulo } from './dates';
import { GOALS_V1 } from './scenarios';
import { WeightRecord } from './records';
import { loadRecords, saveRecords } from './storage';
import { Overview } from './components/Overview';
import { Evolution } from './components/Evolution';

type Tab = 'visao' | 'evolucao';

export default function App() {
  const [tab, setTab] = useState<Tab>(() => (location.hash === '#evolucao' ? 'evolucao' : 'visao'));
  const [records, setRecords] = useState<WeightRecord[]>(loadRecords);
  const today = todaySaoPaulo();

  useEffect(() => saveRecords(records), [records]);
  useEffect(() => {
    history.replaceState(null, '', tab === 'evolucao' ? '#evolucao' : '#');
  }, [tab]);

  return (
    <div className="app viz-root">
      <header className="top">
        <div>
          <h1>Horizonte 2027</h1>
          <p className="muted small">Acompanhamento pessoal · dados apenas neste navegador</p>
        </div>
        <nav className="tabs" aria-label="Telas">
          <button className={tab === 'visao' ? 'on' : ''} aria-current={tab === 'visao'} onClick={() => setTab('visao')}>Visão geral</button>
          <button className={tab === 'evolucao' ? 'on' : ''} aria-current={tab === 'evolucao'} onClick={() => setTab('evolucao')}>Evolução</button>
        </nav>
      </header>
      <main>
        {tab === 'visao' ? (
          <Overview goals={GOALS_V1} records={records} today={today} onAdd={(r) => setRecords([...records, r])} onGoToEvolution={() => setTab('evolucao')} />
        ) : (
          <Evolution goals={GOALS_V1} records={records} today={today} onDelete={(id) => setRecords(records.filter((r) => r.id !== id))} />
        )}
      </main>
      <footer className="muted small">
        O aplicativo organiza dados e não prescreve, diagnostica nem altera tratamentos. Metas são hipóteses de planejamento.
      </footer>
    </div>
  );
}
