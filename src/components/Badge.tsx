import { cn } from "@/lib/format";

export type BadgeVariant = "royal" | "green" | "amber" | "red" | "slate";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  royal: "bg-royal-50 text-royal-700 ring-royal-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
};

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

export function Badge({ children, variant = "slate", className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        VARIANT_CLASSES[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
