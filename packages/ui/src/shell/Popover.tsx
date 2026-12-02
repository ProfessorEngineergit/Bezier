/**
 * A transient panel attached to a rail button. Anchored by nesting (a child of the button's
 * wrapper, positioned in CSS) rather than by measuring, so it needs no re-measuring on scroll,
 * resize or reflow.
 */

import { type ReactNode, useEffect, useRef } from 'react';
import { Segment, Setting, Switch } from '../system/parts/Controls.js';
import { Icon } from '../system/parts/Panel.js';

export interface PopoverProps {
  /** Header title naming what the controls belong to. */
  title: string;
  /** Replaces the visible title, which then only labels the panel for assistive technology. */
  header?: ReactNode;
  side: 'left' | 'right';
  onClose: () => void;
  children: ReactNode;
}

export function Popover({ title, header, side, onClose, children }: PopoverProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Escape or a click elsewhere closes it.
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const onDown = (event: PointerEvent) => {
      const panel = ref.current;
      if (panel === null) return;
      const target = event.target;
      if (target instanceof Node && !panel.contains(target)) {
        // Ignore clicks on the rail: the opening button would otherwise close and reopen it.
        if (target instanceof Element && target.closest('.rail__icon') !== null) return;
        onClose();
      }
    };

    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [onClose]);

  return (
    // A section, not a dialog: no focus trap, so the viewport stays usable.
    <section aria-label={title} className={`popover popover--${side}`} ref={ref}>
      {header ?? <p className="popover__title">{title}</p>}
      {children}
    </section>
  );
}

/** A labelled row inside a popover. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    // The label wraps the control, so no `for`/`id` pair is needed. The lint rule cannot see the
    // control through `ReactNode`.
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is the child
    <label className="field">
      <span className="field__label">{label}</span>
      {children}
    </label>
  );
}

/** A radio group of mutually exclusive choices. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="choice">
      <legend className="field__label">{label}</legend>
      {options.map((option) => (
        <label className="choice__option" key={option.value}>
          <input
            checked={option.value === value}
            name={label}
            onChange={() => onChange(option.value)}
            type="radio"
            value={option.value}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

/**
 * A few mutually exclusive choices with their name above: the design system's segment band. An
 * option may carry a small picture (mouse, trackpad) and a faint detail ("27.22").
 */
export function SegmentedChoice<T extends string>({
  label,
  options,
  value,
  onChange,
  note,
}: {
  label: string;
  options: readonly { value: T; label: string; icon?: ReactNode; detail?: string }[];
  value: T;
  onChange: (value: T) => void;
  /** A sentence under the choices, where a word inside them would not fit. */
  note?: string | undefined;
}) {
  return (
    <div className="bz-named">
      <span aria-hidden="true" className="bz-named__name">
        {label}
      </span>
      <Segment
        label={label}
        onChange={onChange}
        options={options.map((option) => ({
          value: option.value,
          label: (
            <>
              {option.icon !== undefined && <Icon>{option.icon}</Icon>}
              {option.label}
              {option.detail !== undefined && (
                <span className="bz-segment__detail">{option.detail}</span>
              )}
            </>
          ),
        }))}
        value={value}
      />
      {note !== undefined && <span className="bz-named__note">{note}</span>}
    </div>
  );
}

/** An on/off setting: its name (and a sentence) left, the design system's switch right. */
export function Toggle({
  label,
  checked,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <Setting
      name={
        // A click on the name flips it, as a label does; the keyboard reaches the switch itself.
        // biome-ignore lint/a11y/useKeyWithClickEvents: the switch beside it takes the keys
        // biome-ignore lint/a11y/noStaticElementInteractions: a pointer extra, as above
        <span aria-hidden="true" onClick={() => disabled !== true && onChange(!checked)}>
          {label}
        </span>
      }
      note={hint}
    >
      <Switch checked={checked} disabled={disabled === true} label={label} onChange={onChange} />
    </Setting>
  );
}
