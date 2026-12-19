import { CodeXml, GitPullRequest, Radar, ShieldCheck } from "lucide-react";

const stages = [
  [
    Radar,
    "Detect",
    "BatSignal checks your health endpoint and flags incidents.",
  ],
  [
    CodeXml,
    "Investigate",
    "Trace a failure to affected files and prepare a repair plan.",
  ],
  [
    ShieldCheck,
    "Verify",
    "DarkKnight tests the fix and checks the candidate with SonarQube.",
  ],
  [
    GitPullRequest,
    "Review",
    "Receive a pull request for human review. No automatic merges.",
  ],
] as const;
export function AgentWorkflow() {
  return (
    <div className="workflow">
      {stages.map(([Icon, name, description], i) => (
        <article key={name}>
          <div className="row">
            <Icon />
            <small>0{i + 1}</small>
          </div>
          <h3>{name}</h3>
          <p>{description}</p>
        </article>
      ))}
    </div>
  );
}
