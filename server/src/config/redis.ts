import IORedis from 'ioredis';
import { env } from './env';

// REDIS_URL is your Upstash Redis TCP link (redis:// or rediss:// with password).
// NOTE: use the Upstash TCP endpoint, NOT the HTTPS REST URL — BullMQ needs a real
// Redis TCP connection. TLS (rediss://) is handled automatically from the URL.
export const redisConnection = new IORedis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  // Upstash can close idle connections; keepalive + retries keep workers stable.
  keepAlive: 10000,
  retryStrategy: (times) => Math.min(times * 200, 5000),
});

// Separate lightweight client for atomic scripts/counters (BullMQ needs its own connection with maxRetriesPerRequest=null too).
export const redis = new IORedis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  keepAlive: 10000,
  retryStrategy: (times) => Math.min(times * 200, 5000),
});

redisConnection.on('error', () => {});
redis.on('error', () => {});
