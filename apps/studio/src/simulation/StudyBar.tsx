/**
 * The study bar along the top: study kind, material, mesh fineness and Solve. Controls match the
 * bar height in Visualize and Drawings so the three line up.
 */

import { MATERIALS, type MeshResolution, RESOLUTION_ELEMENTS, STUDY_KINDS } from '@bezier/sim';
import {
  CanvasTop,
  MaterialIcon,
  MeshIcon,
  Slider,
  SolveIcon,
  StudyIcon,
  shortcutLabel,
} from '@bezier/ui';
import { Dropdown } from '@bezier/ui/system';
import type { ReactNode } from 'react';
import type { SimulationHandle } from './use-simulation.js';

const resolutionLabel = (resolution: MeshResolution) =>
  `${resolution[0]?.toUpperCase() ?? ''}${resolution.slice(1)} · ${String(Math.round(RESOLUTION_ELEMENTS[resolution] / 1000))}k`;

/** The bar's own face for a dropdown: its icon, what is chosen, the chevron. */
const face = (icon: ReactNode, value: string | undefined) => (
  <>
    {icon}
    <span className="sim-select__value">{value}</span>
    <span className="bz-chevron" data-open="" />
  </>
);

export function StudyBar({ sim }: { sim: SimulationHandle }) {
  const optimising = sim.study.kind === 'shape-optimisation';
  return (
    <CanvasTop order="bar">
      <div aria-label="Study" className="sim-bar" role="toolbar">
        <Dropdown
          className="sim-select"
          face={face(<StudyIcon />, STUDY_KINDS.find((k) => k.id === sim.study.kind)?.label)}
          label="Study type"
          onChange={sim.setKind}
          options={STUDY_KINDS.map((kind) => ({
            value: kind.id,
            label: kind.label,
            disabled: kind.available ? false : 'Not in Bezier yet.',
          }))}
          value={sim.study.kind}
        />
        <Dropdown
          className="sim-select"
          face={face(<MaterialIcon />, MATERIALS.find((m) => m.id === sim.study.materialId)?.name)}
          label="Material"
          onChange={sim.setMaterial}
          options={[
            ...MATERIALS.filter((m) => m.family === 'polymer').map((m) => ({
              value: m.id,
              label: m.name,
              group: 'Printed polymers',
            })),
            ...MATERIALS.filter((m) => m.family === 'metal').map((m) => ({
              value: m.id,
              label: m.name,
              group: 'Metals',
            })),
          ]}
          value={sim.study.materialId}
        />
        <Dropdown
          className="sim-select"
          face={face(<MeshIcon />, resolutionLabel(sim.study.resolution))}
          label="Mesh density"
          onChange={sim.setResolution}
          options={(Object.keys(RESOLUTION_ELEMENTS) as MeshResolution[]).map((resolution) => ({
            value: resolution,
            label: resolutionLabel(resolution),
          }))}
          value={sim.study.resolution}
        />
        {optimising && (
          <div className="sim-range" data-tip="Share of the material to keep">
            <Slider
              format={(v) => `${v} %`}
              label="Keep"
              max={80}
              min={10}
              onChange={(v) => sim.setOptimisation({ volumeFraction: v / 100 })}
              stops={[{ value: 30 }, { value: 50 }]}
              value={Math.round(sim.study.optimisation.volumeFraction * 100)}
            />
          </div>
        )}
        <span className="sim-bar__rule" />
        {sim.running ? (
          <button className="sim-solve sim-solve--running" onClick={sim.cancel} type="button">
            <Ring fraction={sim.progress?.fraction ?? 0} />
            <span className="sim-solve__detail">{sim.progress?.detail}</span>
            <span className="sim-solve__cancel">Cancel</span>
          </button>
        ) : (
          // Always clickable: pressed early, it says what is missing.
          <button
            className="sim-solve"
            onClick={sim.solve}
            data-tip={`Solve (${shortcutLabel('Cmd+↩')})`}
            type="button"
          >
            <SolveIcon />
            Solve
          </button>
        )}
        {sim.stale && sim.result !== null && !sim.running && (
          <span className="sim-badge">Model changed</span>
        )}
      </div>
    </CanvasTop>
  );
}

function Ring({ fraction }: { fraction: number }) {
  const radius = 7;
  const length = 2 * Math.PI * radius;
  return (
    <svg aria-hidden="true" className="sim-ring" height="18" viewBox="0 0 18 18" width="18">
      <circle
        cx="9"
        cy="9"
        fill="none"
        opacity="0.25"
        r={radius}
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle
        cx="9"
        cy="9"
        fill="none"
        r={radius}
        stroke="currentColor"
        strokeDasharray={`${length * fraction} ${length}`}
        strokeLinecap="round"
        strokeWidth="2"
        transform="rotate(-90 9 9)"
      />
    </svg>
  );
}
