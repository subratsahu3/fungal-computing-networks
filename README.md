# Fungal Computing Networks & Mycelial Biosensor Lab

An interactive scientific workbench modeling mycelium bio-electrical spiking behavior (*Pleurotus ostreatus*, *Ganoderma lucidum*, *Schizophyllum commune*) as ultra-low-power **analog biological logic gates** and distributed environmental sensors for soil health and structural strain monitoring.

## Key Scientific Upgrades
- **FitzHugh–Nagumo-Inspired Hyphal Network**: Simulates 18 coupled mycelial nodes with refractory periods, nutrient chemotaxis gradients, moisture bell-curve response, and damage inhibition.
- **Analog Bio-Logic Gates**: Evaluates `ANALOG_AND`, `ANALOG_OR`, `DAMAGE_INHIBIT`, and `CHEMOTACTIC_WTA` via spike-rate coincidence and phase coherence rather than brittle binary clocking.
- **Interactive Substrate Canvas**: Click directly on the 2D mycelial mat to drop nutrient pockets, structural micro-cracks, or chemical inhibitors.
- **Data Export & Tests**: Export differential electrophysiology CSV traces, PNG plots, and verify invariants with `vitest`.

## Local Verification
```bash
npm install
npm test
npm run build
```
