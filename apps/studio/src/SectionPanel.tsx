/** Section view placement for inspection; never cuts or changes the document. */
import { SegmentedChoice, Toggle, toDisplay, toMillimetres, type ViewSettings } from '@bezier/ui';
import { Button, Buttons, NumberField } from '@bezier/ui/system';
import { InspectionPanel } from './InspectionPanel.js';

export function SectionPanel({
  at,
  settings,
  onChange,
  onPlane,
  onCenter,
}: {
  at: number;
  settings: ViewSettings;
  onChange: (at: number | null) => void;
  /** The plane's axis or side; the position stays unless a new axis moves it to the model. */
  onPlane: (plane: Partial<Pick<ViewSettings, 'sectionAxis' | 'sectionFlip'>>) => void;
  onCenter: () => number;
}) {
  const axis = settings.sectionAxis;
  const toMm = (shown: number) => {
    const millimetres = toMillimetres(shown, settings.unit);
    if (Number.isFinite(millimetres)) onChange(millimetres);
  };
  return (
    <InspectionPanel label="Section View" title="Section View" onClose={() => onChange(null)}>
      <SegmentedChoice
        label="Cut across"
        onChange={(next) => onPlane({ sectionAxis: next })}
        options={[
          { value: 'z', label: 'Z' },
          { value: 'y', label: 'Y' },
          { value: 'x', label: 'X' },
        ]}
        value={axis}
      />
      <Toggle
        checked={settings.sectionFlip}
        label="Flip side"
        onChange={(sectionFlip) => onPlane({ sectionFlip })}
      />
      <p className="measure-hint">Your geometry stays unchanged.</p>
      {/* Dragged in the display unit; half a millimetre per pixel covers a part in a short drag
          and an assembly with Shift. */}
      <NumberField
        className="section-position"
        digits={settings.unit === 'mm' ? 2 : 4}
        label={`${axis.toUpperCase()} position`}
        onChange={toMm}
        onScrub={toMm}
        step={toDisplay(0.5, settings.unit)}
        unit={settings.unit}
        value={toDisplay(at, settings.unit)}
      />
      <Buttons>
        <Button onClick={() => onChange(onCenter())}>Center on model</Button>
        <Button onClick={() => onChange(0)}>Reset to origin</Button>
      </Buttons>
    </InspectionPanel>
  );
}
