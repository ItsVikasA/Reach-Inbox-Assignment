import { Request, Response } from 'express';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { encrypt, decrypt } from '../utils/crypto';
import { AuthRequest } from '../middleware/requireAuth';
import { logger } from '../config/logger';

function slackAuthUrl(state: string): string {
  const p = new URLSearchParams({
    client_id: env.SLACK_CLIENT_ID,
    redirect_uri: env.SLACK_REDIRECT_URI,
    scope: 'chat:write,channels:read,channels:join',
    state,
  });
  return `https://slack.com/oauth/v2/authorize?${p.toString()}`;
}

export async function connect(req: AuthRequest, res: Response) {
  if (!env.SLACK_CLIENT_ID || !env.SLACK_CLIENT_SECRET) {
    return res.status(500).json({ success: false, error: { code: 'OAUTH_NOT_CONFIGURED', message: 'Slack OAuth not configured' } });
  }
  const state = `${req.userId}.${Math.random().toString(36).slice(2)}`;
  res.cookie('slack_state', state, { httpOnly: true, sameSite: 'lax', maxAge: 10 * 60 * 1000, path: '/' });
  return res.redirect(slackAuthUrl(state));
}

export async function callback(req: Request, res: Response) {
  try {
    const { code, state } = req.query as { code?: string; state?: string };
    if (!code) return res.status(400).send('Missing code');
    const userId = (state || '').split('.')[0];
    if (!userId) return res.status(400).send('Missing user state');

    const tokenRes = await fetch('https://slack.com/api/oauth.v2.access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.SLACK_CLIENT_ID,
        client_secret: env.SLACK_CLIENT_SECRET,
        redirect_uri: env.SLACK_REDIRECT_URI,
      }).toString(),
    });
    const data = (await tokenRes.json()) as any;
    if (!data.ok) {
      logger.warn({ err: data.error }, 'Slack OAuth exchange failed');
      return res.status(401).send(`Slack OAuth failed: ${data.error}`);
    }
    const workspaceId = data.team?.id || null;
    const workspaceName = data.team?.name || null;
    const accessToken = data.access_token as string;
    const channelId = data.incoming_webhook?.channel_id || null;

    await prisma.slackConnection.upsert({
      where: { id: `slack-${userId}` },
      update: { workspaceId, workspaceName, accessToken: encrypt(accessToken), channelId, connected: true },
      create: { id: `slack-${userId}`, userId, workspaceId, workspaceName, accessToken: encrypt(accessToken), channelId, connected: true },
    });
    void decrypt('warmup');
    return res.redirect(`${env.FRONTEND_URL}/dashboard?slack=connected`);
  } catch (err) {
    return res.status(500).send('Slack OAuth callback failed');
  }
}

export async function status(req: AuthRequest, res: Response) {
  const conn = await prisma.slackConnection.findFirst({ where: { userId: req.userId!, connected: true } });
  return res.json({
    success: true,
    data: conn ? { connected: true, workspaceName: conn.workspaceName, channelId: conn.channelId } : { connected: false },
  });
}

export async function disconnect(req: AuthRequest, res: Response) {
  await prisma.slackConnection.updateMany({ where: { userId: req.userId! }, data: { connected: false } });
  return res.json({ success: true, data: { ok: true } });
}
