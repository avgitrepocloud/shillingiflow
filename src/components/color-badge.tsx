import type { LucideIcon } from "lucide-react";

const COLORS = ["#2FA84F", "#2F86E0", "#D98E04", "#D9534F", "#8E5BD9", "#0E9C8D"];
export const badgeColor = (i: number) => COLORS[i % COLORS.length];

/** A round, tinted icon that gives each card its own colour. */
export function ColorBadge({ icon: Icon, index }: { icon: LucideIcon; index: number }) {
  const color = badgeColor(index);
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full" style={{ background: `${color}26`, color }}>
      <Icon className="h-5 w-5" />
    </span>
  );
}
