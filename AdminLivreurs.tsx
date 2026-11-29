import { useState } from "react";
import { Bike, Phone, Plus, Trash2 } from "lucide-react";
import { toast } from "../components/Toaster";
import { QUARTIERS } from "../config";
import { api } from "../lib/api";
import { uid } from "../lib/format";
import type { Commande, Livreur } from "../lib/types";
import { formatPhone, isValidCongoPhone, normalizePhone } from "../lib/validation";
import { Btn, Card, inp } from "./ui";

export function AdminLivreurs({ livreurs, orders, refresh }: { livreurs: Livreur[]; orders: Commande[]; refresh: () => Promise<void> }) {
  const [nom, setNom] = useState("");
  const [numero, setNumero] = useState("");
  const [quartier, setQuartier] = useState("");

  const add = async () => {
    if (nom.trim().length < 2) return toast("Nom du livreur obligatoire", "err");
    if (!isValidCongoPhone(numero)) return toast("Numéro invalide (06 / 05 / 04 + 9 chiffres)", "err");
    try {
      await api.adminUpsert("livreurs", { id: uid(), nom: nom.trim(), numero: formatPhone(normalizePhone(numero)), quartier });
      setNom("");
      setNumero("");
      setQuartier("");
      toast("Livreur ajouté 🛵");
      await refresh();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <h2 className="font-bold text-stone-900">Ajouter un livreur</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom" className={inp} />
          <input value={numero} onChange={(e) => setNumero(e.target.value)} inputMode="tel" placeholder="Numéro 06 123 45 67" className={inp} />
          <select value={quartier} onChange={(e) => setQuartier(e.target.value)} className={inp}>
            <option value="">Quartier…</option>
            {QUARTIERS.map((q) => (
              <option key={q}>{q}</option>
            ))}
          </select>
        </div>
        <Btn onClick={add}>
          <Plus className="h-4 w-4" /> Ajouter
        </Btn>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        {livreurs.map((l) => {
          const actives = orders.filter((o) => o.livreur_id === l.id && (o.statut === "en_preparation" || o.statut === "en_livraison")).length;
          const done = orders.filter((o) => o.livreur_id === l.id && o.statut === "livree").length;
          return (
            <Card key={l.id} className="flex items-center gap-3 !p-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 text-orange-600">
                <Bike className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-stone-900">{l.nom}</p>
                <a href={`tel:${l.numero.replace(/\s/g, "")}`} className="flex items-center gap-1 text-sm text-stone-600">
                  <Phone className="h-3.5 w-3.5" /> {l.numero}
                </a>
                <p className="text-xs text-stone-500">
                  {l.quartier || "Tous quartiers"} · {actives} en cours · {done} livrées
                </p>
              </div>
              <button
                onClick={async () => {
                  if (!confirm(`Supprimer ${l.nom} ?`)) return;
                  await api.adminRemove("livreurs", l.id);
                  refresh();
                }}
                aria-label="Supprimer"
                className="rounded-full p-2 text-stone-400 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </Card>
          );
        })}
      </div>
      {livreurs.length === 0 && <p className="py-8 text-center text-stone-500">Aucun livreur. Ajoute-en un pour l'assigner aux commandes.</p>}
      <p className="text-xs text-stone-500">Assigne un livreur depuis l'onglet « Commandes » : son numéro s'affiche alors dans le suivi du client.</p>
    </div>
  );
}
