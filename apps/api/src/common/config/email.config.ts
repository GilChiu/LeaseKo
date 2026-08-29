import { registerAs } from "@nestjs/config";

export interface EmailConfig {
  driver: string;
  from: string;
}

export const emailConfig = registerAs(
  "email",
  (): EmailConfig => ({
    driver: process.env.EMAIL_DRIVER ?? "log",
    from: process.env.EMAIL_FROM ?? "no-reply@leaseko.local",
  }),
);
