import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Download, Cpu, RotateCcw, Sprout } from 'lucide-react';
import {
  FUNGI_SPECIES,
  createDefaultFungalParams,
  fungalResultToCsv,
  simulateFungalNetwork,
  type FungalSimParams,
  type FungiSpeciesId,
  type LogicGateType,
  type SensorMode,
} from '../models/fungalNetwork';
import { ScientificPlot } from './ScientificPlot';
import { downloadTextFile, setupHiDpiCanvas, useElementWidth } from '../utils/ioUtils';

export function FungalComputingPanel() {
  const [params, setParams] = useState<FungalSimParams>(() => createDefaultFungalParams());
  const [clickKind, setClickKind] = useState<'nutrient' | 'crack' | 'toxin'>('nutrient');

  const result = useMemo(() => simulateFungalNetwork(params), [params]);

  const canvasBoxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasWidth = useElementWidth(canvasBoxRef, 680);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const h = 300;
    const ctx = setupHiDpiCanvas(canvas, canvasWidth, h);
    if (!ctx) return;

    ctx.fillStyle = '#060a12';
    ctx.fillRect(0, 0, canvasWidth, h);

    // Draw substrate moisture background grid
    ctx.strokeStyle = '#111c30';
    ctx.lineWidth = 1;
    for (let x = 0; x < canvasWidth; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvasWidth, y);
      ctx.stroke();
    }

    // Draw stimulus fields
    for (const st of params.stimuli) {
      const sx = st.x * canvasWidth;
      const sy = st.y * h;
      const grad = ctx.createRadialGradient(sx, sy, 4, sx, sy, 75);
      const col =
        st.kind === 'nutrient'
          ? '52, 211, 153'
          : st.kind === 'crack'
            ? '251, 191, 36'
            : '251, 113, 133';
      grad.addColorStop(0, `rgba(${col}, ${0.35 * st.intensity})`);
      grad.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, 75, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgb(${col})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText(st.label, sx + 8, sy + 3);
    }

    // Draw mycelial hyphal edges
    for (const [a, b] of result.edges) {
      const na = result.nodes[a];
      const nb = result.nodes[b];
      const activity = Math.min(1, (Math.abs(na.potentialMv) + Math.abs(nb.potentialMv)) / 4.2);
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.22 + 0.6 * activity})`;
      ctx.lineWidth = 1.2 + activity * 1.6;
      ctx.beginPath();
      ctx.moveTo(na.x * canvasWidth, na.y * h);
      ctx.lineTo(nb.x * canvasWidth, nb.y * h);
      ctx.stroke();
    }

    // Draw hyphal nodes
    for (const n of result.nodes) {
      const nx = n.x * canvasWidth;
      const ny = n.y * h;
      const active = Math.abs(n.potentialMv) > 1.2;
      ctx.fillStyle = active ? '#38bdf8' : '#64748b';
      ctx.beginPath();
      ctx.arc(nx, ny, active ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Zone labels
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText('ZONE A (ELECTRODE CH-A)', 14, 20);
    ctx.fillText('ZONE B (ELECTRODE CH-B)', canvasWidth - 185, 20);
  }, [canvasWidth, params.stimuli, result]);

  const handleSubstrateClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(0.94, Math.max(0.06, (e.clientX - rect.left) / rect.width));
    const y = Math.min(0.92, Math.max(0.08, (e.clientY - rect.top) / rect.height));
    const labelMap = {
      nutrient: 'Injected Nutrient',
      crack: 'Micro-Crack',
      toxin: 'Fungicide/Salt',
    };
    setParams((prev) => ({
      ...prev,
      stimuli: [
        ...prev.stimuli.slice(-5),
        {
          id: `st-${Date.now()}`,
          label: labelMap[clickKind],
          x,
          y,
          kind: clickKind,
          intensity: 0.85,
        },
      ],
    }));
  };

  return (
    <div className="module-grid">
      <aside className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              <Sprout size={17} />
              Mycelial Bio-Sensor Controls
            </h2>
            <p className="panel-subtitle">Analog FitzHugh–Nagumo spiking network</p>
          </div>
        </div>

        <div className="control-group">
          <label className="control-label">Fungal Species</label>
          <select
            value={params.species}
            onChange={(e) => setParams((p) => ({ ...p, species: e.target.value as FungiSpeciesId }))}
          >
            {Object.values(FUNGI_SPECIES).map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.name} ({sp.commonName})
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label className="control-label">Application Mode</label>
          <select
            value={params.sensorMode}
            onChange={(e) => setParams((p) => ({ ...p, sensorMode: e.target.value as SensorMode }))}
          >
            <option value="soil_health">Analog Soil Health & Nutrient Gradient</option>
            <option value="structural_crack">Structural Timber / Concrete Crack Monitor</option>
            <option value="bio_logic">Distributed Biological Logic Gate</option>
          </select>
        </div>

        <div className="control-group">
          <label className="control-label">Bio-Logic Transfer Gate</label>
          <select
            value={params.gateType}
            onChange={(e) => setParams((p) => ({ ...p, gateType: e.target.value as LogicGateType }))}
          >
            <option value="ANALOG_AND">Analog AND (Coincident Nutrient Integration)</option>
            <option value="ANALOG_OR">Analog OR (Multi-Zone Excitation)</option>
            <option value="DAMAGE_INHIBIT">Damage-Inhibited NAND Relay</option>
            <option value="CHEMOTACTIC_WTA">Chemotactic Winner-Take-All Gradient</option>
          </select>
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Input A (Zone A Chemotaxis)</span>
            <span className="control-value">{params.inputA.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={params.inputA}
            onChange={(e) => setParams((p) => ({ ...p, inputA: Number(e.target.value) }))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Input B (Zone B Chemotaxis)</span>
            <span className="control-value">{params.inputB.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={params.inputB}
            onChange={(e) => setParams((p) => ({ ...p, inputB: Number(e.target.value) }))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Nutrient C:N Gradient</span>
            <span className="control-value">{Math.round(params.nutrientGradient * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={params.nutrientGradient}
            onChange={(e) => setParams((p) => ({ ...p, nutrientGradient: Number(e.target.value) }))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Substrate Moisture</span>
            <span className="control-value">{params.moisturePct}% RH</span>
          </div>
          <input
            type="range"
            min={25}
            max={92}
            step={1}
            value={params.moisturePct}
            onChange={(e) => setParams((p) => ({ ...p, moisturePct: Number(e.target.value) }))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Structural Micro-Strain</span>
            <span className="control-value">{Math.round(params.structuralStrain * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={params.structuralStrain}
            onChange={(e) => setParams((p) => ({ ...p, structuralStrain: Number(e.target.value) }))}
          />
        </div>

        <hr className="divider" />
        <div className="control-group">
          <label className="control-label">Click Canvas to Inject Stimulus</label>
          <div className="segmented">
            <button
              type="button"
              className={clickKind === 'nutrient' ? 'active' : ''}
              onClick={() => setClickKind('nutrient')}
            >
              + Nutrient
            </button>
            <button
              type="button"
              className={clickKind === 'crack' ? 'active' : ''}
              onClick={() => setClickKind('crack')}
            >
              + Crack
            </button>
            <button
              type="button"
              className={clickKind === 'toxin' ? 'active' : ''}
              onClick={() => setClickKind('toxin')}
            >
              + Toxin
            </button>
          </div>
        </div>

        <div className="btn-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              downloadTextFile('fungal_electrophysiology.csv', fungalResultToCsv(result))
            }
          >
            <Download size={14} />
            Export CSV
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setParams(createDefaultFungalParams())}
          >
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
      </aside>

      <section className="canvas-stack">
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Mean Spike Rate</div>
            <div className="kpi-value">{(result.meanFiringRateHz * 1000).toFixed(1)} mHz</div>
            <div className="kpi-sub">Slow biological clock</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Analog Gate Output</div>
            <div className="kpi-value">{(result.gateOutputAnalog * 100).toFixed(1)}%</div>
            <div className="kpi-sub">{result.gateDecisionLabel}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Phase Coherence</div>
            <div className="kpi-value">{result.phaseCoherence.toFixed(3)}</div>
            <div className="kpi-sub">Hyphal synchronization</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Network Power</div>
            <div className="kpi-value">{result.estimatedPowerNw.toFixed(1)} nW</div>
            <div className="kpi-sub">Soil Index: {result.soilHealthIndex.toFixed(0)}/100</div>
          </div>
        </div>

        <div className="canvas-box">
          <div className="panel-header" style={{ marginBottom: '0.55rem' }}>
            <div>
              <h3 className="panel-title">
                <Cpu size={16} />
                2D Mycelial Hyphal Topology &amp; Chemotactic Field
              </h3>
              <p className="panel-subtitle">
                Click anywhere on the substrate to drop nutrients, structural strain cracks, or inhibitors
              </p>
            </div>
            <span
              className={`badge ${
                result.structuralAlertLevel === 'FRACTURE_ALERT'
                  ? 'badge-err'
                  : result.structuralAlertLevel === 'MICRO_STRAIN'
                    ? 'badge-warn'
                    : 'badge-ok'
              }`}
            >
              {result.structuralAlertLevel}
            </span>
          </div>
          <div className="canvas-wrapper" ref={canvasBoxRef}>
            <canvas
              ref={canvasRef}
              style={{ height: '300px', cursor: 'crosshair' }}
              onClick={handleSubstrateClick}
            />
          </div>
        </div>

        <ScientificPlot
          title="Extracellular Bio-Electrical Spike Trains & Analog Gate Integration"
          subtitle="Sub-Hertz differential electrode potentials (mV) across Zone A, Zone B, and integrated output"
          xLabel="Time (s)"
          yLabel="Potential (mV)"
          exportFilename="fungal_spike_trace.png"
          series={[
            { label: 'Zone A (mV)', x: result.timeSec, y: result.channelAMv, color: '#38bdf8' },
            { label: 'Zone B (mV)', x: result.timeSec, y: result.channelBMv, color: '#34d399' },
            {
              label: 'Gate Output (mV)',
              x: result.timeSec,
              y: result.outputGateMv,
              color: '#fbbf24',
              lineWidth: 2.2,
            },
          ]}
        />

        <div className="panel">
          <div className="panel-header">
            <h3 className="panel-title">
              <Activity size={16} />
              Node-Level Electrophysiology Telemetry
            </h3>
          </div>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Hyphal Node</th>
                  <th>Position (x, y)</th>
                  <th>Spikes</th>
                  <th>Rate (mHz)</th>
                  <th>Potential (mV)</th>
                  <th>Conductance</th>
                </tr>
              </thead>
              <tbody>
                {result.nodes.slice(0, 10).map((n) => (
                  <tr key={n.index}>
                    <td>HYP-{String(n.index + 1).padStart(2, '0')}</td>
                    <td>
                      ({n.x.toFixed(2)}, {n.y.toFixed(2)})
                    </td>
                    <td>{n.spikeCount}</td>
                    <td>{(n.firingRateHz * 1000).toFixed(2)}</td>
                    <td>{n.potentialMv.toFixed(3)}</td>
                    <td>{n.biomassConductance.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
