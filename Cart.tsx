import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, Camera, Check, CheckCircle2, Copy, Gift, Loader2, Minus, Plus, ShieldCheck, Tag, Trash2 } from "lucide-react";
import { AfterOrder } from "../components/AfterOrder";
import { LockScreen } from "../components/AppLock";
import { Captcha } from "../components/Captcha";
import { Fingerprint } from "../components/icons";
import { FoodImg } from "../components/FoodImg";
import { toast } from "../components/Toaster";
import { QUARTIERS } from "../config";
import { api } from "../lib/api";
import { fcfa, newOrderNumber, waLink } from "../lib/format";
import { quote } from "../lib/pricing";
import { go, href } from "../lib/router";
import { saveMyOrder } from "../lib/myOrders";
import { lockInfo } from "../lib/lock";
import { isNetworkError, queueOrder } from "../lib/offlineQueue";
import { getProfile } from "../lib/profile";
import type { Commande, ModePaiement, Promo } from "../lib/types";
import { formatPhone, isValidCongoPhone, normalizePhone, normalizeTx, validateImage, validateTx } from "../lib/validation";
import { useCart, useCartLines } from "../store/cart";
import { useMenu } from "../store/menu";

type Step = 1 | 2 | 3 | 4;

const inputCls =
  "w-full rounded-2xl border border-orange-100 bg-white px-4 py-3 text-sm text-stone-900 placeholder-stone-400 transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100";

