import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export function escapeHtml(value: string): string {
  return value.replace(/[&<>\"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '\"': '&quot;',
    "'": '&#39;',
  })[character]!);
}

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

const isSmtpConfigured = Boolean(env.smtpHost && env.smtpUser && env.smtpPass);

const transporter = isSmtpConfigured
  ? nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    })
  : null;

export async function sendEmail(message: EmailMessage): Promise<{ delivered: boolean; mode: 'smtp' | 'mock' }> {
  if (!transporter) {
    if (env.nodeEnv !== 'test') {
      console.info(`[EmailAdapter:mock] To=${message.to} | Subject=${message.subject}`);
    }
    return { delivered: true, mode: 'mock' };
  }

  await transporter.sendMail({
    from: env.emailFrom,
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text,
  });

  return { delivered: true, mode: 'smtp' };
}

export async function sendBookingConfirmationEmail(params: {
  to: string;
  name: string;
  bookingCode: string;
  title: string;
  venue: string;
  showTime: string;
  seatsLabel: string;
  totalAmount: number;
}) {
  return sendEmail({
    to: params.to,
    subject: `CineBook Ticket Confirmed — ${escapeHtml(params.bookingCode)}`,
    html: `
      <div style="font-family:Inter,sans-serif;background:#09090b;color:#ffffff;padding:24px;border-radius:12px;">
        <h2 style="color:#dc2626;margin:0 0 12px;">CINEBOOK DIGITAL TICKET</h2>
        <p>Hi ${escapeHtml(params.name)}, your booking <strong>${escapeHtml(params.bookingCode)}</strong> is confirmed.</p>
        <p><strong>Show/Event:</strong> ${escapeHtml(params.title)}</p>
        <p><strong>Venue:</strong> ${escapeHtml(params.venue)}</p>
        <p><strong>Time:</strong> ${escapeHtml(params.showTime)}</p>
        <p><strong>Seats/Pass:</strong> ${escapeHtml(params.seatsLabel)}</p>
        <p><strong>Total Paid:</strong> ₹${params.totalAmount.toFixed(2)}</p>
      </div>
    `,
    text: `CineBook Ticket ${escapeHtml(params.bookingCode)} confirmed for ${escapeHtml(params.title)} at ${escapeHtml(params.venue)} (${escapeHtml(params.showTime)}). Seats: ${escapeHtml(params.seatsLabel)}. Total: INR ${params.totalAmount.toFixed(2)}.`,
  });
}

export async function sendPasswordResetEmail(to: string, name: string, resetToken: string) {
  const resetUrl = `${env.clientUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;
  return sendEmail({
    to,
    subject: 'Reset your CineBook password',
    html: `
      <p>Hi ${escapeHtml(name)},</p>
      <p>Use the link below to reset your CineBook password (valid for 1 hour):</p>
      <p><a href="${escapeHtml(resetUrl)}">${escapeHtml(resetUrl)}</a></p>
    `,
    text: `Reset your CineBook password using this link: ${resetUrl}`,
  });
}
