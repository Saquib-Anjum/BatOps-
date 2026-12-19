import { z } from "zod";
export const patrolSchema = z.object({
  repositoryId: z.string().min(1),
  durationMinutes: z.int().min(1).max(1440),
  monitoringInterval: z.int().min(10).max(3600),
  maxRepairAttempts: z.int().min(1).max(3),
  scheduledAt: z.iso.datetime().optional(),
});
