import { Boxes, CheckCircle2, Code2, Github, ShieldCheck } from "lucide-react";
import { TacticalCard, TacticalReveal, TacticalStagger } from "./motion";

const integrations = [
  {
    icon: Code2,
    name: "Tirion",
    label: "Build and repair",
    description:
      "The primary coding agent used to prepare focused candidate fixes for review.",
    accent: "text-bat-gold",
  },
  {
    icon: Boxes,
    name: "Omega",
    label: "Orchestration and recovery",
    description:
      "Runs the agent team, stores progress, and supports resuming work after a restart.",
    accent: "text-bat-info",
  },
  {
    icon: ShieldCheck,
    name: "SonarQube Cloud",
    label: "Quality gate",
    description:
      "Checks candidate code quality before a repair can be presented for approval.",
    accent: "text-bat-success",
  },
  {
    icon: Github,
    name: "GitHub",
    label: "Source and review",
    description:
      "Connects authorized repositories and provides the pull-request handoff.",
    accent: "text-zinc-200",
  },
] as const;

export function TechnologyStack() {
  return (
    <section
      className="wrap block border-b border-bat-border py-18"
      id="technology"
    >
      <TacticalReveal>
        <small className="eyebrow flex items-center gap-3 font-mono uppercase tracking-[0.2em] text-bat-gold">
          Built for dependable automation
        </small>
        <div className="mt-4 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <h2 className="m-0 max-w-2xl text-[clamp(1.875rem,3.3vw,3.125rem)] font-bold tracking-[-0.05em]">
            Every repair has a job.
          </h2>
          <p className="max-w-md text-bat-secondary">
            BatOps connects the builder, the long-running agent workflow, the
            quality gate, and the code review surface.
          </p>
        </div>
      </TacticalReveal>
      <TacticalStagger className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {integrations.map(
          ({ icon: Icon, name, label, description, accent }) => (
            <TacticalCard
              className="group rounded-xl border border-bat-border bg-bat-surface p-5 transition-colors duration-200 hover:border-bat-gold-muted hover:bg-bat-elevated"
              key={name}
            >
              <div className="flex items-center justify-between gap-3">
                <Icon className={`h-6 w-6 ${accent}`} aria-hidden="true" />
                <CheckCircle2
                  className="h-4 w-4 text-bat-muted transition group-hover:text-bat-success"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-5 font-mono text-xs uppercase tracking-wider text-bat-muted">
                {label}
              </p>
              <h3 className="mt-2 text-lg font-semibold tracking-tight">
                {name}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-bat-secondary">
                {description}
              </p>
            </TacticalCard>
          ),
        )}
      </TacticalStagger>
    </section>
  );
}
