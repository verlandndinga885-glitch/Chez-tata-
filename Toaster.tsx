import { useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";

interface T {
  id: number;
  msg: string;
  type: "ok" | "err";
}
const listeners = new Set<(t: T) => void>();

export function toast(msg: string, type: "ok" | "err" = "ok") {
  const t = { id: Date.now() + Math.random(), msg, type };
  listeners.forEach((l) => l(t));
}

export function Toaster() {
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => {
    const on = (t: T) => {
      setItems((s) => [...s, t]);
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== t.id)), 3200);
    };
    listeners.add(on);
    return () => {
      listeners.delete(on);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-4">
      {items.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-xl animate-[pop_.25s_ease] ${
            t.type === "ok" ? "bg-stone-900" : "bg-red-600"
          }`}
        >
          {t.type === "ok" ? <CheckCircle2 className="h-5 w-5 shrink-0 text-orange-400" /> : <XCircle className="h-5 w-5 shrink-0" />}
          {t.msg}
        </div>
      ))}
    </div>
  );
}
