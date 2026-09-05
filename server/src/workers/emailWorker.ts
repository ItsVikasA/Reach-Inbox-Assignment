import { DelayedError, Worker, Job } from "bullmq";
import { redisConnection } from "../config/redis";
import { env } from "../config/env";
import { logger } from "../config/logger";
import { prisma } from "../config/prisma";
import { EmailJobData } from "../queues/emailQueue";
import { reserveSendSlot, tryConsumeHourlyQuota } from "../services/rateLimit";
import { sendEmail } from "../integrations/smtp/mailer";
import { updateEmailDoc } from "../integrations/elasticsearch/emailIndex";
import { postSlackMessage } from "../integrations/slack/slack";
import { decrypt } from "../utils/crypto";
import { msUntilNextHour } from "../utils/time";

async function notifyHourlyLimit(
  userId: string,
  senderEmail: string,
  limit: number,
  deferredCountHint?: number,
) {
  try {
    const conn = await prisma.slackConnection.findFirst({
      where: { userId, connected: true },
    });
    if (!conn) return; // silently skip when not connected
    const token = decrypt(conn.accessToken);
    if (!token) return;
    const channel = conn.channelId || "#general";
    const text =
      `Email rate limit reached: ${senderEmail} reached its hourly limit of ${limit} emails. ` +
      `Remaining scheduled jobs have been deferred to the next available hour.` +
      (deferredCountHint ? ` (≈${deferredCountHint} deferred)` : "");
    const ok = await postSlackMessage(token, channel, text);
    logger.info({ ok, senderEmail }, "Slack rate-limit notification attempt");
  } catch (err) {
    logger.error({ err }, "Slack notify failed (non-fatal)");
  }
}

async function processJob(job: Job<EmailJobData>): Promise<void> {
  const { emailId } = job.data;
  logger.info({ jobId: job.id, emailId }, "Queue job started");

  const email = await prisma.email.findUnique({
    where: { id: emailId },
    include: { sender: true },
  });
  if (!email) {
    logger.warn({ emailId }, "Email record missing, discarding job");
    return;
  }
  // Idempotency: never resend SENT.
  if (email.status === "SENT") {
    logger.info({ emailId }, "Already SENT, skipping");
    return;
  }

  await prisma.email.update({
    where: { id: email.id },
    data: { status: "PROCESSING" },
  });

  const delaySeconds = email.delaySeconds ?? env.DEFAULT_EMAIL_DELAY_SECONDS;
  const hourlyLimit = email.hourlyLimit ?? env.DEFAULT_MAX_EMAILS_PER_HOUR;

  // 1) Minimum delay reservation (Redis Lua, multi-worker safe).
  const allowedAt = await reserveSendSlot(
    email.senderId,
    delaySeconds,
    Date.now(),
  );
  const nowMs = Date.now();
  if (allowedAt > nowMs) {
    const waitMs = allowedAt - nowMs;
    logger.info({ emailId, waitMs }, "Deferring for minimum delay");
    await prisma.email.update({
      where: { id: email.id },
      data: { status: "SCHEDULED" },
    });
    await job.moveToDelayed(Date.now() + waitMs, job.token);
    throw new DelayedError();
  }

  // 2) Hourly quota (Redis Lua, multi-worker safe).
  const quota = await tryConsumeHourlyQuota(
    email.senderId,
    hourlyLimit,
    new Date(),
  );
  if (!quota.allowed) {
    const waitMs = msUntilNextHour();
    logger.info(
      { emailId, senderId: email.senderId, limit: hourlyLimit },
      "Hourly limit hit, rescheduling to next hour",
    );
    await prisma.email.update({
      where: { id: email.id },
      data: { status: "SCHEDULED" },
    });
    await updateEmailDoc(email.id, { status: "SCHEDULED" });
    // Real Slack API call (fire and forget, never fails the job).
    const senderEmail = email.sender?.email || email.senderId;
    void notifyHourlyLimit(email.userId, senderEmail, hourlyLimit);
    await job.moveToDelayed(Date.now() + waitMs, job.token);
    throw new DelayedError();
  }

  // 3) Send (Ethereal SMTP locally, Brevo HTTPS on Render — see mailer dispatcher).
  try {
    if (!email.sender) throw new Error("Sender no longer exists");
    const result = await sendEmail(
      email.sender as any,
      email.recipient,
      email.subject,
      email.body,
    );
    const sentAt = new Date();
    await prisma.email.update({
      where: { id: email.id },
      data: {
        status: "SENT",
        sentAt,
        errorMessage: null,
        previewUrl: result.previewUrl,
        messageId: result.messageId,
      },
    });
    await updateEmailDoc(email.id, {
      status: "SENT",
      sentAt: sentAt.toISOString(),
    });
    logger.info(
      { emailId, previewUrl: result.previewUrl },
      "Queue job completed",
    );
  } catch (err: any) {
    const message = err?.message || "SMTP send failed";
    logger.error({ err, emailId }, "SMTP send failed");
    // Invalid recipient / permanent provider error (e.g. Brevo 4xx) => fail fast, don't retry forever.
    if (err?.permanent || /invalid|rejected|no such user/i.test(message)) {
      await prisma.email.update({
        where: { id: email.id },
        data: { status: "FAILED", errorMessage: message },
      });
      await updateEmailDoc(email.id, { status: "FAILED" });
      return;
    }
    const attemptsLeft = (job.opts.attempts ?? 5) - job.attemptsMade - 1;
    if (attemptsLeft <= 0) {
      await prisma.email.update({
        where: { id: email.id },
        data: { status: "FAILED", errorMessage: message },
      });
      await updateEmailDoc(email.id, { status: "FAILED" });
    } else {
      await prisma.email.update({
        where: { id: email.id },
        data: { status: "SCHEDULED", errorMessage: message },
      });
    }
    throw err; // let BullMQ backoff/retry handle it
  }
}

let worker: Worker | null = null;

export function startWorker(): Worker {
  if (worker) return worker;
  worker = new Worker("email-send", processJob, {
    connection: redisConnection as any,
    concurrency: env.WORKER_CONCURRENCY,
    lockDuration: 120_000,
  });
  worker.on("completed", (job) =>
    logger.info({ jobId: job.id }, "Worker job completed"),
  );
  worker.on("failed", (job, err) =>
    logger.error({ jobId: job?.id, err }, "Worker job failed"),
  );
  worker.on("error", (err) => logger.error({ err }, "Worker error"));
  logger.info({ concurrency: env.WORKER_CONCURRENCY }, "BullMQ worker started");
  return worker;
}
