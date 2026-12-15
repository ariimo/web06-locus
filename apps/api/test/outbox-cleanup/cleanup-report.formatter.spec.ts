import { formatCleanupReport } from '@/outbox-cleanup/cleanup-report.formatter';
import { CleanupReport } from '@/outbox-cleanup/cleanup.types';

const buildReport = (
  overrides: Partial<CleanupReport> = {},
): CleanupReport => ({
  dryRun: false,
  cutoff: new Date('2026-01-01T00:00:00.000Z'),
  eligible: 3,
  deleted: 3,
  remainingByStatus: { DONE: 2, DEAD: 1 },
  ...overrides,
});

describe('formatCleanupReport', () => {
  test('기준 시각, 지운 수, 남은 상태별 수를 보여줘야 한다', () => {
    const text = formatCleanupReport(buildReport());

    expect(text).toContain('2026-01-01T00:00:00.000Z');
    expect(text).toContain('지울 대상: 3건');
    expect(text).toContain('지운 행: 3건');
    expect(text).toContain('DONE 2건, DEAD 1건');
  });

  test('dry-run은 지우지 않았다고 알려야 한다', () => {
    const text = formatCleanupReport(buildReport({ dryRun: true, deleted: 0 }));

    expect(text).toContain('dry-run이라 아무것도 지우지 않았어요');
    expect(text).not.toContain('지운 행');
  });

  test('남은 행이 없으면 없음으로 보여줘야 한다', () => {
    expect(
      formatCleanupReport(buildReport({ remainingByStatus: {} })),
    ).toContain('남은 행: 없음');
  });
});