export default function CartPage() {
  const { menu } = useMenu();
  const { add, dec, remove, clear } = useCart();
  const lines = useCartLines();

  const [step, setStep] = useState<Step>(1);
  const [numero] = useState(newOrderNumber); // référence réservée dès l'ouverture : TATA-XXXXXX
  const [form, setForm] = useState({ nom: "", tel: "", quartier: "", adresse: "", note: "" });
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<Promo | null>(null);
  const [fid, setFid] = useState(false);
  const [mode, setMode] = useState<ModePaiement>("mtn_momo");
  const [payer, setPayer] = useState("");
  const [tx, setTx] = useState("");
  const [montant, setMontant] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Commande | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [queued, setQueued] = useState<{ numero: string; total: number } | null>(null); // commande gardée hors-ligne
  const [fails, setFails] = useState(0); // refus consécutifs → question de sécurité après 2 échecs
  const [captchaOk, setCaptchaOk] = useState(false);
  const [askUnlock, setAskUnlock] = useState(false);
  const profile = getProfile();

  const settings = menu?.settings;
  const q = useMemo(
    () =>
      settings
        ? quote({ lines: lines.map((l) => ({ prix: l.plat.prix, qty: l.qty })), settings, promo, fideliteDispo: fid })
        : null,
    [lines, settings, promo, fid]
  );

  // Fidélité : vérifie dès que le numéro est valide
  useEffect(() => {
    let alive = true;
    if (settings?.modules.fidelite.actif && isValidCongoPhone(form.tel)) {
      api.loyaltyAvailable(form.tel).then((ok) => alive && setFid(ok));
    } else setFid(false);
    return () => {
      alive = false;
    };
  }, [form.tel, settings?.modules.fidelite.actif]);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview]
  );

  if (!menu || !settings || !q) {
    return <div className="mx-auto max-w-2xl p-8 text-center text-stone-500">Chargement…</div>;
  }

  const hasUnavailable = lines.some((l) => !l.plat.disponible);
  const setF = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const applyProfile = () => {
    if (profile) setForm((f) => ({ ...f, nom: profile.nom, tel: profile.tel, quartier: profile.quartier, adresse: profile.adresse }));
  };
  const fillProfile = () => (lockInfo("client").enabled ? setAskUnlock(true) : applyProfile());

  const fin = done
    ? { numero: done.numero, total: done.total, eta: `~${done.eta_minutes} min`, queued: false }
    : queued
      ? { numero: queued.numero, total: queued.total, eta: "30-45 min", queued: true }
      : null;

  /* ---------- Étape 4 : succès ---------- */
  if (step === 4 && fin) {
    return (
      <main className="mx-auto max-w-lg px-4 py-8">
        <div className="rounded-[2rem] bg-white p-7 text-center shadow-xl shadow-orange-200/60 animate-[rise_.5s_ease]">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-orange-100">
            <CheckCircle2 className="h-12 w-12 text-orange-600" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-bold text-stone-900">{fin.queued ? "Commande enregistrée !" : "Commande reçue !"}</h1>
          <p className="mt-1 text-stone-600">
            {fin.queued ? "Pas de réseau : elle partira toute seule dès que la connexion revient. Garde l'appli installée." : "En attente de validation de ton paiement par Tata."}
          </p>

          <div className="mt-6 rounded-2xl bg-orange-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-orange-700">Numéro de commande</p>
            <p className="mt-1 font-mono text-2xl font-bold text-stone-900">{fin.numero}</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-stone-50 p-3">
              <p className="text-stone-500">Temps estimé</p>
              <p className="font-bold text-stone-900">{fin.eta}</p>
            </div>
            <div className="rounded-2xl bg-stone-50 p-3">
              <p className="text-stone-500">Total payé</p>
              <p className="font-bold text-stone-900">{fcfa(fin.total)}</p>
            </div>
          </div>
          <p className="mt-4 text-xs text-stone-500">Garde ce numéro. Le temps démarre dès que ton paiement est validé (quelques minutes).</p>

          {!fin.queued && <AfterOrder numero={fin.numero} phone={normalizePhone(form.tel)} profile={{ nom: form.nom, tel: formatPhone(form.tel), quartier: form.quartier, adresse: form.adresse }} />}

          <button
            onClick={() => go(`/suivi/${fin.numero}`)}
            className="mt-6 w-full rounded-full bg-orange-600 py-4 font-bold text-white shadow-lg shadow-orange-300 transition hover:bg-orange-700 active:scale-95"
          >
            Suivre ma commande
          </button>
          <a
            href={waLink(settings.whatsapp, `Bonjour Chez Tata, ma commande ${fin.numero} (${fcfa(fin.total)}) vient d'être envoyée.`)}
            target="_blank"
            rel="noreferrer"
            className="mt-3 block w-full rounded-full border-2 border-green-600 py-3.5 font-semibold text-green-700"
          >
            Prévenir Tata sur WhatsApp
          </a>
        </div>
      </main>
    );
  }

  /* ---------- Panier vide ---------- */
  if (lines.length === 0) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-7xl">🛒</p>
        <h1 className="mt-4 font-display text-2xl font-bold">Ton panier est vide</h1>
        <p className="mt-1 text-stone-500">Ajoute de bons petits plats pour commencer.</p>
        <a href={href("/menu")} className="mt-6 inline-block rounded-full bg-orange-600 px-7 py-3.5 font-bold text-white shadow-lg shadow-orange-300">
          Voir le menu
        </a>
      </main>
    );
  }

  /* ---------- Actions ---------- */
  const applyPromo = async () => {
    const p = await api.checkPromo(promoInput);
    if (!p) {
      setPromo(null);
      toast("Code promo invalide ou expiré", "err");
    } else {
      setPromo(p);
      toast(`Code ${p.code} appliqué : -${p.reduction}%`);
    }
  };

  const goStep2 = () => {
    if (hasUnavailable) return toast("Retire les plats épuisés de ton panier", "err");
    setStep(2);
    window.scrollTo({ top: 0 });
  };

  const goStep3 = () => {
    const e: Record<string, string> = {};
    if (form.nom.trim().length < 2) e.nom = "Entre ton nom.";
    if (!isValidCongoPhone(form.tel)) e.tel = "Numéro invalide : 06 / 05 / 04 + 9 chiffres (ex : 06 123 45 67).";
    if (!form.quartier) e.quartier = "Choisis ton quartier.";
    if (form.adresse.trim().length < 5) e.adresse = "Précise l'adresse (rue, repère, numéro).";
    setFieldErr(e);
    if (Object.keys(e).length) return;
    setStep(3);
    window.scrollTo({ top: 0 });
  };

  const onFile = (f: File | null) => {
    if (!f) return;
    const err = validateImage(f);
    if (err) return toast(err, "err");
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const submit = async () => {
    setError("");
    const e: Record<string, string> = {};
    if (!isValidCongoPhone(payer)) e.payer = "Numéro Mobile Money invalide (06 / 05 / 04 + 9 chiffres).";
    const txErr = validateTx(tx);
    if (txErr) e.tx = txErr;
    const amount = Number(montant.replace(/\D/g, ""));
    if (!amount) e.montant = "Entre le montant que tu as envoyé.";
    if (!file) e.file = "Ajoute la capture d'écran du SMS de confirmation.";
    setFieldErr(e);
    if (Object.keys(e).length) return;
    if (fails >= 2 && !captchaOk) return setError("Réponds d'abord à la question de sécurité ci-dessous.");

    setSubmitting(true);
    const input = {
      numero,
      client_nom: form.nom,
      client_numero: normalizePhone(form.tel),
      quartier: form.quartier,
      adresse: form.adresse,
      note: form.note,
      items: lines.map((l) => ({ id: l.plat.id, qty: l.qty })),
      promo_code: promo?.code || null,
      mode_paiement: mode,
      paiement_numero: normalizePhone(payer),
      code_transaction: normalizeTx(tx),
      montant: amount,
    };
    try {
      if (!navigator.onLine) throw new Error("hors-ligne : failed to fetch");
      const proof = await api.uploadProof(file!);
      const cmd = await api.createOrder({ ...input, preuve_url: proof });
      saveMyOrder({ numero: cmd.numero, phone: input.client_numero, total: cmd.total, date: new Date().toISOString() });
      clear();
      setDone(cmd);
      setStep(4);
      window.scrollTo({ top: 0 });
    } catch (err) {
      if (isNetworkError(err)) {
        // Réseau coupé / 3G instable : on garde la commande sur le téléphone, elle part au retour de la connexion
        try {
          await queueOrder(input, file!, q.total);
          saveMyOrder({ numero, phone: input.client_numero, total: q.total, date: new Date().toISOString() });
          clear();
          setQueued({ numero, total: q.total });
          setStep(4);
          window.scrollTo({ top: 0 });
        } catch (qe) {
          setError((qe as Error).message);
        }
      } else {
        setError((err as Error).message);
        setFails((n) => n + 1);
        setCaptchaOk(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const copy = (t: string) => {
    navigator.clipboard?.writeText(t).then(() => toast("Copié !"));
  };

  const numAirtel = settings.airtel_numero;
  const numMtn = settings.mtn_numero;

  return (
    <main className="mx-auto max-w-5xl px-4 pb-10 pt-4">
      <button
        onClick={() => (step === 1 ? go("/menu") : setStep((s) => (s - 1) as Step))}
        className="mb-3 flex items-center gap-1 text-sm font-medium text-stone-600"
      >
        <ArrowLeft className="h-4 w-4" /> {step === 1 ? "Retour au menu" : "Étape précédente"}
      </button>

      <Stepper step={step} />

      {error && (
        <div className="mb-4 flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 animate-[pop_.25s_ease]">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">Commande non envoyée</p>
            <p>{error}</p>
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {/* ---------- ÉTAPE 1 ---------- */}
          {step === 1 && (
            <section className="rounded-3xl bg-white p-4 shadow-sm sm:p-6">
              <h1 className="mb-4 font-display text-2xl font-bold">Mon panier</h1>
              <ul className="divide-y divide-orange-50">
                {lines.map(({ plat, qty }) => (
                  <li key={plat.id} className="flex gap-3 py-3">
                    <FoodImg src={plat.photo_url} alt={plat.nom} className="h-20 w-20 shrink-0 rounded-2xl" />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex justify-between gap-2">
                        <p className="font-semibold leading-snug text-stone-900">{plat.nom}</p>
                        <button onClick={() => remove(plat.id)} aria-label="Supprimer" className="text-stone-400 hover:text-red-600">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {!plat.disponible && <p className="text-xs font-semibold text-red-600">Épuisé : à retirer</p>}
                      <p className="text-sm text-stone-500">{fcfa(plat.prix)}</p>
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <div className="flex items-center gap-1 rounded-full bg-orange-100 p-1">
                          <button onClick={() => dec(plat.id)} aria-label="Moins" className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-orange-700 shadow">
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm font-bold">{qty}</span>
                          <button onClick={() => add(plat.id)} aria-label="Plus" className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-600 text-white shadow">
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="font-bold text-orange-600">{fcfa(plat.prix * qty)}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {settings.modules.code_promo.actif && (
                <div className="mt-4 rounded-2xl bg-orange-50 p-3">
                  <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-stone-800">
                    <Tag className="h-4 w-4 text-orange-600" /> Code promo
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder="Ex : TATA10"
                      className={inputCls + " uppercase"}
                    />
                    <button onClick={applyPromo} disabled={!promoInput} className="rounded-2xl bg-stone-900 px-5 text-sm font-bold text-white disabled:opacity-40">
                      Appliquer
                    </button>
                  </div>
                  {promo && <p className="mt-2 text-xs font-semibold text-green-700">✓ {promo.code} : -{promo.reduction}%</p>}
                </div>
              )}
            </section>
          )}

          {/* ---------- ÉTAPE 2 ---------- */}
          {step === 2 && (
            <section className="space-y-4 rounded-3xl bg-white p-4 shadow-sm sm:p-6">
              <h1 className="font-display text-2xl font-bold">Tes informations</h1>
              {profile && (
                <button
                  type="button"
                  onClick={fillProfile}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-orange-300 bg-orange-50 py-3 text-sm font-bold text-orange-700 active:scale-95"
                >
                  <Fingerprint className="h-5 w-5" /> {lockInfo("client").enabled ? "Remplir avec Face ID / PIN (1 clic)" : "Utiliser mes infos enregistrées"}
                </button>
              )}
              {askUnlock && (
                <LockScreen
                  scope="client"
                  title="Retrouve tes infos"
                  onCancel={() => setAskUnlock(false)}
                  onUnlocked={() => {
                    setAskUnlock(false);
                    applyProfile();
                  }}
                />
              )}
              <Field label="Nom complet" error={fieldErr.nom}>
                <input value={form.nom} onChange={(e) => setF("nom", e.target.value)} placeholder="Ex : Merveille Kimbembé" autoComplete="name" className={inputCls} />
              </Field>
              <Field label="Numéro de téléphone" error={fieldErr.tel} hint="Format congolais : 06 / 05 / 04 + 9 chiffres au total">
                <input
                  value={form.tel}
                  onChange={(e) => setF("tel", e.target.value)}
                  onBlur={() => isValidCongoPhone(form.tel) && setF("tel", formatPhone(form.tel))}
                  placeholder="06 123 45 67"
                  inputMode="tel"
                  autoComplete="tel"
                  className={inputCls}
                />
              </Field>
              {fid && (
                <p className="flex items-center gap-2 rounded-2xl bg-orange-100 px-4 py-3 text-sm font-semibold text-orange-800">
                  <Gift className="h-5 w-5" /> Programme fidélité : ton plat le moins cher est offert !
                </p>
              )}
              <Field label="Quartier" error={fieldErr.quartier}>
                <select value={form.quartier} onChange={(e) => setF("quartier", e.target.value)} className={inputCls}>
                  <option value="">Choisir un quartier…</option>
                  {QUARTIERS.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label="Adresse exacte" error={fieldErr.adresse}>
                <textarea
                  value={form.adresse}
                  onChange={(e) => setF("adresse", e.target.value)}
                  rows={2}
                  placeholder="Rue, numéro de parcelle, repère (ex : en face de la pharmacie…)"
                  className={inputCls}
                />
              </Field>
              <Field label="Note pour le livreur (facultatif)">
                <input value={form.note} onChange={(e) => setF("note", e.target.value)} placeholder="Ex : sonner deux fois, portail vert" className={inputCls} />
              </Field>
            </section>
          )}

          {/* ---------- ÉTAPE 3 ---------- */}
          {step === 3 && (
            <section className="space-y-5 rounded-3xl bg-white p-4 shadow-sm sm:p-6">
              <h1 className="font-display text-2xl font-bold">Paiement Mobile Money</h1>

              <div className="rounded-2xl border-2 border-orange-300 bg-orange-50 p-4">
                <p className="text-sm font-bold text-stone-900">
                  1. Envoie <span className="text-orange-700">{fcfa(q.total)}</span> à Chez Tata
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <NumberCard
                    active={mode === "airtel_money"}
                    onPick={() => setMode("airtel_money")}
                    color="red"
                    title="Airtel Money"
                    numero={numAirtel}
                    onCopy={() => copy(numAirtel.replace(/\s/g, ""))}
                  />
                  <NumberCard
                    active={mode === "mtn_momo"}
                    onPick={() => setMode("mtn_momo")}
                    color="yellow"
                    title="MTN MoMo"
                    numero={numMtn}
                    onCopy={() => copy(numMtn.replace(/\s/g, ""))}
                  />
                </div>
                <div className="mt-3 flex items-center justify-between rounded-xl bg-white px-4 py-3">
                  <div>
                    <p className="text-xs text-stone-500">Référence à mettre dans le message</p>
                    <p className="font-mono text-lg font-bold text-stone-900">{numero}</p>
                  </div>
                  <button onClick={() => copy(numero)} className="rounded-full bg-orange-100 p-2.5 text-orange-700" aria-label="Copier la référence">
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex gap-3 rounded-2xl bg-stone-900 p-4 text-sm text-white">
                <ShieldCheck className="h-6 w-6 shrink-0 text-orange-400" />
                <p>
                  <b>Ne donne JAMAIS ton code PIN.</b> Chez Tata ne le demande pas et ne le stocke pas. Tu n'as besoin que du code de transaction reçu par SMS.
                </p>
              </div>

              <div>
                <p className="mb-3 text-sm font-bold text-stone-900">2. Reviens ici et remplis :</p>
                <div className="space-y-4">
                  <Field label="Ton numéro Mobile Money (celui qui a payé)" error={fieldErr.payer}>
                    <input value={payer} onChange={(e) => setPayer(e.target.value)} inputMode="tel" placeholder="05 123 45 67" className={inputCls} />
                  </Field>
                  <Field label="Code de transaction (dans le SMS)" error={fieldErr.tx} hint="Ex : MP240101.1234.A12345 ou 11 chiffres. Chaque code ne sert qu'une fois.">
                    <input value={tx} onChange={(e) => setTx(e.target.value)} placeholder="Code reçu par SMS" autoCapitalize="characters" className={inputCls + " font-mono uppercase"} />
                  </Field>
                  <Field label="Montant envoyé (FCFA)" error={fieldErr.montant} hint={`Doit être EXACTEMENT le total de la commande (${fcfa(q.total)}).`}>
                    <input value={montant} onChange={(e) => setMontant(e.target.value)} inputMode="numeric" placeholder="Ex : 4500" className={inputCls} />
                  </Field>
                  <Field label="Capture d'écran du SMS" error={fieldErr.file}>
                    <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onFile(e.target.files?.[0] || null)} />
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-orange-300 bg-orange-50 p-4 text-left transition hover:bg-orange-100"
                    >
                      {preview ? (
                        <img src={preview} alt="Aperçu" className="h-20 w-20 rounded-xl object-cover" />
                      ) : (
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-orange-200 text-orange-700">
                          <Camera className="h-6 w-6" />
                        </span>
                      )}
                      <span className="text-sm">
                        <b className="block text-stone-900">{file ? file.name : "Ajouter la capture d'écran"}</b>
                        <span className="text-stone-500">{file ? "Touche pour changer" : "JPG, PNG ou WEBP · 8 Mo max"}</span>
                      </span>
                    </button>
                  </Field>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* ---------- Récapitulatif ---------- */}
        <aside className="h-fit space-y-3 rounded-3xl bg-white p-5 shadow-sm lg:sticky lg:top-20">
          <h2 className="font-display text-lg font-bold">Récapitulatif</h2>
          {step > 1 && (
            <ul className="space-y-1 text-sm text-stone-600">
              {lines.map((l) => (
                <li key={l.plat.id} className="flex justify-between gap-2">
                  <span className="truncate">
                    {l.qty}× {l.plat.nom}
                  </span>
                  <span>{fcfa(l.plat.prix * l.qty)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="space-y-1.5 border-t border-orange-100 pt-3 text-sm">
            <Row label="Sous-total" value={fcfa(q.sous_total)} />
            {q.reduction > 0 && <Row label={q.reduction_label || "Réduction"} value={`- ${fcfa(q.reduction)}`} green />}
            <Row label="Livraison (Brazzaville)" value={q.frais === 0 ? "Gratuite 🎉" : fcfa(q.frais)} green={q.frais === 0} />
            {q.frais > 0 && !settings.modules.livraison_gratuite.actif && (
              <p className="text-xs text-stone-500">Plus que {fcfa(settings.seuil_gratuit + 1 - q.sous_total)} pour la livraison gratuite.</p>
            )}
          </div>
          <div className="flex items-end justify-between border-t border-orange-100 pt-3">
            <span className="font-semibold text-stone-800">Total</span>
            <span className="text-2xl font-extrabold text-orange-600">{fcfa(q.total)}</span>
          </div>

          {step === 1 && (
            <button onClick={goStep2} className="w-full rounded-full bg-orange-600 py-4 font-bold text-white shadow-lg shadow-orange-300 transition hover:bg-orange-700 active:scale-95">
              Continuer
            </button>
          )}
          {step === 2 && (
            <button onClick={goStep3} className="w-full rounded-full bg-orange-600 py-4 font-bold text-white shadow-lg shadow-orange-300 transition hover:bg-orange-700 active:scale-95">
              Passer au paiement
            </button>
          )}
          {step === 3 && fails >= 2 && <Captcha key={fails} onChange={setCaptchaOk} />}
          {step === 3 && (
            <button
              onClick={submit}
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-orange-600 py-4 font-bold text-white shadow-lg shadow-orange-300 transition hover:bg-orange-700 active:scale-95 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />}
              {submitting ? "Envoi en cours…" : "J'ai payé, envoyer ma commande"}
            </button>
          )}
          <p className="text-center text-[11px] text-stone-400">Paiement manuel sécurisé · validation par Tata</p>
        </aside>
      </div>
    </main>
  );
}

function Stepper({ step }: { step: Step }) {
  const labels = ["Panier", "Infos", "Paiement", "Terminé"];
  return (
    <ol className="mb-5 flex items-center">
      {labels.map((l, i) => {
        const n = i + 1;
        const doneS = step > n;
        const cur = step === n;
        return (
          <li key={l} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                  doneS ? "bg-orange-600 text-white" : cur ? "bg-stone-900 text-white ring-4 ring-orange-200" : "bg-white text-stone-400"
                }`}
              >
                {doneS ? <Check className="h-4 w-4" /> : n}
              </span>
              <span className={`text-[10px] font-semibold ${cur ? "text-stone-900" : "text-stone-400"}`}>{l}</span>
            </div>
            {i < labels.length - 1 && <div className={`mx-1 mb-4 h-1 flex-1 rounded-full ${doneS ? "bg-orange-500" : "bg-orange-100"}`} />}
          </li>
        );
      })}
    </ol>
  );
}

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-stone-800">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
      {error && <p className="mt-1 text-xs font-semibold text-red-600">{error}</p>}
    </div>
  );
}

function Row({ label, value, green }: { label: string; value: string; green?: boolean }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-stone-600">{label}</span>
      <span className={`font-semibold ${green ? "text-green-600" : "text-stone-900"}`}>{value}</span>
    </div>
  );
}

function NumberCard(props: {
  active: boolean;
  onPick: () => void;
  color: "red" | "yellow";
  title: string;
  numero: string;
  onCopy: () => void;
}) {
  const { active, onPick, color, title, numero, onCopy } = props;
  const dot = color === "red" ? "bg-red-600" : "bg-yellow-400";
  return (
    <div
      onClick={onPick}
      className={`cursor-pointer rounded-xl border-2 bg-white p-3 transition ${active ? "border-orange-600 shadow-md shadow-orange-200" : "border-transparent"}`}
    >
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-bold text-stone-900">
          <span className={`h-3 w-3 rounded-full ${dot}`} /> {title}
        </span>
        <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${active ? "border-orange-600 bg-orange-600" : "border-stone-300"}`}>
          {active && <Check className="h-3 w-3 text-white" />}
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between">
        <span className="font-mono text-lg font-bold tracking-wide text-stone-900">{numero}</span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onCopy();
          }}
          aria-label="Copier le numéro"
          className="rounded-full bg-orange-100 p-2 text-orange-700"
        >
          <Copy className="h-4 w-4" />
        </button>
      </div>
      <p className="mt-0.5 text-[11px] text-stone-500">{active ? "✓ Mode utilisé pour mon paiement" : "Touche pour choisir ce mode"}</p>
    </div>
  );
}
