import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import type { MenuData } from "../lib/types";
import { usePoll } from "../lib/usePoll";

interface MenuCtx {
  menu: MenuData | null;
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
}

const Ctx = createContext<MenuCtx | null>(null);

export function MenuProvider({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState<MenuData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      const m = await api.getMenu();
      setMenu(m);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Le menu se met à jour tout seul : plats ajoutés / en rupture dans l'admin apparaissent sans recharger
  usePoll(reload, 15000);
  useEffect(() => {
    const on = (e: StorageEvent) => e.key === "tata_db_v1" && reload();
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, [reload]);

  const value = useMemo(() => ({ menu, loading, error, reload }), [menu, loading, error, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMenu() {
  const c = useContext(Ctx);
  if (!c) throw new Error("MenuProvider manquant");
  return c;
}
