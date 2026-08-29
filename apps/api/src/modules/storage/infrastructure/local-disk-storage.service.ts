import { promises as fs } from 'fs';
import * as path from 'path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageService } from '../application/storage.service';
import type { StorageConfig } from '../../../common/config/storage.config';

/**
 * LocalDiskStorageService — writes blobs to a configurable directory
 * (STORAGE_LOCAL_DIR). Keys are treated as relative paths under that base; any
 * key that resolves outside the base directory is rejected to prevent path
 * traversal.
 */
@Injectable()
export class LocalDiskStorageService implements StorageService {
  private readonly baseDir: string;

  constructor(config: ConfigService) {
    const { localDir } = config.getOrThrow<StorageConfig>('storage');
    this.baseDir = path.resolve(localDir);
  }

  async save(key: string, buffer: Buffer): Promise<void> {
    const target = this.resolveKey(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, buffer);
  }

  async read(key: string): Promise<Buffer> {
    return fs.readFile(this.resolveKey(key));
  }

  async delete(key: string): Promise<void> {
    try {
      await fs.unlink(this.resolveKey(key));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return;
      throw err;
    }
  }

  /** Resolve `key` under baseDir, rejecting anything that escapes it. */
  private resolveKey(key: string): string {
    const resolved = path.resolve(this.baseDir, key);
    const withSep = this.baseDir.endsWith(path.sep)
      ? this.baseDir
      : this.baseDir + path.sep;
    if (resolved !== this.baseDir && !resolved.startsWith(withSep)) {
      throw new Error('Invalid storage key: path traversal detected.');
    }
    return resolved;
  }
}
