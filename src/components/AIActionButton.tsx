"use client";

import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  label: string;
  loading?: boolean;
  disabled?: boolean;
  onClick: () => void;
  variant?: "primary" | "secondary" | "danger";
};

export function AIActionButton({ label, loading, disabled, onClick, variant = "primary" }: Props) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-55",
        variant === "primary" && "bg-ink-950 text-white hover:bg-ink-800",
        variant === "secondary" && "border border-ink-200 bg-white text-ink-800 hover:bg-ink-50",
        variant === "danger" && "bg-red-600 text-white hover:bg-red-700",
      )}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      {label}
    </button>
  );
}
