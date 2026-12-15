import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { ElasticsearchService } from '@/infra/elasticsearch/elasticsearch.service';
import { OutboxService } from '@/outbox/outbox.service';
import { RecordSnapshotService } from '@/records/services/records-snapshot.service';
import { RecordSnapshotPublisher } from '@/records/services/records-snapshot-publisher.service';
import { RecordSyncPayload } from '@/records/type/record-sync.types';
import { RECORD_INDEX_ALIAS } from '@/records/constants/record-search.constant';
import {
  AGGREGATE_TYPE,
  OUTBOX_EVENT_TYPE,
} from '@/common/constants/event-types.constants';
import { compareSnapshot } from './record-compare';
import { ResyncOptions, ResyncReport, SAMPLE_LIMIT } from './resync.types';

/** 묶음 하나를 잠그고 이벤트를 넣는 트랜잭션의 제한 시간(ms) */
const REPUBLISH_TX_TIMEOUT_MS = 60_000;
const OUTBOX_POLL_INTERVAL_MS = 2_000;

type EsOrphanSource = Pick<RecordSyncPayload, 'publicId' | 'userId'>;

class ResyncAbortedError extends Error {}

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * DB를 기준으로 ES의 누락·불일치·유령 문서를 찾아 outbox 이벤트로 바로잡는다.
 * - ES에 직접 쓰지 않는다. 평소 기록을 바꿀 때와 같은 경로(잠금 → 스냅샷 → outbox)로
 *   이벤트를 넣고, 전달은 떠 있는 서버(OutboxPublisher → RecordSyncConsumer)가 한다.
 * - 설계: apps/api/docs/search-resync.md
 */
@Injectable()
export class SearchResyncService {
  private readonly logger = new Logger(SearchResyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly elasticsearchService: ElasticsearchService,
    private readonly outboxService: OutboxService,
    private readonly snapshotService: RecordSnapshotService,
    private readonly snapshotPublisher: RecordSnapshotPublisher,
  ) {}

  async run(options: ResyncOptions): Promise<ResyncReport> {
    const report: ResyncReport = {
      dryRun: options.dryRun,
      dbScanned: 0,
      esScanned: 0,
      missing: 0,
      mismatched: 0,
      orphaned: 0,
      mismatchFields: {},
      samples: { missing: [], mismatched: [], orphaned: [] },
      eventsPublished: 0,
      pendingOutbox: null,
      aborted: null,
    };

    try {
      await this.syncDbToEs(options, report);
      await this.removeOrphans(options, report);
    } catch (error) {
      if (!(error instanceof ResyncAbortedError)) throw error;
      report.aborted = error.message;
    }

    if (!options.dryRun) {
      report.pendingOutbox = await this.outboxService.countPending();
    }
    return report;
  }

  /** A단계: DB 기록을 훑으며 ES에 없거나 다른 것을 다시 발행한다. */
  private async syncDbToEs(
    options: ResyncOptions,
    report: ResyncReport,
  ): Promise<void> {
    let cursor = 0n;

    for (;;) {
      const snapshots = await this.snapshotService.findSnapshotsAfter(
        this.prisma,
        cursor,
        options.batchSize,
      );
      if (snapshots.length === 0) return;

      cursor = BigInt(snapshots[snapshots.length - 1].recordId);
      report.dbScanned += snapshots.length;

      const documents = await this.elasticsearchService.getDocuments<
        Partial<RecordSyncPayload>
      >(
        RECORD_INDEX_ALIAS,
        snapshots.map((snapshot) => snapshot.recordId),
      );

      const targets: bigint[] = [];
      for (const snapshot of snapshots) {
        const result = compareSnapshot(
          snapshot,
          documents.get(snapshot.recordId),
        );
        if (result.status === 'SAME') continue;

        targets.push(BigInt(snapshot.recordId));
        if (result.status === 'MISSING') {
          report.missing += 1;
          this.addSample(report.samples.missing, snapshot.recordId);
        } else {
          report.mismatched += 1;
          this.addSample(report.samples.mismatched, snapshot.recordId);
          for (const field of result.fields) {
            report.mismatchFields[field] =
              (report.mismatchFields[field] ?? 0) + 1;
          }
        }
      }

      if (!options.dryRun && targets.length > 0) {
        await this.waitForOutboxRoom(options);
        report.eventsPublished += await this.republish(targets);
      }

      this.logger.log(
        `DB ${report.dbScanned}건 점검 (차이 ${targets.length}건)`,
      );
    }
  }

