"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { brand } from "@/config";
import { ThemeToggle } from "./theme-toggle";

type NavItem = {
  href: string;
  label: string;
  external?: boolean;
  /** Decide si la ruta actual es esta sección. */
  match?: (pathname: string) => boolean;
};

const ITEMS: readonly NavItem[] = [
  {
    href: "/components",
    label: "Componentes",
    match: (pathname) =>
      pathname.startsWith("/components") && !pathname.startsWith("/components/bot-avatar"),
  },
  {
    href: "/components/bot-avatar",
    label: "BotAvatar",
    match: (pathname) => pathname.startsWith("/components/bot-avatar"),
  },
  {
    href: "https://www.npmjs.com/search?q=%40componentes-ia",
    label: "npm",
    external: true,
  },
];

const formatStars = (stars: number) =>
  stars >= 1000 ? `${(stars / 1000).toFixed(stars >= 10000 ? 0 : 1)}k` : String(stars);

type SiteNavProps = {
  /** Estrellas del repo; `null` si no se pudieron leer. */
  stars: number | null;
};

/**
 * Navegación del sitio: marca con su monito, secciones al centro y, a la
 * derecha, GitHub y el tema. En el inicio flota transparente sobre el
 * escenario; en el resto se vuelve sólida al bajar. En pantallas chicas las
 * secciones se mueven a un menú.
 *
 * @param props - Estrellas del repositorio.
 * @returns El header.
 */
export const SiteNav = ({ stars }: SiteNavProps) => {
  const pathname = usePathname();
  const home = pathname === "/";
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 4);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  // Al cambiar de página, el menú se cierra.
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname es el disparador.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open]);

  const links = (variant: "bar" | "panel") =>
    ITEMS.map((item) => {
      const active = item.match?.(pathname) ?? false;
      const className = variant === "bar" ? "sn-tab" : "sn-panel__link";
      const content = (
        <>
          <span className="sn-tab__label">{item.label}</span>
          {item.external ? <ArrowIcon /> : null}
          {variant === "bar" ? <Squiggle /> : null}
        </>
      );

      return item.external ? (
        <a className={className} href={item.href} key={item.href} rel="noreferrer" target="_blank">
          {content}
        </a>
      ) : (
        <Link
          aria-current={active ? "page" : undefined}
          className={className}
          data-active={active ? "true" : undefined}
          href={item.href}
          key={item.href}
        >
          {content}
        </Link>
      );
    });

  return (
    <header
      className="sn"
      data-home={home ? "true" : undefined}
      data-open={open ? "true" : undefined}
      data-scrolled={scrolled ? "true" : undefined}
    >
      <div className="sn-inner">
        <Link aria-label={`${brand.name}, inicio`} className="sn-brand" href="/">
          <span className="sn-wordmark">{brand.name}</span>
        </Link>

        <nav aria-label="Principal" className="sn-links">
          {links("bar")}
        </nav>

        <div className="sn-actions">
          <a
            aria-label={
              stars === null
                ? "Repositorio en GitHub"
                : `Repositorio en GitHub, ${stars} ${stars === 1 ? "estrella" : "estrellas"}`
            }
            className="sn-github"
            href={`https://github.com/${brand.repo}`}
            rel="noreferrer"
            target="_blank"
          >
            <GitHubIcon />
            {stars === null ? null : (
              <>
                <span aria-hidden="true" className="sn-github__sep" />
                <span aria-hidden="true" className="sn-github__stars">
                  <StarIcon />
                  <span className="sn-github__count">{formatStars(stars)}</span>
                </span>
              </>
            )}
          </a>
          <ThemeToggle className="sn-icon-button" />
          <button
            aria-controls={panelId}
            aria-expanded={open}
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            className="sn-icon-button sn-menu"
            onClick={() => setOpen((value) => !value)}
            type="button"
          >
            <span aria-hidden="true" className="sn-menu__bars" />
          </button>
        </div>
      </div>

      <nav aria-label="Principal" className="sn-panel" hidden={!open} id={panelId}>
        {links("panel")}
      </nav>
    </header>
  );
};

/**
 * Subrayado dibujado a mano que aparece bajo la sección activa.
 *
 * @returns La línea.
 */
const Squiggle = () => (
  <svg
    aria-hidden="true"
    className="sn-tab__squiggle"
    preserveAspectRatio="none"
    viewBox="0 0 60 6"
  >
    <path
      d="M1.5 3.6C8 1.4 12 5 18.5 3.2S29 1.2 35.5 3.4 46 5 52 2.9 57 2.4 58.5 3"
      fill="none"
      pathLength="1"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="1.8"
    />
  </svg>
);

const ArrowIcon = () => (
  <svg aria-hidden="true" className="sn-tab__arrow" viewBox="0 0 12 12">
    <path
      d="M3.5 8.5 8.5 3.5M4.5 3.5h4v4"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.3"
    />
  </svg>
);

const GitHubIcon = () => (
  <svg aria-hidden="true" className="sn-github__mark" viewBox="0 0 16 16">
    <path
      d="M8 .2a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.35c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.72 1.23 1.88.87 2.34.67.07-.52.28-.87.5-1.07-1.78-.2-3.65-.89-3.65-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.66 3.95.29.25.54.74.54 1.49v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 .2Z"
      fill="currentColor"
    />
  </svg>
);

const StarIcon = () => (
  <svg aria-hidden="true" className="sn-github__star" viewBox="0 0 16 16">
    <path
      d="m8 1.6 1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.4l-3.8 2 .7-4.3-3.1-3 4.3-.6L8 1.6Z"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="1.3"
    />
  </svg>
);
