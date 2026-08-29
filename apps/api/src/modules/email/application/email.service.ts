export const EMAIL_SERVICE = Symbol('EMAIL_SERVICE');

export interface SendEmailInput {
  to: string;
  subject: string;
  body: string;
}

/**
 * EmailService — a provider-agnostic port for transactional email. The default
 * implementation logs the message (dev/no-op); an SMTP or provider driver can
 * replace it without touching any call site (mirrors the StorageService port).
 */
export interface EmailService {
  send(input: SendEmailInput): Promise<void>;
}
