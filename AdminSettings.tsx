import { useState } from "react";
import { ImagePlus, KeyRound, Save } from "lucide-react";
import { LockSetup } from "../components/AppLock";
import { toast } from "../components/Toaster";
import { disableLock, lockInfo, snoozeSetup } from "../lib/lock";
import { api } from "../lib/api";
import type { Settings } from "../lib/types";
import { isValidCongoPhone, passwordIssue } from "../lib/validation";
import { useMenu } from "../store/menu";
import { Btn, Card, Label, inp } from "./ui";

export function AdminSettings() {
  const { menu, reload } = useMenu();
  const [s, setS] = useState<Settings | null>(menu?.settings || null);
  const [saving, setSaving] = useState(false);
  const [c1, setC1] = useState("");
  const [c2, setC2] = useState("");
  const [lockOpen, setLockOpen] = useState(false);
  const [, bump] = useState(0);

  if (!s) return null;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v });

  const upImg = async (k: "hero_url" | "promo_url", f: File) => {
    try {
      set(k, await api.adminUploadImage(f));
      toast("Photo chargée : pense à enregistrer");
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  const save = async () => {
    if (!isValidCongoPhone(s.airtel_numero)) return toast("Numéro Airtel Money invalide", "err");
    if (!isValidCongoPhone(s.mtn_numero)) return toast("Numéro MTN MoMo invalide", "err");
    if (s.frais_livraison < 0 || s.seuil_gratuit < 0) return toast("Montants invalides", "err");
    setSaving(true);
    try {
      await api.adminSaveSettings(s);
      await reload();
      toast("Paramètres enregistrés ✅");
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setSaving(false);
    }
  };

  const changeCode = async () => {
    const issue = passwordIssue(c1);
    if (issue) return toast(issue, "err");
    if (c1 !== c2) return toast("Les deux mots de passe ne correspondent pas", "err");
    try {
      await api.adminChangeCode(c1);
      setC1("");
      setC2("");
      toast("Mot de passe modifié 🔐");
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <h2 className="font-bold text-stone-900">Numéros de paiement Chez Tata</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Airtel Money</Label>
            <input value={s.airtel_numero} onChange={(e) => set("airtel_numero", e.target.value)} inputMode="tel" className={inp} />
          </div>
          <div>
            <Label>MTN MoMo</Label>
            <input value={s.mtn_numero} onChange={(e) => set("mtn_numero", e.target.value)} inputMode="tel" className={inp} />
          </div>
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-stone-900">Livraison</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label hint="(FCFA)">Frais de livraison</Label>
            <input value={s.frais_livraison} onChange={(e) => set("frais_livraison", Number(e.target.value.replace(/\D/g, "")))} inputMode="numeric" className={inp} />
          </div>
          <div>
            <Label hint="(FCFA)">Gratuite au-dessus de</Label>
            <input value={s.seuil_gratuit} onChange={(e) => set("seuil_gratuit", Number(e.target.value.replace(/\D/g, "")))} inputMode="numeric" className={inp} />
          </div>
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-stone-900">Horaires & contact</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Ouverture</Label>
            <input type="time" value={s.ouverture} onChange={(e) => set("ouverture", e.target.value)} className={inp} />
          </div>
          <div>
            <Label>Fermeture</Label>
            <input type="time" value={s.fermeture} onChange={(e) => set("fermeture", e.target.value)} className={inp} />
          </div>
        </div>
        <div>
          <Label>Adresse</Label>
          <input value={s.adresse} onChange={(e) => set("adresse", e.target.value)} className={inp} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label hint="(format 242050000000)">WhatsApp</Label>
            <input value={s.whatsapp} onChange={(e) => set("whatsapp", e.target.value.replace(/\D/g, ""))} inputMode="numeric" className={inp} />
          </div>
          <div>
            <Label>E-mail affiché</Label>
            <input value={s.email} onChange={(e) => set("email", e.target.value)} type="email" className={inp} />
          </div>
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-stone-900">Photos du site</h2>
        <p className="text-xs text-stone-500">Choisis une photo depuis ton téléphone ou ton PC : elle remplace l'image d'accueil. Laisse vide pour garder l'image par défaut.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {([
            ["hero_url", "Photo principale (accueil)"],
            ["promo_url", "Photo de la bannière promo"],
          ] as const).map(([k, label]) => (
            <div key={k}>
              <Label>{label}</Label>
              {s[k] && <img src={s[k]} alt="" className="mb-2 h-24 w-full rounded-xl object-cover" />}
              <div className="flex gap-2">
                <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-orange-300 px-3 py-2.5 text-sm font-semibold text-orange-700">
                  <ImagePlus className="h-4 w-4" /> Changer la photo
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upImg(k, e.target.files[0])} />
                </label>
                {s[k] && (
                  <button onClick={() => set(k, "")} className="rounded-xl border border-stone-200 px-3 text-sm text-stone-600">
                    Retirer
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-stone-900">Applications à télécharger (page /telecharger)</h2>
        <p className="text-xs text-stone-500">Colle ici le lien de chaque fichier (APK, App Store / TestFlight, MSI). Tant qu'un lien est vide, le bouton affiche « Bientôt disponible ».</p>
        <div>
          <Label>Lien Android (.apk)</Label>
          <input value={s.apk_url} onChange={(e) => set("apk_url", e.target.value.trim())} placeholder="https://www.cheztata.cg/downloads/ChezTata.apk" className={inp} />
        </div>
        <div>
          <Label>Lien iPhone (App Store ou TestFlight)</Label>
          <input value={s.ios_url} onChange={(e) => set("ios_url", e.target.value.trim())} placeholder="https://apps.apple.com/..." className={inp} />
        </div>
        <div>
          <Label>Lien Windows (.msi ou .exe)</Label>
          <input value={s.windows_url} onChange={(e) => set("windows_url", e.target.value.trim())} placeholder="https://www.cheztata.cg/downloads/ChezTata.msi" className={inp} />
        </div>
        <div>
          <Label>Offre affichée en bas de la page (laisse vide pour la masquer)</Label>
          <input value={s.dl_offre} onChange={(e) => set("dl_offre", e.target.value.slice(0, 120))} placeholder="1 Jus de Gingembre OFFERT avec le code : TATA10" className={inp} />
          <p className="mt-1 text-xs text-stone-500">Crée aussi le code correspondant dans Modules → Code promo (il applique un pourcentage de réduction).</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Version</Label>
            <input value={s.app_version} onChange={(e) => set("app_version", e.target.value)} className={inp} />
          </div>
          <div>
            <Label>Dernière mise à jour</Label>
            <input type="date" value={s.app_maj} onChange={(e) => set("app_maj", e.target.value)} className={inp} />
          </div>
          <div>
            <Label>Poids Android</Label>
            <input value={s.apk_taille} onChange={(e) => set("apk_taille", e.target.value)} className={inp} />
          </div>
          <div>
            <Label>Poids iPhone</Label>
            <input value={s.ios_taille} onChange={(e) => set("ios_taille", e.target.value)} className={inp} />
          </div>
          <div>
            <Label>Poids Windows</Label>
            <input value={s.windows_taille} onChange={(e) => set("windows_taille", e.target.value)} className={inp} />
          </div>
        </div>
      </Card>

      <Btn className="w-full" onClick={save} disabled={saving}>
        <Save className="h-4 w-4" /> {saving ? "Enregistrement…" : "Enregistrer les paramètres"}
      </Btn>

      <Card className="space-y-3">
        <h2 className="flex items-center gap-2 font-bold text-stone-900">
          <KeyRound className="h-5 w-5 text-orange-600" /> Verrouillage de cet appareil (Face ID / Empreinte / PIN)
        </h2>
        <p className="text-xs text-stone-500">
          Après ta 1re connexion, tu rouvres l'admin avec ton visage ou ton empreinte (ou un PIN à 4 chiffres). Le mot de passe reste TOUJOURS demandé pour valider un paiement.
        </p>
        {lockInfo("admin").enabled ? (
          <Btn
            tone="dark"
            onClick={() => {
              disableLock("admin");
              bump((n) => n + 1);
              toast("Verrouillage désactivé");
            }}
          >
            Désactiver le verrouillage ({lockInfo("admin").mode === "bio" ? "Face ID / Empreinte" : "PIN"})
          </Btn>
        ) : (
          <Btn onClick={() => setLockOpen(true)}>Activer Face ID / Empreinte / PIN</Btn>
        )}
        {lockOpen && (
          <LockSetup
            scope="admin"
            onDone={() => {
              setLockOpen(false);
              bump((n) => n + 1);
              toast("Verrouillage activé ✅");
            }}
            onSkip={() => {
              snoozeSetup("admin");
              setLockOpen(false);
            }}
          />
        )}
      </Card>

      <Card className="space-y-3 border-orange-300">
        <h2 className="flex items-center gap-2 font-bold text-stone-900">
          <KeyRound className="h-5 w-5 text-orange-600" /> Changer le mot de passe admin
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input value={c1} onChange={(e) => setC1(e.target.value.slice(0, 72))} type="password" autoComplete="new-password" placeholder="Nouveau mot de passe (10 caractères min., lettres + chiffres)" className={inp} />
          <input value={c2} onChange={(e) => setC2(e.target.value.slice(0, 72))} type="password" autoComplete="new-password" placeholder="Confirmer le mot de passe" className={inp} />
        </div>
        <Btn tone="dark" onClick={changeCode}>
          Modifier le mot de passe
        </Btn>
        <p className="text-xs text-stone-500">Ne le partage avec personne. Évite les dates de naissance et les suites (123456).</p>
      </Card>
    </div>
  );
}
