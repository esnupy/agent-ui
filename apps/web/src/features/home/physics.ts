/** Un cuerpo redondo de la pila. Unidades en pixeles y segundos. */
export type Body = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** Inclinación visual en radianes. Vuelve sola a cero, como un tentetieso. */
  angle: number;
  spin: number;
  /** Lo sostiene el puntero: no cae, pero empuja a los demás. */
  held: boolean;
};

export type Bounds = {
  width: number;
  height: number;
};

export const STEP = 1 / 120;

const GRAVITY = 2600;
const ITERATIONS = 10;
const RESTITUTION = 0.22;
const FRICTION = 0.35;
const WALL_BOUNCE = 0.35;
const FLOOR_BOUNCE = 0.28;
const FLOOR_GRIP = 0.965;
const AIR = 0.35;
const RIGHTING = 38;
const SPIN_DAMP = 7;
const MAX_TILT = 0.55;
const SLOP = 0.25;
/** Debajo de esta velocidad de choque no hay rebote: así una pila se queda quieta. */
const RESTING = 140;

const inverseMass = (body: Body): number => (body.held ? 0 : 1 / (body.r * body.r));

const resolvePair = (a: Body, b: Body, firstPass: boolean) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const reach = a.r + b.r;
  const distSq = dx * dx + dy * dy;
  if (distSq >= reach * reach) return;

  const ia = inverseMass(a);
  const ib = inverseMass(b);
  const total = ia + ib;
  if (total === 0) return;

  const dist = Math.sqrt(distSq) || 0.0001;
  const nx = distSq === 0 ? 0 : dx / dist;
  const ny = distSq === 0 ? 1 : dy / dist;
  const push = Math.max(0, reach - dist - SLOP) * 0.9;

  a.x -= nx * push * (ia / total);
  a.y -= ny * push * (ia / total);
  b.x += nx * push * (ib / total);
  b.y += ny * push * (ib / total);

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const normal = rvx * nx + rvy * ny;
  if (normal >= 0) return;

  const bounce = firstPass && normal < -RESTING ? RESTITUTION : 0;
  const j = (-(1 + bounce) * normal) / total;
  a.vx -= j * nx * ia;
  a.vy -= j * ny * ia;
  b.vx += j * nx * ib;
  b.vy += j * ny * ib;

  const tx = -ny;
  const ty = nx;
  const tangent = rvx * tx + rvy * ty;
  const limit = FRICTION * j;
  const jt = Math.max(-limit, Math.min(limit, -tangent / total));
  a.vx -= jt * tx * ia;
  a.vy -= jt * ty * ia;
  b.vx += jt * tx * ib;
  b.vy += jt * ty * ib;

  if (!firstPass) return;

  // Un golpe de lado los hace tambalear un poco.
  const kick = Math.min(1, Math.abs(normal) / 900);
  if (!a.held) a.spin -= (tangent / a.r) * kick * 0.5;
  if (!b.held) b.spin += (tangent / b.r) * kick * 0.5;
};

const keepInside = (body: Body, bounds: Bounds) => {
  if (body.x < body.r) {
    body.x = body.r;
    if (body.vx < 0) body.vx = -body.vx * WALL_BOUNCE;
  } else if (body.x > bounds.width - body.r) {
    body.x = bounds.width - body.r;
    if (body.vx > 0) body.vx = -body.vx * WALL_BOUNCE;
  }

  if (body.y > bounds.height - body.r) {
    body.y = bounds.height - body.r;
    if (body.vy > 0) body.vy = body.vy < 60 ? 0 : -body.vy * FLOOR_BOUNCE;
    body.vx *= FLOOR_GRIP;
  }
};

/**
 * Avanza el mundo un paso fijo: gravedad, choques entre cuerpos y paredes.
 *
 * No hay techo, así que los cuerpos pueden entrar cayendo desde arriba.
 *
 * @param bodies - Cuerpos, se modifican en el lugar.
 * @param bounds - Ancho y alto de la caja; el piso está en `height`.
 * @param dt - Segundos del paso. Usa `STEP`.
 * @returns Lo más que se movió un cuerpo libre en este paso, en pixeles o radianes.
 */
export const stepWorld = (bodies: Body[], bounds: Bounds, dt: number = STEP): number => {
  const air = 1 - AIR * dt;
  const before = bodies.map((body) => [body.x, body.y, body.angle] as const);

  for (const body of bodies) {
    if (body.held) continue;
    body.vy += GRAVITY * dt;
    body.vx *= air;
    body.vy *= air;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.spin += (-body.angle * RIGHTING - body.spin * SPIN_DAMP) * dt;
    body.angle = Math.max(-MAX_TILT, Math.min(MAX_TILT, body.angle + body.spin * dt));
    if (Math.abs(body.angle) < 0.02 && Math.abs(body.spin) < 0.3) {
      body.angle = 0;
      body.spin = 0;
    }
  }

  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
    for (let i = 0; i < bodies.length; i += 1) {
      const a = bodies[i];
      if (!a) continue;
      for (let k = i + 1; k < bodies.length; k += 1) {
        const b = bodies[k];
        if (b) resolvePair(a, b, iteration === 0);
      }
    }
    for (const body of bodies) {
      if (!body.held) keepInside(body, bounds);
    }
  }

  let moved = 0;
  bodies.forEach((body, index) => {
    const start = before[index];
    if (body.held || !start) return;
    moved = Math.max(
      moved,
      Math.abs(body.x - start[0]),
      Math.abs(body.y - start[1]),
      Math.abs(body.angle - start[2]) * body.r,
      // Mientras siga inclinado, todavía se está enderezando.
      body.angle === 0 ? 0 : STILL,
    );
  });
  return moved;
};

/** Por debajo de esto, en pixeles por paso, el movimiento ya no se nota. */
export const STILL = 0.04;

/**
 * Corre la simulación sin dibujar hasta que todo quede quieto.
 *
 * Sirve para mostrar la pila ya armada cuando el sistema pide menos movimiento.
 *
 * @param bodies - Cuerpos, se modifican en el lugar.
 * @param bounds - Caja del mundo.
 * @param maxSteps - Tope de pasos por si algo nunca se asienta.
 * @returns Los pasos que tomó.
 */
export const settle = (bodies: Body[], bounds: Bounds, maxSteps = 4000): number => {
  let calm = 0;
  for (let step = 1; step <= maxSteps; step += 1) {
    calm = stepWorld(bodies, bounds) < STILL ? calm + 1 : 0;
    if (calm > 30) return step;
  }
  return maxSteps;
};
