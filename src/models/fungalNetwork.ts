export type FungiSpeciesId = 'pleurotus' | 'ganoderma' | 'schizophyllum';
export type SensorMode = 'soil_health' | 'structural_crack' | 'bio_logic';
export type LogicGateType = 'ANALOG_AND' | 'ANALOG_OR' | 'DAMAGE_INHIBIT' | 'CHEMOTACTIC_WTA';

export interface FungiSpeciesSpec {
  id: FungiSpeciesId;
  name: string;
  commonName: string;
  baselineFreqHz: number;
  spikeAmplitudeMv: number;
  refractorySec: number;
  moistureOptimumPct: number;
  powerPerNodeNw: number;
}

export const FUNGI_SPECIES: Record<FungiSpeciesId, FungiSpeciesSpec> = {
  pleurotus: {
    id: 'pleurotus',
    name: 'Pleurotus ostreatus',
    commonName: 'Oyster Mushroom',
    baselineFreqHz: 0.085,
    spikeAmplitudeMv: 2.4,
    refractorySec: 6.5,
    moistureOptimumPct: 68,
    powerPerNodeNw: 14.2,
  },
  ganoderma: {
    id: 'ganoderma',
    name: 'Ganoderma lucidum',
    commonName: 'Reishi Mycelium',
    baselineFreqHz: 0.042,
    spikeAmplitudeMv: 1.65,
    refractorySec: 11.0,
    moistureOptimumPct: 62,
    powerPerNodeNw: 9.8,
  },
  schizophyllum: {
    id: 'schizophyllum',
    name: 'Schizophyllum commune',
    commonName: 'Split-Gill Fungus',
    baselineFreqHz: 0.135,
    spikeAmplitudeMv: 3.1,
    refractorySec: 4.8,
    moistureOptimumPct: 58,
    powerPerNodeNw: 18.5,
  },
};

export interface StimulusNode {
  id: string;
  label: string;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  kind: 'nutrient' | 'toxin' | 'crack';
  intensity: number; // 0..1
}

export interface FungalSimParams {
  species: FungiSpeciesId;
  sensorMode: SensorMode;
  gateType: LogicGateType;
  nutrientGradient: number; // 0..1
  moisturePct: number; // 20..95
  structuralStrain: number; // 0..1
  inputA: number; // 0..1 analog stimulus A
  inputB: number; // 0..1 analog stimulus B
  durationSec: number; // 60..600
  stimuli: StimulusNode[];
}

export interface HyphalNode {
  index: number;
  x: number;
  y: number;
  potentialMv: number;
  spikeCount: number;
  firingRateHz: number;
  biomassConductance: number;
}

export interface FungalSimResult {
  timeSec: number[];
  channelAMv: number[];
  channelBMv: number[];
  outputGateMv: number[];
  nodes: HyphalNode[];
  edges: [number, number][];
  meanFiringRateHz: number;
  phaseCoherence: number;
  gateOutputAnalog: number; // 0..1
  gateDecisionLabel: string;
  estimatedPowerNw: number;
  soilHealthIndex: number;
  structuralAlertLevel: 'NOMINAL' | 'MICRO_STRAIN' | 'FRACTURE_ALERT';
}

function clamp(v: number, lo: number, hi: number): number {
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;
}

// Deterministic PRNG for reproducible mycelial network geometry
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createDefaultFungalParams(): FungalSimParams {
  return {
    species: 'pleurotus',
    sensorMode: 'soil_health',
    gateType: 'ANALOG_AND',
    nutrientGradient: 0.72,
    moisturePct: 68,
    structuralStrain: 0.18,
    inputA: 0.78,
    inputB: 0.66,
    durationSec: 240,
    stimuli: [
      { id: 'n1', label: 'N-Rich Compost', x: 0.24, y: 0.34, kind: 'nutrient', intensity: 0.85 },
      { id: 'n2', label: 'Cellulose Feed', x: 0.76, y: 0.64, kind: 'nutrient', intensity: 0.68 },
      { id: 'c1', label: 'Substrate Strain', x: 0.52, y: 0.5, kind: 'crack', intensity: 0.25 },
    ],
  };
}

