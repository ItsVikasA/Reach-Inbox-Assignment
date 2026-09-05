import { logger } from '../../config/logger';

/** Live Slack chat.postMessage call. Never throws — returns false on failure so jobs don't crash. */
export async function postSlackMessage(accessToken: string, channel: string, text: string): Promise<boolean> {
  try {
    const res = await fetch('https://slack.com/api/chat.postMessage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ channel, text }),
    });
    const data = (await res.json()) as { ok: boolean; error?: string };
    if (!data.ok) {
      logger.warn({ slackError: data.error }, 'Slack notification API returned ok=false');
      return false;
    }
    logger.info('Slack notification sent');
    return true;
  } catch (err) {
    logger.error({ err }, 'Slack notification attempt failed');
    return false;
  }
}
