import { useCallback, useEffect, useRef, useState } from "react";
import { BarChart3, ChefHat, ClipboardList, Loader2, LockKeyhole, LogOut, Puzzle, Settings as Cog, ShieldAlert, Store, UtensilsCrossed, Bike } from "lucide-react";
import { LockScreen, LockSetup, useLockGate } from "../components/AppLock";
import { Captcha } from "../components/Captcha";
import { toast } from "../components/Toaster";
import { disableLock, markUnlocked, shouldPromptSetup, snoozeSetup } from "../lib/lock";
import { api } from "../lib/api";
import { useMenu } from "../store/menu";
import type { Commande, Livreur, Promo } from "../lib/types";
import { usePoll } from "../lib/usePoll";
import { AdminLivreurs } from "./AdminLivreurs";
import { AdminLogs } from "./AdminLogs";
import { AdminMenu } from "./AdminMenu";
import { AdminModules } from "./AdminModules";
import { AdminOrders } from "./AdminOrders";
import { AdminSettings } from "./AdminSettings";
import { AdminStats } from "./AdminStats";
import { inp } from "./ui";

const IDLE_MS = 20 * 60_000;

type Tab = "commandes" | "plats" | "modules" | "stats" | "livreurs" | "parametres" | "logs";

const TABS: { id: Tab; label: string; Icon: typeof Store }[] = [
  { id: "commandes", label: "Commandes", Icon: ClipboardList },
  { id: "plats", label: "Plats", Icon: UtensilsCrossed },
  { id: "modules", label: "Modules", Icon: Puzzle },
  { id: "stats", label: "Stats", Icon: BarChart3 },
  { id: "livreurs", label: "Livreurs", Icon: Bike },
  { id: "parametres", label: "Paramètres", Icon: Cog },
  { id: "logs", label: "Journaux", Icon: ShieldAlert },
];

export default function AdminApp() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const gate = useLockGate("admin");

  useEffect(() => {
    document.title = "Admin · Chez Tata";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex,nofollow";
    document.head.appendChild(meta);
    api.adminSession().then(setAuthed);
    return () => {
      meta.remove();
      document.title = "Chez Tata — Le vrai goût du Congo à Brazzaville";
    };
  }, []);

  if (authed === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-950">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
      </div>
    );
  }
  if (!authed) {
    return (
      <Login
        onOk={() => {
          markUnlocked("admin");
          gate.unlock();
          setAuthed(true);
          // 1re connexion : « Activer Face ID / Empreinte pour vous connecter plus vite »
          if (shouldPromptSetup("admin")) setSetupOpen(true);
        }}
      />
    );
  }
  if (gate.locked) {
    return (
      <LockScreen
        scope="admin"
        title="Espace Tata"
        onUnlocked={gate.unlock}
        fallbackLabel="Me connecter avec e-mail + mot de passe"
        onFallback={async () => {
          disableLock("admin");
          await api.adminLogout();
          gate.unlock();
          setAuthed(false);
        }}
      />
    );
  }
  return (
    <>
      <Dashboard
        onLogout={async () => {
          await api.adminLogout();
          setAuthed(false);
        }}
      />
      {setupOpen && (
        <LockSetup
          scope="admin"
          intro="Plus besoin de retaper ton mot de passe à chaque ouverture : 1 seul clic. Il reste demandé pour valider un paiement."
          onDone={() => setSetupOpen(false)}
          onSkip={() => {
            snoozeSetup("admin");
            setSetupOpen(false);
          }}
        />
      )}
    </>
  );
}

