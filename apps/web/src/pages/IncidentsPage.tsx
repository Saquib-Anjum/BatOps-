import { IncidentList } from "../features/incidents/components/IncidentList";
import { PublicChecks } from "../features/incidents/components/PublicChecks";
import type { Item } from "../store/baseApi";
export function IncidentsPage({
  repo,
  repositories,
}: {
  repo: string;
  repositories: Item[];
}) {
  const selected =
    repositories.find((r) => r.id === repo) ??
    (repositories.length === 1 ? repositories[0] : undefined);
  return (
    <>
      {selected ? (
        <PublicChecks repository={selected} />
      ) : (
        <p>Select a repository to see public GitHub Actions checks.</p>
      )}
      <IncidentList repo={repo} />
    </>
  );
}
