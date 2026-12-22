import type { AgentStatusLabel } from "./agent.types";
// The API does not expose a global worker heartbeat.
export const workerStatus: AgentStatusLabel = "Status unknown";
