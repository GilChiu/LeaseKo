import { ConfigService } from '@nestjs/config';
import { LogEmailService } from './log-email.service';

describe('LogEmailService', () => {
  const config = {
    getOrThrow: jest.fn(() => ({ driver: 'log', from: 'no-reply@leaseko.local' })),
  } as unknown as ConfigService;

  let service: LogEmailService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new LogEmailService(config);
  });

  it('resolves without throwing (log driver is a no-op sender)', async () => {
    await expect(
      service.send({
        to: 'renter@example.com',
        subject: 'Test',
        body: 'Hello',
      }),
    ).resolves.toBeUndefined();
  });
});
