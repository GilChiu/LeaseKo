import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { S3StorageService } from './s3-storage.service';

describe('S3StorageService', () => {
  const send = jest.fn();
  const service = new S3StorageService({ send }, 'docs');

  beforeEach(() => jest.resetAllMocks());

  it('saves to the configured bucket', async () => {
    const body = Buffer.from('hi');
    await service.save('a/b.pdf', body);
    const command = send.mock.calls[0][0];
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input).toEqual({ Bucket: 'docs', Key: 'a/b.pdf', Body: body });
  });

  it('reads the object back as a Buffer', async () => {
    send.mockResolvedValue({
      Body: { transformToByteArray: async () => new Uint8Array([104, 105]) },
    });
    await expect(service.read('a/b.pdf')).resolves.toEqual(Buffer.from('hi'));
    expect(send.mock.calls[0][0]).toBeInstanceOf(GetObjectCommand);
  });

  it('rejects when the object does not exist', async () => {
    send.mockRejectedValue(new Error('NoSuchKey'));
    await expect(service.read('missing')).rejects.toThrow('NoSuchKey');
  });

  it('deletes by key', async () => {
    await service.delete('a/b.pdf');
    const command = send.mock.calls[0][0];
    expect(command).toBeInstanceOf(DeleteObjectCommand);
    expect(command.input).toEqual({ Bucket: 'docs', Key: 'a/b.pdf' });
  });
});
