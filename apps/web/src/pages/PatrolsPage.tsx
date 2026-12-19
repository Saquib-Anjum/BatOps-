import { CreatePatrol } from "../features/patrols/components/CreatePatrol";
import { PatrolTimeline } from "../features/patrols/components/PatrolTimeline";
import type { PatrolFormProps } from "../features/patrols/patrol.types";
export function PatrolsPage({
  change,
  ...props
}: PatrolFormProps & { change: (url: string) => void }) {
  return (
    <>
      <CreatePatrol {...props} />
      <PatrolTimeline repo={props.repo} change={change} />
    </>
  );
}
