import { AgentWorkflow } from "../../features/agents/components/AgentWorkflow";
import { TacticalReveal } from "./motion";

export function HowItWorks() {
  return (
    <section className="wrap block" id="workflow">
      <TacticalReveal>
        <small className="eyebrow">How it works</small>
        <h2>From incident to pull request.</h2>
      </TacticalReveal>
      <TacticalReveal delay={0.12}>
        <AgentWorkflow />
      </TacticalReveal>
    </section>
  );
}
