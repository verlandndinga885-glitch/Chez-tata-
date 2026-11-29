import { useEffect, useState } from "react";

export interface Route {
  path: string;
  query: URLSearchParams;
}

function read(): Route {
  let raw = window.location.hash.replace(/^#/, "");
  // Autorise aussi www.cheztata.cg/admin-cheztata (hébergement avec réécriture vers index.html)
  if (!raw && window.location.pathname.replace(/\/+$/, "").endsWith("/admin-cheztata")) raw = "/admin-cheztata";
  if (!raw && window.location.pathname.replace(/\/+$/, "").endsWith("/telecharger")) raw = "/telecharger";
  if (!raw) raw = "/";
  const [path, qs] = raw.split("?");
  return { path: path || "/", query: new URLSearchParams(qs || "") };
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(read);
  useEffect(() => {
    const on = () => {
      setRoute(read());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}

export const go = (to: string) => {
  window.location.hash = to;
};

export const href = (to: string) => `#${to}`;
