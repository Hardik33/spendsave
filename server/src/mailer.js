// Sends emails with Nodemailer (US3 password reset).
// Set SMTP_HOST, SMTP_USER and SMTP_PASS in .env to send real emails.
// Without SMTP_HOST, emails are printed in this terminal instead, so the app works with no setup.
const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (!process.env.SMTP_HOST) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 465;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      // Port 465 uses TLS from the start, other ports (587) upgrade with STARTTLS
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

async function sendPasswordResetEmail(to, link) {
  const mail = getTransporter();
  if (!mail) {
    console.log(`\n[Password reset] SMTP is not set up in .env, so the email to ${to} was not sent.`);
    console.log(`[Password reset] Open this link to reset the password (valid for 1 hour):\n${link}\n`);
    return;
  }

  const info = await mail.sendMail({
    from: process.env.MAIL_FROM || `SpendSave <${process.env.SMTP_USER}>`,
    to,
    subject: 'Reset your SpendSave password',
    text: [
      'Someone asked to reset the password for your SpendSave account.',
      '',
      `Reset your password here: ${link}`,
      '',
      'The link works once and expires in 1 hour.',
      "If you didn't ask for this, you can ignore this email. Your password won't change.",
    ].join('\n'),
    html: `
      <p>Someone asked to reset the password for your SpendSave account.</p>
      <p><a href="${link}">Reset your password</a></p>
      <p>The link works once and expires in 1 hour.</p>
      <p>If you didn't ask for this, you can ignore this email. Your password won't change.</p>`,
  });
  console.log(`[Password reset] Email sent to ${to} (${info.response})`);
}

module.exports = { sendPasswordResetEmail };
