import { IncidentList } from "../features/incidents/components/IncidentList";
export function IncidentsPage({ repo }: { repo: string }) {
  return <IncidentList repo={repo} />;
}
