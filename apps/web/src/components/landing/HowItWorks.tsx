import { AgentWorkflow } from "../../features/agents/components/AgentWorkflow";
export function HowItWorks() {
  return (
    <section className="wrap block" id="workflow">
      <small className="eyebrow">How it works</small>
      <h2>From incident to pull request.</h2>
      <AgentWorkflow />
    </section>
  );
}
