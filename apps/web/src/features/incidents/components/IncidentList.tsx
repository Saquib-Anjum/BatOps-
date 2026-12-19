import { Records } from "../../../components/common/Records";
import { incidentUrl } from "../incident.api";
export function IncidentList({ repo }: { repo: string }) {
  return <Records key={repo} url={incidentUrl(repo)} title="Incidents" />;
}
