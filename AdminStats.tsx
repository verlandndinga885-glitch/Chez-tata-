import { useMemo } from "react";
import { CheckCircle2, Clock, Crown, ShoppingBag, TrendingUp, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { dayKey, fcfa, todayKey } from "../lib/format";
import type { Commande } from "../lib/types";
import { Card } from "./ui";

const PAYE = new Set(["en_preparation", "en_livraison", "livree"]);

export function AdminStats({ orders }: { orders: Commande[] }) {
  const s = useMemo(() => {
    const today = todayKey();
    const month = today.slice(0, 7);
    const paid = orders.filter((o) => PAYE.has(o.statut));
    const sum = (l: Commande[]) => l.reduce((n, o) => n + o.total, 0);
    const paidToday = paid.filter((o) => dayKey(o.created_at) === today);
    const paidMonth = paid.filter((o) => dayKey(o.created_at).startsWith(month));

    const qty = new Map<string, number>();
    paid.forEach((o) => o.items.forEach((i) => qty.set(i.nom, (qty.get(i.nom) || 0) + i.qty)));
    const top = [...qty.entries()].sort((a, b) => b[1] - a[1]);

    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const k = dayKey(d.toISOString());
      return { k, label: d.toLocaleDateString("fr-FR", { weekday: "short" }), total: sum(paid.filter((o) => dayKey(o.created_at) === k)) };
    });

    return {
      today: sum(paidToday),
      month: sum(paidMonth),
      nbToday: orders.filter((o) => dayKey(o.created_at) === today).length,
      nbMonth: orders.filter((o) => dayKey(o.created_at).startsWith(month)).length,
      nb: orders.length,
      top,
      attente: orders.filter((o) => o.statut === "en_attente").length,
      livrees: orders.filter((o) => o.statut === "livree").length,
      days,
    };
  }, [orders]);

  const max = Math.max(1, ...s.days.map((d) => d.total));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat icon={<Wallet />} label="Vendu aujourd'hui" value={fcfa(s.today)} accent />
        <Stat icon={<TrendingUp />} label="Vendu ce mois" value={fcfa(s.month)} accent />
        <Stat icon={<ShoppingBag />} label="Commandes" value={`${s.nbToday} auj. · ${s.nbMonth} mois`} sub={`${s.nb} au total`} />
        <Stat icon={<Crown />} label="Plat le plus vendu" value={s.top[0]?.[0] || "—"} sub={s.top[0] ? `${s.top[0][1]} vendus` : "Pas encore de vente"} />
        <Stat icon={<Clock />} label="En attente" value={String(s.attente)} sub="paiements à vérifier" warn={s.attente > 0} />
        <Stat icon={<CheckCircle2 />} label="Livrées" value={String(s.livrees)} />
      </div>

      <Card>
        <h2 className="mb-4 font-bold text-stone-900">Ventes des 7 derniers jours</h2>
        <div className="flex h-40 items-end gap-2">
          {s.days.map((d) => (
            <div key={d.k} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-[10px] font-semibold text-stone-500">{d.total ? Math.round(d.total / 1000) + "k" : ""}</span>
              <div className="flex w-full flex-1 items-end">
                <div className="w-full rounded-t-lg bg-gradient-to-t from-orange-600 to-orange-400 transition-all" style={{ height: `${Math.max(d.total ? 6 : 2, (d.total / max) * 100)}%`, opacity: d.total ? 1 : 0.25 }} />
              </div>
              <span className="text-[11px] capitalize text-stone-500">{d.label}</span>
            </div>
          ))}
        </div>
      </Card>

      {s.top.length > 0 && (
        <Card>
          <h2 className="mb-3 font-bold text-stone-900">Top des plats</h2>
          <ol className="space-y-2">
            {s.top.slice(0, 5).map(([nom, n], i) => (
              <li key={nom} className="flex items-center gap-3 text-sm">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-100 font-bold text-orange-700">{i + 1}</span>
                <span className="flex-1 font-medium text-stone-800">{nom}</span>
                <span className="font-bold text-stone-900">{n}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}
      <p className="text-center text-xs text-stone-400">Les ventes comptent uniquement les paiements validés.</p>
    </div>
  );
}

function Stat({ icon, label, value, sub, accent, warn }: { icon: ReactNode; label: string; value: string; sub?: string; accent?: boolean; warn?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 shadow-sm ${accent ? "bg-gradient-to-br from-orange-500 to-orange-700 text-white" : warn ? "border-2 border-amber-300 bg-amber-50" : "border border-stone-200 bg-white"}`}>
      <span className={`mb-2 flex h-9 w-9 items-center justify-center rounded-xl [&>svg]:h-5 [&>svg]:w-5 ${accent ? "bg-white/20" : "bg-orange-100 text-orange-600"}`}>{icon}</span>
      <p className={`text-xs ${accent ? "text-orange-100" : "text-stone-500"}`}>{label}</p>
      <p className="text-lg font-extrabold leading-tight sm:text-xl">{value}</p>
      {sub && <p className={`text-[11px] ${accent ? "text-orange-100" : "text-stone-500"}`}>{sub}</p>}
    </div>
  );
}