  /** B단계: ES 문서를 훑으며 DB에 없는 문서를 삭제 이벤트로 정리한다. */
  private async removeOrphans(
    options: ResyncOptions,
    report: ResyncReport,
  ): Promise<void> {
    let searchAfter: (string | number | boolean | null)[] | undefined;

    for (;;) {
      const response = await this.elasticsearchService.search<EsOrphanSource>({
        index: RECORD_INDEX_ALIAS,
        size: options.batchSize,
        sort: [{ recordId: 'asc' }],
        _source: ['publicId', 'userId'],
        track_total_hits: false,
        ...(searchAfter ? { search_after: searchAfter } : {}),
      });

      const hits = response.hits.hits;
      if (hits.length === 0) return;
      report.esScanned += hits.length;
      searchAfter = hits[hits.length - 1].sort as typeof searchAfter;

      const ids = this.toRecordIds(hits.map((hit) => hit._id ?? ''));
      const existing = await this.prisma.record.findMany({
        where: { id: { in: ids } },
        select: { id: true },
      });
      const existingIds = new Set(existing.map((row) => row.id));

      const orphans = hits.filter(
        (hit) =>
          /^\d+$/.test(hit._id ?? '') && !existingIds.has(BigInt(hit._id!)),
      );
      for (const orphan of orphans) {
        report.orphaned += 1;
        this.addSample(report.samples.orphaned, orphan._id ?? '');
      }

      if (!options.dryRun && orphans.length > 0) {
        await this.waitForOutboxRoom(options);
        report.eventsPublished += await this.publishDeletions(orphans);
      }

      this.logger.log(
        `ES ${report.esScanned}건 점검 (유령 ${orphans.length}건)`,
      );
    }
  }

  /**
   * 기록 행을 id 순서로 잠근 채 스냅샷을 만들어 outbox에 넣는다.
   * - 평소 변경과 같은 방식이라, 점검 중에 일어난 수정은 더 큰 outbox id를 받아 이긴다.
   * - 그 사이 삭제된 기록은 잠금 결과에서 빠지므로 건너뛴다.
   */
  private async republish(recordIds: bigint[]): Promise<number> {
    return this.prisma.$transaction(
      async (tx) => {
        const alive = await this.snapshotPublisher.lockRecords(tx, recordIds);
        for (const id of alive) {
          await this.snapshotPublisher.publish(
            tx,
            OUTBOX_EVENT_TYPE.RECORD_UPDATED,
            id,
          );
        }
        return alive.length;
      },
      { timeout: REPUBLISH_TX_TIMEOUT_MS },
    );
  }

  private async publishDeletions(
    orphans: { _id?: string; _source?: EsOrphanSource }[],
  ): Promise<number> {
    return this.prisma.$transaction(
      async (tx) => {
        for (const orphan of orphans) {
          await this.outboxService.publish(tx, {
            aggregateType: AGGREGATE_TYPE.RECORD,
            aggregateId: orphan._id ?? '',
            eventType: OUTBOX_EVENT_TYPE.RECORD_DELETED,
            payload: {
              publicId: orphan._source?.publicId ?? '',
              userId: orphan._source?.userId ?? '',
            },
          });
        }
        return orphans.length;
      },
      { timeout: REPUBLISH_TX_TIMEOUT_MS },
    );
  }

  /**
   * 발행 대기 중인 outbox가 많으면 비워질 때까지 기다린다.
   * - 퍼블리셔는 5초마다 100건만 처리하므로, 그보다 빨리 넣으면 outbox만 쌓인다.
   * - 서버가 멈췄거나 RabbitMQ가 장애면 영원히 기다리지 않고 중단한다.
   */
  private async waitForOutboxRoom(options: ResyncOptions): Promise<void> {
    const startedAt = Date.now();

    for (;;) {
      const pending = await this.outboxService.countPending();
      if (pending <= options.maxPending) return;

      if (Date.now() - startedAt >= options.maxWaitMs) {
        throw new ResyncAbortedError(
          `발행 대기 outbox가 ${pending}건으로 ${Math.round(options.maxWaitMs / 1000)}초 동안 줄지 않았어요. 서버와 RabbitMQ가 정상인지 확인한 뒤 다시 실행하세요.`,
        );
      }
      this.logger.warn(`발행 대기 outbox ${pending}건 — 비워지길 기다립니다`);
      await sleep(OUTBOX_POLL_INTERVAL_MS);
    }
  }

  /** 숫자가 아닌 id는 우리가 만든 문서가 아니므로 건드리지 않고 경고만 남긴다. */
  private toRecordIds(rawIds: string[]): bigint[] {
    const ids: bigint[] = [];
    for (const raw of rawIds) {
      if (/^\d+$/.test(raw)) ids.push(BigInt(raw));
      else this.logger.warn(`숫자가 아닌 ES 문서 id는 건너뜁니다: ${raw}`);
    }
    return ids;
  }

  private addSample(samples: string[], id: string): void {
    if (samples.length < SAMPLE_LIMIT) samples.push(id);
  }
}
