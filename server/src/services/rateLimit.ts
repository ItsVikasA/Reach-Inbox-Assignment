import { redis } from '../config/redis';
import { hourBucket } from '../utils/time';

/**
 * Minimum-delay reservation (multi-worker safe via a Lua script).
 * Key: sender:{senderId}:nextSendAt (epoch ms).
 * Returns the allowed send timestamp (ms). Caller reschedules if in the future.
 */
const RESERVE_SLOT_LUA = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local delayMs = tonumber(ARGV[2])
local stored = redis.call('GET', key)
local nextAllowed = now
if stored then
  local s = tonumber(stored)
  if s and s > nextAllowed then nextAllowed = s end
end
local newNext = nextAllowed + delayMs
redis.call('SET', key, newNext, 'PX', delayMs + 86400000)
return nextAllowed
`;

export async function reserveSendSlot(senderId: string, delaySeconds: number, nowMs = Date.now()): Promise<number> {
  const key = `sender:${senderId}:nextSendAt`;
  const res = (await redis.eval(RESERVE_SLOT_LUA, 1, key, String(nowMs), String(delaySeconds * 1000))) as number;
  return Number(res);
}

/**
 * Hourly limit check+increment (atomic Lua).
 * Key: rate-limit:{senderId}:{YYYY-MM-DD-HH}, TTL ~2h so old windows expire.
 * Returns { allowed, count, remaining }.
 */
const HOURLY_LUA = `
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local count = tonumber(redis.call('GET', key) or '0')
if count >= limit then
  return {0, count, 0}
end
count = redis.call('INCR', key)
if count == 1 then
  redis.call('EXPIRE', key, 7200)
end
return {1, count, limit - count}
`;

export async function tryConsumeHourlyQuota(
  senderId: string,
  limit: number,
  at: Date = new Date(),
): Promise<{ allowed: boolean; count: number; remaining: number }> {
  const key = `rate-limit:${senderId}:${hourBucket(at)}`;
  const res = (await redis.eval(HOURLY_LUA, 1, key, String(limit))) as [number, number, number];
  return { allowed: res[0] === 1, count: Number(res[1]), remaining: Number(res[2]) };
}

export async function getHourlyCount(senderId: string, at: Date = new Date()): Promise<number> {
  const v = await redis.get(`rate-limit:${senderId}:${hourBucket(at)}`);
  return v ? Number(v) : 0;
}
