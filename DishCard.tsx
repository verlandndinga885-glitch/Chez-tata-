import { Clock, Minus, Plus } from "lucide-react";
import { fcfa } from "../lib/format";
import type { Plat } from "../lib/types";
import { useCart } from "../store/cart";
import { FoodImg } from "./FoodImg";
import { toast } from "./Toaster";

const BADGES = {
  populaire: { label: "Populaire", cls: "bg-orange-600 text-white" },
  nouveau: { label: "Nouveau", cls: "bg-stone-900 text-white" },
  pimente: { label: "🌶️ Pimenté", cls: "bg-red-600 text-white" },
} as const;

export function DishCard({ plat, compact = false }: { plat: Plat; compact?: boolean }) {
  const { add, dec, qtyOf } = useCart();
  const qty = qtyOf(plat.id);
  const badge = plat.badge ? BADGES[plat.badge] : null;

  const onAdd = () => {
    add(plat.id);
    if (qty === 0) toast(`${plat.nom} ajouté au panier`);
  };

  return (
    <article className="card-shadow group flex flex-col overflow-hidden rounded-3xl bg-white animate-[rise_.4s_ease]">
      <div className={`relative overflow-hidden ${compact ? "aspect-[4/3]" : "aspect-[16/11]"}`}>
        <FoodImg
          src={plat.photo_url}
          alt={plat.nom}
          className={`h-full w-full transition duration-500 group-hover:scale-105 ${!plat.disponible ? "grayscale" : ""}`}
        />
        {badge && (
          <span className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide shadow ${badge.cls}`}>
            {badge.label}
          </span>
        )}
        <span className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-[10px] font-medium text-white backdrop-blur">
          <Clock className="h-3 w-3" /> {plat.temps_prep} min
        </span>
        {!plat.disponible && (
          <div className="absolute inset-0 flex items-center justify-center bg-stone-900/55">
            <span className="rounded-full bg-white px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-stone-900">Épuisé</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <h3 className="text-[15px] font-semibold leading-snug text-stone-900">{plat.nom}</h3>
        <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-xs leading-relaxed text-stone-500">{plat.description}</p>

        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <span className="text-lg font-extrabold leading-none text-orange-600">{fcfa(plat.prix)}</span>
          {qty === 0 ? (
            <button
              onClick={onAdd}
              disabled={!plat.disponible}
              className="flex items-center gap-1 rounded-full bg-orange-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-orange-300 transition hover:bg-orange-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:shadow-none"
            >
              <Plus className="h-4 w-4" /> Ajouter
            </button>
          ) : (
            <div className="flex items-center gap-1 rounded-full bg-orange-100 p-1">
              <button
                onClick={() => dec(plat.id)}
                aria-label="Retirer"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-orange-700 shadow active:scale-90"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-6 text-center text-sm font-bold text-stone-900">{qty}</span>
              <button
                onClick={onAdd}
                aria-label="Ajouter"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-600 text-white shadow active:scale-90"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export function DishSkeletons({ n = 4 }: { n?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-3xl bg-white">
          <div className="skeleton aspect-[4/3]" />
          <div className="space-y-2 p-3.5">
            <div className="skeleton h-4 w-2/3 rounded" />
            <div className="skeleton h-3 w-full rounded" />
            <div className="skeleton h-8 w-1/2 rounded-full" />
          </div>
        </div>
      ))}
    </>
  );
}
