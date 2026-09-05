import nodemailer from 'nodemailer';

// Helper: run `npm run ethereal:create` to print a fresh Ethereal test account.
// Put the credentials into .env (ETHEREAL_SMTP_USER / ETHEREAL_SMTP_PASSWORD).
async function main() {
  const account = await nodemailer.createTestAccount();
  // eslint-disable-next-line no-console
  console.log('Ethereal test account created (host/port are fixed in code):');
  console.log(`ETHEREAL_SMTP_USER=${account.user}`);
  console.log(`ETHEREAL_SMTP_PASSWORD=${account.pass}`);
  console.log(`Login at https://ethereal.email with user/pass above to view sent mail.`);
}
main().catch((e) => { console.error(e); process.exit(1); });
