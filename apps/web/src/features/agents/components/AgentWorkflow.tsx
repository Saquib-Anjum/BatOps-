import { CodeXml, GitPullRequest, Radar, ShieldCheck } from "lucide-react";
import { type ComponentType, useState } from "react";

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
export function AgentWorkflow({
  StageIllustration,
}: {
  StageIllustration?: ComponentType<{ stage: number }>;
}) {
  const [selected, select] = useState(0);
  const notes = [
    "A failed health check would open an incident with the endpoint and response status.",
    "The investigator would collect logs and propose a cause for review.",
    "A repair would have to pass tests, a build and a quality check before review.",
    "A maintainer would review the diff and decide whether to merge.",
  ];
  return (
    <>
      <div className="workflow">
        {stages.map(([Icon, name, description], i) => (
          <button
            className="stage"
            type="button"
            aria-pressed={selected === i}
            onClick={() => select(i)}
            key={name}
          >
            <span className="row">
              {StageIllustration ? <StageIllustration stage={i} /> : <Icon />}
              <small>0{i + 1}</small>
            </span>
            <strong>{name}</strong>
            <span>{description}</span>
          </button>
        ))}
      </div>
      <div className="stage-note" aria-live="polite">
        <small>WORKFLOW PREVIEW / 0{selected + 1}</small>
        <p key={selected}>{notes[selected]}</p>
      </div>
    </>
  );
}
