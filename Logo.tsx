import { ChefHat } from "lucide-react";

export function Logo({ light = false, size = "md" }: { light?: boolean; size?: "md" | "lg" }) {
  return (
    <div className="flex flex-col items-center leading-none">
      <ChefHat className={`${size === "lg" ? "h-7 w-7" : "h-5 w-5"} ${light ? "text-orange-400" : "text-orange-600"}`} strokeWidth={2.2} />
      <span
        className={`font-display font-bold tracking-wide ${size === "lg" ? "mt-1 text-4xl" : "text-xl"} ${light ? "text-white" : "text-stone-900"}`}
      >
        Chez Tata
      </span>
      <span className={`mt-0.5 text-[9px] font-medium uppercase tracking-[0.3em] ${light ? "text-orange-300" : "text-orange-600"}`}>
        Brazzaville · Congo
      </span>
    </div>
  );
}
