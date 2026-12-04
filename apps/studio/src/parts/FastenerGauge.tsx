/**
 * The picked fastener drawn from its standard's own numbers, side on: head, shank, tip chamfer and
 * the thread at its real pitch. A screw's length is set by pulling its tip; it settles on the
 * lengths its standard has, marked on a rule underneath. Beside it, what will be added.
 */

import { fastenerSizes, metricSize, screwSection, sunkSizes, threadLength } from '@bezier/core';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import type { StandardPart } from './catalog.js';

interface FastenerGaugeProps {
  part: StandardPart;
  size: string;
  /** The commercial lengths of this size; empty for a nut or a washer. */
  lengths: readonly number[];
  length: number;
  onLength: (length: number) => void;
}

const WIDTH = 520;
const HEIGHT = 96;
const LEFT = 18;
const RIGHT = 22;
/** The axis, and the most the part may take of the height above the rule. */
const AXIS = 38;
const TALL = 60;
const RULE = 82;

type Point = { a: number; r: number };

/** Along the axis (`a`, mm from the seat of the head towards the tip) and out from it (`r`). */
function outline(part: StandardPart, size: string, length: number): Point[] {
  const sizes = fastenerSizes(size);
  const metric = metricSize(size);
  if (sizes === undefined || metric === undefined) return [];
  if (part.kind === 'hex-nut') {
    const corner = sizes.flats / Math.sqrt(3);
    return box(-sizes.nut, 0, corner);
  }
  if (part.kind === 'washer') return box(-sizes.washer[2], 0, sizes.washer[1] / 2);
  return screwSection(part.kind, size, length).map((p) => ({ a: -p.y, r: p.x }));
}

/** Lines a drawing adds inside the outline: a hex head's edges, a socket's hidden walls. */
function details(
  part: StandardPart,
  size: string,
): { hex: Point[] | null; lines: Point[][]; hidden: Point[][] } {
  const sizes = fastenerSizes(size);
  const metric = metricSize(size);
  const none = { hex: null, lines: [], hidden: [] };
  if (sizes === undefined || metric === undefined) return none;
  const corner = sizes.flats / Math.sqrt(3);
  // Side on, a hexagon shows three faces: edges at half the corner radius.
  const faces = (from: number, to: number) => [
    [
      { a: from, r: corner / 2 },
      { a: to, r: corner / 2 },
    ],
    [
      { a: from, r: -corner / 2 },
      { a: to, r: -corner / 2 },
    ],
  ];
  if (part.kind === 'hex-bolt') {
    const thick = sizes.face[1];
    return {
      hex: box(-sizes.boltHead, -thick, corner),
      lines: faces(-sizes.boltHead, -thick),
      hidden: [],
    };
  }
  if (part.kind === 'hex-nut') return { hex: null, lines: faces(-sizes.nut, 0), hidden: [] };
  // A hex socket, seen through the head: its walls across the corners, to its depth.
  const socket = (top: number, key: number, depth: number) => {
    const half = key / Math.sqrt(3);
    return [
      [
        { a: top, r: half },
        { a: top + depth, r: half },
      ],
      [
        { a: top, r: -half },
        { a: top + depth, r: -half },
      ],
      [
        { a: top + depth, r: half },
        { a: top + depth, r: -half },
      ],
    ];
  };
  if (part.kind === 'socket-head')
    return { hex: null, lines: [], hidden: socket(-metric.capHeight, sizes.key, sizes.keyDepth) };
  const sunk = sunkSizes(size);
  if (part.kind === 'countersunk' && sunk !== undefined)
    return { hex: null, lines: [], hidden: socket(0, sunk.key, sunk.keyDepth) };
  return none;
}

const box = (from: number, to: number, r: number): Point[] => [
  { a: to, r: 0 },
  { a: to, r },
  { a: from, r },
  { a: from, r: 0 },
];

/** How far the head reaches behind the seat, so the drawing leaves it room. */
function headDepth(part: StandardPart, size: string): number {
  const sizes = fastenerSizes(size);
  const metric = metricSize(size);
  if (sizes === undefined || metric === undefined) return 0;
  if (part.kind === 'socket-head') return metric.capHeight;
  if (part.kind === 'hex-bolt') return sizes.boltHead;
  if (part.kind === 'hex-nut') return sizes.nut;
  if (part.kind === 'washer') return sizes.washer[2];
  return 0;
}

