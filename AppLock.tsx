import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Backspace, Fingerprint } from "./icons";
import { biometry, enableBio, enablePin, isUnlocked, lockInfo, markUnlocked, relock, tryUnlock, type LockScope } from "../lib/lock";
import { Logo } from "./Logo";

/** Hook : l'écran est-il verrouillé ? Reverrouille après 2 min en arrière-plan. */
export function useLockGate(scope: LockScope) {
  const [locked, setLocked] = useState(() => lockInfo(scope).enabled && !isUnlocked(scope));
  useEffect(() => {
    let hiddenAt = 0;
    const on = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 120_000 && lockInfo(scope).enabled) {
        relock(scope);
        setLocked(true);
      }
    };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [scope]);
  return { locked, unlock: () => setLocked(false), lock: () => setLocked(lockInfo(scope).enabled) };
}

function Keypad({ onDigit, onBack }: { onDigit: (d: string) => void; onBack: () => void }) {
  return (
    <div className="mx-auto grid w-64 grid-cols-3 gap-3">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
        <button key={d} onClick={() => onDigit(d)} className="h-14 rounded-full bg-white/15 text-2xl font-bold text-white active:scale-90 active:bg-white/30">
          {d}
        </button>
      ))}
      <span />
      <button onClick={() => onDigit("0")} className="h-14 rounded-full bg-white/15 text-2xl font-bold text-white active:scale-90 active:bg-white/30">
        0
      </button>
      <button onClick={onBack} aria-label="Effacer" className="flex h-14 items-center justify-center rounded-full text-white active:scale-90">
        <Backspace className="h-6 w-6" />
      </button>
    </div>
  );
}

const Dots = ({ n }: { n: number }) => (
  <div className="my-5 flex justify-center gap-4">
    {[0, 1, 2, 3].map((i) => (
      <span key={i} className={`h-4 w-4 rounded-full border-2 border-white ${i < n ? "bg-white" : ""}`} />
    ))}
  </div>
);

