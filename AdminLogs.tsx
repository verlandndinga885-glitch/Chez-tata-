import { useState } from "react";
import { Mail, ShieldAlert } from "lucide-react";
import { api } from "../lib/api";
import { dateFr, fcfa } from "../lib/format";
import type { EmailLog, PaymentLog, SecurityLog } from "../lib/types";
import { usePoll } from "../lib/usePoll";
import { Card } from "./ui";

const COLORS: Record<PaymentLog["resultat"], string> = {
  accepte: "bg-amber-100 text-amber-800",
  valide: "bg-green-100 text-green-800",
  refuse: "bg-red-100 text-red-800",
  rejete: "bg-red-100 text-red-800",
};

export function AdminLogs() {
  const [payments, setPayments] = useState<PaymentLog[]>([]);
  const [emails, setEmails] = useState<EmailLog[]>([]);
  const [security, setSecurity] = useState<SecurityLog[]>([]);
  usePoll(async () => {
    try {
      const r = await api.adminLogs();
      setPayments(r.payments);
      setEmails(r.emails);
      setSecurity(await api.adminSecurityLogs());
    } catch {
      /* ignore */
    }
  }, 8000);

  const alerte = (a: string) => /bloque|echec|refuse|rejete|fraude/.test(a);
  return (
    <div className="space-y-4">
      <Card>
        <h2 className="mb-1 flex items-center gap-2 font-bold text-stone-900">
          <ShieldAlert className="h-5 w-5 text-orange-600" /> security_logs <span className="text-xs font-normal text-stone-500">(qui · quand · IP · action)</span>
        </h2>
        {security.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500">Aucune action enregistrée pour le moment.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="text-stone-500">
                <tr>
                  <th className="pb-2">Date</th>
                  <th>Qui</th>
                  <th>IP</th>
                  <th>Action</th>
                  <th>Détail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {security.slice(0, 120).map((l) => (
                  <tr key={l.id} className="align-top">
                    <td className="py-2 pr-2 whitespace-nowrap text-stone-500">{dateFr(l.created_at)}</td>
                    <td className="pr-2">{l.qui}</td>
                    <td className="pr-2 font-mono">{l.ip || "—"}</td>
                    <td className="pr-2">
                      <span className={`rounded-full px-2 py-0.5 font-bold ${alerte(l.action) ? "bg-red-100 text-red-800" : "bg-stone-100 text-stone-700"}`}>{l.action}</span>
                    </td>
                    <td className="max-w-xs truncate font-mono text-[11px] text-stone-500">{JSON.stringify(l.detail)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 flex items-center gap-2 font-bold text-stone-900">
          <ShieldAlert className="h-5 w-5 text-orange-600" /> payments_logs <span className="text-xs font-normal text-stone-500">(chaque tentative de paiement)</span>
        </h2>
        {payments.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500">Aucun log pour le moment.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="text-stone-500">
                <tr>
                  <th className="pb-2">Date</th>
                  <th>Commande</th>
                  <th>Téléphone</th>
                  <th>Montant</th>
                  <th>Code</th>
                  <th>Résultat</th>
                  <th>Raison</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {payments.slice(0, 150).map((l) => (
                  <tr key={l.id} className="align-top">
                    <td className="py-2 pr-2 whitespace-nowrap text-stone-500">{dateFr(l.created_at)}</td>
                    <td className="pr-2 font-mono">{l.commande_numero}</td>
                    <td className="pr-2">{l.client_numero}</td>
                    <td className="pr-2 whitespace-nowrap">{fcfa(l.montant)}</td>
                    <td className="pr-2 font-mono">{l.code_transaction}</td>
                    <td className="pr-2">
                      <span className={`rounded-full px-2 py-0.5 font-bold ${COLORS[l.resultat]}`}>{l.resultat}</span>
                    </td>
                    <td className="text-stone-600">{l.raison}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-1 flex items-center gap-2 font-bold text-stone-900">
          <Mail className="h-5 w-5 text-orange-600" /> E-mails envoyés à l'admin
        </h2>
        <p className="mb-3 text-xs text-stone-500">Un e-mail à chaque commande et à chaque paiement.</p>
        {emails.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500">Aucun e-mail pour le moment.</p>
        ) : (
          <ul className="space-y-2">
            {emails.slice(0, 40).map((e) => (
              <li key={e.id} className="rounded-xl bg-stone-50 p-3 text-sm">
                <p className="font-semibold text-stone-900">{e.sujet}</p>
                <p className="text-[11px] text-stone-500">
                  À : {e.to} · {dateFr(e.created_at)}
                </p>
                <p className="mt-1 whitespace-pre-line text-xs text-stone-600">{e.corps}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
