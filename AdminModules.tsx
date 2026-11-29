import { useState } from "react";
import { Gift, MessageSquareHeart, Percent, Plus, Tag, Trash2, Truck } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "../components/Toaster";
import { api } from "../lib/api";
import { uid } from "../lib/format";
import type { Modules, Promo, Settings } from "../lib/types";
import { useMenu } from "../store/menu";
import { Btn, Card, Toggle, inp } from "./ui";

export function AdminModules({ promos, refresh }: { promos: Promo[]; refresh: () => Promise<void> }) {
  const { menu, reload } = useMenu();
  const [code, setCode] = useState("");
  const [pct, setPct] = useState("10");
  if (!menu) return null;
  const s = menu.settings;
  const m = s.modules;

  const save = async (patch: Partial<Modules>) => {
    const next: Settings = { ...s, modules: { ...m, ...patch } };
    try {
      await api.adminSaveSettings(next);
      await reload();
      toast("Module mis à jour ✅");
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  const addPromo = async () => {
    const c = code.trim().toUpperCase();
    const r = Number(pct);
    if (!/^[A-Z0-9]{3,15}$/.test(c)) return toast("Code : 3 à 15 lettres/chiffres (ex : TATA10)", "err");
    if (!(r >= 1 && r <= 100)) return toast("Réduction entre 1 et 100 %", "err");
    try {
      await api.adminUpsert("promos", { id: uid(), code: c, reduction: r, actif: true });
      setCode("");
      await refresh();
      toast(`Code ${c} créé`);
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-600">Active ou désactive des fonctionnalités en un clic. Les changements apparaissent tout de suite sur le site.</p>

      <Mod icon={<Percent />} title="Promotions" desc="Réduction automatique sur toutes les commandes" checked={m.promotions.actif} onChange={(v) => save({ promotions: { ...m.promotions, actif: v } })}>
        <div className="mt-3 grid grid-cols-[100px_1fr] gap-2">
          <div className="relative">
            <input
              defaultValue={m.promotions.pourcent}
              onBlur={(e) => save({ promotions: { ...m.promotions, pourcent: Math.min(90, Math.max(1, Number(e.target.value) || 20)) } })}
              inputMode="numeric"
              className={inp + " pr-8"}
            />
            <span className="absolute right-3 top-2.5 text-sm text-stone-500">%</span>
          </div>
          <input defaultValue={m.promotions.label} onBlur={(e) => save({ promotions: { ...m.promotions, label: e.target.value || "Promo" } })} placeholder="Ex : Aujourd'hui -20%" className={inp} />
        </div>
      </Mod>

      <Mod icon={<Tag />} title="Codes promo" desc="Ex : TATA10 = -10 % (le client le saisit dans son panier)" checked={m.code_promo.actif} onChange={(v) => save({ code_promo: { actif: v } })}>
        <div className="mt-3 space-y-2">
          {promos.map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-xl bg-stone-50 p-2.5">
              <span className="rounded-lg bg-white px-3 py-1.5 font-mono text-sm font-bold text-stone-900 shadow-sm">{p.code}</span>
              <span className="text-sm font-semibold text-orange-600">-{p.reduction}%</span>
              <span className="ml-auto">
                <Toggle
                  checked={p.actif}
                  onChange={async (v) => {
                    await api.adminUpsert("promos", { ...p, actif: v });
                    refresh();
                  }}
                  label={`Code ${p.code}`}
                />
              </span>
              <button
                onClick={async () => {
                  await api.adminRemove("promos", p.id);
                  refresh();
                }}
                aria-label="Supprimer"
                className="rounded-full p-2 text-stone-400 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <div className="flex gap-2">
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="CODE" className={inp + " uppercase"} />
            <input value={pct} onChange={(e) => setPct(e.target.value)} inputMode="numeric" className={inp + " !w-20"} aria-label="Pourcentage" />
            <Btn onClick={addPromo}>
              <Plus className="h-4 w-4" />
            </Btn>
          </div>
        </div>
      </Mod>

      <Mod icon={<Truck />} title="Livraison gratuite" desc="Offre les frais de livraison à TOUS les clients (temporaire)" checked={m.livraison_gratuite.actif} onChange={(v) => save({ livraison_gratuite: { actif: v } })} />

      <Mod icon={<Gift />} title="Programme fidélité" desc="Après X commandes livrées, le plat le moins cher est offert" checked={m.fidelite.actif} onChange={(v) => save({ fidelite: { ...m.fidelite, actif: v } })}>
        <div className="mt-3 flex items-center gap-2 text-sm text-stone-700">
          <input defaultValue={m.fidelite.seuil} onBlur={(e) => save({ fidelite: { ...m.fidelite, seuil: Math.max(2, Number(e.target.value) || 10) } })} inputMode="numeric" className={inp + " !w-20"} />
          commandes livrées = 1 gratuite
        </div>
      </Mod>

      <Mod icon={<MessageSquareHeart />} title="Avis clients" desc="Affiche les avis sur l'accueil et laisse les clients en poster" checked={m.avis.actif} onChange={(v) => save({ avis: { actif: v } })} />
    </div>
  );
}

function Mod({ icon, title, desc, checked, onChange, children }: { icon: ReactNode; title: string; desc: string; checked: boolean; onChange: (v: boolean) => void; children?: ReactNode }) {
  return (
    <Card className={checked ? "border-orange-300" : ""}>
      <div className="flex items-center gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl [&>svg]:h-5 [&>svg]:w-5 ${checked ? "bg-orange-600 text-white" : "bg-stone-100 text-stone-500"}`}>{icon}</span>
        <div className="flex-1">
          <p className="font-bold text-stone-900">{title}</p>
          <p className="text-xs text-stone-500">{desc}</p>
        </div>
        <Toggle checked={checked} onChange={onChange} label={title} />
      </div>
      {checked && children}
    </Card>
  );
}
