import { describe, expect, it } from 'vitest';
import {
  createDefaultFungalParams,
  fungalResultToCsv,
  simulateFungalNetwork,
} from './fungalNetwork';

describe('fungalNetwork simulation', () => {
  it('produces finite spike trains and bounded metrics for default parameters', () => {
    const params = createDefaultFungalParams();
    const res = simulateFungalNetwork(params);

    expect(res.timeSec.length).toBeGreaterThan(100);
    expect(res.nodes.length).toBe(18);
    expect(res.meanFiringRateHz).toBeGreaterThanOrEqual(0);
    expect(res.phaseCoherence).toBeGreaterThanOrEqual(0);
    expect(res.phaseCoherence).toBeLessThanOrEqual(1);
    expect(res.soilHealthIndex).toBeGreaterThan(40);
    expect(res.estimatedPowerNw).toBeGreaterThan(0);
  });

  it('reduces analog output under DAMAGE_INHIBIT when structural strain rises', () => {
    const lowStrain = simulateFungalNetwork({
      ...createDefaultFungalParams(),
      gateType: 'DAMAGE_INHIBIT',
      structuralStrain: 0.05,
    });
    const highStrain = simulateFungalNetwork({
      ...createDefaultFungalParams(),
      gateType: 'DAMAGE_INHIBIT',
      structuralStrain: 0.85,
    });

    expect(highStrain.gateOutputAnalog).toBeLessThan(lowStrain.gateOutputAnalog);
    expect(highStrain.structuralAlertLevel).toBe('FRACTURE_ALERT');
  });

  it('exports valid CSV rows matching time series length', () => {
    const res = simulateFungalNetwork(createDefaultFungalParams());
    const csv = fungalResultToCsv(res);
    const lines = csv.trim().split('\n');
    expect(lines[0]).toBe('time_s,channel_a_mv,channel_b_mv,analog_gate_mv');
    expect(lines.length).toBe(res.timeSec.length + 1);
  });
});
