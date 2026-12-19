import { Records } from "../../../components/common/Records";
import { patrolUrl } from "../patrol.api";
export function PatrolTimeline({
  repo,
  change,
}: {
  repo: string;
  change: (url: string) => void;
}) {
  return (
    <Records
      key={repo}
      url={patrolUrl(repo)}
      title="Night Patrol"
      action={change}
    />
  );
}
