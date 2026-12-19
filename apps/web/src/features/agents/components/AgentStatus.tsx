import { StatusBadge } from "../../../components/common/StatusBadge";
import { workerStatus } from "../agent.api";
export function AgentStatus() {
  return <StatusBadge value={workerStatus} />;
}
