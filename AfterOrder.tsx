import { useState } from "react";
import { Bell, CheckCircle2 } from "lucide-react";
import { Fingerprint } from "./icons";
import { enableNotifications, type NotifResult } from "../lib/push";
import { lockInfo, shouldPromptSetup, snoozeSetup } from "../lib/lock";
import { saveProfile, type Profile } from "../lib/profile";
import { LockSetup } from "./AppLock";
import { toast } from "./Toaster";

/** Page « Commande reçue » : activer les notifications + commander plus vite la prochaine fois (Face ID / PIN). */
export function AfterOrder({ numero, phone, profile }: { numero: string; phone: string; profile: Profile }) {
  const [whatsapp, setWhatsapp] = useState(true);
  const [notif, setNotif] = useState<NotifResult | "">("");
  const [busy, setBusy] = useState(false);
  const [setup, setSetup] = useState(false);
  const [quick, setQuick] = useState(lockInfo("client").enabled);

  const activate = async () => {
    setBusy(true);
    const r = await enableNotifications(numero, phone, whatsapp);
    setBusy(false);
    setNotif(r);
    if (r === "ok") toast("Notifications activées 🔔");
  };

  const activateQuick = () => {
    saveProfile(profile); // enregistré SUR l'appareil uniquement
    if (lockInfo("client").enabled) {
      setQuick(true);
      toast("Infos enregistrées sur cet appareil ✅");
    } else setSetup(true);
  };

  return (
    <div className="mt-5 space-y-3 text-left">
      <div className="rounded-2xl border border-orange-100 p-4">
        <p className="flex items-center gap-2 font-bold text-stone-900">
          <Bell className="h-5 w-5 text-orange-600" /> Être prévenu(e) de ta commande
        </p>
        <p className="mt-1 text-xs text-stone-500">Notification quand elle passe « En préparation » puis « En livraison ».</p>
        <label className="mt-3 flex items-center gap-2 text-sm text-stone-700">
          <input type="checkbox" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} className="h-4 w-4 accent-orange-600" />
          Aussi par message WhatsApp au {phone}
        </label>
        {notif === "ok" ? (
          <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-green-700">
            <CheckCircle2 className="h-5 w-5" /> C'est activé !
          </p>
        ) : (
          <button onClick={activate} disabled={busy} className="mt-3 w-full rounded-full bg-orange-600 py-3 text-sm font-bold text-white active:scale-95 disabled:opacity-60">
            {busy ? "Activation…" : "🔔 Activer les notifications"}
          </button>
        )}
        {notif === "denied" && <p className="mt-2 text-xs text-stone-500">Notifications bloquées dans les réglages du téléphone. {whatsapp ? "Tu seras quand même prévenu(e) par WhatsApp." : ""}</p>}
        {notif === "error" && <p className="mt-2 text-xs text-red-600">Impossible d'activer pour le moment. Tu peux suivre ta commande dans « Suivi ».</p>}
      </div>

      {(quick || shouldPromptSetup("client") || lockInfo("client").enabled) && (
        <div className="rounded-2xl border border-orange-100 p-4">
          <p className="flex items-center gap-2 font-bold text-stone-900">
            <Fingerprint className="h-5 w-5 text-orange-600" /> Commander en 1 clic la prochaine fois
          </p>
          <p className="mt-1 text-xs text-stone-500">Ton nom, ton numéro et ton adresse restent sur ton téléphone, protégés par Face ID / empreinte ou un code PIN.</p>
          {quick ? (
            <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-green-700">
              <CheckCircle2 className="h-5 w-5" /> Activé sur cet appareil
            </p>
          ) : (
            <button onClick={activateQuick} className="mt-3 w-full rounded-full border-2 border-orange-600 py-3 text-sm font-bold text-orange-700 active:scale-95">
              Activer Face ID / Empreinte
            </button>
          )}
        </div>
      )}

      {setup && (
        <LockSetup
          scope="client"
          intro="Pour retrouver tes infos de livraison en 1 seul clic, sans rien retaper."
          onDone={() => {
            setSetup(false);
            setQuick(true);
            toast("Verrouillage activé ✅");
          }}
          onSkip={() => {
            snoozeSetup("client");
            setSetup(false);
          }}
        />
      )}
    </div>
  );
}
