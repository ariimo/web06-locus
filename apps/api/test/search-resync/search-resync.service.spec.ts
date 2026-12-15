import { SearchResyncService } from '@/search-resync/search-resync.service';
import {
  DEFAULT_RESYNC_OPTIONS,
  ResyncOptions,
} from '@/search-resync/resync.types';
import { RecordSyncPayload } from '@/records/type/record-sync.types';
import {
  AGGREGATE_TYPE,
  OUTBOX_EVENT_TYPE,
} from '@/common/constants/event-types.constants';
import { PrismaService } from '@/prisma/prisma.service';
import { ElasticsearchService } from '@/infra/elasticsearch/elasticsearch.service';
import { OutboxService } from '@/outbox/outbox.service';
import { RecordSnapshotService } from '@/records/services/records-snapshot.service';
import { RecordSnapshotPublisher } from '@/records/services/records-snapshot-publisher.service';

const snapshot = (id: number, title = `기록 ${id}`): RecordSyncPayload => ({
  recordId: String(id),
  publicId: `pub-${id}`,
  userId: '1',
  title,
  content: null,
  isFavorite: false,
  locationName: null,
  locationAddress: null,
  tags: [],
  hasImages: false,
  thumbnailImage: null,
  connectionsCount: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const hit = (id: string, sort = Number(id)) => ({
  _id: id,
  sort: [sort],
  _source: { publicId: `pub-${id}`, userId: '1' },
});

describe('SearchResyncService', () => {
  const tx = { name: 'tx' };
  const prisma = {
    $transaction: jest.fn(),
    record: { findMany: jest.fn() },
  };
  const elasticsearch = { getDocuments: jest.fn(), search: jest.fn() };
  const outbox = { countPending: jest.fn(), publish: jest.fn() };
  const snapshotService = { findSnapshotsAfter: jest.fn() };
  const snapshotPublisher = { lockRecords: jest.fn(), publish: jest.fn() };

  const service = new SearchResyncService(
    prisma as unknown as PrismaService,
    elasticsearch as unknown as ElasticsearchService,
    outbox as unknown as OutboxService,
    snapshotService as unknown as RecordSnapshotService,
    snapshotPublisher as unknown as RecordSnapshotPublisher,
  );

  const options = (overrides: Partial<ResyncOptions> = {}): ResyncOptions => ({
    ...DEFAULT_RESYNC_OPTIONS,
    ...overrides,
  });

  /** DB 기록을 주면 batchSize 단위로 나눠 돌려주고, 마지막엔 빈 배열을 돌려준다. */
  const givenDb = (records: RecordSyncPayload[]) => {
    snapshotService.findSnapshotsAfter.mockImplementation(
      (_client: unknown, afterId: bigint, take: number) =>
        Promise.resolve(
          records.filter((r) => BigInt(r.recordId) > afterId).slice(0, take),
        ),
    );
  };
  const givenEsDocs = (docs: RecordSyncPayload[]) => {
    elasticsearch.getDocuments.mockImplementation(
      (_index: string, ids: string[]) =>
        Promise.resolve(
          new Map(
            docs
              .filter((d) => ids.includes(d.recordId))
              .map((d) => [d.recordId, d]),
          ),
        ),
    );
  };
  /** ES 검색 결과를 한 번만 주고 이후에는 빈 결과를 준다. */
  const givenEsHits = (...pages: ReturnType<typeof hit>[][]) => {
    elasticsearch.search.mockReset();
    for (const page of pages) {
      elasticsearch.search.mockResolvedValueOnce({ hits: { hits: page } });
    }
    elasticsearch.search.mockResolvedValue({ hits: { hits: [] } });
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
      fn(tx),
    );
    prisma.record.findMany.mockResolvedValue([]);
    outbox.countPending.mockResolvedValue(0);
    snapshotPublisher.lockRecords.mockImplementation(
      (_tx: unknown, ids: bigint[]) => Promise.resolve(ids),
    );
    givenDb([]);
    givenEsDocs([]);
    givenEsHits();
  });

  describe('A단계: DB → ES', () => {
    test('모두 같으면 이벤트를 발행하지 않아야 한다', async () => {
      const records = [snapshot(1), snapshot(2)];
      givenDb(records);
      givenEsDocs(records);
      givenEsHits([hit('1'), hit('2')]);
      prisma.record.findMany.mockResolvedValue([{ id: 1n }, { id: 2n }]);

      const report = await service.run(options());

      expect(report).toMatchObject({
        dbScanned: 2,
        esScanned: 2,
        missing: 0,
        mismatched: 0,
        orphaned: 0,
        eventsPublished: 0,
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    test('누락과 불일치를 구분해 세고, 다른 것만 잠근 뒤 RECORD_UPDATED로 발행해야 한다', async () => {
      givenDb([snapshot(1), snapshot(2), snapshot(3, '새 제목')]);
      givenEsDocs([snapshot(1), snapshot(3, '옛 제목')]);

      const report = await service.run(options());

      expect(report).toMatchObject({
        missing: 1,
        mismatched: 1,
        mismatchFields: { title: 1 },
        samples: { missing: ['2'], mismatched: ['3'], orphaned: [] },
        eventsPublished: 2,
      });
      expect(snapshotPublisher.lockRecords).toHaveBeenCalledWith(tx, [2n, 3n]);
      expect(snapshotPublisher.publish).toHaveBeenCalledTimes(2);
      expect(snapshotPublisher.publish).toHaveBeenNthCalledWith(
        1,
        tx,
        OUTBOX_EVENT_TYPE.RECORD_UPDATED,
        2n,
      );
      expect(snapshotPublisher.publish).toHaveBeenNthCalledWith(
        2,
        tx,
        OUTBOX_EVENT_TYPE.RECORD_UPDATED,
        3n,
      );
    });

    test('잠그는 사이 사라진 기록은 발행하지 않아야 한다', async () => {
      givenDb([snapshot(1), snapshot(2)]);
      snapshotPublisher.lockRecords.mockResolvedValue([2n]);

      const report = await service.run(options());

      expect(report.missing).toBe(2);
      expect(report.eventsPublished).toBe(1);
      expect(snapshotPublisher.publish).toHaveBeenCalledTimes(1);
      expect(snapshotPublisher.publish).toHaveBeenCalledWith(
        tx,
        OUTBOX_EVENT_TYPE.RECORD_UPDATED,
        2n,
      );
    });

    test('batchSize 단위로 나눠 읽고, 마지막 id부터 이어서 읽어야 한다', async () => {
      const records = [snapshot(1), snapshot(2), snapshot(3)];
      givenDb(records);
      givenEsDocs(records);

      const report = await service.run(options({ batchSize: 2 }));

      expect(report.dbScanned).toBe(3);
      const cursors = snapshotService.findSnapshotsAfter.mock.calls.map(
        (call: unknown[]) => call[1],
      );
      expect(cursors).toEqual([0n, 2n, 3n]);
    });

    test('dry-run은 잠금도, 이벤트 발행도, 대기 outbox 조회도 하지 않아야 한다', async () => {
      givenDb([snapshot(1)]);
      givenEsHits([hit('9')]);

      const report = await service.run(options({ dryRun: true }));

      expect(report).toMatchObject({
        missing: 1,
        orphaned: 1,
        eventsPublished: 0,
        pendingOutbox: null,
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(outbox.countPending).not.toHaveBeenCalled();
      expect(outbox.publish).not.toHaveBeenCalled();
    });

    test('종류별 id 예시는 10개까지만 남겨야 한다', async () => {
      givenDb(Array.from({ length: 15 }, (_, i) => snapshot(i + 1)));

      const report = await service.run(options({ dryRun: true }));

      expect(report.missing).toBe(15);
      expect(report.samples.missing).toHaveLength(10);
    });
  });

  describe('B단계: ES → DB', () => {
    test('DB에 없는 문서만 RECORD_DELETED로 발행해야 한다', async () => {
      givenEsHits([hit('1'), hit('2'), hit('3')]);
      prisma.record.findMany.mockResolvedValue([{ id: 1n }, { id: 3n }]);

      const report = await service.run(options());

      expect(report).toMatchObject({
        esScanned: 3,
        orphaned: 1,
        samples: { missing: [], mismatched: [], orphaned: ['2'] },
        eventsPublished: 1,
      });
      expect(outbox.publish).toHaveBeenCalledTimes(1);
      expect(outbox.publish).toHaveBeenCalledWith(tx, {
        aggregateType: AGGREGATE_TYPE.RECORD,
        aggregateId: '2',
        eventType: OUTBOX_EVENT_TYPE.RECORD_DELETED,
        payload: { publicId: 'pub-2', userId: '1' },
      });
    });

    test('마지막 문서의 정렬 값으로 다음 페이지를 읽어야 한다', async () => {
      givenEsHits([hit('1'), hit('2')], [hit('3')]);
      prisma.record.findMany.mockResolvedValue([
        { id: 1n },
        { id: 2n },
        { id: 3n },
      ]);

      const report = await service.run(options({ batchSize: 2 }));

      expect(report.esScanned).toBe(3);
      const searchAfters = elasticsearch.search.mock.calls.map(
        (call: [Record<string, unknown>]) => call[0].search_after,
      );
      expect(searchAfters).toEqual([undefined, [2], [3]]);
    });

    test('숫자가 아닌 문서 id는 건드리지 않아야 한다', async () => {
      givenEsHits([hit('abc', 1)]);

      const report = await service.run(options());

      expect(report.orphaned).toBe(0);
      expect(outbox.publish).not.toHaveBeenCalled();
    });
  });

  describe('속도 조절', () => {
    afterEach(() => jest.useRealTimers());

    test('대기 outbox가 많으면 비워질 때까지 기다린 뒤 발행해야 한다', async () => {
      jest.useFakeTimers();
      givenDb([snapshot(1)]);
      outbox.countPending
        .mockResolvedValueOnce(600)
        .mockResolvedValueOnce(100)
        .mockResolvedValue(100);

      const running = service.run(options({ maxPending: 500 }));
      await jest.advanceTimersByTimeAsync(2_000);
      const report = await running;

      expect(report.eventsPublished).toBe(1);
      expect(report.aborted).toBeNull();
      expect(outbox.countPending).toHaveBeenCalledTimes(3);
    });

    test('제한 시간 안에 비워지지 않으면 이유와 함께 중단하고 아무것도 발행하지 않아야 한다', async () => {
      givenDb([snapshot(1)]);
      outbox.countPending.mockResolvedValue(900);

      const report = await service.run(
        options({ maxPending: 500, maxWaitMs: 0 }),
      );

      expect(report.aborted).toContain('900건');
      expect(report.eventsPublished).toBe(0);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  test('실행이 끝나면 아직 발행되지 않은 outbox 수를 보고해야 한다', async () => {
    outbox.countPending.mockResolvedValue(7);

    const report = await service.run(options());

    expect(report.pendingOutbox).toBe(7);
  });
});
