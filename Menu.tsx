import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { DishCard, DishSkeletons } from "../components/DishCard";
import { fcfa } from "../lib/format";
import type { Route } from "../lib/router";
import { useMenu } from "../store/menu";

type Sort = "defaut" | "prix_asc" | "prix_desc" | "populaire";
const TRANCHES = [
  { id: "all", label: "Tous les prix", min: 0, max: Infinity },
  { id: "low", label: "< 3 000", min: 0, max: 2999 },
  { id: "mid", label: "3 000 – 5 000", min: 3000, max: 5000 },
  { id: "high", label: "> 5 000", min: 5001, max: Infinity },
];

export default function MenuPage({ route }: { route: Route }) {
  const { menu, loading, error } = useMenu();
  const [cat, setCat] = useState(route.query.get("cat") || "all");
  const [q, setQ] = useState(route.query.get("q") || "");
  const [sort, setSort] = useState<Sort>("defaut");
  const [tranche, setTranche] = useState("all");
  const [flag, setFlag] = useState<"" | "populaire" | "nouveau">("");
  const [rapide, setRapide] = useState(false); // temps de préparation ≤ 20 min

  const list = useMemo(() => {
    if (!menu) return [];
    const t = TRANCHES.find((x) => x.id === tranche)!;
    const needle = q.trim().toLowerCase();
    const out = menu.plats.filter(
      (p) =>
        (cat === "all" || p.categorie === cat) &&
        p.prix >= t.min &&
        p.prix <= t.max &&
        (!flag || (flag === "populaire" ? p.populaire || p.badge === "populaire" : p.badge === "nouveau")) &&
        (!rapide || p.temps_prep <= 20) &&
        (!needle || p.nom.toLowerCase().includes(needle) || p.description.toLowerCase().includes(needle))
    );
    if (sort === "prix_asc") out.sort((a, b) => a.prix - b.prix);
    if (sort === "prix_desc") out.sort((a, b) => b.prix - a.prix);
    if (sort === "populaire") out.sort((a, b) => Number(b.populaire) - Number(a.populaire));
    // Les plats épuisés passent en dernier
    return out.sort((a, b) => Number(b.disponible) - Number(a.disponible));
  }, [menu, cat, q, sort, tranche, flag, rapide]);

  const promo = menu?.settings.modules.promotions;

  return (
    <main className="mx-auto max-w-6xl px-4 pb-6 pt-4">
      <div className="mb-4">
        <h1 className="font-display text-3xl font-bold text-stone-900">Notre menu</h1>
        <p className="text-sm text-stone-500">Prix en FCFA · livraison à Brazzaville</p>
      </div>

      {promo?.actif && (
        <div className="mb-4 rounded-2xl bg-gradient-to-r from-orange-600 to-orange-500 px-4 py-3 text-sm font-semibold text-white">
          🔥 {promo.label} : -{promo.pourcent}% appliqué automatiquement sur ton panier !
        </div>
      )}

      <div className="sticky top-[57px] z-30 -mx-4 space-y-3 bg-cream/95 px-4 pb-3 pt-1 backdrop-blur">
        <label className="flex items-center gap-3 rounded-full border border-orange-100 bg-white px-4 py-3 shadow-sm focus-within:border-orange-400 focus-within:ring-4 focus-within:ring-orange-100">
          <Search className="h-5 w-5 text-stone-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher un plat…"
            className="w-full bg-transparent text-sm placeholder-stone-400"
          />
          {q && (
            <button onClick={() => setQ("")} aria-label="Effacer">
              <X className="h-5 w-5 text-stone-400" />
            </button>
          )}
        </label>

        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          <Chip active={cat === "all"} onClick={() => setCat("all")}>
            🍽️ Tout
          </Chip>
          {(menu?.categories || []).map((c) => (
            <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>
              {c.emoji} {c.nom}
            </Chip>
          ))}
        </div>

        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          <Chip active={flag === "populaire"} onClick={() => setFlag(flag === "populaire" ? "" : "populaire")}>
            ⭐ Populaire
          </Chip>
          <Chip active={flag === "nouveau"} onClick={() => setFlag(flag === "nouveau" ? "" : "nouveau")}>
            ✨ Nouveau
          </Chip>
          <Chip active={rapide} onClick={() => setRapide(!rapide)}>
            ⏱️ Rapide (≤ 20 min)
          </Chip>
        </div>

        <div className="flex gap-2">
          <select
            value={tranche}
            onChange={(e) => setTranche(e.target.value)}
            className="flex-1 rounded-full border border-orange-100 bg-white px-4 py-2.5 text-xs font-medium text-stone-700"
          >
            {TRANCHES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="flex-1 rounded-full border border-orange-100 bg-white px-4 py-2.5 text-xs font-medium text-stone-700"
          >
            <option value="defaut">Trier : par défaut</option>
            <option value="populaire">Les plus populaires</option>
            <option value="prix_asc">Prix croissant</option>
            <option value="prix_desc">Prix décroissant</option>
          </select>
        </div>
      </div>

      {error && !menu && <p className="mt-4 rounded-2xl bg-red-50 p-4 text-sm text-red-700">Impossible de charger le menu : {error}</p>}

      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {loading && !menu ? <DishSkeletons n={6} /> : list.map((p) => <DishCard key={p.id} plat={p} />)}
      </div>

      {menu && list.length === 0 && (
        <div className="mt-10 rounded-3xl bg-white p-10 text-center">
          <p className="text-5xl">🔍</p>
          <p className="mt-3 font-semibold text-stone-800">Aucun plat trouvé</p>
          <p className="text-sm text-stone-500">Essaie un autre mot ou enlève un filtre{tranche !== "all" ? ` (${TRANCHES.find((t) => t.id === tranche)?.label} FCFA)` : ""}.</p>
          <button
            onClick={() => {
              setCat("all");
              setQ("");
              setTranche("all");
              setFlag("");
              setRapide(false);
            }}
            className="mt-4 rounded-full bg-orange-600 px-5 py-2.5 text-sm font-bold text-white"
          >
            Réinitialiser
          </button>
        </div>
      )}
      <p className="mt-8 text-center text-xs text-stone-400">À partir de {menu && menu.plats.length ? fcfa(Math.min(...menu.plats.map((p) => p.prix))) : "…"}</p>
    </main>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition ${
        active ? "bg-orange-600 text-white shadow-md shadow-orange-300" : "border border-orange-100 bg-white text-stone-700 hover:border-orange-300"
      }`}
    >
      {children}
    </button>
  );
}
