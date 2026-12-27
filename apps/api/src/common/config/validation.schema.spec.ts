import { validationSchema } from "./validation.schema";

const base = {
  FRONTEND_URL: "https://app.example.com",
  DATABASE_URL: "postgresql://x",
  CLERK_SECRET_KEY: "x",
  STRIPE_SECRET_KEY: "x",
  STRIPE_WEBHOOK_SECRET: "x",
  STRIPE_PRICE_STARTER: "x",
  STRIPE_PRICE_GROWTH: "x",
  STRIPE_PRICE_PRO: "x",
};
const production = {
  ...base,
  NODE_ENV: "production",
  QUEUE_DRIVER: "qstash",
  API_PUBLIC_URL: "https://api.example.com",
  QSTASH_TOKEN: "x",
  QSTASH_CURRENT_SIGNING_KEY: "x",
  QSTASH_NEXT_SIGNING_KEY: "x",
  CRON_SECRET: "0123456789abcdef",
  STORAGE_DRIVER: "s3",
  S3_ENDPOINT: "https://s3.example.com",
  S3_REGION: "ap-southeast-1",
  S3_BUCKET: "documents",
  S3_ACCESS_KEY_ID: "x",
  S3_SECRET_ACCESS_KEY: "x",
};
const validate = (env: Record<string, string | undefined>) =>
  validationSchema.validate(env, { allowUnknown: true });

describe("validationSchema", () => {
  it("defaults to local drivers in development", () => {
    const { error, value } = validate(base);
    expect(error).toBeUndefined();
    expect(value).toMatchObject({
      QUEUE_DRIVER: "inprocess",
      STORAGE_DRIVER: "local",
    });
  });

  it("accepts a complete production environment", () => {
    expect(validate(production).error).toBeUndefined();
  });

  it.each([
    ["QUEUE_DRIVER", "inprocess"],
    ["QUEUE_DRIVER", undefined],
    ["STORAGE_DRIVER", "local"],
    ["STORAGE_DRIVER", undefined],
    ["API_PUBLIC_URL", undefined],
    ["QSTASH_CURRENT_SIGNING_KEY", undefined],
    ["CRON_SECRET", undefined],
    ["CRON_SECRET", "short"],
    ["S3_BUCKET", undefined],
  ])("rejects production with %s=%s", (key, value) => {
    expect(validate({ ...production, [key]: value }).error?.message).toContain(
      key,
    );
  });
});
