import { useState } from "react";
import { Bike, Check, ChefHat, ClipboardCheck, Loader2, MessageCircle, PackageCheck, Phone, Search, Star, XCircle } from "lucide-react";
import { toast } from "../components/Toaster";
import { api } from "../lib/api";
import { fcfa, waLink } from "../lib/format";
import { getMyOrders, phoneFor, saveMyOrder } from "../lib/myOrders";
import { go, type Route } from "../lib/router";
import type { Commande, Statut } from "../lib/types";
import { isValidCongoPhone, normalizePhone } from "../lib/validation";
import { usePoll } from "../lib/usePoll";
import { useMenu } from "../store/menu";

const STEPS: { key: Statut; label: string; desc: string; Icon: typeof Check; color: string }[] = [
  { key: "en_attente", label: "Reçue", desc: "Vérification de ton paiement", Icon: ClipboardCheck, color: "bg-amber-500" },
  { key: "en_preparation", label: "En préparation", desc: "Tata cuisine ton repas", Icon: ChefHat, color: "bg-orange-500" },
  { key: "en_livraison", label: "En livraison", desc: "Le livreur est en route", Icon: Bike, color: "bg-lime-500" },
  { key: "livree", label: "Livrée", desc: "Bon appétit !", Icon: PackageCheck, color: "bg-green-600" },
];

export const STATUT_LABEL: Record<Statut, string> = {
  en_attente: "Reçue",
  en_preparation: "En préparation",
  en_livraison: "En livraison",
  livree: "Livrée",
  rejetee: "Rejetée",
};

export default function TrackPage({ route }: { route: Route }) {
  const numero = decodeURIComponent(route.path.split("/")[2] || "");
  return numero ? <Tracking numero={numero} /> : <Lookup />;
}

