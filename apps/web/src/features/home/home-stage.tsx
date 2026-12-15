"use client";

import { BotAvatar } from "@componentes-ia/bot-avatar";
import { useReducedMotion } from "@componentes-ia/core";
import Link from "next/link";
import {
  type CSSProperties,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { BotField } from "./bot-field";
import { CAST, type CastMember, FIRST_ON_STAGE } from "./cast";

const INSTALL = "npm i @componentes-ia/bot-avatar";
const ROTATE_MS = 2600;
const HOLD_AFTER_PICK_MS = 6000;

/**
 * Parte un texto en palabras que entran una tras otra.
 *
 * @param text - Lo que se va a mostrar.
 * @param from - Desde qué número de palabra cuenta el retraso.
 * @returns Las palabras envueltas.
 */
const rise = (text: string, from: number) =>
  text.split(" ").map((word, index) => (
    <span
      className="hs-rise"
      // biome-ignore lint/suspicious/noArrayIndexKey: el texto es fijo; la posición es la identidad.
      key={`${word}-${from + index}`}
      style={{ "--i": from + index } as CSSProperties}
    >
      {word}{" "}
    </span>
  ));

/**
 * El monito del título. Mismo componente todo el tiempo: al cambiar de
 * personaje, el cuerpo se transforma en vez de saltar de uno a otro.
 *
 * @param props - Quién está en escena.
 * @returns El avatar dentro del renglón.
 */
const TitleBot = ({ member }: { member: CastMember }) => {
  return (
    <span aria-hidden="true" className="hs-slot hs-rise" style={{ "--i": 6 } as CSSProperties}>
      <BotAvatar
        accessory={member.accessory}
        color={member.color}
        face={member.face}
        finish={member.finish}
        label={member.name}
        seed={member.seed}
        shadow={false}
        shape={member.shape}
        state={member.state === "sleeping" ? "idle" : member.state}
        style={{ "--bot-size": "1.45em" } as CSSProperties}
      />
    </span>
  );
};

/**
 * Comando de instalación con botón de copiar.
 *
 * @returns La cápsula oscura.
 */
const InstallCommand = () => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="hs-install">
      <code>
        <span className="hs-install__verb">npm i</span> @componentes-ia/bot-avatar
      </code>
      <button
        aria-label={copied ? "Comando copiado" : "Copiar comando"}
        className="hs-install__copy"
        onClick={handleCopy}
        type="button"
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </button>
    </div>
  );
};

/**
 * Un monito que camina de un lado a otro sobre los botones.
 *
 * @returns El caminante, o nada si el sistema pide menos movimiento.
 */
const Walker = () => {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = ref.current;
    const track = node?.parentElement;
    if (!node || !track) return undefined;
    const measure = () => {
      node.style.setProperty("--walk", `${track.clientWidth - node.clientWidth - 16}px`);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    measure();
    return () => observer.disconnect();
  }, []);

  return (
    <span className="hs-walker" ref={ref}>
      <BotAvatar
        accessory="antenna"
        face="visor"
        finish="glossy"
        label="Tito"
        seed="tito"
        shadow={false}
        shape="droid"
        size={36}
        state="working"
      />
    </span>
  );
};

/**
 * El inicio, dedicado a BotAvatar: título con un monito que se transforma,
 * instalación y una pila de monitos que se puede arrastrar y lanzar.
 *
 * @returns La sección de pantalla completa.
 */
export const HomeStage = () => {
  const reduced = useReducedMotion();
  const stageRef = useRef<HTMLElement>(null);
  const [star, setStar] = useState<CastMember>(FIRST_ON_STAGE);
  const pickedAtRef = useRef(0);
  const turnRef = useRef(0);

  useEffect(() => {
    if (reduced) return undefined;
    const id = window.setInterval(() => {
      if (Date.now() - pickedAtRef.current < HOLD_AFTER_PICK_MS) return;
      turnRef.current = (turnRef.current + 1) % CAST.length;
      const next = CAST[turnRef.current];
      if (next) setStar(next);
    }, ROTATE_MS);
    return () => window.clearInterval(id);
  }, [reduced]);

  const handlePick = useCallback((member: CastMember) => {
    pickedAtRef.current = Date.now();
    setStar(member);
  }, []);

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    stage.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
    stage.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
  };

  return (
    <section
      aria-labelledby="hs-title"
      className="hs-stage"
      onPointerMove={handlePointerMove}
      ref={stageRef}
    >
      <div aria-hidden="true" className="hs-dots" />
      <div aria-hidden="true" className="hs-dots hs-dots--lit" />

      <div className="hs-center">
        <h1 className="hs-title" id="hs-title">
          <span className="hs-line">{rise("Ponle cara a tu agente.", 1)}</span>
          <span className="hs-line">
            {rise("Hay un", 5)}
            <TitleBot member={star} />
            <span className="sr-only">bot </span>
            {rise("para cada id.", 7)}
          </span>
        </h1>

        <p className="hs-lede hs-rise" style={{ "--i": 10 } as CSSProperties}>
          Mascotas animadas en SVG que piensan, hablan y te siguen con la mirada. Pásale cualquier
          nombre y nace uno nuevo.
        </p>

        <div className="hs-actions hs-rise" style={{ "--i": 12 } as CSSProperties}>
          {reduced ? null : <Walker />}
          <span aria-hidden="true" className="hs-glow hs-glow--warm" />
          <span aria-hidden="true" className="hs-glow hs-glow--cool" />
          <Link className="hs-cta" href="/components/bot-avatar">
            <GridIcon />
            Ver BotAvatar
          </Link>
          <InstallCommand />
        </div>
      </div>

      <BotField onPick={handlePick} />
    </section>
  );
};

const GridIcon = () => (
  <svg aria-hidden="true" className="size-3.5" viewBox="0 0 16 16">
    <rect
      fill="none"
      height="5"
      rx="1.2"
      stroke="currentColor"
      strokeWidth="1.4"
      width="5"
      x="2"
      y="2"
    />
    <rect
      fill="none"
      height="5"
      rx="1.2"
      stroke="currentColor"
      strokeWidth="1.4"
      width="5"
      x="9"
      y="2"
    />
    <rect
      fill="none"
      height="5"
      rx="1.2"
      stroke="currentColor"
      strokeWidth="1.4"
      width="5"
      x="2"
      y="9"
    />
    <rect
      fill="none"
      height="5"
      rx="1.2"
      stroke="currentColor"
      strokeWidth="1.4"
      width="5"
      x="9"
      y="9"
    />
  </svg>
);

const CopyIcon = () => (
  <svg aria-hidden="true" className="size-3.5" viewBox="0 0 16 16">
    <rect
      fill="none"
      height="9"
      rx="1.8"
      stroke="currentColor"
      strokeWidth="1.4"
      width="9"
      x="5"
      y="5"
    />
    <path
      d="M11 3.2A1.6 1.6 0 0 0 9.6 2H3.6A1.6 1.6 0 0 0 2 3.6v6A1.6 1.6 0 0 0 3.2 11"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
    />
  </svg>
);

const CheckIcon = () => (
  <svg aria-hidden="true" className="size-3.5" viewBox="0 0 16 16">
    <path
      d="m3.2 8.4 3 3 6.6-7"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.6"
    />
  </svg>
);
