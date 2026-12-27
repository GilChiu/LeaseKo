import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { StorageService } from '../application/storage.service';
import type { StorageConfig } from '../../../common/config/storage.config';

/**
 * S3StorageService — any S3-compatible bucket; production uses Supabase
 * Storage. The access key bypasses bucket policies, so it is server-side only
 * and the bucket must stay private.
 */
export class S3StorageService implements StorageService {
  constructor(
    private readonly client: Pick<S3Client, 'send'>,
    private readonly bucket: string,
  ) {}

  static fromConfig(config: StorageConfig): S3StorageService {
    return new S3StorageService(
      new S3Client({
        endpoint: config.s3Endpoint,
        region: config.s3Region,
        forcePathStyle: true,
        credentials: {
          accessKeyId: config.s3AccessKeyId,
          secretAccessKey: config.s3SecretAccessKey,
        },
        // Newer SDKs add checksums that S3-compatible stores may not support.
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
      }),
      config.s3Bucket,
    );
  }

  async save(key: string, buffer: Buffer): Promise<void> {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: buffer }),
    );
  }

  async read(key: string): Promise<Buffer> {
    const { Body } = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    if (!Body) throw new Error('Storage object has no body.');
    return Buffer.from(await Body.transformToByteArray());
  }

  /** S3 deletes are idempotent: a missing key also succeeds. */
  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }
}
