import { useState } from "react";
import { ShieldCheck } from "lucide-react";

/** Question de sécurité simple (ex : « Combien font 2+3 ? »), affichée après 2 échecs. */
export function Captcha({ onChange, dark = false }: { onChange: (ok: boolean) => void; dark?: boolean }) {
  const [q] = useState(() => ({ a: 1 + Math.floor(Math.random() * 9), b: 1 + Math.floor(Math.random() * 9) }));
  const [v, setV] = useState("");
  return (
    <label className={`block rounded-2xl p-3 text-sm ${dark ? "bg-white/10 text-stone-200" : "bg-orange-50 text-stone-800"}`}>
      <span className="mb-1.5 flex items-center gap-2 font-semibold">
        <ShieldCheck className="h-4 w-4 text-orange-500" /> Question de sécurité : combien font {q.a}+{q.b} ?
      </span>
      <input
        value={v}
        inputMode="numeric"
        placeholder="Ta réponse"
        onChange={(e) => {
          const val = e.target.value.replace(/\D/g, "").slice(0, 2);
          setV(val);
          onChange(Number(val) === q.a + q.b && val !== "");
        }}
        className={`w-full rounded-xl border px-3 py-2 text-center text-lg font-bold ${dark ? "border-white/10 bg-white/10 text-white" : "border-orange-200 bg-white text-stone-900"}`}
      />
    </label>
  );
}
