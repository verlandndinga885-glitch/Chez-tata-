import { X } from "lucide-react";
import type { ReactNode } from "react";

export const inp =
  "w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder-stone-400 transition focus:border-orange-500 focus:ring-4 focus:ring-orange-100";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5 ${className}`}>{children}</section>;
}

export function Btn({
  children,
  onClick,
  tone = "orange",
  disabled,
  small,
  type = "button",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  tone?: "orange" | "green" | "red" | "dark" | "ghost";
  disabled?: boolean;
  small?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  const tones = {
    orange: "bg-orange-600 text-white hover:bg-orange-700",
    green: "bg-green-600 text-white hover:bg-green-700",
    red: "bg-red-600 text-white hover:bg-red-700",
    dark: "bg-stone-900 text-white hover:bg-stone-800",
    ghost: "bg-stone-100 text-stone-700 hover:bg-stone-200",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${
        small ? "px-3 py-2 text-xs" : "px-4 py-2.5 text-sm"
      } ${tones[tone]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? "bg-orange-600" : "bg-stone-300"}`}
    >
      <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-stone-900/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-xl font-bold text-stone-900">{title}</h3>
          <button onClick={onClose} aria-label="Fermer" className="rounded-full p-2 hover:bg-stone-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Label({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <label className="mb-1 block text-xs font-semibold text-stone-600">
      {children}
      {hint && <span className="ml-1 font-normal text-stone-400">{hint}</span>}
    </label>
  );
}
