/**
 * A panel: glass over the model, a head with its title on the icon column, a body, an optional foot.
 * Side panels, inspectors and plugin panels are all this part.
 */

import type { HTMLAttributes, ReactNode } from 'react';

export interface PanelProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** The panel's name for assistive technology and for tests. */
  label: string;
  title?: ReactNode;
  /** Buttons at the end of the head; the last one's icon lands on the trailing edge. */
  actions?: ReactNode;
  foot?: ReactNode;
  children?: ReactNode;
}

export function Panel({ label, title, actions, foot, children, className, ...rest }: PanelProps) {
  return (
    <section aria-label={label} className={cx('bz-panel', className)} {...rest}>
      {(title !== undefined || actions !== undefined) && (
        <header className="bz-panel__head">
          <h2 className="bz-panel__title">{title}</h2>
          {actions}
        </header>
      )}
      {children}
      {foot !== undefined && <p className="bz-panel__foot">{foot}</p>}
    </section>
  );
}

/** An icon on the 16-unit grid, sized by the grid token. */
export function Icon({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx('bz-icon', className)}>{children}</span>;
}

/** Joins class names, skipping empty ones. */
export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}
