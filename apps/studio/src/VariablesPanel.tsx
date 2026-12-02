/**
 * The document's variables: name, expression and value. Opened with Shift+Cmd+V or from Items.
 * Values are in millimetres or degrees unless a unit is given ("2 cm", "0.5 rad"). A parameter uses
 * a variable through its expression, e.g. `wall * 2`. A floating inspection panel, like Measure.
 */

import { type DocumentMeta, type Variant, variableNameProblem } from '@bezier/core';
import { CrossIcon } from '@bezier/ui';
import { Button, IconButton, TextField } from '@bezier/ui/system';
import { useEffect, useRef, useState } from 'react';
import { InspectionPanel } from './InspectionPanel.js';
import type { Variables } from './use-variables.js';
import './variables-panel.css';

function shown(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

/** Whether the variables stand at exactly this variant's values. */
const current = (variant: Variant, list: readonly { name: string; expression: string }[]) =>
  Object.entries(variant.values).every(
    ([name, expression]) => list.find((entry) => entry.name === name)?.expression === expression,
  );

/**
 * A field that keeps its text on Return or when left, and goes back on Escape. `onCommit` returns
 * false to refuse the text, which then goes back too.
 */
function CommitField({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: string;
  onCommit: (text: string) => boolean;
}) {
  const [text, setText] = useState(value);
  const typed = useRef(value);
  useEffect(() => {
    typed.current = value;
    setText(value);
  }, [value]);
  const type = (next: string) => {
    typed.current = next;
    setText(next);
  };
  return (
    <TextField
      label={label}
      onBlur={() => {
        const next = typed.current.trim();
        if (next === value || !onCommit(next)) type(value);
      }}
      onChange={type}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') {
          type(value);
          event.currentTarget.blur();
        }
      }}
      value={text}
    />
  );
}

export function VariablesPanel({
  meta,
  variables,
  onClose,
}: {
  meta: DocumentMeta | undefined;
  variables: Variables;
  onClose: () => void;
}) {
  const list = meta?.variables ?? [];
  const variants = meta?.variants ?? [];
  const [variantName, setVariantName] = useState('');
  const [name, setName] = useState('');
  const [expression, setExpression] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const add = () => {
    const trimmed = name.trim();
    const nameProblem =
      variableNameProblem(trimmed) ??
      (list.some((entry) => entry.name === trimmed) ? `There is already a ${trimmed}.` : null);
    if (nameProblem !== null) {
      setProblem(nameProblem);
      return;
    }
    const value = variables.check(expression);
    if (!value.ok) {
      setProblem(value.message);
      return;
    }
    variables.setVariable(trimmed, expression.trim());
    setName('');
    setExpression('');
    setProblem(null);
  };

  return (
    <InspectionPanel label="Variables" onClose={onClose} title="Variables">
      <div className="variables-panel">
        {list.length === 0 && (
          <p className="variables-panel__note">
            Name a number here, then type its name into any length or angle field.
          </p>
        )}
        <ul className="variables-panel__list">
          {list.map((entry) => {
            const value = variables.values.get(entry.name);
            return (
              <li key={entry.name}>
                <CommitField
                  label={`Name of ${entry.name}`}
                  onCommit={(next) => {
                    if (variableNameProblem(next) !== null || list.some((e) => e.name === next))
                      return false;
                    variables.renameVariable(entry.name, next);
                    return true;
                  }}
                  value={entry.name}
                />
                <span aria-hidden="true">=</span>
                <CommitField
                  label={`Value of ${entry.name}`}
                  onCommit={(next) => {
                    if (next === '') return false;
                    variables.setVariable(entry.name, next);
                    return true;
                  }}
                  value={entry.expression}
                />
                <output data-error={value?.ok === false ? '' : undefined}>
                  {value === undefined ? '' : value.ok ? shown(value.value) : value.message}
                </output>
                <IconButton
                  label={`Remove ${entry.name}`}
                  onClick={() => variables.setVariable(entry.name, '')}
                >
                  <CrossIcon />
                </IconButton>
              </li>
            );
          })}
        </ul>
        <form
          className="variables-panel__add"
          onSubmit={(event) => {
            event.preventDefault();
            add();
          }}
        >
          <TextField label="New variable name" onChange={setName} placeholder="name" value={name} />
          <span aria-hidden="true">=</span>
          <TextField
            label="New variable value"
            onChange={setExpression}
            placeholder="10 mm"
            value={expression}
          />
          <Button type="submit">Add</Button>
        </form>
        {problem !== null && (
          <p className="variables-panel__note" data-error="" role="status">
            {problem}
          </p>
        )}
        {list.length > 0 && (
          <section aria-label="Variants" className="variables-panel__variants">
            <h3 className="variables-panel__heading">Variants</h3>
            {variants.length > 0 && (
              <ul>
                {variants.map((variant) => (
                  <li aria-current={current(variant, list)} key={variant.name}>
                    <Button onClick={() => variables.applyVariant(variant)}>{variant.name}</Button>
                    <IconButton
                      label={`Remove ${variant.name}`}
                      onClick={() => variables.removeVariant(variant.name)}
                    >
                      <CrossIcon />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const name = variantName.trim();
                if (name === '') return;
                variables.saveVariant(name);
                setVariantName('');
              }}
            >
              <TextField
                label="New variant name"
                onChange={setVariantName}
                placeholder="Small, medium, large"
                value={variantName}
              />
              <Button type="submit">Keep these</Button>
            </form>
          </section>
        )}
      </div>
    </InspectionPanel>
  );
}
