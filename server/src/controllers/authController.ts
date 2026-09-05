import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env, ETHEREAL_SMTP_HOST, ETHEREAL_SMTP_PORT } from '../config/env';
import { prisma } from '../config/prisma';
import { encrypt } from '../utils/crypto';
import { AuthRequest } from '../middleware/requireAuth';

function signSession(userId: string, res: Response) {
  const token = jwt.sign({ userId }, env.jwtSecret, { expiresIn: '7d' });
  res.cookie('reachinbox_session', token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite as any,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function googleAuthUrl(state: string): string {
  const p = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: env.GOOGLE_CALLBACK_URL,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p.toString()}`;
}

export async function googleLogin(_req: Request, res: Response) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return res.status(500).json({
      success: false,
      error: { code: 'OAUTH_NOT_CONFIGURED', message: 'Google OAuth is not configured. Set GOOGLE_CLIENT_ID/SECRET.' },
    });
  }
  const state = Math.random().toString(36).slice(2);
  res.cookie('oauth_state', state, { httpOnly: true, sameSite: 'lax', maxAge: 10 * 60 * 1000, path: '/' });
  return res.redirect(googleAuthUrl(state));
}

export async function googleCallback(req: Request, res: Response) {
  try {
    const { code } = req.query as { code?: string };
    if (!code) return res.status(400).send('Missing code');
    // Exchange code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: env.GOOGLE_CALLBACK_URL,
        grant_type: 'authorization_code',
      }).toString(),
    });
    const tokens = (await tokenRes.json()) as any;
    if (!tokens.id_token && !tokens.access_token) {
      return res.status(401).send('Google token exchange failed');
    }
    // Get profile
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const profile = (await profileRes.json()) as any;
    if (!profile?.sub || !profile?.email) return res.status(401).send('Google profile fetch failed');

    const user = await prisma.user.upsert({
      where: { googleId: profile.sub },
      update: { name: profile.name || profile.email, email: profile.email, avatarUrl: profile.picture },
      create: { googleId: profile.sub, name: profile.name || profile.email, email: profile.email, avatarUrl: profile.picture },
    });

    // Ensure at least one sender exists for the user (Ethereal defaults).
    const existing = await prisma.sender.findFirst({ where: { userId: user.id } });
    if (!existing) {
      await prisma.sender.create({
        data: {
          userId: user.id,
          email: user.email,
          displayName: user.name,
          smtpHost: ETHEREAL_SMTP_HOST,
          smtpPort: ETHEREAL_SMTP_PORT,
          smtpUser: encrypt(env.ETHEREAL_SMTP_USER),
          smtpPassword: encrypt(env.ETHEREAL_SMTP_PASSWORD),
          isActive: true,
        },
      });
    }

    signSession(user.id, res);
    return res.redirect(`${env.FRONTEND_URL}/dashboard`);
  } catch (err) {
    return res.status(500).send('Google OAuth failed');
  }
}

export async function me(req: AuthRequest, res: Response) {
  const user = await prisma.user.findUnique({ where: { id: req.userId! } });
  if (!user) return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Not found' } });
  return res.json({ success: true, data: { id: user.id, name: user.name, email: user.email, avatarUrl: user.avatarUrl } });
}

export async function logout(_req: Request, res: Response) {
  res.clearCookie('reachinbox_session', { path: '/' });
  return res.json({ success: true, data: { ok: true } });
}
