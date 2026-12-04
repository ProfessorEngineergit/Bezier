/**
 * The lines of a live project, drawn like a transit map: time runs to the right, Main is the line
 * straight through, and each branch bends off where it was started, onto a row of its own, and
 * bends back into Main where it was merged. The right edge is now: who is on each line sits there,
 * and the line you are on has a ring. A row is a line; clicking it goes there, so Main is always
 * the way back. While Merge is pointed at, the bend it would add is drawn before it happens.
 *
 * The picture is measured from the rows themselves (a lane span in each), so it stays on them at
 * every density and interface scale.
 */

import { List, Row } from '@bezier/ui/system';
import { useLayoutEffect, useRef, useState } from 'react';
import { across, type BranchMap as LinesMap, type MapLine } from './branch-map.js';
import { Person } from './Person.js';

export interface BranchMapProps {
  map: LinesMap;
  /** The line that is open here. */
  current: string;
  /** Whether this person may only look, on every line of the vault. */
  readOnly: boolean;
  /** The line whose merge into Main is being considered, drawn as it would be. */
  preview?: string | null;
  onOpen: (line: string) => void;
  /** Your name, for your badge. */
  me: string;
}

interface Lane {
  x0: number;
  x1: number;
  y: number;
}

/** How far a bend runs across, at most. */
const BEND = 22;
/** The ring around the end of the line you are on. */
const RING = 7;

export function BranchMap({ map, current, readOnly, preview = null, onOpen, me }: BranchMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const [lanes, setLanes] = useState<readonly Lane[]>([]);
  const [hover, setHover] = useState<string | null>(null);

  // The lanes are read back from the rows, so the picture follows their real positions. Read
  // again when the lines change, since rows come and go with them.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `map` is the trigger to measure again
  useLayoutEffect(() => {
    const el = box.current;
    if (el === null) return;
    const read = () => {
      const origin = el.getBoundingClientRect();
      setLanes(
        [...el.querySelectorAll<HTMLElement>('.branch-map__lane')].map((lane) => {
          const r = lane.getBoundingClientRect();
          return {
            x0: r.left - origin.left,
            // Short of the lane's end by the ring around the line you are on and a gap, so the ring
            // never touches the badges after it.
            x1: r.right - origin.left - RING - 6,
            y: r.top - origin.top + r.height / 2,
          };
        }),
      );
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, [map]);

  const main = lanes[0];
  const lit = (line: MapLine) => hover === null || hover === line.id;
  const at = (lane: Lane, moment: string | null) =>
    lane.x0 + across(map.moments, moment) * (lane.x1 - lane.x0);

  return (
    <div className="branch-map" data-readonly={readOnly ? '' : undefined} ref={box}>
      <List label="Lines of this project" onPointerLeave={() => setHover(null)}>
        {map.lines.map((line) => {
          const here = line.id === current;
          return (
            <Row
              data-line={line.id}
              data-main={line.main ? '' : undefined}
              key={line.id}
              name={
                <>
                  <span className="branch-map__name">{line.name}</span>
                  <span aria-hidden="true" className="branch-map__lane" />
                </>
              }
              onClick={() => {
                if (!here) onOpen(line.id);
              }}
              onPointerEnter={() => setHover(line.id)}
              selected={here}
              trail={<People here={here} line={line} me={me} readOnly={readOnly} />}
              data-tip={story(line, here)}
            />
          );
        })}
      </List>
      {main !== undefined && (
        <svg aria-hidden="true" className="branch-map__picture">
          {map.lines.map((line, index) => {
            const lane = lanes[index];
            if (lane === undefined) return null;
            const here = line.id === current;
            const state = here ? 'here' : lit(line) ? 'lit' : 'quiet';
            if (line.main) {
              return (
                <g data-state={state} key={line.id}>
                  <path className="branch-map__track" d={`M${main.x0},${main.y}H${main.x1}`} />
                  <End here={here} lane={lane} />
                </g>
              );
            }
            const from = line.started === null ? lane.x0 : at(lane, line.started.at);
            const bend = Math.min(BEND, (lane.x1 - from) / 3);
            const off =
              line.started === null
                ? `M${lane.x0},${lane.y}`
                : `M${from},${main.y}C${from + bend / 2},${main.y} ${from + bend / 2},${lane.y} ${from + bend},${lane.y}`;
            return (
              <g data-state={state} key={line.id}>
                <path className="branch-map__track" d={`${off}H${lane.x1}`} />
                {line.started !== null && (
                  <circle className="branch-map__stop" cx={from} cy={main.y} r={3} />
                )}
                {line.merges.map((merge) => {
                  const x = at(lane, merge.at);
                  const back = Math.min(BEND, x - from);
                  return (
                    <g key={merge.at}>
                      <path
                        className="branch-map__track"
                        d={`M${x - back},${lane.y}C${x - back / 2},${lane.y} ${x - back / 2},${main.y} ${x},${main.y}`}
                      />
                      <circle className="branch-map__merge" cx={x} cy={main.y} r={4} />
                    </g>
                  );
                })}
                {preview === line.id && (
                  <path
                    className="branch-map__preview"
                    d={`M${lane.x1 - BEND * 1.5},${lane.y}C${lane.x1 - BEND * 0.75},${lane.y} ${lane.x1 - BEND * 0.75},${main.y} ${lane.x1},${main.y}`}
                  />
                )}
                <End here={here} lane={lane} />
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

/** The end of a line, now. The line you are on has a ring around it. */
function End({ lane, here }: { lane: Lane; here: boolean }) {
  return (
    <>
      {here && <circle className="branch-map__ring" cx={lane.x1} cy={lane.y} r={RING} />}
      <circle className="branch-map__end" cx={lane.x1} cy={lane.y} r={here ? 4 : 3} />
    </>
  );
}

/** Who is on the line now: you, then the others, each with their badge. */
function People({
  line,
  here,
  readOnly,
  me,
}: {
  line: MapLine;
  here: boolean;
  readOnly: boolean;
  me: string;
}) {
  const shown = line.people.slice(0, 3);
  const more = line.people.length - shown.length;
  return (
    <span className="branch-map__people">
      {here && (
        <span className="branch-map__you">
          <Person mode={readOnly ? 'viewing' : 'editing'} name={me} self />
          <span className="branch-map__you-word">{readOnly ? 'You, looking' : 'You'}</span>
        </span>
      )}
      {shown.map((person) => (
        <Person
          key={person.device}
          mode={person.mode}
          name={person.name}
          tip={`${person.name} is ${person.mode} ${line.main ? 'Main' : line.name}`}
        />
      ))}
      {more > 0 && <span className="branch-map__more">+{more}</span>}
    </span>
  );
}

/** A line's story, for its tooltip: when it started, when it was merged, and what a click does. */
export function story(line: MapLine, here: boolean): string {
  const parts = [
    line.main
      ? 'Main: the shared model'
      : line.started === null
        ? line.name
        : `${line.name}: started by ${line.started.by}, ${ago(line.started.at)}`,
    ...line.merges.map((merge) => `merged into Main by ${merge.by}, ${ago(merge.at)}`),
  ];
  return `${parts.join('; ')}. ${here ? 'You are here.' : 'Click to go there.'}`;
}

function ago(at: string): string {
  const seconds = Math.max(0, (Date.now() - Date.parse(at)) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  if (seconds < 86_400) return `${Math.round(seconds / 3600)} h ago`;
  return new Date(at).toLocaleDateString();
}
