import { OutboxCleanupService } from '@/outbox-cleanup/outbox-cleanup.service';
import { OutboxService } from '@/outbox/outbox.service';
import {
  CleanupOptions,
  DEFAULT_CLEANUP_OPTIONS,
} from '@/outbox-cleanup/cleanup.types';

describe('OutboxCleanupService', () => {
  const outbox = {
    countDoneBefore: jest.fn(),
    deleteDoneBefore: jest.fn(),
    countByStatus: jest.fn(),
  };
  const service = new OutboxCleanupService(outbox as unknown as OutboxService);

  const now = new Date('2026-01-10T00:00:00.000Z');
  const options = (
    overrides: Partial<CleanupOptions> = {},
  ): CleanupOptions => ({
    ...DEFAULT_CLEANUP_OPTIONS,
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    outbox.countDoneBefore.mockResolvedValue(0);
    outbox.deleteDoneBefore.mockResolvedValue(0);
    outbox.countByStatus.mockResolvedValue({});
  });

  test('기준 시각은 지금에서 보관 일수를 뺀 시각이어야 한다', async () => {
    const report = await service.run(options({ olderThanDays: 7 }), now);

    expect(report.cutoff).toEqual(new Date('2026-01-03T00:00:00.000Z'));
    expect(outbox.countDoneBefore).toHaveBeenCalledWith(report.cutoff);
  });

  test('더 지울 행이 없을 때까지 묶음 단위로 반복해서 지워야 한다', async () => {
    outbox.countDoneBefore.mockResolvedValue(25);
    outbox.deleteDoneBefore
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(5)
      .mockResolvedValueOnce(0);
    outbox.countByStatus.mockResolvedValue({ PENDING: 2, DEAD: 1 });

    const report = await service.run(options({ batchSize: 10 }), now);

    expect(report).toMatchObject({
      dryRun: false,
      eligible: 25,
      deleted: 25,
      remainingByStatus: { PENDING: 2, DEAD: 1 },
    });
    expect(outbox.deleteDoneBefore).toHaveBeenCalledTimes(4);
    expect(outbox.deleteDoneBefore).toHaveBeenCalledWith(report.cutoff, 10);
  });

  test('dry-run은 아무것도 지우지 않고 대상 수만 알려야 한다', async () => {
    outbox.countDoneBefore.mockResolvedValue(7);

    const report = await service.run(options({ dryRun: true }), now);

    expect(report).toMatchObject({ dryRun: true, eligible: 7, deleted: 0 });
    expect(outbox.deleteDoneBefore).not.toHaveBeenCalled();
  });

  test('지울 행이 없으면 한 번만 확인하고 끝나야 한다', async () => {
    const report = await service.run(options(), now);

    expect(report.deleted).toBe(0);
    expect(outbox.deleteDoneBefore).toHaveBeenCalledTimes(1);
  });
});
