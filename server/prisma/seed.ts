import { prisma } from '../src/config/prisma';
import { encrypt } from '../src/utils/crypto';
import { env, ETHEREAL_SMTP_HOST, ETHEREAL_SMTP_PORT } from '../src/config/env';

async function main() {
  // Dev-only seed. Never used to bypass Google auth in real routes.
  const email = 'dev@example.com';
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { googleId: `dev-${Date.now()}`, name: 'Dev User', email, avatarUrl: 'https://i.pravatar.cc/100?img=12' },
  });

  const senderData = [
    { email: 'sender.one@example.com', displayName: 'Sender One' },
    { email: 'sender.two@example.com', displayName: 'Sender Two' },
  ];
  for (const s of senderData) {
    const exists = await prisma.sender.findFirst({ where: { userId: user.id, email: s.email } });
    if (!exists) {
      await prisma.sender.create({
        data: {
          userId: user.id,
          email: s.email,
          displayName: s.displayName,
          smtpHost: ETHEREAL_SMTP_HOST,
          smtpPort: ETHEREAL_SMTP_PORT,
          smtpUser: encrypt(env.ETHEREAL_SMTP_USER),
          smtpPassword: encrypt(env.ETHEREAL_SMTP_PASSWORD),
        },
      });
    }
  }

  const senders = await prisma.sender.findMany({ where: { userId: user.id } });
  const first = senders[0];
  if (first) {
    const samples = [
      { recipient: 'alice@example.com', subject: 'Meeting follow-up - Scheduled', body: 'Hi Alice, just wanted to follow up on our meeting...', status: 'SCHEDULED' as const, scheduledAt: new Date(Date.now() + 3600_000) },
      { recipient: 'bob@example.com', subject: 'Re: Project Update', body: 'Thanks for the update, Bob. Looks good!', status: 'SENT' as const, scheduledAt: new Date(Date.now() - 86400_000), sentAt: new Date(Date.now() - 86000_000) },
      { recipient: 'broken@example.com', subject: 'Will fail', body: 'invalid', status: 'FAILED' as const, scheduledAt: new Date(Date.now() - 3600_000) },
    ];
    for (const s of samples) {
      const exists = await prisma.email.findFirst({ where: { userId: user.id, recipient: s.recipient, subject: s.subject } });
      if (!exists) {
        await prisma.email.create({
          data: { userId: user.id, senderId: first.id, delaySeconds: 2, hourlyLimit: 200, ...s },
        });
      }
    }
  }
  // eslint-disable-next-line no-console
  console.log('Seed complete for dev user', user.email);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