function Lookup() {
  const mine = getMyOrders();
  const [num, setNum] = useState("");
  const [tel, setTel] = useState("");
  const [loading, setLoading] = useState(false);

  const search = async () => {
    const n = num.trim().toUpperCase();
    if (!/^TATA-[A-Z0-9]{4,10}$/.test(n)) return toast("Numéro invalide (ex : TATA-7K2QZ9)", "err");
    if (!isValidCongoPhone(tel)) return toast("Numéro de téléphone invalide", "err");
    setLoading(true);
    try {
      const c = await api.trackOrder(n, tel);
      if (!c) return toast("Aucune commande trouvée avec ce numéro et ce téléphone", "err");
      saveMyOrder({ numero: c.numero, phone: normalizePhone(tel), total: c.total, date: c.created_at });
      go(`/suivi/${c.numero}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-lg space-y-5 px-4 py-6">
      <h1 className="font-display text-3xl font-bold text-stone-900">Suivre ma commande</h1>
      {mine.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-stone-500">Mes commandes sur cet appareil</h2>
          {mine.map((o) => (
            <button
              key={o.numero}
              onClick={() => go(`/suivi/${o.numero}`)}
              className="flex w-full items-center justify-between rounded-2xl bg-white p-4 text-left shadow-sm transition hover:shadow-md"
            >
              <span>
                <b className="font-mono text-stone-900">{o.numero}</b>
                <span className="block text-xs text-stone-500">{new Date(o.date).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</span>
              </span>
              <span className="font-bold text-orange-600">{fcfa(o.total)}</span>
            </button>
          ))}
        </section>
      )}
      <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-stone-900">Retrouver une commande</h2>
        <input
          value={num}
          onChange={(e) => setNum(e.target.value.toUpperCase())}
          placeholder="Numéro : TATA-XXXXXX"
          className="w-full rounded-2xl border border-orange-100 px-4 py-3 font-mono text-sm uppercase focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
        />
        <input
          value={tel}
          onChange={(e) => setTel(e.target.value)}
          inputMode="tel"
          placeholder="Ton numéro de téléphone"
          className="w-full rounded-2xl border border-orange-100 px-4 py-3 text-sm focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
        />
        <button onClick={search} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-full bg-orange-600 py-3.5 font-bold text-white disabled:opacity-60">
          {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />} Rechercher
        </button>
      </section>
    </main>
  );
}

function Tracking({ numero }: { numero: string }) {
  const { menu } = useMenu();
  const [phone, setPhone] = useState(phoneFor(numero));
  const [phoneInput, setPhoneInput] = useState("");
  const [c, setC] = useState<Commande | null>(null);
  const [livreur, setLivreur] = useState<{ nom: string; numero: string } | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [now, setNow] = useState(Date.now());

  usePoll(
    async () => {
      if (!phone) return;
      try {
        const r = await api.trackOrder(numero, phone);
        setNotFound(!r);
        setC(r);
        setNow(Date.now());
        if (r?.livreur_id) setLivreur(await api.getLivreur(numero, phone));
      } catch {
        /* hors-ligne : on garde le dernier état */
      }
    },
    5000,
    !!phone
  );

  if (!phone) {
    return (
      <main className="mx-auto max-w-md px-4 py-10">
        <div className="space-y-3 rounded-3xl bg-white p-6 shadow-sm">
          <h1 className="font-display text-2xl font-bold">Commande {numero}</h1>
          <p className="text-sm text-stone-600">Entre le numéro de téléphone utilisé pour la commande.</p>
          <input value={phoneInput} onChange={(e) => setPhoneInput(e.target.value)} inputMode="tel" placeholder="06 123 45 67" className="w-full rounded-2xl border border-orange-100 px-4 py-3 text-sm" />
          <button
            onClick={() => (isValidCongoPhone(phoneInput) ? setPhone(normalizePhone(phoneInput)) : toast("Numéro invalide", "err"))}
            className="w-full rounded-full bg-orange-600 py-3.5 font-bold text-white"
          >
            Voir ma commande
          </button>
        </div>
      </main>
    );
  }

  if (notFound) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-6xl">🤔</p>
        <h1 className="mt-3 font-display text-2xl font-bold">Commande introuvable</h1>
        <p className="mt-1 text-sm text-stone-500">Vérifie le numéro {numero} et ton téléphone.</p>
        <button onClick={() => go("/suivi")} className="mt-5 rounded-full bg-orange-600 px-6 py-3 font-bold text-white">
          Réessayer
        </button>
      </main>
    );
  }

  if (!c) {
    return (
      <main className="mx-auto max-w-lg px-4 py-6">
        <div className="skeleton h-72 rounded-3xl" />
      </main>
    );
  }

  const rejected = c.statut === "rejetee";
  const idx = STEPS.findIndex((s) => s.key === c.statut);
  const elapsed = Math.floor((now - new Date(c.created_at).getTime()) / 60000);
  const remaining = Math.max(0, c.eta_minutes - elapsed);
  const wa = menu ? waLink(menu.settings.whatsapp, `Bonjour Chez Tata, je suis ${c.client_nom}. Ma commande ${c.numero} :`) : "#";

  return (
    <main className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-orange-700">Commande</p>
          <h1 className="font-mono text-2xl font-bold text-stone-900">{c.numero}</h1>
        </div>
        <span
          className={`rounded-full px-3 py-1.5 text-xs font-bold text-white ${
            rejected ? "bg-red-500" : STEPS[idx].color
          }`}
        >
          {STATUT_LABEL[c.statut]}
        </span>
      </div>

      {rejected ? (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center">
          <XCircle className="mx-auto h-14 w-14 text-red-500" />
          <h2 className="mt-2 font-display text-xl font-bold text-red-800">Paiement non validé</h2>
          <p className="mt-1 text-sm text-red-700">Nous n'avons pas pu confirmer ton paiement. Contacte Tata sur WhatsApp avec ta capture d'écran.</p>
        </div>
      ) : (
        <section className="rounded-3xl bg-white p-5 shadow-sm">
          {c.statut !== "livree" && (
            <div className="mb-5 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-700 p-4 text-center text-white">
              <p className="text-xs uppercase tracking-widest text-orange-100">{c.statut === "en_attente" ? "En attente de validation" : "Arrivée estimée dans"}</p>
              <p className="text-4xl font-extrabold">{c.statut === "en_attente" ? "…" : remaining > 0 ? `~${remaining} min` : "bientôt !"}</p>
            </div>
          )}
          {c.statut === "livree" && (
            <div className="mb-5 rounded-2xl bg-green-50 p-4 text-center text-green-800">
              <PackageCheck className="mx-auto h-10 w-10" />
              <p className="mt-1 font-bold">Commande livrée. Bon appétit ! 😋</p>
            </div>
          )}

          {/* Barre de progression */}
          <div className="mb-6 h-2.5 overflow-hidden rounded-full bg-orange-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-green-500 transition-all duration-700"
              style={{ width: `${((idx + 1) / STEPS.length) * 100}%` }}
            />
          </div>

          <ol className="space-y-4">
            {STEPS.map((s, i) => {
              const done = i < idx;
              const cur = i === idx;
              return (
                <li key={s.key} className="flex items-center gap-4">
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition ${
                      done || cur ? s.color : "bg-stone-200 text-stone-400"
                    } ${cur ? "ring-4 ring-orange-200" : ""}`}
                  >
                    {done ? <Check className="h-5 w-5" /> : <s.Icon className="h-5 w-5" />}
                  </span>
                  <div className={done || cur ? "" : "opacity-45"}>
                    <p className="font-semibold text-stone-900">{s.label}</p>
                    <p className="text-xs text-stone-500">{s.desc}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {livreur && !rejected && (
        <section className="flex items-center gap-4 rounded-3xl bg-white p-5 shadow-sm">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 text-orange-600">
            <Bike className="h-6 w-6" />
          </span>
          <div className="flex-1">
            <p className="text-xs text-stone-500">Ton livreur</p>
            <p className="font-semibold text-stone-900">{livreur.nom}</p>
            <p className="text-sm text-stone-600">{livreur.numero}</p>
          </div>
          <a href={`tel:${livreur.numero.replace(/\s/g, "")}`} className="flex h-11 w-11 items-center justify-center rounded-full bg-orange-600 text-white" aria-label="Appeler le livreur">
            <Phone className="h-5 w-5" />
          </a>
        </section>
      )}

      <section className="rounded-3xl bg-white p-5 text-sm shadow-sm">
        <h2 className="mb-2 font-semibold text-stone-900">Détail</h2>
        <ul className="space-y-1 text-stone-600">
          {c.items.map((i) => (
            <li key={i.id} className="flex justify-between">
              <span>
                {i.qty}× {i.nom}
              </span>
              <span>{fcfa(i.prix * i.qty)}</span>
            </li>
          ))}
          {c.reduction > 0 && (
            <li className="flex justify-between text-green-600">
              <span>Réduction</span>
              <span>- {fcfa(c.reduction)}</span>
            </li>
          )}
          <li className="flex justify-between">
            <span>Livraison</span>
            <span>{c.frais_livraison ? fcfa(c.frais_livraison) : "Gratuite"}</span>
          </li>
        </ul>
        <p className="mt-2 flex justify-between border-t border-orange-100 pt-2 font-bold text-stone-900">
          <span>Total</span>
          <span className="text-orange-600">{fcfa(c.total)}</span>
        </p>
        <p className="mt-2 text-xs text-stone-500">
          Livraison : {c.quartier} · {c.adresse}
        </p>
      </section>

      <a href={wa} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-full bg-green-600 py-4 font-bold text-white shadow-lg shadow-green-200 active:scale-95">
        <MessageCircle className="h-5 w-5" /> Contacter Tata
      </a>

      {c.statut === "livree" && menu?.settings.modules.avis.actif && <ReviewForm nom={c.client_nom} />}
    </main>
  );
}

function ReviewForm({ nom }: { nom: string }) {
  const [note, setNote] = useState(5);
  const [texte, setTexte] = useState("");
  const [sent, setSent] = useState(false);
  const { reload } = useMenu();
  if (sent) return <p className="rounded-3xl bg-orange-100 p-5 text-center font-semibold text-orange-800">Merci pour ton avis ! ❤️</p>;
  return (
    <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
      <h2 className="font-semibold text-stone-900">Ton avis compte</h2>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => setNote(n)} aria-label={`${n} étoiles`}>
            <Star className={`h-8 w-8 ${n <= note ? "fill-orange-500 text-orange-500" : "text-stone-300"}`} />
          </button>
        ))}
      </div>
      <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={3} maxLength={300} placeholder="Dis-nous ce que tu as pensé…" className="w-full rounded-2xl border border-orange-100 px-4 py-3 text-sm" />
      <button
        onClick={async () => {
          if (texte.trim().length < 3) return toast("Écris au moins quelques mots", "err");
          await api.addAvis({ nom: nom.split(" ")[0], note, texte });
          setSent(true);
          reload();
        }}
        className="w-full rounded-full bg-orange-600 py-3 font-bold text-white"
      >
        Envoyer mon avis
      </button>
    </section>
  );
}