function Login({ onOk }: { onOk: () => void }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [fails, setFails] = useState(0); // question de sécurité après 2 échecs
  const [capOk, setCapOk] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (fails >= 2 && !capOk) return setErr("Réponds d'abord à la question de sécurité.");
    setBusy(true);
    try {
      await api.adminLogin(email, code);
      onOk();
    } catch (er) {
      setErr((er as Error).message);
      setCode("");
      setFails((n) => n + 1);
      setCapOk(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-stone-950 px-4">
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-orange-600/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-orange-500/20 blur-3xl" />
      <form onSubmit={submit} className="relative w-full max-w-sm space-y-4 rounded-3xl border border-white/10 bg-white/5 p-7 text-white shadow-2xl backdrop-blur">
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-600 shadow-lg shadow-orange-900/50">
            <ChefHat className="h-7 w-7" />
          </span>
          <h1 className="mt-3 font-display text-2xl font-bold">Espace Tata</h1>
          <p className="text-sm text-stone-400">Accès réservé · administrateur</p>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-300">E-mail</label>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="username" required placeholder="ton-email@gmail.com" className={inp + " !border-white/10 !bg-white/10 !text-white placeholder-stone-500"} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-300">Mot de passe</label>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.slice(0, 72))}
            type="password"
            autoComplete="current-password"
            required
            placeholder="••••••••••"
            className={inp + " !border-white/10 !bg-white/10 !text-white placeholder-stone-600"}
          />
        </div>
        {fails >= 2 && <Captcha key={fails} dark onChange={setCapOk} />}
        {err && <p className="rounded-xl bg-red-500/15 px-3 py-2 text-sm font-semibold text-red-300">{err}</p>}
        <button disabled={busy || code.length < 6 || !email || (fails >= 2 && !capOk)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 py-3 font-bold transition hover:bg-orange-700 disabled:opacity-50">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <LockKeyhole className="h-5 w-5" />} Entrer
        </button>
        {api.mode === "demo" && (
          <p className="rounded-xl bg-orange-500/10 p-3 text-xs leading-relaxed text-orange-200">
            <b>Mode démo</b> (aucune base connectée). E-mail : <span className="font-mono">verlandndinga885@gmail.com</span> · mot de passe par défaut : <span className="font-mono">123456</span>. Change-le dans Paramètres.
          </p>
        )}
        <a href="#/" className="block text-center text-xs text-stone-500 hover:text-stone-300">
          ← Retour au site
        </a>
      </form>
    </div>
  );
}

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [660, 880].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.connect(g);
      g.connect(ctx.destination);
      g.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.18 + 0.16);
      o.start(ctx.currentTime + i * 0.18);
      o.stop(ctx.currentTime + i * 0.18 + 0.17);
    });
  } catch {
    /* audio bloqué */
  }
}

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const { menu } = useMenu();
  const [tab, setTab] = useState<Tab>("commandes");
  const [orders, setOrders] = useState<Commande[]>([]);
  const [livreurs, setLivreurs] = useState<Livreur[]>([]);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [unlockedUntil, setUnlockedUntil] = useState(0);
  const lastPending = useRef<number | null>(null);
  const logoutRef = useRef(onLogout);
  logoutRef.current = onLogout;

  // Sécurité : déconnexion automatique après 20 min sans aucune action
  useEffect(() => {
    let last = Date.now();
    const bump = () => {
      last = Date.now();
    };
    const evs = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const t = window.setInterval(() => {
      if (Date.now() - last > IDLE_MS) {
        toast("Session fermée après 20 min d'inactivité. Reconnecte-toi.");
        logoutRef.current();
      }
    }, 30_000);
    return () => {
      evs.forEach((e) => window.removeEventListener(e, bump));
      window.clearInterval(t);
    };
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [o, l, p] = await Promise.all([api.adminOrders(), api.adminList("livreurs"), api.adminList("promos")]);
      setOrders(o);
      setLivreurs(l);
      setPromos(p);
      const pending = o.filter((x) => x.statut === "en_attente").length;
      if (lastPending.current !== null && pending > lastPending.current) {
        beep();
        toast(`🔔 Nouvelle commande à valider !`);
      }
      lastPending.current = pending;
    } catch (e) {
      toast((e as Error).message, "err");
    }
  }, []);

  usePoll(refresh, 5000);

  const pending = orders.filter((o) => o.statut === "en_attente").length;

  return (
    <div className="min-h-screen bg-stone-100">
      <header className="sticky top-0 z-40 bg-stone-900 text-white shadow-lg">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600">
              <ChefHat className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <p className="font-display text-lg font-bold">Chez Tata · Admin</p>
              <p className="text-[11px] text-stone-400">
                {api.mode === "demo" ? "Mode démo (local)" : "Supabase connecté"} · <span className="text-green-400">● temps réel</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a href="#/" className="hidden rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20 sm:block">
              Voir le site
            </a>
            <button onClick={onLogout} className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-red-600">
              <LogOut className="h-4 w-4" /> Quitter
            </button>
          </div>
        </div>
        <nav className="no-scrollbar mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`relative flex shrink-0 items-center gap-2 rounded-t-xl px-4 py-3 text-sm font-semibold transition ${
                tab === id ? "bg-stone-100 text-stone-900" : "text-stone-300 hover:bg-white/10"
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
              {id === "commandes" && pending > 0 && (
                <span className="flex h-5 min-w-5 animate-pulse items-center justify-center rounded-full bg-orange-500 px-1.5 text-[11px] font-bold text-white">{pending}</span>
              )}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5">
        {tab === "commandes" && (
          <AdminOrders
            orders={orders}
            livreurs={livreurs}
            refresh={refresh}
            whatsapp={menu?.settings.whatsapp || ""}
            unlocked={Date.now() < unlockedUntil}
            unlock={() => setUnlockedUntil(Date.now() + 10 * 60_000)}
          />
        )}
        {tab === "plats" && <AdminMenu />}
        {tab === "modules" && <AdminModules promos={promos} refresh={refresh} />}
        {tab === "stats" && <AdminStats orders={orders} />}
        {tab === "livreurs" && <AdminLivreurs livreurs={livreurs} orders={orders} refresh={refresh} />}
        {tab === "parametres" && <AdminSettings />}
        {tab === "logs" && <AdminLogs />}
      </main>
    </div>
  );
}
