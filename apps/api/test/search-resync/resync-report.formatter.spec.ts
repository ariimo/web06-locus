import { formatResyncReport } from '@/search-resync/resync-report.formatter';
import { ResyncReport } from '@/search-resync/resync.types';

const buildReport = (overrides: Partial<ResyncReport> = {}): ResyncReport => ({
  dryRun: false,
  dbScanned: 10,
  esScanned: 9,
  missing: 0,
  mismatched: 0,
  orphaned: 0,
  mismatchFields: {},
  samples: { missing: [], mismatched: [], orphaned: [] },
  eventsPublished: 0,
  pendingOutbox: 0,
  aborted: null,
  ...overrides,
});

describe('formatResyncReport', () => {
  test('건수, 필드별 집계, id 예시를 보여줘야 한다', () => {
    const text = formatResyncReport(
      buildReport({
        missing: 2,
        mismatched: 1,
        mismatchFields: { title: 1 },
        samples: { missing: ['1', '2'], mismatched: ['3'], orphaned: [] },
        eventsPublished: 3,
        pendingOutbox: 3,
      }),
    );

    expect(text).toContain('누락): 2건  (id: 1, 2)');
    expect(text).toContain('다른 필드: title 1건');
    expect(text).toContain('outbox에 넣은 이벤트: 3건');
    expect(text).toContain('아직 발행되지 않은 outbox 3건');
  });

  test('dry-run은 쓰지 않았다고 알려야 한다', () => {
    const text = formatResyncReport(buildReport({ dryRun: true, missing: 1 }));

    expect(text).toContain('dry-run이라 아무것도 쓰지 않았어요');
    expect(text).not.toContain('넣은 이벤트');
  });

  test('차이가 없는 dry-run은 그렇게 알려야 한다', () => {
    expect(formatResyncReport(buildReport({ dryRun: true }))).toContain(
      '차이가 없어요',
    );
  });

  test('중단된 이유를 보여줘야 한다', () => {
    expect(formatResyncReport(buildReport({ aborted: '대기 초과' }))).toContain(
      '중단됨: 대기 초과',
    );
  });
});
