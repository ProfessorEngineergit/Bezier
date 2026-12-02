import type { PresentationSettings } from '@bezier/renderer';
import { Slider } from '@bezier/ui';
import { Dropdown } from '@bezier/ui/system';

export function EmissionControls({
  settings,
  onChange,
}: {
  settings: PresentationSettings;
  onChange: <K extends keyof PresentationSettings>(key: K, value: PresentationSettings[K]) => void;
}) {
  const mode = settings.emissionMode ?? 'area';
  return (
    <>
      <Slider
        label="Light Strength"
        value={settings.emission ?? 0}
        min={0}
        max={20}
        step={0.1}
        format={(v) => `${v.toFixed(1)} ×`}
        onChange={(v) => onChange('emission', v)}
      />
      <div className="viz-light-select">
        <span aria-hidden="true">Light emission</span>
        <Dropdown
          label="Light emission"
          onChange={(value) => onChange('emissionMode', value)}
          options={[
            { value: 'surface', label: 'Surface glow' },
            { value: 'area', label: 'Area light' },
            { value: 'spot', label: 'Spotlight' },
          ]}
          value={mode}
        />
      </div>
      {mode !== 'surface' && (
        <div className="viz-light-select">
          <span aria-hidden="true">Direction</span>
          <Dropdown
            label="Light direction"
            onChange={(value) => onChange('emissionDirection', value)}
            options={[
              { value: 'front', label: 'Front · −Y' },
              { value: 'back', label: 'Back · +Y' },
              { value: 'left', label: 'Left · −X' },
              { value: 'right', label: 'Right · +X' },
              { value: 'up', label: 'Up · +Z' },
              { value: 'down', label: 'Down · −Z' },
            ]}
            value={settings.emissionDirection ?? 'front'}
          />
        </div>
      )}
      {mode === 'spot' && (
        <Slider
          label="Beam Angle"
          value={settings.emissionBeam ?? 35}
          min={5}
          max={100}
          step={1}
          format={(v) => `${v}°`}
          onChange={(v) => onChange('emissionBeam', v)}
        />
      )}
      <Slider
        label="Light Glow"
        value={settings.bloom}
        min={0}
        max={1}
        step={0.01}
        format={(v) => `${Math.round(v * 100)} %`}
        onChange={(v) => onChange('bloom', v)}
      />
    </>
  );
}
