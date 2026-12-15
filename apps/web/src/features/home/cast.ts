import {
  BOT_PRESETS,
  type BotAccessory,
  type BotFace,
  type BotFinish,
  type BotShape,
  type BotState,
} from "@componentes-ia/bot-avatar";

/** Un monito del inicio: todo lo que necesita BotAvatar para dibujarlo. */
export type CastMember = {
  id: string;
  name: string;
  seed: string;
  shape: BotShape | "auto";
  face: BotFace;
  finish: BotFinish;
  accessory: BotAccessory | "auto";
  color?: string;
  state: BotState;
};

const NAMES = [
  "Nova",
  "Pixel",
  "Lumen",
  "Coco",
  "Bit",
  "Rayo",
  "Kiwi",
  "Tofu",
  "Momo",
  "Zuri",
  "Olmo",
  "Nilo",
  "Pico",
  "Lupe",
  "Ada",
  "Byte",
  "Quark",
  "Sol",
  "Luna",
  "Frida",
  "Chuy",
  "Yuyu",
  "Milo",
  "Iris",
  "Rumi",
  "Opal",
  "Bruno",
  "Toto",
  "Neo",
  "Pepa",
  "Cumbia",
  "Mango",
  "Tamal",
  "Elote",
  "Churro",
  "Nacho",
] as const;

const FACES: readonly BotFace[] = ["eyes", "eyes", "mouth", "mouth", "visor"];
const FINISHES: readonly BotFinish[] = ["clay", "clay", "clay", "glossy", "glossy", "flat"];

/** La mayoría descansa; unos cuantos están haciendo algo, para que la pila se sienta viva. */
const MOODS: readonly BotState[] = [
  "idle",
  "idle",
  "idle",
  "idle",
  "idle",
  "idle",
  "idle",
  "speaking",
  "listening",
  "sleeping",
  "working",
  "thinking",
];

const hash = (text: string): number => {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
};

const pick = <T>(values: readonly T[], seed: string): T => {
  const value = values[hash(seed) % values.length];
  if (value === undefined) throw new Error("No hay valores para elegir.");
  return value;
};

const presets: CastMember[] = Object.entries(BOT_PRESETS).map(([name, preset]) => ({
  id: `preset-${name}`,
  name: name.charAt(0).toUpperCase() + name.slice(1),
  seed: name,
  ...preset,
  state: pick(MOODS, `${name}:mood`),
}));

const generated: CastMember[] = NAMES.map((name) => ({
  id: `seed-${name}`,
  name,
  seed: name,
  shape: "auto",
  face: pick(FACES, `${name}:face`),
  finish: pick(FINISHES, `${name}:finish`),
  accessory: "auto",
  state: pick(MOODS, `${name}:mood`),
}));

/**
 * Todo el elenco, intercalado: un personaje del catálogo cada tres generados.
 * El orden es fijo, así que el servidor y el navegador dibujan lo mismo.
 */
export const CAST: readonly CastMember[] = (() => {
  const result: CastMember[] = [];
  let preset = 0;
  generated.forEach((member, index) => {
    if (index % 3 === 0 && presets[preset]) {
      result.push(presets[preset] as CastMember);
      preset += 1;
    }
    result.push(member);
  });
  return [...result, ...presets.slice(preset)];
})();

/** El que abre el título antes de que el navegador tome el control. */
export const FIRST_ON_STAGE = CAST[0] as CastMember;
