import React, { useState } from 'react';
import { FaFlask, FaMoon, FaSun, FaTriangleExclamation, FaArrowsRotate } from 'react-icons/fa6';
import ModeToggle from '../ModeToggle';
import TableOfContents from '../TableOfContents';
import { useProcessedData } from '../../services/processedData';
import { OverviewSection, DataSection, QualitySection } from './DataSections';
import { ModelsSection, ExperimentsSection, ForecastSection, ConclusionsSection } from './ModelSections';
import './research.css';

const SECTIONS = [
  { id: 'sec-res-overview', type: 'stats', label: '1. Przegląd' },
  { id: 'sec-res-data', type: 'chart', label: '2. Dane' },
  { id: 'sec-res-quality', type: 'table', label: '3. Jakość danych' },
  { id: 'sec-res-models', type: 'stats', label: '4. Modele M0–M4' },
  { id: 'sec-res-experiments', type: 'chart', label: '5. Eksperymenty' },
  { id: 'sec-res-forecast', type: 'chart', label: '6. Prognoza' },
  { id: 'sec-res-conclusions', type: 'table', label: '7. Wnioski' },
];

/**
 * Portal „Modele i eksperymenty”: prezentuje wyniki pipeline'u Pythona
 * (public/data/processed/*.json) – dane, jakość, porównanie modeli, eksperymenty E1–E5 i prognozę.
 */
export default function ResearchPortal({ onTogglePortal, isDarkMode, onToggleDarkMode }) {
  const [activeSection, setActiveSection] = useState(SECTIONS[0].id);
  const dashboard = useProcessedData('dashboard');
  const models = useProcessedData('models');
  const experiments = useProcessedData('experiments');
  const forecast = useProcessedData('forecast');
  const quality = useProcessedData('quality');

  const all = [dashboard, models, experiments, forecast, quality];
  const loading = all.some((s) => s.loading);
  const error = all.find((s) => s.error)?.error;
  const ready = !loading && !error;

  return (
    <div className="research-app-container">
      <header className="unified-header research-header">
        <div className="unified-header-container">
          <div className="header-left-col">
            <div className="research-brand">
              <span className="research-brand-icon"><FaFlask size={16} /></span>
              <div>
                <span className="research-brand-title">Modele i eksperymenty</span>
                <span className="research-brand-sub">ZPA26-27 Gr5 • paliwa → koszyk żywności</span>
              </div>
            </div>
          </div>
          <div className="header-center-col">
            <ModeToggle activePortal="MODELE" onTogglePortal={onTogglePortal} />
          </div>
          <div className="header-right-col">
            <button type="button" className="research-icon-btn" onClick={() => onToggleDarkMode?.()} title="Tryb ciemny / jasny">
              {isDarkMode ? <FaSun size={13} /> : <FaMoon size={13} />}
              <span>{isDarkMode ? 'Jasny' : 'Ciemny'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="research-main">
        {loading && <div className="research-state">Wczytywanie wyników pipeline'u…</div>}
        {error && (
          <div className="research-state error">
            <FaTriangleExclamation size={18} />
            <div>
              <strong>Brak wyników modelowania.</strong> {error}
              <pre>pip install -r requirements.txt{'\n'}python -m src.pipeline.run_all</pre>
            </div>
          </div>
        )}
        {ready && (
          <>
            <TableOfContents sections={SECTIONS} activeSection={activeSection} onSelectSection={setActiveSection} theme="research" />
            <OverviewSection dashboard={dashboard.data} models={models.data} experiments={experiments.data} />
            <DataSection dashboard={dashboard.data} isDarkMode={isDarkMode} />
            <QualitySection quality={quality.data} dashboard={dashboard.data} />
            <ModelsSection models={models.data} experiments={experiments.data} isDarkMode={isDarkMode} />
            <ExperimentsSection experiments={experiments.data} isDarkMode={isDarkMode} />
            <ForecastSection forecast={forecast.data} isDarkMode={isDarkMode} />
            <ConclusionsSection models={models.data} experiments={experiments.data} forecast={forecast.data} />
          </>
        )}
      </main>

      <footer className="research-footer">
        <span>
          <FaArrowsRotate size={11} /> Dane wygenerowano: {dashboard.data?.meta?.wygenerowano || '—'} • źródło: <code>python -m src.pipeline.run_all</code>
        </span>
        <span>Szczegóły: docs/eksperymenty.md • reports/eksperymenty/</span>
      </footer>
    </div>
  );
}
