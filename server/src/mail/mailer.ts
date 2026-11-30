import type { Config } from '../config.ts';

export type Lang = 'hi' | 'en';

export interface Mailer {
  readonly kind: 'mock' | 'smtp';
  sendOtp(to: string, code: string, lang: Lang): Promise<void>;
}

export function otpMessage(code: string, lang: Lang): { subject: string; text: string } {
  return lang === 'en'
    ? { subject: `Your Samay login code: ${code}`, text: `Your Samay login code is ${code}. It expires in 10 minutes. If you didn’t ask for it, ignore this email.` }
    : { subject: `Samay login code: ${code}`, text: `Aapka Samay login code ${code} hai. Yeh 10 minute mein expire ho jayega. Agar aapne nahi maanga, toh is email ko ignore karein.` };
}

export async function createMailer(config: Config): Promise<Mailer> {
  if (config.mode === 'live' && config.smtp) {
    const { SmtpMailer } = await import('./smtp.ts');
    return new SmtpMailer(config.smtp);
  }
  const { MockMailer } = await import('./mock.ts');
  return new MockMailer();
}
