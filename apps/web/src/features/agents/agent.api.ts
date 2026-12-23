import type { Item } from "../../store/baseApi";
import type { AgentStatusLabel } from "./agent.types";
export function workerStatus(
  patrol: Item | null | undefined,
  name: string,
  now = Date.now(),
): AgentStatusLabel {
  if (!patrol) return "No heartbeat";
  const beat = Date.parse(String(patrol.heartbeatAt));
  const lease = Date.parse(String(patrol.leaseUntil));
  if (
    !Number.isFinite(beat) ||
    !Number.isFinite(lease) ||
    typeof patrol.leaseOwner !== "string"
  )
    return "No heartbeat";
  if (lease <= now || now - beat > 30000) return "Heartbeat expired";
  if (patrol.leaseOwner.startsWith("fixture-")) return "Fixture";
  if (patrol.leaseOwner.startsWith("demo-")) return "Demo";
  if (
    !patrol.leaseOwner.startsWith("review-") &&
    !patrol.leaseOwner.startsWith("ci-")
  )
    return "No heartbeat";
  const working =
    name === "BatSignal"
      ? patrol.status === "INVESTIGATING"
      : patrol.status === "GENERATING_FIX" || patrol.status === "TESTING";
  return working ? "Online · working" : "Online · waiting";
}
