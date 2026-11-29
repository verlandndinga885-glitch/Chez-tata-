import { useState } from "react";
import { cn } from "../utils/cn";

export function FoodImg({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  const [err, setErr] = useState(false);
  if (!src || err) {
    return (
      <div className={cn("flex items-center justify-center bg-gradient-to-br from-orange-200 via-orange-400 to-orange-600 text-5xl", className)}>
        <span role="img" aria-label={alt}>
          🍲
        </span>
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setErr(true)} className={cn("object-cover", className)} />;
}
