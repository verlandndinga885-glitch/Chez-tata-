import { useState } from "react";
import { ArrowRight, Clock, Mail, MapPin, MessageCircle, Search, SlidersHorizontal, Star, Truck } from "lucide-react";
import { DishCard, DishSkeletons } from "../components/DishCard";
import { FoodImg } from "../components/FoodImg";
import { HERO_IMG, PROMO_IMG } from "../config";
import { fcfa, waLink } from "../lib/format";
import { isOpenNow } from "../lib/pricing";
import { go, href } from "../lib/router";
import { useMenu } from "../store/menu";

export default function Home() {
  const { menu, loading, error } = useMenu();
  const [q, setQ] = useState("");

  const populaires = menu ? menu.plats.filter((p) => p.populaire || p.badge === "populaire").slice(0, 8) : [];
  const s = menu?.settings;
  const open = s ? isOpenNow(s) : true;
  const promo = s?.modules.promotions.actif ? s.modules.promotions : null;

  return (
    <main className="mx-auto max-w-6xl space-y-9 px-4 pb-6 pt-4">
      {/* Recherche */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go(`/menu${q ? `?q=${encodeURIComponent(q)}` : ""}`);
        }}
        className="flex gap-3"
      >
        <label className="flex flex-1 items-center gap-3 rounded-full border border-orange-100 bg-white px-5 py-3 shadow-sm focus-within:border-orange-400 focus-within:ring-4 focus-within:ring-orange-100">
          <Search className="h-5 w-5 text-stone-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Chercher un plat : poulet, pondu, jus…"
            className="w-full bg-transparent text-sm text-stone-800 placeholder-stone-400"
          />
        </label>
        <a href={href("/menu")} aria-label="Filtres" className="flex h-12 w-12 items-center justify-center rounded-full bg-stone-900 text-white shadow">
          <SlidersHorizontal className="h-5 w-5" />
        </a>
      </form>

      {/* Bannière */}
      <section className="relative overflow-hidden rounded-[2rem] bg-stone-900 text-white shadow-xl shadow-orange-900/20">
        <img src={menu?.settings.hero_url || HERO_IMG} alt="Plat congolais Chez Tata" className="absolute inset-0 h-full w-full object-cover opacity-60 md:left-1/3 md:w-2/3 md:opacity-90" />
        <div className="absolute inset-0 bg-gradient-to-r from-stone-950 via-stone-900/85 to-stone-900/10" />
        <div className="relative max-w-xl px-6 py-10 sm:px-10 sm:py-16">
          <p className="font-display text-xl italic text-orange-400">Bienvenue chez Tata</p>
          <h1 className="mt-2 font-display text-4xl font-bold leading-[1.1] sm:text-6xl">
            Chez Tata <span className="block text-orange-400">Le vrai goût du Congo</span>
            <span className="block text-2xl font-semibold sm:text-3xl">à Brazzaville</span>
          </h1>
          <p className="mt-4 max-w-sm text-sm text-stone-200 sm:text-base">
            Des plats chauds, faits maison, livrés vite chez vous. Paie avec MTN MoMo ou Airtel Money.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={href("/menu")}
              className="inline-flex items-center gap-2 rounded-full bg-orange-500 px-6 py-3.5 text-sm font-bold uppercase tracking-wide text-white shadow-lg shadow-orange-600/40 transition hover:bg-orange-600 active:scale-95"
            >
              Commander maintenant <ArrowRight className="h-5 w-5" />
            </a>
            <span className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${open ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"}`}>
              <span className={`h-2 w-2 rounded-full ${open ? "animate-pulse bg-emerald-400" : "bg-red-400"}`} />
              {open ? "Ouvert maintenant" : `Fermé · ouvre à ${s?.ouverture.replace(":", "h")}`}
            </span>
          </div>
        </div>
      </section>

      {/* Catégories */}
      <section>
        <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-1">
          <a href={href("/menu")} className="flex w-[72px] shrink-0 flex-col items-center gap-2">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-orange-600 text-2xl text-white shadow-lg shadow-orange-300">🍽️</span>
            <span className="text-center text-[11px] font-semibold text-stone-800">Tout le menu</span>
          </a>
          {(menu?.categories || []).map((c) => (
            <a key={c.id} href={href(`/menu?cat=${c.id}`)} className="flex w-[72px] shrink-0 flex-col items-center gap-2">
              <span className="flex h-16 w-16 items-center justify-center rounded-full border border-orange-100 bg-white text-2xl shadow-sm transition hover:border-orange-400 hover:shadow-md">
                {c.emoji || "🍴"}
              </span>
              <span className="text-center text-[11px] font-medium leading-tight text-stone-700">{c.nom}</span>
            </a>
          ))}
        </div>
      </section>

      {/* Populaires */}
      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="font-display text-2xl font-bold text-stone-900">Plats populaires</h2>
          <a href={href("/menu")} className="flex items-center gap-1 text-sm font-semibold text-orange-600">
            Voir tout <ArrowRight className="h-4 w-4" />
          </a>
        </div>
        {error && !menu && <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">Impossible de charger le menu : {error}</p>}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
          {loading && !menu ? <DishSkeletons n={4} /> : populaires.map((p) => <DishCard key={p.id} plat={p} compact />)}
        </div>
      </section>

      {/* Bannière promo */}
      <section className="relative overflow-hidden rounded-[2rem] bg-stone-900 text-white">
        <img src={menu?.settings.promo_url || PROMO_IMG} alt="" className="absolute inset-y-0 right-0 h-full w-3/5 object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-r from-stone-950 via-stone-900/90 to-transparent" />
        <div className="relative px-6 py-8 sm:px-10">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-orange-400">{promo ? promo.label : "Livraison offerte"}</p>
          <h3 className="mt-1 font-display text-2xl font-bold leading-tight sm:text-4xl">
            {promo ? (
              <>
                -{promo.pourcent}% sur
                <br />
                toutes les commandes
              </>
            ) : (
              <>
                Livraison gratuite
                <br />
                dès {s ? fcfa(s.seuil_gratuit) : "15 000 FCFA"}
              </>
            )}
          </h3>
          <a href={href("/menu")} className="mt-4 inline-flex items-center gap-2 rounded-full bg-orange-500 px-5 py-2.5 text-xs font-bold uppercase tracking-wide hover:bg-orange-600">
            Commander <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </section>

      {/* Comment ça marche */}
      <section>
        <h2 className="mb-4 font-display text-2xl font-bold text-stone-900">Comment ça marche ?</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { n: 1, t: "Tu choisis", d: "Parcours le menu et ajoute tes plats préférés au panier.", e: "🍛" },
            { n: 2, t: "Tu paies avec MTN / Airtel", d: "Envoie l'argent par Mobile Money et envoie-nous la preuve.", e: "📱" },
            { n: 3, t: "On te livre en 30-45 min", d: "Ton repas arrive chaud, directement à ta porte.", e: "🛵" },
          ].map((s) => (
            <div key={s.n} className="relative rounded-3xl border border-orange-100 bg-white p-5 shadow-sm">
              <span className="absolute -top-3 left-5 flex h-7 w-7 items-center justify-center rounded-full bg-orange-600 text-sm font-bold text-white">{s.n}</span>
              <div className="text-4xl">{s.e}</div>
              <h3 className="mt-2 font-semibold text-stone-900">{s.t}</h3>
              <p className="mt-1 text-sm text-stone-500">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Avis */}
      {s?.modules.avis.actif && menu && menu.avis.length > 0 && (
        <section>
          <h2 className="mb-4 font-display text-2xl font-bold text-stone-900">Ils ont goûté, ils adorent</h2>
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
            {menu.avis.slice(0, 6).map((a) => (
              <figure key={a.id} className="w-72 shrink-0 rounded-3xl bg-white p-5 shadow-sm md:w-auto">
                <div className="flex gap-0.5">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star key={i} className={`h-4 w-4 ${i < a.note ? "fill-orange-500 text-orange-500" : "text-stone-300"}`} />
                  ))}
                </div>
                <blockquote className="mt-3 text-sm leading-relaxed text-stone-700">« {a.texte} »</blockquote>
                <figcaption className="mt-3 text-sm font-semibold text-stone-900">{a.nom}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Infos pratiques */}
      <section className="grid gap-4 overflow-hidden rounded-[2rem] bg-white p-6 shadow-sm md:grid-cols-2">
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-stone-900">Nous trouver</h2>
          <Info icon={<Clock className="h-5 w-5" />} title="Horaires">
            {s ? `${s.ouverture.replace(":", "h")} – ${s.fermeture.replace(":", "h")}` : "08h00 – 23h00"}, tous les jours
          </Info>
          <Info icon={<MapPin className="h-5 w-5" />} title="Adresse">
            {s?.adresse}
          </Info>
          <Info icon={<Truck className="h-5 w-5" />} title="Livraison">
            {s ? fcfa(s.frais_livraison) : "1 000 FCFA"} à Brazzaville · gratuite dès {s ? fcfa(s.seuil_gratuit) : "15 000 FCFA"}
          </Info>
          <Info icon={<Mail className="h-5 w-5" />} title="E-mail">
            <a href={`mailto:${s?.email}`} className="text-orange-600 underline">
              {s?.email}
            </a>
          </Info>
        </div>
        <div className="flex flex-col justify-center gap-3 rounded-3xl bg-orange-50 p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-500 text-white">
            <MessageCircle className="h-7 w-7" />
          </div>
          <p className="font-display text-xl font-bold text-stone-900">Une question ? Écris à Tata !</p>
          <a
            href={s ? waLink(s.whatsapp, "Bonjour Chez Tata 👋, j'ai une question.") : "#"}
            target="_blank"
            rel="noreferrer"
            className="rounded-full bg-green-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-green-200 hover:bg-green-700"
          >
            Discuter sur WhatsApp
          </a>
        </div>
      </section>

      <footer className="pb-2 text-center text-xs text-stone-400">
        <div className="mx-auto mb-3 h-16 w-16 overflow-hidden rounded-2xl">
          <FoodImg src="/icons/icon-192.png" alt="Chez Tata" className="h-full w-full" />
        </div>
        © {new Date().getFullYear()} Chez Tata · Brazzaville, République du Congo
      </footer>
    </main>
  );
}

function Info({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-100 text-orange-600">{icon}</span>
      <div>
        <p className="text-sm font-semibold text-stone-900">{title}</p>
        <p className="text-sm text-stone-600">{children}</p>
      </div>
    </div>
  );
}
