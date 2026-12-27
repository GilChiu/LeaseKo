import * as Joi from "joi";

/** Required only when `key` equals `value`; optional otherwise. */
const requiredWhen = (key: string, value: string) =>
  Joi.string().when(key, {
    is: value,
    then: Joi.required(),
    otherwise: Joi.optional().allow(""),
  });

/**
 * Production runs serverless: no persistent disk and no background process, so
 * the development drivers would silently lose files and jobs. Reject them.
 */
const driver = (production: string, development: string) =>
  Joi.when("NODE_ENV", {
    is: "production",
    then: Joi.string().valid(production).required(),
    otherwise: Joi.string()
      .valid(development, production)
      .default(development),
  });

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid("development", "production", "test")
    .default("development"),
  PORT: Joi.number().integer().default(3001),
  FRONTEND_URL: Joi.string().uri().required(),
  DATABASE_URL: Joi.string().required(),
  QUEUE_DRIVER: driver("qstash", "inprocess"),
  API_PUBLIC_URL: Joi.string().uri().when("QUEUE_DRIVER", {
    is: "qstash",
    then: Joi.required(),
    otherwise: Joi.optional().allow(""),
  }), // origin QStash posts job callbacks to
  QSTASH_URL: Joi.string().uri().optional().allow(""), // region override
  QSTASH_TOKEN: requiredWhen("QUEUE_DRIVER", "qstash"),
  QSTASH_CURRENT_SIGNING_KEY: requiredWhen("QUEUE_DRIVER", "qstash"),
  QSTASH_NEXT_SIGNING_KEY: requiredWhen("QUEUE_DRIVER", "qstash"),
  CRON_SECRET: Joi.string().min(16).when("NODE_ENV", {
    is: "production",
    then: Joi.required(),
    otherwise: Joi.optional().allow(""),
  }), // authenticates Vercel Cron
  CLERK_SECRET_KEY: Joi.string().required(), // SERVER-SIDE ONLY — never expose to frontend
  CLERK_JWKS_URL: Joi.string().uri().optional().allow(""), // auto-derived from CLERK_SECRET_KEY; override only for private networks
  CLERK_ISSUER: Joi.string().optional().allow(""), // for multi-domain JWT validation
  CLERK_AUDIENCE: Joi.string().optional().allow(""), // for audience-restricted JWT validation
  STORAGE_DRIVER: driver("s3", "local"),
  S3_ENDPOINT: requiredWhen("STORAGE_DRIVER", "s3"),
  S3_REGION: requiredWhen("STORAGE_DRIVER", "s3"),
  S3_BUCKET: requiredWhen("STORAGE_DRIVER", "s3"),
  S3_ACCESS_KEY_ID: requiredWhen("STORAGE_DRIVER", "s3"),
  S3_SECRET_ACCESS_KEY: requiredWhen("STORAGE_DRIVER", "s3"),
  STORAGE_LOCAL_DIR: Joi.string().default("./storage"), // local-disk driver root
  EMAIL_DRIVER: Joi.string().valid("log", "smtp").default("log"),
  EMAIL_FROM: Joi.string().default("no-reply@leaseko.local"),
  STRIPE_SECRET_KEY: Joi.string().required(), // SERVER-SIDE ONLY — never expose to frontend
  STRIPE_WEBHOOK_SECRET: Joi.string().required(), // verifies the Stripe-Signature header on /billing/webhook
  STRIPE_PRICE_STARTER: Joi.string().required(), // Stripe Price ID backing the STARTER plan tier
  STRIPE_PRICE_GROWTH: Joi.string().required(), // Stripe Price ID backing the GROWTH plan tier
  STRIPE_PRICE_PRO: Joi.string().required(), // Stripe Price ID backing the PRO plan tier
});
