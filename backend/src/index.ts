import { app } from './app.js';
import { env } from './config/env.js';
import { startExpiryWorker } from './jobs/expiryWorker.js';
import { dbStore } from './services/dbStore.js';

const PORT = env.PORT;

const server = app.listen(PORT, '0.0.0.0', async () => {
  console.log(`=======================================================`);
  console.log(`GATEKEEPER API Server running on port ${PORT}`);
  console.log(`Environment: ${env.NODE_ENV}`);
  console.log(`=======================================================`);

  // Initialize and synchronize with Supabase PostgreSQL
  await dbStore.initSupabase();

  // Start background auto-expiration worker (R3)
  startExpiryWorker();
});

export default server;
