const nodemailer = require('nodemailer');
const config = require('../config/env');

function isSmtpConfigured() {
  return Boolean(
    config.smtpHost &&
      config.smtpUser &&
      config.smtpPass &&
      !config.smtpHost.startsWith('your_')
  );
}

let cachedTransporter = null;
function getTransporter() {
  if (!isSmtpConfigured()) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpSecure,
      auth: {
        user: config.smtpUser,
        pass: config.smtpPass,
      },
    });
  }
  return cachedTransporter;
}

async function sendPasswordResetEmail({ to, name, resetToken, resetUrl }) {
  const transporter = getTransporter();
  if (!transporter) {
    return { delivered: false, provider: 'smtp_unconfigured' };
  }

  const info = await transporter.sendMail({
    from: config.smtpFrom,
    to,
    subject: 'Reset your Freelancer Marketplace password',
    text: [
      `Hello ${name || 'there'},`,
      '',
      'We received a request to reset your Freelancer Marketplace password.',
      `Recovery Token: ${resetToken}`,
      resetUrl ? `Reset Link: ${resetUrl}` : '',
      '',
      'This token expires in 30 minutes and can only be used once.',
      'If you did not request this, you can safely ignore this email.',
    ]
      .filter(Boolean)
      .join('\n'),
    html: `
      <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto; color: #0b1120;">
        <h2>Password Reset Request</h2>
        <p>Hello ${name || 'there'},</p>
        <p>We received a request to reset your Freelancer Marketplace password.</p>
        <p><strong>Single-Use Recovery Token (expires in 30 minutes):</strong></p>
        <p style="padding: 12px; background: #f6f6f2; border-radius: 8px; font-family: monospace; font-size: 14px;">${resetToken}</p>
        ${resetUrl ? `<p><a href="${resetUrl}">Open Password Reset Page</a></p>` : ''}
        <p style="color: #64748b; font-size: 13px;">If you did not request this, you can safely ignore this email.</p>
      </div>
    `,
  });

  return {
    delivered: true,
    provider: 'smtp',
    messageId: info.messageId,
  };
}

module.exports = {
  isSmtpConfigured,
  sendPasswordResetEmail,
};
