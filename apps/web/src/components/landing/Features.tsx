import { CodeXml, History, Sunrise } from "lucide-react";
export function Features() {
  return (
    <section className="wrap block" id="features">
      <small className="eyebrow">Planned features</small>
      <h2>Built for the night shift.</h2>
      <div className="grid">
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
          <article key={name}>
            <Icon />
            <h3>{name}</h3>
            <p>{description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
