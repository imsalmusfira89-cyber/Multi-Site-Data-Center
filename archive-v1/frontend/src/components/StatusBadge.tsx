interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const normalized = status.toLowerCase();
  let classes =
    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border ";

  if (["healthy", "ready", "completed", "success", "active", "primary", "up"].includes(normalized)) {
    classes += "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
  } else if (["degraded", "warning", "standby", "standby-replica", "pending"].includes(normalized)) {
    classes += "bg-amber-500/15 text-amber-400 border-amber-500/30";
  } else {
    classes += "bg-rose-500/15 text-rose-400 border-rose-500/30";
  }

  return (
    <span className={classes}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
