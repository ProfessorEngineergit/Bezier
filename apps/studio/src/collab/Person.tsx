/**
 * A person, wherever one is shown (the Live pill, the lines map, Share's list): a round badge with
 * their initials. Accounts carry no photo, so the initials are the picture. One part, so a person
 * looks the same in every place; you get a ring, someone only looking stands a little back. Each
 * name keeps one colour from a small row (`--person-*`), so two people tell apart at a glance.
 */
export function Person({
  name,
  self = false,
  mode,
  tip,
  away = false,
}: {
  name: string;
  self?: boolean;
  mode?: string;
  tip?: string;
  /** Let into a shared project but not in it now: grey, without their colour. */
  away?: boolean;
}) {
  return (
    <b
      aria-hidden={tip === undefined ? true : undefined}
      className="collab-person"
      data-away={away ? '' : undefined}
      data-hue={hueOf(name)}
      data-mode={mode}
      data-self={self ? '' : undefined}
      data-tip={tip}
    >
      {initials(name)}
    </b>
  );
}

/** How many colours `--person-*` has. */
const HUES = 6;

/** The same name gets the same colour in every place and on every device. */
export function hueOf(name: string): number {
  let hash = 0;
  for (const char of name.trim().toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % HUES;
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}
