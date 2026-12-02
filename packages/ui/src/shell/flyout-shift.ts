/**
 * How far a rail flyout moves up to stay inside the window: in whole rail rows, so its icons stay
 * level with the rail's and its top meets a row of the rail instead of stopping a few pixels off it
 * (`Rail.tsx`). Never past the top margin: a window too short for the list keeps its first rows in
 * reach, even if that leaves them off the rows.
 */
export function flyoutShift(
  /** How far the flyout's bottom runs past the window's bottom margin, in px. */
  overflow: number,
  /** How far its top may still move up before it reaches the top margin, in px. */
  room: number,
  /** One rail row: item height plus gap. */
  pitch: number,
): number {
  if (overflow <= 0) return 0;
  const rows = pitch > 0 ? Math.ceil(overflow / pitch) * pitch : overflow;
  return Math.max(0, Math.min(rows, room));
}
