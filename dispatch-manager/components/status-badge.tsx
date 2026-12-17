import { cn, STATUS_STYLE } from "@/lib/utils";
import type { Status } from "@/lib/types";

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold", STATUS_STYLE[status].badge, className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_STYLE[status].dot)} />
      {status}
    </span>
  );
}
