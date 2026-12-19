import type { LucideIcon } from "lucide-react";
import { AgentStatus } from "./AgentStatus";
export function AgentCard({
  Icon,
  name,
  specialty,
}: {
  Icon: LucideIcon;
  name: string;
  specialty: string;
}) {
  return (
    <article>
      <Icon />
      <h3>{name}</h3>
      {specialty} · <AgentStatus />
    </article>
  );
}
