import { promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { LocalDiskStorageService } from './local-disk-storage.service';

describe('LocalDiskStorageService', () => {
  let baseDir: string;
  let service: LocalDiskStorageService;

  beforeEach(async () => {
    baseDir = path.join(os.tmpdir(), `leaseko-storage-${randomUUID()}`);
    const config = {
      getOrThrow: jest.fn(() => ({ driver: 'local', localDir: baseDir })),
    } as unknown as ConfigService;
    service = new LocalDiskStorageService(config);
  });

  afterEach(async () => {
    await fs.rm(baseDir, { recursive: true, force: true });
  });

  it('round-trips save → read → delete', async () => {
    const key = 'documents/example.txt';
    const payload = Buffer.from('hello world');

    await service.save(key, payload);
    const read = await service.read(key);
    expect(read.toString()).toBe('hello world');

    await service.delete(key);
    await expect(service.read(key)).rejects.toThrow();
  });

  it('creates nested directories on save', async () => {
    const key = 'documents/nested/deep/file.bin';
    await service.save(key, Buffer.from([1, 2, 3]));
    const read = await service.read(key);
    expect(read).toEqual(Buffer.from([1, 2, 3]));
  });

  it('delete is idempotent when the object is absent', async () => {
    await expect(service.delete('documents/missing.txt')).resolves.toBeUndefined();
  });

  it('rejects keys that escape the base directory (path traversal)', async () => {
    await expect(
      service.save('../../etc/evil.txt', Buffer.from('x')),
    ).rejects.toThrow(/path traversal/i);
  });
});
