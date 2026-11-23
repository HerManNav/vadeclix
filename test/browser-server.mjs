import { once } from 'node:events';
import { createWebsite } from '../server.mjs';

export default async function startTestServer(config) {
  const origin = new URL(config.projects[0].use.baseURL);
  const server = createWebsite({ dbPath: ':memory:', publicOrigin: origin.origin });
  server.listen(Number(origin.port), origin.hostname);
  await once(server, 'listening');
  return () => new Promise((resolve) => server.close(resolve));
}
