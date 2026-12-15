import { describe, expect, it } from "vitest";
import { type Body, STILL, settle, stepWorld } from "./physics";

const makeBody = (x: number, y: number, r = 20): Body => ({
  x,
  y,
  vx: 0,
  vy: 0,
  r,
  angle: 0,
  spin: 0,
  held: false,
});

const bounds = { width: 400, height: 300 };

describe("physics", () => {
  it("deja caer un cuerpo hasta el piso", () => {
    const body = makeBody(200, -40);
    const steps = settle([body], bounds);

    expect(body.y).toBeCloseTo(bounds.height - body.r, 0);
    expect(steps).toBeLessThan(4000);
    expect(stepWorld([body], bounds)).toBeLessThan(STILL);
  });

  it("apila sin que los cuerpos se encimen ni se salgan", () => {
    const bodies = Array.from({ length: 24 }, (_, index) =>
      makeBody(40 + ((index * 53) % 320), -30 - index * 35, 18 + (index % 3) * 4),
    );
    const steps = settle(bodies, bounds);

    expect(steps).toBeLessThan(4000);
    for (const body of bodies) {
      expect(body.x).toBeGreaterThanOrEqual(body.r - 0.5);
      expect(body.x).toBeLessThanOrEqual(bounds.width - body.r + 0.5);
      expect(body.y).toBeLessThanOrEqual(bounds.height - body.r + 0.5);
    }

    for (let i = 0; i < bodies.length; i += 1) {
      for (let k = i + 1; k < bodies.length; k += 1) {
        const a = bodies[i] as Body;
        const b = bodies[k] as Body;
        const gap = Math.hypot(b.x - a.x, b.y - a.y) - (a.r + b.r);
        expect(gap).toBeGreaterThan(-2);
      }
    }
  });

  it("no mueve lo que sostiene el puntero, pero sí empuja a los demás", () => {
    const held = { ...makeBody(200, 150), held: true };
    const other = makeBody(205, 150);
    for (let step = 0; step < 10; step += 1) stepWorld([held, other], bounds);

    expect(held.x).toBe(200);
    expect(held.y).toBe(150);
    expect(Math.hypot(other.x - held.x, other.y - held.y)).toBeGreaterThan(held.r + other.r - 2);
  });

  it("endereza un cuerpo inclinado", () => {
    const body = { ...makeBody(200, bounds.height - 20), angle: 0.5 };
    settle([body], bounds);

    expect(Math.abs(body.angle)).toBeLessThan(0.03);
  });
});
