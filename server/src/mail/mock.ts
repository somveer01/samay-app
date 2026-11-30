import { otpMessage, type Lang, type Mailer } from './mailer.ts';

/** Sends nothing. Prints the code so the app works with zero credentials. */
export class MockMailer implements Mailer {
  readonly kind = 'mock' as const;
  readonly sent: { to: string; code: string }[] = [];

  async sendOtp(to: string, code: string, lang: Lang): Promise<void> {
    this.sent.push({ to, code });
    if (process.env.NODE_TEST_CONTEXT) return;
    console.log(`[mock mail] to=${to} subject="${otpMessage(code, lang).subject}"`);
  }
}
