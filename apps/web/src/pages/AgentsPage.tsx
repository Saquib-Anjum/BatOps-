import { CodeXml, Radar } from "lucide-react";
import { AgentCard } from "../features/agents/components/AgentCard";
import { AgentWorkflow } from "../features/agents/components/AgentWorkflow";
export function AgentsPage() {
  return (
    <>
      <div className="grid">
        <AgentCard Icon={Radar} name="BatSignal" specialty="Investigation" />
        <AgentCard Icon={CodeXml} name="DarkKnight" specialty="Repair" />
      </div>
      <h3>Planned workflow</h3>
      <AgentWorkflow />
    </>
  );
}
