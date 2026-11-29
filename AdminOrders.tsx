import { useMemo, useState } from "react";
import { Bike, Check, Eye, Flame, Image as ImageIcon, KeyRound, MessageCircle, Phone, Truck, X } from "lucide-react";
import { toast } from "../components/Toaster";
import { ADMIN_EMAIL } from "../config";
import { api, type AdminAction } from "../lib/api";
import { dateFr, dayKey, fcfa, waLink } from "../lib/format";
import type { Commande, Livreur, Statut } from "../lib/types";
import { STATUT_LABEL } from "../pages/Track";
import { Btn, Card, Modal, inp } from "./ui";

const BADGE: Record<Statut, string> = {
  en_attente: "bg-amber-100 text-amber-800",
  en_preparation: "bg-orange-100 text-orange-800",
  en_livraison: "bg-lime-100 text-lime-800",
  livree: "bg-green-100 text-green-800",
  rejetee: "bg-red-100 text-red-800",
};

interface Props {
  orders: Commande[];
  livreurs: Livreur[];
  refresh: () => Promise<void>;
  whatsapp: string;
  unlocked: boolean;
  unlock: () => void;
}

export function AdminOrders({ orders, livreurs, refresh, whatsapp, unlocked, unlock }: Props) {
  const [statut, setStatut] = useState<"all" | Statut>("all");
  const [day, setDay] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const [proof, setProof] = useState("");
  const [codeModal, setCodeModal] = useState<null | { id: string; action: AdminAction }>(null);

  const list = useMemo(() => {
    const s = search.trim().toLowerCase();
    return orders.filter(
      (o) =>
        (statut === "all" || o.statut === statut) &&
        (!day || dayKey(o.created_at) === day) &&
        (!s || [o.numero, o.client_nom, o.client_numero, o.code_transaction, o.quartier].some((v) => v.toLowerCase().includes(s)))
    );
  }, [orders, statut, day, search]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length };
    orders.forEach((o) => (c[o.statut] = (c[o.statut] || 0) + 1));
    return c;
  }, [orders]);

  const run = async (id: string, action: AdminAction) => {
    if (action === "valider" && !unlocked) return setCodeModal({ id, action });
    setBusy(id + action);
    try {
      await api.adminAction(id, action);
      toast(
        action === "valider" ? "Paiement validé → En préparation ✅" : action === "rejeter" ? "Commande rejetée" : action === "livraison" ? "En livraison 🛵" : "Commande livrée ✅"
      );
      await refresh();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy("");
    }
  };

  const assign = async (id: string, lid: string) => {
    try {
      await api.adminAssign(id, lid || null);
      toast(lid ? "Livreur assigné" : "Livreur retiré");
      await refresh();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          {(["all", "en_attente", "en_preparation", "en_livraison", "livree", "rejetee"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatut(s)}
              className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                statut === s ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200"
              }`}
            >
              {s === "all" ? "Toutes" : STATUT_LABEL[s]} <span className="ml-1 opacity-60">{counts[s] || 0}</span>
            </button>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Chercher : nom, téléphone, code transaction, N° commande…" className={inp} />
          <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={inp} />
          {day && (
            <Btn tone="ghost" onClick={() => setDay("")}>
              <X className="h-4 w-4" /> Tous les jours
            </Btn>
          )}
        </div>
      </Card>

      {list.length === 0 && (
        <Card className="py-12 text-center text-stone-500">
          <p className="text-4xl">📭</p>
          <p className="mt-2 font-semibold">Aucune commande</p>
        </Card>
      )}

      {list.map((o) => (
        <Card key={o.id} className={o.statut === "en_attente" ? "border-amber-300 ring-2 ring-amber-100" : ""}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-lg font-bold text-stone-900">{o.numero}</p>
              <p className="text-xs text-stone-500">{dateFr(o.created_at)}</p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${BADGE[o.statut]}`}>{STATUT_LABEL[o.statut]}</span>
              <span className="text-xl font-extrabold text-orange-600">{fcfa(o.total)}</span>
            </div>
          </div>

          <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div className="space-y-1">
              <p className="font-semibold text-stone-900">{o.client_nom}</p>
              <p className="flex items-center gap-2 text-stone-600">
                <Phone className="h-4 w-4" />
                <a href={`tel:${o.client_numero}`} className="underline">
                  {o.client_numero}
                </a>
                <a href={waLink(`242${o.client_numero.slice(1)}`, `Bonjour ${o.client_nom}, ici Chez Tata (commande ${o.numero}).`)} target="_blank" rel="noreferrer" className="text-green-600" aria-label="WhatsApp client">
                  <MessageCircle className="h-4 w-4" />
                </a>
              </p>
              <p className="text-stone-600">
                📍 <b>{o.quartier}</b> — {o.adresse}
              </p>
              {o.note && <p className="rounded-lg bg-stone-50 px-2 py-1 text-xs italic text-stone-600">« {o.note} »</p>}
            </div>
            <div className="space-y-1">
              <ul className="text-stone-700">
                {o.items.map((i) => (
                  <li key={i.id}>
                    {i.qty}× {i.nom}
                  </li>
                ))}
              </ul>
              <p className="text-xs text-stone-500">
                Sous-total {fcfa(o.sous_total)}
                {o.reduction > 0 && ` · réduction -${fcfa(o.reduction)}`} · livraison {o.frais_livraison ? fcfa(o.frais_livraison) : "offerte"}
                {o.promo_code && ` · code ${o.promo_code}`}
                {o.fidelite && " · 🎁 fidélité"}
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-stone-50 p-3 text-sm">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-stone-500">Paiement · {o.mode_paiement === "airtel_money" ? "Airtel Money" : "MTN MoMo"}</p>
              <p className="font-mono font-bold text-stone-900">{o.code_transaction}</p>
              <p className="text-xs text-stone-500">Depuis : {o.paiement_numero}</p>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                o.paiement_statut === "valide" ? "bg-green-100 text-green-800" : o.paiement_statut === "rejete" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"
              }`}
            >
              {o.paiement_statut === "valide" ? "Payé ✓" : o.paiement_statut === "rejete" ? "Rejeté" : "À vérifier"}
            </span>
            <button
              onClick={() => (o.preuve_url ? setProof(o.preuve_url) : toast("Capture indisponible", "err"))}
              className="ml-auto flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-stone-700 shadow-sm hover:bg-orange-50"
            >
              {o.preuve_url ? <img src={o.preuve_url} alt="" className="h-9 w-9 rounded-md object-cover" /> : <ImageIcon className="h-4 w-4" />}
              <Eye className="h-4 w-4" /> Voir la capture
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {o.statut === "en_attente" && (
              <>
                <Btn tone="green" disabled={!!busy} onClick={() => run(o.id, "valider")}>
                  <Check className="h-4 w-4" /> Valider Paiement
                </Btn>
                <Btn tone="red" disabled={!!busy} onClick={() => run(o.id, "rejeter")}>
                  <X className="h-4 w-4" /> Rejeter
                </Btn>
              </>
            )}
            {o.statut === "rejetee" && (
              <Btn tone="ghost" disabled={!!busy} onClick={() => run(o.id, "valider")}>
                <Check className="h-4 w-4" /> Finalement valider
              </Btn>
            )}
            {o.statut === "en_livraison" && (
              <Btn tone="ghost" disabled={!!busy} onClick={() => run(o.id, "preparation")}>
                <Flame className="h-4 w-4" /> Repasser en préparation
              </Btn>
            )}
            {o.statut === "en_preparation" && (
              <Btn tone="orange" disabled={!!busy} onClick={() => run(o.id, "livraison")}>
                <Truck className="h-4 w-4" /> Passer en Livraison
              </Btn>
            )}
            {(o.statut === "en_preparation" || o.statut === "en_livraison") && (
              <Btn tone="dark" disabled={!!busy} onClick={() => run(o.id, "livree")}>
                <Check className="h-4 w-4" /> Marquer Livrée
              </Btn>
            )}
            <div className="ml-auto flex items-center gap-2">
              <Bike className="h-4 w-4 text-stone-500" />
              <select value={o.livreur_id || ""} onChange={(e) => assign(o.id, e.target.value)} className={inp + " !w-auto !py-2 text-xs"}>
                <option value="">Aucun livreur</option>
                {livreurs.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nom} · {l.quartier}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Card>
      ))}

      {proof && (
        <Modal title="Capture du SMS" onClose={() => setProof("")}>
          <img src={proof} alt="Preuve de paiement" className="w-full rounded-xl" />
          <a href={proof} target="_blank" rel="noreferrer" className="mt-3 block text-center text-sm font-semibold text-orange-600 underline">
            Ouvrir en grand
          </a>
        </Modal>
      )}

      {codeModal && (
        <CodeModal
          onClose={() => setCodeModal(null)}
          onOk={() => {
            const m = codeModal;
            setCodeModal(null);
            unlock();
            run(m.id, m.action);
          }}
          whatsapp={whatsapp}
        />
      )}
    </div>
  );
}

function CodeModal({ onClose, onOk }: { onClose: () => void; onOk: () => void; whatsapp: string }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const email = ADMIN_EMAIL;
  const check = async () => {
    setBusy(true);
    setErr("");
    try {
      await api.adminLogin(email, code);
      onOk();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Confirmer avec ton mot de passe" onClose={onClose}>
      <p className="mb-3 flex items-start gap-2 text-sm text-stone-600">
        <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" /> Pour valider un paiement, entre ton mot de passe admin. Il reste actif 10 minutes.
      </p>
      <input
        autoFocus
        value={code}
        onChange={(e) => setCode(e.target.value.slice(0, 72))}
        onKeyDown={(e) => e.key === "Enter" && code.length >= 6 && check()}
        type="password"
        autoComplete="current-password"
        placeholder="••••••••••"
        className={inp}
      />
      {err && <p className="mt-2 text-sm font-semibold text-red-600">{err}</p>}
      <Btn tone="green" className="mt-4 w-full" disabled={code.length < 6 || busy} onClick={check}>
        Confirmer et valider
      </Btn>
    </Modal>
  );
}
