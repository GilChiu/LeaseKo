export const STORAGE_SERVICE = Symbol('STORAGE_SERVICE');

/**
 * StorageService — a backend-agnostic port for blob storage. The Document
 * module stores file metadata in Postgres and the bytes here, addressed by an
 * opaque `key`. The default implementation writes to local disk; an S3 (or
 * other) driver can replace it without touching any call site.
 */
export interface StorageService {
  /** Persist `buffer` under `key`, overwriting any existing object. */
  save(key: string, buffer: Buffer): Promise<void>;

  /** Read the object stored under `key`. Rejects if it does not exist. */
  read(key: string): Promise<Buffer>;

  /** Remove the object under `key`. Idempotent — succeeds if already absent. */
  delete(key: string): Promise<void>;
}
