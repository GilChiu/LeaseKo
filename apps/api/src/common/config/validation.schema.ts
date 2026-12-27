import * as Joi from "joi";

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid("development", "production", "test")
    .default("development"),
  PORT: Joi.number().integer().default(3001),
  FRONTEND_URL: Joi.string().uri().required(),
  DATABASE_URL: Joi.string().required(),
  REDIS_URL: Joi.string().required(),
  CLERK_SECRET_KEY: Joi.string().required(), // SERVER-SIDE ONLY — never expose to frontend
  CLERK_JWKS_URL: Joi.string().uri().optional().allow(""), // auto-derived from CLERK_SECRET_KEY; override only for private networks
  CLERK_ISSUER: Joi.string().optional().allow(""), // for multi-domain JWT validation
  CLERK_AUDIENCE: Joi.string().optional().allow(""), // for audience-restricted JWT validation
  STORAGE_DRIVER: Joi.string().valid("local", "s3").default("local"),
  STORAGE_LOCAL_DIR: Joi.string().default("./storage"), // local-disk driver root
  EMAIL_DRIVER: Joi.string().valid("log", "smtp").default("log"),
  EMAIL_FROM: Joi.string().default("no-reply@leaseko.local"),
  STRIPE_SECRET_KEY: Joi.string().required(), // SERVER-SIDE ONLY — never expose to frontend
  STRIPE_WEBHOOK_SECRET: Joi.string().required(), // verifies the Stripe-Signature header on /billing/webhook
  STRIPE_PRICE_STARTER: Joi.string().required(), // Stripe Price ID backing the STARTER plan tier
  STRIPE_PRICE_GROWTH: Joi.string().required(), // Stripe Price ID backing the GROWTH plan tier
  STRIPE_PRICE_PRO: Joi.string().required(), // Stripe Price ID backing the PRO plan tier
});
