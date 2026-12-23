import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/client.js";
export function database(connectionString: string, max?: number) {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, max }) });
}
