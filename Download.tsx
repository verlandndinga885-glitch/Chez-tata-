import { useEffect, useState } from "react";
import { Apple, Bell, Moon, Monitor, Smartphone, Zap } from "lucide-react";
import { Fingerprint } from "../components/icons";
import { QRCodeSVG } from "qrcode.react";
import { go } from "../lib/router";
import { useMenu } from "../store/menu";
import type { Settings } from "../lib/types";

type Os = "android" | "ios" | "windows";

function detectOs(): Os {
  const ua = navigator.userAgent || "";
  if (/android/i.test(ua)) return "android";
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  return "windows";
}

const frDate = (iso: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  return isNaN(+d) ? iso : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
};

interface Cfg {
  version?: string;
  base?: string;
  files?: Record<string, string>;
  stores?: { playstore?: string; appstore?: string };
}
// Lien accepté : https://… ou chemin du site (/downloads/…) — jamais javascript: ni data:
const safe = (u?: string) => (typeof u === "string" && /^(https:\/\/|\/(?!\/))/i.test(u.trim()) ? u.trim() : "");

function useDownloadsJson() {
  const [cfg, setCfg] = useState<Cfg | null>(null);
  useEffect(() => {
    fetch("/downloads.json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setCfg)
      .catch(() => {
        /* hors-ligne */
      });
  }, []);
  return cfg;
}

function cards(s: Settings, cfg: Cfg | null) {
  const base = safe(cfg?.base) ? safe(cfg?.base).replace(/\/?$/, "/") : "";
  const file = (k: string) => (base && cfg?.files?.[k] ? base + encodeURIComponent(cfg.files[k]) : "");
  return [
    {
      os: "android" as Os,
      Icon: Smartphone,
      titre: "Télécharger pour Android",
      url: safe(s.apk_url) || file("android") || safe(cfg?.stores?.playstore),
      taille: s.apk_taille,
      compat: "Android 8 et +",
      bouton: "TÉLÉCHARGER L'APK",
      cls: "bg-orange-600 text-white hover:bg-orange-700",
      note: "Autorise « Sources inconnues » quand ton téléphone te le demande, c'est normal.",
    },
    {
      os: "ios" as Os,
      Icon: Apple,
      titre: "Télécharger pour iPhone",
      url: safe(s.ios_url) || safe(cfg?.stores?.appstore),
      taille: s.ios_taille,
      compat: "iOS 15 et +",
      bouton: "TÉLÉCHARGER SUR APP STORE",
      cls: "bg-stone-900 text-white hover:bg-black",
      note: "Ou scanne le QR Code avec ton iPhone.",
    },
    {
      os: "windows" as Os,
      Icon: Monitor,
      titre: "Télécharger pour PC",
      url: safe(s.windows_url) || file("windows"),
      taille: s.windows_taille,
      compat: "Windows 10 / 11",
      bouton: "TÉLÉCHARGER POUR WINDOWS",
      cls: "border-2 border-orange-600 bg-white text-orange-700 hover:bg-orange-50",
      note: "Double-clique sur le fichier pour installer.",
    },
  ];
}

const AVANTAGES = [
  { Icon: Zap, t: "Plus rapide", d: "Ton menu préféré s'ouvre en 1 seconde, même avec une petite connexion." },
  { Icon: Fingerprint, t: "Face ID", d: "Plus de mot de passe. Tu ouvres avec ton visage ou ton empreinte." },
  { Icon: Bell, t: "Notifications", d: "Tu sais quand ta commande est en préparation, en livraison, et quand elle arrive." },
  { Icon: Moon, t: "Mode sombre", d: "Pour commander la nuit sans te fatiguer les yeux." },
];

const ETAPES: Record<Os, string[]> = {
  android: ["Clique sur Télécharger pour Android", "Ouvre le fichier, clique sur Installer", "Ouvre Chez Tata, active Face ID, commande !"],
  ios: ["Clique sur Télécharger pour iPhone", "Clique sur Obtenir", "Ouvre Chez Tata, active Face ID, commande !"],
  windows: ["Clique sur Télécharger pour PC", "Double-clique sur le fichier", "Ouvre Chez Tata sur ton bureau, commande !"],
};
const NOMS: Record<Os, string> = { android: "Android", ios: "iPhone", windows: "PC" };

export default function DownloadPage() {
  const { menu } = useMenu();
  const s = menu?.settings;
  const cfg = useDownloadsJson();
  const mine = detectOs();
  // L'appareil du visiteur passe en premier
  const list = s ? [...cards(s, cfg)].sort((a, b) => Number(b.os === mine) - Number(a.os === mine)) : [];
  const maj = s ? frDate(s.app_maj) : "";

  return (
    <main className="mx-auto max-w-5xl px-4 pb-8 pt-6">
      <section className="text-center">
        <h1 className="font-display text-4xl font-bold leading-tight text-stone-900">
          Télécharge Chez Tata.
          <span className="block text-orange-600">Commande en 30 secondes, avec Face ID.</span>
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-stone-600">
          Fini les longues attentes. Choisis ton plat, paie avec Airtel Money ou MTN MoMo, on te livre chaud à Brazzaville en 30-45 min.
        </p>
      </section>

      <section className="mt-8 grid gap-4 md:grid-cols-3">
        {list.map((c) => {
          const featured = c.os === mine;
          const ok = !!c.url;
          return (
            <article
              key={c.os}
              className={`card-shadow flex flex-col items-center rounded-3xl bg-white p-5 text-center ${featured ? "ring-4 ring-orange-500 md:-translate-y-2" : ""}`}
            >
              {featured && <span className="mb-2 rounded-full bg-orange-600 px-3 py-1 text-[11px] font-bold uppercase text-white">Pour ton appareil</span>}
              <c.Icon className="h-10 w-10 text-orange-600" />
              <h2 className="mt-2 text-lg font-bold text-stone-900">{c.titre}</h2>
              <p className="mt-1 text-xs text-stone-500">
                Version {s?.app_version || cfg?.version} - {c.taille} - Compatible {c.compat}
                {maj && <span className="block">Dernière mise à jour : {maj}</span>}
              </p>

              {ok ? (
                <a
                  href={c.url}
                  {...(c.os === "ios" ? { target: "_blank", rel: "noreferrer" } : { download: "" })}
                  className={`mt-4 block w-full rounded-full px-4 py-3.5 text-sm font-extrabold transition active:scale-95 ${c.cls}`}
                >
                  {c.bouton}
                </a>
              ) : (
                <span className="mt-4 block w-full cursor-not-allowed rounded-full bg-stone-200 px-4 py-3.5 text-sm font-bold text-stone-500">Bientôt disponible</span>
              )}

              {ok && (
                <div className="mt-4 rounded-2xl bg-white p-2 ring-1 ring-orange-100">
                  <QRCodeSVG value={c.url.startsWith("http") ? c.url : new URL(c.url, window.location.origin).href} size={112} />
                </div>
              )}
              <p className="mt-3 text-[11px] text-stone-500">{c.note}</p>
            </article>
          );
        })}
      </section>

      {(() => {
        const base = safe(cfg?.base) ? safe(cfg?.base).replace(/\/?$/, "/") : "";
        const extra = [
          ["windows_exe", "Windows (.exe)"],
          ["mac", "Mac"],
          ["linux", "Linux"],
        ].filter(([k]) => base && cfg?.files?.[k]);
        return extra.length ? (
          <p className="mt-4 text-center text-xs text-stone-500">
            Autres installateurs :{" "}
            {extra.map(([k, label], i) => (
              <span key={k}>
                {i > 0 && " · "}
                <a className="font-semibold text-orange-700 underline" href={base + encodeURIComponent(cfg!.files![k])} download>
                  {label}
                </a>
              </span>
            ))}
          </p>
        ) : null;
      })()}

      <section className="mt-10">
        <h2 className="text-center font-display text-2xl font-bold text-stone-900">Pourquoi télécharger l'appli ?</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {AVANTAGES.map((a) => (
            <div key={a.t} className="rounded-2xl bg-white p-4 shadow-sm">
              <a.Icon className="h-6 w-6 text-orange-600" />
              <p className="mt-2 text-sm font-bold text-stone-900">{a.t}</p>
              <p className="mt-1 text-xs text-stone-500">{a.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-center font-display text-2xl font-bold text-stone-900">Comment installer en 3 étapes ?</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {(Object.keys(ETAPES) as Os[]).map((os) => (
            <div key={os} className="rounded-2xl bg-white p-4 shadow-sm">
              <p className="font-bold text-orange-600">Sur {NOMS[os]}</p>
              <ol className="mt-2 space-y-1.5 text-sm text-stone-700">
                {ETAPES[os].map((e, i) => (
                  <li key={i}>
                    <b className="text-orange-600">{i + 1}.</b> {e}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10 rounded-3xl bg-gradient-to-r from-orange-600 to-orange-500 p-6 text-center text-white">
        <h2 className="font-display text-3xl font-bold">T'as faim ?</h2>
        {s?.dl_offre && (
          <p className="mt-1 text-sm">
            Télécharge maintenant et reçois <b>{s.dl_offre}</b>
          </p>
        )}
        <button onClick={() => go("/menu")} className="mt-4 rounded-full bg-white px-6 py-3 text-sm font-extrabold text-orange-700 active:scale-95">
          Je télécharge et je commande
        </button>
      </section>

      <p className="mt-8 text-center text-xs text-stone-500">
        Chez Tata - Brazzaville, Congo. Ouvert {s?.ouverture.replace(":", "h")} - {s?.fermeture.replace(":", "h")}, 7j/7. Questions ? WhatsApp :{" "}
        {s ? `+${s.whatsapp}` : ""} - Email : {s?.email}
      </p>
    </main>
  );
}