export function simulateFungalNetwork(rawParams: FungalSimParams): FungalSimResult {
  const spec = FUNGI_SPECIES[rawParams.species] ?? FUNGI_SPECIES.pleurotus;
  const nutrientGradient = clamp(rawParams.nutrientGradient, 0, 1);
  const moisturePct = clamp(rawParams.moisturePct, 20, 95);
  const structuralStrain = clamp(rawParams.structuralStrain, 0, 1);
  const inputA = clamp(rawParams.inputA, 0, 1);
  const inputB = clamp(rawParams.inputB, 0, 1);
  const durationSec = clamp(rawParams.durationSec, 60, 600);

  // Moisture bell-curve factor centered on species optimum
  const moistureDiff = (moisturePct - spec.moistureOptimumPct) / 22;
  const moistureGain = Math.exp(-0.5 * moistureDiff * moistureDiff);

  // Build 18-node mycelial hyphal graph
  const rand = mulberry32(4207 + rawParams.species.length * 101);
  const nodeCount = 18;
  const nodes: HyphalNode[] = [];
  for (let i = 0; i < nodeCount; i++) {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const x = clamp(0.12 + col * 0.152 + (rand() - 0.5) * 0.06, 0.06, 0.94);
    const y = clamp(0.2 + row * 0.3 + (rand() - 0.5) * 0.08, 0.1, 0.9);
    nodes.push({
      index: i,
      x,
      y,
      potentialMv: 0,
      spikeCount: 0,
      firingRateHz: 0,
      biomassConductance: 0.65 + 0.35 * moistureGain,
    });
  }

  const edges: [number, number][] = [];
  for (let i = 0; i < nodeCount; i++) {
    for (let j = i + 1; j < nodeCount; j++) {
      const dx = nodes[i].x - nodes[j].x;
      const dy = nodes[i].y - nodes[j].y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.28) {
        edges.push([i, j]);
      }
    }
  }

  // Simulate FitzHugh-Nagumo-like slow bioelectrical oscillators across dt = 0.5 s
  const dt = 0.5;
  const steps = Math.floor(durationSec / dt);
  const timeSec: number[] = [];
  const channelAMv: number[] = [];
  const channelBMv: number[] = [];
  const outputGateMv: number[] = [];

  const v = new Float64Array(nodeCount);
  const w = new Float64Array(nodeCount);
  const lastSpike = new Float64Array(nodeCount).fill(-999);
  let phaseCosSum = 0;
  let phaseSinSum = 0;

  for (let s = 0; s <= steps; s++) {
    const t = s * dt;
    timeSec.push(t);

    for (let i = 0; i < nodeCount; i++) {
      // Local stimulus drive from nearby nutrients/cracks/toxins
      let localDrive = 0.2 * nutrientGradient;
      let toxinInhibit = 0;
      for (const st of rawParams.stimuli) {
        const d = Math.hypot(nodes[i].x - st.x, nodes[i].y - st.y);
        const kernel = Math.exp(-(d * d) / 0.05);
        if (st.kind === 'nutrient') localDrive += st.intensity * 0.45 * kernel;
        if (st.kind === 'crack') localDrive += (st.intensity + structuralStrain * 0.6) * 0.55 * kernel;
        if (st.kind === 'toxin') toxinInhibit += st.intensity * 0.7 * kernel;
      }

      // Input A drives left nodes, Input B drives right nodes
      const zoneBias = nodes[i].x < 0.45 ? inputA : nodes[i].x > 0.55 ? inputB : 0.5 * (inputA + inputB);
      const drive = clamp((0.35 + 0.65 * zoneBias + localDrive - toxinInhibit) * moistureGain, 0.05, 1.8);

      // Slow mycelial oscillation + action potential bursts
      const omega = 2 * Math.PI * spec.baselineFreqHz * (0.65 + 0.75 * drive);
      const phase = omega * t + i * 0.41;
      const slowWave = Math.sin(phase);

      // Coupling from neighbors
      let coupling = 0;
      for (const [a, b] of edges) {
        if (a === i) coupling += (v[b] - v[i]) * 0.06;
        else if (b === i) coupling += (v[a] - v[i]) * 0.06;
      }

      const dv = (slowWave * 0.8 + coupling - 0.35 * w[i] + 0.15 * (drive - 0.5)) * dt;
      const dw = (0.18 * (v[i] - 0.7 * w[i])) * dt;
      v[i] = clamp(v[i] + dv, -2.5, 2.5);
      w[i] = clamp(w[i] + dw, -2.0, 2.0);

      // Spike event if threshold crossed & outside refractory period
      if (v[i] > 0.88 && t - lastSpike[i] >= spec.refractorySec) {
        lastSpike[i] = t;
        nodes[i].spikeCount += 1;
      }
      nodes[i].potentialMv = v[i] * spec.spikeAmplitudeMv;
    }

    // Channel A: left-zone mean potential (mV), Channel B: right-zone mean potential (mV)
    let sumA = 0;
    let cntA = 0;
    let sumB = 0;
    let cntB = 0;
    for (let i = 0; i < nodeCount; i++) {
      if (nodes[i].x < 0.5) {
        sumA += nodes[i].potentialMv;
        cntA++;
      } else {
        sumB += nodes[i].potentialMv;
        cntB++;
      }
    }
    const valA = cntA > 0 ? sumA / cntA : 0;
    const valB = cntB > 0 ? sumB / cntB : 0;
    channelAMv.push(valA);
    channelBMv.push(valB);

    // Gate output signal synthesis
    let gateSignal = 0;
    if (rawParams.gateType === 'ANALOG_AND') {
      gateSignal = Math.min(Math.abs(valA), Math.abs(valB)) * 1.15;
    } else if (rawParams.gateType === 'ANALOG_OR') {
      gateSignal = Math.max(Math.abs(valA), Math.abs(valB)) * 0.95;
    } else if (rawParams.gateType === 'DAMAGE_INHIBIT') {
      gateSignal = Math.max(0, Math.abs(valA) - structuralStrain * spec.spikeAmplitudeMv * 0.9);
    } else {
      gateSignal = Math.abs(valA - valB) * (0.6 + 0.6 * nutrientGradient);
    }
    outputGateMv.push(gateSignal);

    const diffPhase = Math.atan2(valB, valA + 1e-6);
    phaseCosSum += Math.cos(diffPhase);
    phaseSinSum += Math.sin(diffPhase);
  }

  let totalSpikes = 0;
  for (const n of nodes) {
    n.firingRateHz = n.spikeCount / durationSec;
    totalSpikes += n.spikeCount;
  }
  const meanFiringRateHz = totalSpikes / (nodeCount * durationSec);
  const phaseCoherence = clamp(Math.hypot(phaseCosSum, phaseSinSum) / Math.max(1, steps + 1), 0, 1);

  // Analog logic gate output normalized 0..1
  let gateOutputAnalog = 0;
  let gateDecisionLabel = '';
  if (rawParams.gateType === 'ANALOG_AND') {
    gateOutputAnalog = clamp(Math.min(inputA, inputB) * moistureGain * (0.7 + 0.3 * phaseCoherence), 0, 1);
    gateDecisionLabel = gateOutputAnalog >= 0.5 ? 'CO-ACTIVE (CONFLUENT GROWTH)' : 'BELOW COINCIDENCE THRESHOLD';
  } else if (rawParams.gateType === 'ANALOG_OR') {
    gateOutputAnalog = clamp(Math.max(inputA, inputB) * moistureGain, 0, 1);
    gateDecisionLabel = gateOutputAnalog >= 0.4 ? 'STIMULUS DETECTED' : 'QUIESCENT BASELINE';
  } else if (rawParams.gateType === 'DAMAGE_INHIBIT') {
    gateOutputAnalog = clamp(inputA * (1 - 0.85 * structuralStrain) * moistureGain, 0, 1);
    gateDecisionLabel = structuralStrain > 0.55 ? 'INHIBITED BY HYPHAL DAMAGE' : 'SIGNAL CONDUCTING';
  } else {
    const delta = Math.abs(inputA - inputB);
    gateOutputAnalog = clamp(delta * (0.55 + 0.45 * nutrientGradient) * moistureGain, 0, 1);
    gateDecisionLabel = inputA >= inputB ? 'CHEMOTAXIS -> ZONE A' : 'CHEMOTAXIS -> ZONE B';
  }

  const estimatedPowerNw = nodeCount * spec.powerPerNodeNw * (0.5 + 0.8 * moistureGain);
  const soilHealthIndex = clamp(
    (0.45 * nutrientGradient + 0.35 * moistureGain + 0.2 * (1 - structuralStrain)) * 100,
    0,
    100
  );
  const structuralAlertLevel: FungalSimResult['structuralAlertLevel'] =
    structuralStrain >= 0.6 ? 'FRACTURE_ALERT' : structuralStrain >= 0.28 ? 'MICRO_STRAIN' : 'NOMINAL';

  return {
    timeSec,
    channelAMv,
    channelBMv,
    outputGateMv,
    nodes,
    edges,
    meanFiringRateHz,
    phaseCoherence,
    gateOutputAnalog,
    gateDecisionLabel,
    estimatedPowerNw,
    soilHealthIndex,
    structuralAlertLevel,
  };
}

export function fungalResultToCsv(result: FungalSimResult): string {
  const lines = ['time_s,channel_a_mv,channel_b_mv,analog_gate_mv'];
  for (let i = 0; i < result.timeSec.length; i++) {
    lines.push(
      `${result.timeSec[i].toFixed(2)},${result.channelAMv[i].toFixed(4)},${result.channelBMv[i].toFixed(4)},${result.outputGateMv[i].toFixed(4)}`
    );
  }
  return lines.join('\n');
}
