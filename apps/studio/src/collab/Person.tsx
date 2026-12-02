/**
 * A person, wherever one is shown (the Live pill, the lines map, Share's list): a round badge with
 * their initials. Accounts carry no photo, so the initials are the picture. One part, so a person
 * looks the same in every place; you get a ring, someone only looking stands a little back.
 */
export function Person({
  name,
  self = false,
  mode,
  tip,
}: {
  name: string;
  self?: boolean;
  mode?: string;
  tip?: string;
}) {
  return (
    <b
      aria-hidden={tip === undefined ? true : undefined}
      className="collab-person"
      data-mode={mode}
      data-self={self ? '' : undefined}
      data-tip={tip}
    >
      {initials(name)}
    </b>
  );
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
