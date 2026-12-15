"use client";

import { BotAvatar } from "@componentes-ia/bot-avatar";
import { useReducedMotion } from "@componentes-ia/core";
import {
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { CAST, type CastMember } from "./cast";
import { type Body, type Bounds, STEP, STILL, settle, stepWorld } from "./physics";

/** Lo que ocupa el cuerpo dentro del cuadro de BotAvatar: 60 de 100, centrado en y = 56. */
const BODY_SHARE = 0.6;
const BODY_CENTER_Y = 0.56;
const MAX_THROW = 2600;
const TAP_DISTANCE = 6;
const TAP_TIME = 450;

type Piece = {
  member: CastMember;
  /** Diámetro del cuerpo en pixeles. */
  diameter: number;
};

type Drag = {
  index: number;
  offsetX: number;
  offsetY: number;
  startX: number;
  startY: number;
  startedAt: number;
  lastX: number;
  lastY: number;
  lastAt: number;
  vx: number;
  vy: number;
  moved: boolean;
};

const hash = (text: string): number => {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return (value >>> 0) / 4294967295;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Tamaños de monito por ancho de pantalla: chico, mediano o grande. */
const bracketOf = (width: number): number => (width < 640 ? 0 : width < 1024 ? 1 : 2);

const SIZES: readonly (readonly [number, number])[] = [
  [44, 62],
  [54, 78],
  [62, 94],
];

/** Cuántos caben y de qué tamaño, según la pantalla. La pila no pasa de un tercio del alto. */
const castFor = ({ width, height }: Bounds): Piece[] => {
  const [small, large] = SIZES[bracketOf(width)] ?? [54, 78];
  const rows = clamp((height * 0.3) / ((small + large) / 2), 1.4, 2.6);
  const count = clamp(Math.round((width / ((small + large) / 2)) * rows), 12, CAST.length);
  return CAST.slice(0, count).map((member) => ({
    member,
    diameter: Math.round(small + (large - small) * hash(`${member.id}:size`)),
  }));
};

/** Arriba de la caja, en fila india, para que vayan cayendo uno tras otro. */
const dropFrom = (pieces: Piece[], bounds: Bounds): Body[] =>
  pieces.map((piece, index) => {
    const r = piece.diameter / 2;
    return {
      x: r + (bounds.width - 2 * r) * hash(`${piece.member.id}:x`),
      y: -r - index * 26 - 40 * hash(`${piece.member.id}:y`),
      vx: 0,
      vy: 0,
      r,
      angle: (hash(`${piece.member.id}:tilt`) - 0.5) * 0.8,
      spin: 0,
      held: false,
    };
  });

const transformOf = (body: Body) =>
  `translate3d(${(body.x - body.r).toFixed(2)}px, ${(body.y - body.r).toFixed(2)}px, 0) rotate(${body.angle.toFixed(4)}rad)`;

type BotFieldProps = {
  /** Se llama cuando alguien toca un monito para subirlo al título. */
  onPick: (member: CastMember) => void;
};

/**
 * La pila de monitos al pie del inicio.
 *
 * Caen desde arriba, chocan y se apilan. Se pueden arrastrar y lanzar, y al
 * tocar uno brinca y pasa al título. Todos siguen al puntero con la mirada.
 * Con movimiento reducido la pila aparece ya armada y no se arrastra.
 *
 * @param props - Qué hacer cuando eligen un monito.
 * @returns La caja con la pila.
 */
export const BotField = ({ onPick }: BotFieldProps) => {
  const reduced = useReducedMotion();
  const boxRef = useRef<HTMLDivElement>(null);
  const nodesRef = useRef<(HTMLButtonElement | null)[]>([]);
  const bodiesRef = useRef<Body[]>([]);
  const boundsRef = useRef<Bounds>({ width: 0, height: 0 });
  const dragRef = useRef<Drag | null>(null);
  const wakeRef = useRef<() => void>(() => undefined);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [excited, setExcited] = useState<ReadonlySet<string>>(() => new Set());

  const build = useCallback(
    (bounds: Bounds) => {
      const next = castFor(bounds);
      const bodies = dropFrom(next, bounds);
      if (reduced) settle(bodies, bounds);
      boundsRef.current = bounds;
      bodiesRef.current = bodies;
      dragRef.current = null;
      setPieces(next);
    },
    [reduced],
  );

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (box) build({ width: box.clientWidth, height: box.clientHeight });
  }, [build]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || pieces.length === 0) return undefined;
    const bodies = bodiesRef.current;

    const paint = () => {
      bodies.forEach((body, index) => {
        const node = nodesRef.current[index];
        if (node) node.style.transform = transformOf(body);
      });
    };

    let frame = 0;
    let running = false;
    let last = 0;
    let pending = 0;
    let calm = 0;
    let lastMoved = Number.POSITIVE_INFINITY;

    const tick = (now: number) => {
      const elapsed = last ? Math.min(0.05, (now - last) / 1000) : STEP;
      last = now;
      pending += elapsed;

      let steps = 0;
      let moved = 0;
      while (pending >= STEP && steps < 8) {
        moved = Math.max(moved, stepWorld(bodies, boundsRef.current));
        pending -= STEP;
        steps += 1;
      }
      if (steps === 8) pending = 0;
      if (steps > 0) lastMoved = moved;
      paint();

      const holding = dragRef.current !== null;
      calm = !holding && lastMoved < STILL ? calm + 1 : 0;
      if (calm > 20) {
        running = false;
        return;
      }
      frame = window.requestAnimationFrame(tick);
    };

    const wake = () => {
      calm = 0;
      lastMoved = Number.POSITIVE_INFINITY;
      if (running || reduced) return;
      running = true;
      last = 0;
      frame = window.requestAnimationFrame(tick);
    };
    wakeRef.current = wake;

    const resize = new ResizeObserver(() => {
      const bounds = { width: box.clientWidth, height: box.clientHeight };
      // Si la pantalla cambió mucho, la pila de antes ya no cabe: se arma de nuevo.
      const wanted = castFor(bounds);
      const sizeChanged = bracketOf(bounds.width) !== bracketOf(boundsRef.current.width);
      if (sizeChanged || Math.abs(wanted.length - bodies.length) > bodies.length * 0.25) {
        build(bounds);
        return;
      }
      boundsRef.current = bounds;
      if (reduced) {
        settle(bodies, boundsRef.current);
        paint();
      } else {
        wake();
      }
    });
    resize.observe(box);

    paint();
    wake();

    return () => {
      window.cancelAnimationFrame(frame);
      resize.disconnect();
      running = false;
      wakeRef.current = () => undefined;
    };
  }, [pieces, reduced, build]);

  const excite = useCallback((id: string, ms: number) => {
    setExcited((current) => new Set(current).add(id));
    window.setTimeout(() => {
      setExcited((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }, ms);
  }, []);

  const pick = (index: number) => {
    const piece = pieces[index];
    const body = bodiesRef.current[index];
    if (!piece || !body) return;
    onPick(piece.member);
    excite(piece.member.id, 1600);
    if (reduced) return;
    body.vy = -(720 + 260 * Math.random());
    body.vx += (Math.random() - 0.5) * 240;
    body.spin += (Math.random() - 0.5) * 10;
    wakeRef.current();
  };

  const localPoint = (event: PointerEvent<HTMLButtonElement>) => {
    const rect = boxRef.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  };

  const handlePointerDown = (index: number) => (event: PointerEvent<HTMLButtonElement>) => {
    const body = bodiesRef.current[index];
    const piece = pieces[index];
    if (reduced || event.button !== 0 || !body || !piece) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = localPoint(event);
    const now = performance.now();
    dragRef.current = {
      index,
      offsetX: point.x - body.x,
      offsetY: point.y - body.y,
      startX: point.x,
      startY: point.y,
      startedAt: now,
      lastX: point.x,
      lastY: point.y,
      lastAt: now,
      vx: 0,
      vy: 0,
      moved: false,
    };
    body.held = true;
    body.vx = 0;
    body.vy = 0;
    event.currentTarget.dataset.held = "true";
    wakeRef.current();
  };

  const handlePointerMove = (index: number) => (event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    const body = bodiesRef.current[index];
    if (!drag || drag.index !== index || !body) return;
    const point = localPoint(event);
    const now = performance.now();
    const bounds = boundsRef.current;

    if (!drag.moved && Math.hypot(point.x - drag.startX, point.y - drag.startY) > TAP_DISTANCE) {
      drag.moved = true;
      const piece = pieces[index];
      if (piece) excite(piece.member.id, 1200);
    }

    const dt = (now - drag.lastAt) / 1000;
    if (dt > 0) {
      drag.vx = drag.vx * 0.4 + ((point.x - drag.lastX) / dt) * 0.6;
      drag.vy = drag.vy * 0.4 + ((point.y - drag.lastY) / dt) * 0.6;
    }
    drag.lastX = point.x;
    drag.lastY = point.y;
    drag.lastAt = now;

    body.x = clamp(point.x - drag.offsetX, body.r, bounds.width - body.r);
    body.y = Math.min(point.y - drag.offsetY, bounds.height - body.r);
  };

  const release = (index: number, event: PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const drag = dragRef.current;
    const body = bodiesRef.current[index];
    if (!drag || drag.index !== index || !body) return;
    dragRef.current = null;
    body.held = false;
    delete event.currentTarget.dataset.held;

    const quick = performance.now() - drag.startedAt < TAP_TIME;
    if (!cancelled && !drag.moved && quick) {
      pick(index);
      return;
    }

    // Si el puntero se detuvo antes de soltar, no hay lanzamiento.
    const idle = performance.now() - drag.lastAt > 90;
    body.vx = idle ? 0 : clamp(drag.vx, -MAX_THROW, MAX_THROW);
    body.vy = idle ? 0 : clamp(drag.vy, -MAX_THROW, MAX_THROW);
    body.spin = clamp(body.vx / 400, -6, 6);
    wakeRef.current();
  };

  const handleClick = (index: number) => (event: MouseEvent<HTMLButtonElement>) => {
    // Teclado o lector de pantalla: el puntero ya se resolvió en pointerup.
    if (event.detail === 0 || reduced) pick(index);
  };

  return (
    <div className="bf-field" ref={boxRef}>
      {pieces.map((piece, index) => {
        const body = bodiesRef.current[index];
        const box = Math.round(piece.diameter / BODY_SHARE);
        const { member } = piece;
        return (
          <button
            aria-label={`Subir a ${member.name} al título`}
            className="bf-piece"
            key={member.id}
            onClick={handleClick(index)}
            onPointerCancel={(event) => release(index, event, true)}
            onPointerDown={handlePointerDown(index)}
            onPointerMove={handlePointerMove(index)}
            onPointerUp={(event) => release(index, event, false)}
            ref={(node) => {
              nodesRef.current[index] = node;
            }}
            style={{
              width: piece.diameter,
              height: piece.diameter,
              transform: body ? transformOf(body) : undefined,
            }}
            type="button"
          >
            <BotAvatar
              accessory={member.accessory}
              className="bf-bot"
              color={member.color}
              face={member.face}
              finish={member.finish}
              label={member.name}
              seed={member.seed}
              shadow={false}
              shape={member.shape}
              size={box}
              state={excited.has(member.id) ? "success" : member.state}
              style={{
                left: piece.diameter / 2 - box / 2,
                top: piece.diameter / 2 - box * BODY_CENTER_Y,
              }}
            />
          </button>
        );
      })}
    </div>
  );
};
