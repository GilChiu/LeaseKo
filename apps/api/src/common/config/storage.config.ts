import { registerAs } from "@nestjs/config";

export interface StorageConfig {
  driver: string;
  localDir: string;
}

export const storageConfig = registerAs(
  "storage",
  (): StorageConfig => ({
    driver: process.env.STORAGE_DRIVER ?? "local",
    localDir: process.env.STORAGE_LOCAL_DIR ?? "./storage",
  }),
);
