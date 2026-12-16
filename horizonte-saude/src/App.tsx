import { useCallback, useEffect, useMemo, useState } from 'react';
import { todaySaoPaulo } from './dates';
import { GOALS_V1 } from './scenarios';
import { WeightRecord } from './records';
import { chooseStore } from './storage';
import { Overview } from './components/Overview';
import { Evolution } from './components/Evolution';

type Tab = 'visao' | 'evolucao';

export default function App() {
  const [tab, setTab] = useState<Tab>(() => (location.hash === '#evolucao' ? 'evolucao' : 'visao'));
  const store = useMemo(chooseStore, []);
  const [records, setRecords] = useState<WeightRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const today = todaySaoPaulo();

  const reload = useCallback(async () => {
    try {
      setRecords(await store.list());
      setError(null);
    } catch (e) {
      setError(`Não foi possível ler os dados: ${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, [store]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    try {
      history.replaceState(null, '', tab === 'evolucao' ? '#evolucao' : '#');
    } catch {
      /* dentro do Apps Script a URL da página não é alterável */
    }
  }, [tab]);

  async function add(record: WeightRecord) {
    setRecords((rs) => [...rs, record]);
    try {
      await store.add(record);
    } catch (e) {
      setError(`O registro não foi salvo: ${(e as Error).message}`);
    }
    await reload();
  }

  async function remove(id: string) {
    setRecords((rs) => rs.filter((r) => r.id !== id));
    try {
      await store.remove(id, 'Excluído pela tela Evolução');
    } catch (e) {
      setError(`A exclusão não foi concluída: ${(e as Error).message}`);
    }
    await reload();
  }

  return (
    <div className="app viz-root">
      <header className="top">
        <div>
          <h1>Horizonte 2027</h1>
          <p className="muted small">Acompanhamento pessoal · {store.label}</p>
        </div>
        <nav className="tabs" aria-label="Telas">
          <button className={tab === 'visao' ? 'on' : ''} aria-current={tab === 'visao'} onClick={() => setTab('visao')}>Visão geral</button>
          <button className={tab === 'evolucao' ? 'on' : ''} aria-current={tab === 'evolucao'} onClick={() => setTab('evolucao')}>Evolução</button>
        </nav>
      </header>
      <main>
        {error && <p className="msg msg-error" role="alert">{error}</p>}
        {loading ? (
          <p className="muted">Carregando dados…</p>
        ) : tab === 'visao' ? (
          <Overview goals={GOALS_V1} records={records} today={today} onAdd={(r) => void add(r)} onGoToEvolution={() => setTab('evolucao')} />
        ) : (
          <Evolution goals={GOALS_V1} records={records} today={today} onDelete={(id) => void remove(id)} />
        )}
      </main>
      <footer className="muted small">
        O aplicativo organiza dados e não prescreve, diagnostica nem altera tratamentos. Metas são hipóteses de planejamento.
      </footer>
    </div>
  );
}
