import { strict as assert } from "node:assert";
import { createServer } from "node:http";

export async function probeHealth(accepts204: boolean): Promise<number> {
  const server = createServer((_request, response) => {
    response.writeHead(accepts204 ? 200 : 503);
    response.end();
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  try {
    const address = server.address();
    assert(address && typeof address !== "string");
    const url = `http://127.0.0.1:${address.port}/health`;
    const probe = async (): Promise<number> => {
      const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
      await response.arrayBuffer();
      return response.status;
    };
    return await probe();
  } finally {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  }
}
