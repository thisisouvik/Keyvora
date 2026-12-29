"use client";
import { useEffect, useState } from "react";
export function Copy({
  value,
  label = "Copy",
}: {
  value: string;
  label?: string;
}) {
  const [hint, setHint] = useState("");
  useEffect(() => {
    if (hint) {
      const timer = setTimeout(() => setHint(""), 1800);
      return () => clearTimeout(timer);
    }
  }, [hint]);
  return (
    <button
      className="link"
      type="button"
      aria-live="polite"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setHint("Copied");
        } catch {
          setHint("Copy unavailable");
        }
      }}
    >
      {hint || label}
    </button>
  );
}
