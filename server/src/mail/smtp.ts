import nodemailer from 'nodemailer';
import type { SmtpConfig } from '../config.ts';
import { otpMessage, type Lang, type Mailer } from './mailer.ts';

export class SmtpMailer implements Mailer {
  readonly kind = 'smtp' as const;
  private transport: ReturnType<typeof nodemailer.createTransport>;
  private from: string;

  constructor(cfg: SmtpConfig) {
    this.from = cfg.from;
    this.transport = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      auth: { user: cfg.user, pass: cfg.pass }
    });
  }

  async sendOtp(to: string, code: string, lang: Lang): Promise<void> {
    const { subject, text } = otpMessage(code, lang);
    await this.transport.sendMail({ from: this.from, to, subject, text });
  }
}
