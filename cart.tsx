import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useMenu } from "./menu";
import type { Plat } from "../lib/types";

interface Item {
  id: string;
  qty: number;
}

interface CartCtx {
  items: Item[];
  count: number;
  add: (id: string) => void;
  dec: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
  qtyOf: (id: string) => number;
}

const Ctx = createContext<CartCtx | null>(null);
const KEY = "tata_cart_v1";
const MAX = 20;

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "[]");
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(items));
  }, [items]);

  const add = useCallback(
    (id: string) =>
      setItems((s) => {
        const f = s.find((i) => i.id === id);
        return f ? s.map((i) => (i.id === id ? { ...i, qty: Math.min(MAX, i.qty + 1) } : i)) : [...s, { id, qty: 1 }];
      }),
    []
  );
  const dec = useCallback(
    (id: string) => setItems((s) => s.flatMap((i) => (i.id === id ? (i.qty > 1 ? [{ ...i, qty: i.qty - 1 }] : []) : [i]))),
    []
  );
  const remove = useCallback((id: string) => setItems((s) => s.filter((i) => i.id !== id)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<CartCtx>(
    () => ({
      items,
      count: items.reduce((n, i) => n + i.qty, 0),
      add,
      dec,
      remove,
      clear,
      qtyOf: (id) => items.find((i) => i.id === id)?.qty || 0,
    }),
    [items, add, dec, remove, clear]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("CartProvider manquant");
  return c;
}

/** Lignes du panier jointes aux plats actuels (prix à jour, plats supprimés ignorés) */
export function useCartLines(): { plat: Plat; qty: number }[] {
  const { items } = useCart();
  const { menu } = useMenu();
  return useMemo(
    () =>
      items.flatMap((i) => {
        const plat = menu?.plats.find((p) => p.id === i.id);
        return plat ? [{ plat, qty: i.qty }] : [];
      }),
    [items, menu]
  );
}
