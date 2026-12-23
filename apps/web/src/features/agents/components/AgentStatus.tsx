import { StatusBadge } from "../../../components/common/StatusBadge";
import { useOverviewQuery } from "../../../store/hooks";
import { workerStatus } from "../agent.api";
export function AgentStatus({ name }: { name: string }) {
  const { data, isError } = useOverviewQuery(undefined, {
    pollingInterval: 10000,
  });
  return (
    <StatusBadge
      value={
        isError
          ? "Unavailable"
          : !data
            ? "Checking"
            : !data.activePatrol && data.worker
              ? "Online · idle"
              : workerStatus(data.activePatrol, name)
      }
    />
  );
}
