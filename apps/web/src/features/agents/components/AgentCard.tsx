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
    <article className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Icon className="text-bat-gold" aria-hidden="true" />
      <h3 className="m-0">{name}</h3>
      <p className="basis-full flex min-w-0 flex-wrap items-center gap-2 text-sm leading-6 text-bat-secondary">
        <span>{specialty}</span>
        <span aria-hidden="true">·</span>
        <AgentStatus name={name} />
      </p>
    </article>
  );
}
