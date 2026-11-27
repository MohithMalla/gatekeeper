import { dbStore } from '../services/dbStore.js';
import { env } from '../config/env.js';

let intervalId: NodeJS.Timeout | null = null;

export function startExpiryWorker(intervalMs: number = env.EXPIRY_INTERVAL_MS): void {
  if (intervalId) {
    return;
  }

  // Initial immediate run
  dbStore.expireGrants().catch((err) => {
    console.error('[ExpiryWorker] Initial sweep error:', err);
  });

  intervalId = setInterval(async () => {
    try {
      const count = await dbStore.expireGrants();
      if (count > 0 && env.NODE_ENV !== 'test') {
        console.log(`[ExpiryWorker] Automatically processed ${count} grant status transitions.`);
      }
    } catch (err) {
      console.error('[ExpiryWorker] Background sweep error:', err);
    }
  }, intervalMs);

  if (env.NODE_ENV !== 'test') {
    console.log(`[ExpiryWorker] Background expiration worker started (interval: ${intervalMs}ms)`);
  }
}

export function stopExpiryWorker(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    if (env.NODE_ENV !== 'test') {
      console.log('[ExpiryWorker] Expiry worker stopped');
    }
  }
}
