import { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { redis } from "../config/redis";
import { esClient } from "../config/elasticsearch";
import { env } from "../config/env";

export async function health(_req: Request, res: Response) {
  const services: Record<string, string> = {
    server: "up",
    database: "down",
    redis: "down",
    elasticsearch: "down",
  };
  try {
    await prisma.$queryRaw`SELECT 1`;
    services.database = "up";
  } catch {
    /* down */
  }
  try {
    const pong = await redis.ping();
    if (pong) services.redis = "up";
  } catch {
    /* down */
  }
  try {
    await esClient.ping();
    services.elasticsearch = "up";
  } catch {
    /* down */
  }
  // Elasticsearch powers optional search; database and Redis are required by the API.
  const allUp = services.database === "up" && services.redis === "up";
  return res
    .status(allUp ? 200 : 503)
    .json({ status: allUp ? "ok" : "degraded", services, env: env.NODE_ENV });
}
