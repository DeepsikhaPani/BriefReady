import { cn } from "@/lib/cn";
import type { RequirementStatus } from "@/types/analysis";

const statusClass: Record<RequirementStatus, string> = {
  confirmed: "mark-confirmed",
  unclear: "mark-unclear",
  missing: "mark-missing",
};

/** A highlighter mark. The colour always encodes a requirement status. */
export function Mark({
  status,
  className,
  children,
  ...rest
}: { status: RequirementStatus } & React.HTMLAttributes<HTMLElement>) {
  return (
    <mark className={cn("mark", statusClass[status], className)} {...rest}>
      {children}
    </mark>
  );
}
