import { createApp } from './app.js';
import { env, isDevAuthEnabled } from './config/env.js';
import { prisma } from './lib/prisma.js';

const app = createApp({
  prisma,
  sessionSecret: env.SESSION_SECRET,
  isProduction: env.NODE_ENV === 'production',
  devAuthEnabled: isDevAuthEnabled(),
  clientOrigin: env.CLIENT_ORIGIN,
});

const server = app.listen(env.PORT, () => {
  console.log(`Kudos API server listening on http://localhost:${env.PORT}`);
});

const shutdown = async () => {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
