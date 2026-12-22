import { CodeXml, History, Sunrise } from "lucide-react";
import { TacticalCard, TacticalReveal, TacticalStagger } from "./motion";

export function Features() {
  return (
    <section
      className="wrap block border-b border-bat-border py-18"
      id="features"
    >
      <TacticalReveal>
        <small className="eyebrow flex items-center gap-3 font-mono uppercase tracking-[0.2em] text-bat-gold">
          Planned features
        </small>
        <h2 className="my-4 text-[clamp(1.875rem,3.3vw,3.125rem)] font-bold tracking-[-0.05em]">
          Built for the night shift.
        </h2>
      </TacticalReveal>
      <TacticalStagger className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {(
          [
            [
              History,
              "Crash recovery",
              "Resume from Omega checkpoints without repeating completed work.",
            ],
            [
              CodeXml,
              "Verified repairs",
              "Tirion proposes a patch. Tests and SonarQube checks guard the GitHub review.",
            ],
            [
              Sunrise,
              "Morning reports",
              "Review incidents, open pull requests and unresolved issues in a Markdown report.",
            ],
          ] as const
        ).map(([Icon, name, description]) => (
          <TacticalCard
            className="rounded-xl border border-bat-border bg-bat-surface p-6 transition-colors hover:border-bat-gold-muted hover:bg-bat-elevated"
            key={name}
          >
            <Icon className="text-bat-gold" />
            <h3 className="mt-4 text-lg font-semibold tracking-tight">
              {name}
            </h3>
            <p className="mt-2 leading-relaxed text-bat-secondary">
              {description}
            </p>
          </TacticalCard>
        ))}
      </TacticalStagger>
    </section>
  );
}