/** Écran de verrouillage plein écran : 1 seul clic avec Face ID / empreinte, ou PIN à 4 chiffres. */
export function LockScreen({
  scope,
  onUnlocked,
  onCancel,
  onFallback,
  fallbackLabel,
  title = "Bienvenue",
}: {
  scope: LockScope;
  onUnlocked: () => void;
  onCancel?: () => void;
  onFallback?: () => void;
  fallbackLabel?: string;
  title?: string;
}) {
  const info = lockInfo(scope);
  const [pin, setPin] = useState("");
  const [msg, setMsg] = useState(info.blockedMin ? `Bloqué encore ${info.blockedMin} min.` : "");
  const [label, setLabel] = useState("Face ID / Empreinte");
  const auto = useRef(false);

  const bio = async () => {
    const r = await tryUnlock(scope);
    if (r.ok) {
      markUnlocked(scope);
      onUnlocked();
    } else setMsg(r.msg || "");
  };

  useEffect(() => {
    biometry().then((b) => setLabel(b.label));
    if (info.mode === "bio" && !auto.current && !info.blockedMin) {
      auto.current = true;
      bio();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const digit = async (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) {
      const r = await tryUnlock(scope, next);
      if (r.ok) onUnlocked();
      else {
        setMsg(r.msg || "PIN incorrect");
        navigator.vibrate?.(200);
        setPin("");
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-b from-orange-500 to-orange-700 px-6 text-center text-white">
      {onCancel && (
        <button onClick={onCancel} aria-label="Fermer" className="absolute right-4 top-4 rounded-full p-2 text-white/90">
          <X className="h-6 w-6" />
        </button>
      )}
      <div className="rounded-3xl bg-white/95 px-4 py-2">
        <Logo />
      </div>
      <h1 className="mt-5 font-display text-3xl font-bold">{title}</h1>

      {info.mode === "bio" ? (
        <>
          <p className="mt-2 text-sm text-orange-100">Touche pour te connecter avec {label}</p>
          <button onClick={bio} className="mt-8 flex h-24 w-24 items-center justify-center rounded-full bg-white text-orange-600 shadow-2xl active:scale-90">
            <Fingerprint className="h-12 w-12" />
          </button>
        </>
      ) : (
        <>
          <p className="mt-2 text-sm text-orange-100">Entre ton code PIN à 4 chiffres</p>
          <Dots n={pin.length} />
          <Keypad onDigit={digit} onBack={() => setPin((p) => p.slice(0, -1))} />
        </>
      )}

      {msg && <p className="mt-5 rounded-xl bg-black/25 px-4 py-2 text-sm font-semibold">{msg}</p>}
      {onFallback && (
        <button onClick={onFallback} className="mt-6 text-sm font-semibold text-white underline underline-offset-4">
          {fallbackLabel || "Se connecter autrement"}
        </button>
      )}
    </div>
  );
}

/** Fenêtre « Activer Face ID / Empreinte pour vous connecter plus vite » (sinon : créer un PIN à 4 chiffres). */
export function LockSetup({ scope, intro, onDone, onSkip }: { scope: LockScope; intro?: string; onDone: () => void; onSkip: () => void }) {
  const [bioInfo, setBioInfo] = useState<{ available: boolean; label: string } | null>(null);
  const [pinMode, setPinMode] = useState(false);
  const [pin1, setPin1] = useState("");
  const [pin2, setPin2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    biometry().then((b) => {
      setBioInfo(b);
      if (!b.available) setPinMode(true);
    });
  }, []);

  const activateBio = async () => {
    setBusy(true);
    setErr("");
    const r = await enableBio(scope);
    setBusy(false);
    if (r.ok) onDone();
    else setErr(r.error || "Impossible d'activer.");
  };

  const typePin = async (d: string) => {
    setErr("");
    if (pin1.length < 4) {
      const n = pin1 + d;
      setPin1(n);
    } else if (pin2.length < 4) {
      const n = pin2 + d;
      setPin2(n);
      if (n.length === 4) {
        if (n !== pin1) {
          setErr("Les deux codes sont différents. Recommence.");
          setPin1("");
          setPin2("");
          return;
        }
        try {
          await enablePin(scope, n);
          onDone();
        } catch (e) {
          setErr((e as Error).message);
          setPin1("");
          setPin2("");
        }
      }
    }
  };
  const back = () => (pin2 ? setPin2((p) => p.slice(0, -1)) : setPin1((p) => p.slice(0, -1)));

  if (!bioInfo) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl animate-[rise_.3s_ease]">
        {!pinMode ? (
          <>
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-orange-100 text-orange-600">
              <Fingerprint className="h-9 w-9" />
            </span>
            <h2 className="mt-3 font-display text-xl font-bold text-stone-900">Activer {bioInfo.label} pour vous connecter plus vite</h2>
            <p className="mt-1 text-sm text-stone-600">{intro || "Plus besoin de retaper tes informations : 1 seul clic."}</p>
            {err && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
            <button onClick={activateBio} disabled={busy} className="mt-5 w-full rounded-full bg-orange-600 py-3.5 font-bold text-white shadow-lg shadow-orange-300 active:scale-95 disabled:opacity-60">
              Activer {bioInfo.label}
            </button>
            <button onClick={() => setPinMode(true)} className="mt-2 w-full py-2 text-sm font-semibold text-orange-700">
              Utiliser un code PIN à la place
            </button>
          </>
        ) : (
          <>
            <h2 className="font-display text-xl font-bold text-stone-900">{pin1.length < 4 ? "Choisis un code PIN à 4 chiffres" : "Confirme ton code PIN"}</h2>
            {!bioInfo.available && <p className="mt-1 text-xs text-stone-500">Ton appareil n'a pas Face ID / empreinte configuré : un PIN le remplace.</p>}
            <div className="mt-4 rounded-3xl bg-orange-600 py-4">
              <Dots n={pin1.length < 4 ? pin1.length : pin2.length} />
              <Keypad onDigit={typePin} onBack={back} />
            </div>
            {err && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
          </>
        )}
        <button onClick={onSkip} className="mt-3 w-full py-2 text-sm text-stone-500">
          Plus tard
        </button>
      </div>
    </div>
  );
}
