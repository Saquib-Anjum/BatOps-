import { CodeXml, Radar } from "lucide-react";
import { AgentCard } from "../features/agents/components/AgentCard";
import { AgentWorkflow } from "../features/agents/components/AgentWorkflow";
import { useOverviewQuery } from "../store/hooks";
export function AgentsPage() {
  const { data } = useOverviewQuery();
  return (
    <>
      <div className="grid">
        <AgentCard Icon={Radar} name="BatSignal" specialty="Investigation" />
        <AgentCard Icon={CodeXml} name="DarkKnight" specialty="Repair" />
      </div>
      <p>
        {data?.worker
          ? `Worker polling ${data.worker.fullName} in ${data.worker.mode.toUpperCase()} mode.`
          : data?.activePatrol
            ? "Status follows the current patrol heartbeat."
            : "No worker heartbeat for this account. Queued patrols need a matching worker."}{" "}
        Demo and fixture runs do not change GitHub.
      </p>
      <h3>Planned workflow</h3>
      <AgentWorkflow />
    </>
  );
}
