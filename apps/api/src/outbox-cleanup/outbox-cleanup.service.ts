import { Injectable, Logger } from '@nestjs/common';
import { OutboxService } from '@/outbox/outbox.service';
import { CleanupOptions, CleanupReport } from './cleanup.types';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 처리가 끝난(DONE) Outbox 행 중 오래된 것을 나눠서 지운다.
 * - DEAD(발행 실패 증거)와 PENDING·RETRY(아직 발행 전)는 지우지 않는다.
 * - 설계: apps/api/docs/outbox-cleanup.md
 */
@Injectable()
export class OutboxCleanupService {
  private readonly logger = new Logger(OutboxCleanupService.name);

  constructor(private readonly outboxService: OutboxService) {}

  async run(
    options: CleanupOptions,
    now: Date = new Date(),
  ): Promise<CleanupReport> {
    // 기준 시각은 시작할 때 한 번만 정한다. 실행 중에 DONE이 된 행은 대상이 아니다.
    const cutoff = new Date(now.getTime() - options.olderThanDays * DAY_MS);
    const eligible = await this.outboxService.countDoneBefore(cutoff);
    let deleted = 0;

    if (!options.dryRun) {
      for (;;) {
        const count = await this.outboxService.deleteDoneBefore(
          cutoff,
          options.batchSize,
        );
        if (count === 0) break;

        deleted += count;
        this.logger.log(`DONE 행 ${deleted}건 삭제`);
      }
    }

    const remainingByStatus = await this.outboxService.countByStatus();
    return {
      dryRun: options.dryRun,
      cutoff,
      eligible,
      deleted,
      remainingByStatus: { ...remainingByStatus } as Record<string, number>,
    };
  }
}
