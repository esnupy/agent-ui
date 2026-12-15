import { brand } from "@/config";
import { SiteNav } from "./site-nav";

/**
 * Estrellas del repositorio en GitHub, cacheadas una hora.
 *
 * @returns El número, o `null` si GitHub no responde.
 */
const getStars = async (): Promise<number | null> => {
  try {
    const response = await fetch(`https://api.github.com/repos/${brand.repo}`, {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 3600 },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { stargazers_count?: unknown };
    return typeof data.stargazers_count === "number" ? data.stargazers_count : null;
  } catch {
    return null;
  }
};

/**
 * Barra superior del sitio.
 *
 * @returns El header.
 */
export const Header = async () => {
  const stars = await getStars();
  return <SiteNav stars={stars} />;
};
