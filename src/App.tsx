import { useState } from 'react';
import { Sprout } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FungalComputingPanel } from './components/FungalComputingPanel';

export function App() {
  const [resetCounter, setResetCounter] = useState(0);

  return (
    <ErrorBoundary
      moduleName="Fungal Computing Networks"
      onReset={() => setResetCounter((c) => c + 1)}
    >
      <div className="app-shell">
        <header className="app-header">
          <div className="header-inner">
            <div className="brand">
              <div className="brand-icon">
                <Sprout size={21} />
              </div>
              <div>
                <h1 className="brand-title">Fungal Computing Networks &amp; Mycelial Biosensor Lab</h1>
                <p className="brand-subtitle">
                  Analog bio-electrical spiking oscillators, chemotactic logic gates &amp; soil/structural health sensors
                </p>
              </div>
            </div>
            <div className="status-pill" title="100% client-side offline-ready workbench">
              <span className="status-dot" />
              24/7 OFFLINE READY
            </div>
          </div>
        </header>

        <main className="main-content">
          <ErrorBoundary
            key={resetCounter}
            moduleName="Fungal Computing Networks"
            onReset={() => setResetCounter((c) => c + 1)}
          >
            <FungalComputingPanel />
          </ErrorBoundary>
        </main>

        <footer className="app-footer">
          Fungal Computing Networks &amp; Mycelial Biosensor Lab · Deployed on GitHub Pages · 100% Client-Side Scientific Simulator
        </footer>
      </div>
    </ErrorBoundary>
  );
}

export default App;