/** The widest the part gets, as a radius. */
function headRadius(part: StandardPart, size: string): number {
  const sizes = fastenerSizes(size);
  const metric = metricSize(size);
  if (sizes === undefined || metric === undefined) return 1;
  if (part.kind === 'socket-head') return metric.capHead / 2;
  if (part.kind === 'countersunk') return metric.sunkHead / 2;
  if (part.kind === 'washer') return sizes.washer[1] / 2;
  return sizes.flats / Math.sqrt(3);
}

/** Eases the drawn length towards where it settles; at once with reduced motion. */
function useSettle(target: number, host: React.RefObject<Element | null>): number {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  from.current = shown;
  useEffect(() => {
    const element = host.current;
    const ms = element
      ? Number.parseFloat(getComputedStyle(element).getPropertyValue('--fast'))
      : 0;
    const start = from.current;
    if (!(ms > 0) || start === target) {
      setShown(target);
      return;
    }
    const began = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - began) / ms);
      // The interface's ease: quick out, slow in, no overshoot.
      const k = 1 - (1 - t) ** 3;
      setShown(start + (target - start) * k);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, host]);
  return shown;
}

export function FastenerGauge({ part, size, lengths, length, onLength }: FastenerGaugeProps) {
  const host = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [pulling, setPulling] = useState<number | null>(null);
  const metric = metricSize(size);
  const long = part.long && lengths.length > 0;
  const longest = long ? (lengths[lengths.length - 1] ?? length) : 0;
  const head = headDepth(part, size);
  const radius = headRadius(part, size);
  // One scale per size: its longest screw spans the drawing, and its head fits the height.
  const span = WIDTH - LEFT - RIGHT;
  const scale = Math.min(span / (longest + head || 1), TALL / (radius * 2));
  const seat = long ? LEFT + head * scale : (WIDTH - head * scale) / 2 + head * scale;
  const x = (a: number) => seat + a * scale;

  const nearest = (raw: number) =>
    lengths.reduce((best, next) => (Math.abs(next - raw) < Math.abs(best - raw) ? next : best));
  const settled = pulling === null ? length : nearest(pulling);
  const shown = useSettle(long ? settled : 0, host);

  const lengthAt = (event: PointerEvent) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box) return length;
    const at = ((event.clientX - box.left) / box.width) * WIDTH;
    return Math.max(lengths[0] ?? 0, Math.min(longest, (at - seat) / scale));
  };

  // Mirrored about the axis: the upper half, then the lower half back.
  const mirrored = (points: readonly Point[]) => [
    ...points.map((p) => `${x(p.a)},${AXIS - p.r * scale}`),
    ...points
      .slice()
      .reverse()
      .map((p) => `${x(p.a)},${AXIS + p.r * scale}`),
  ];
  const d = mirrored(outline(part, size, shown));
  const extra = details(part, size);
  const segment = ([from, to]: Point[]) => ({
    x1: x(from?.a ?? 0),
    x2: x(to?.a ?? 0),
    y1: AXIS - (from?.r ?? 0) * scale,
    y2: AXIS - (to?.r ?? 0) * scale,
  });
  const shank = (metric?.nominal ?? 0) / 2;
  const pitch = metric?.pitch ?? 1;
  // Where the plain shank begins: under a countersunk head, where its cone meets the shank.
  const under = part.kind === 'countersunk' ? (metric?.sunkHead ?? 0) / 2 - shank : 0;
  const thread = long ? Math.min(shown - under, threadLength(part.kind, size, settled)) : 0;
  // The thread as a drawing shows it: a line at the root, and a slanted crest every pitch.
  const crests: number[] = [];
  for (let a = shown - pitch; a > shown - thread; a -= pitch) crests.push(a);

  const step = (by: number) => {
    const index = lengths.indexOf(length);
    const next = lengths[Math.max(0, Math.min(lengths.length - 1, index + by))];
    if (next !== undefined) onLength(next);
  };
  const onKey = (event: KeyboardEvent) => {
    const moves: Record<string, () => void> = {
      ArrowRight: () => step(1),
      ArrowUp: () => step(1),
      ArrowLeft: () => step(-1),
      ArrowDown: () => step(-1),
      PageUp: () => step(3),
      PageDown: () => step(-3),
      Home: () => onLength(lengths[0] ?? length),
      End: () => onLength(longest),
    };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    move();
  };

  // Every length gets a tick; numbers only where they do not crowd each other.
  const roomy = (a: number, b: number) => Math.abs(a - b) * scale >= 22;
  const labelled: number[] = [];
  for (const option of lengths) {
    const last = labelled[labelled.length - 1];
    if (last === undefined || roomy(option, last)) labelled.push(option);
  }

  const settle = () => {
    if (pulling !== null) onLength(nearest(pulling));
    setPulling(null);
  };

  const drawing = (
    <svg
      aria-hidden="true"
      preserveAspectRatio="xMinYMid meet"
      ref={svg}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
    >
      <line className="parts-gauge__axis" x1={x(-head) - 6} x2={x(shown) + 6} y1={AXIS} y2={AXIS} />
      {extra.hex !== null && (
        <polygon className="parts-gauge__part" points={mirrored(extra.hex).join(' ')} />
      )}
      <polygon className="parts-gauge__part" points={d.join(' ')} />
      {extra.lines.map((line) => (
        <line className="parts-gauge__edge" key={`${line[0]?.a}${line[0]?.r}`} {...segment(line)} />
      ))}
      {extra.hidden.map((line) => (
        <line
          className="parts-gauge__hidden"
          key={`${line[0]?.a}${line[0]?.r}${line[1]?.r}`}
          {...segment(line)}
        />
      ))}
      {thread > 0 && (
        <g className="parts-gauge__thread">
          {[-1, 1].map((side) => (
            <line
              key={side}
              x1={x(shown - thread)}
              x2={x(shown - Math.min(pitch, shank * 0.5))}
              y1={AXIS + side * shank * 0.82 * scale}
              y2={AXIS + side * shank * 0.82 * scale}
            />
          ))}
          {crests.map((a) => (
            <line
              key={a}
              x1={x(a)}
              x2={x(a + pitch / 2)}
              y1={AXIS - shank * scale}
              y2={AXIS + shank * scale}
            />
          ))}
        </g>
      )}
      {long && (
        <>
          <g className="parts-gauge__rule">
            <line x1={x(lengths[0] ?? 0)} x2={x(longest)} y1={RULE - 8} y2={RULE - 8} />
            {lengths.map((option) => (
              <line
                data-at={option === settled ? '' : undefined}
                key={option}
                x1={x(option)}
                x2={x(option)}
                y1={RULE - 12}
                y2={RULE - (option === settled ? 2 : 6)}
              />
            ))}
            {labelled.map((option) => (
              <text key={option} textAnchor="middle" x={x(option)} y={RULE + 10}>
                {option}
              </text>
            ))}
          </g>
          {/* What to pull: a bar at the tip, taller than the shank. */}
          <rect
            className="parts-gauge__grip"
            height={Math.max(shank * 2 * scale + 14, 22)}
            rx="2"
            width="4"
            x={x(shown) + 3}
            y={AXIS - Math.max(shank * scale + 7, 11)}
          />
        </>
      )}
    </svg>
  );

  return (
    <div className="parts-gauge" ref={host}>
      {long ? (
        <div
          aria-label="Length"
          aria-valuemax={longest}
          aria-valuemin={lengths[0] ?? 0}
          aria-valuenow={settled}
          aria-valuetext={`${settled} mm`}
          className="parts-gauge__drawing"
          data-long=""
          data-pulling={pulling === null ? undefined : ''}
          onKeyDown={onKey}
          onLostPointerCapture={settle}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            // On the element, not the drawing: WebKit drops moves captured by an SVG element.
            event.currentTarget.setPointerCapture(event.pointerId);
            setPulling(lengthAt(event));
          }}
          onPointerMove={(event) => {
            if (pulling !== null) setPulling(lengthAt(event));
          }}
          onPointerUp={settle}
          role="slider"
          tabIndex={0}
        >
          {drawing}
        </div>
      ) : (
        <div aria-label={`${size} ${part.name}`} className="parts-gauge__drawing" role="img">
          {drawing}
        </div>
      )}
      <div className="parts-gauge__readout" aria-live="polite">
        <strong>
          {size}
          {long && (
            <>
              <span> × </span>
              {settled}
            </>
          )}
        </strong>
        <span>{part.standard}</span>
      </div>
    </div>
  );
}
