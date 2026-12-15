import { parseCleanupArgs } from '@/outbox-cleanup/cleanup-args';
import { DEFAULT_CLEANUP_OPTIONS } from '@/outbox-cleanup/cleanup.types';

describe('parseCleanupArgs', () => {
  test('인자가 없으면 기본값(7일, 1000건)이어야 한다', () => {
    expect(parseCleanupArgs([])).toEqual(DEFAULT_CLEANUP_OPTIONS);
    expect(DEFAULT_CLEANUP_OPTIONS).toMatchObject({
      olderThanDays: 7,
      batchSize: 1000,
    });
  });

  test('모든 옵션을 읽어야 한다', () => {
    expect(
      parseCleanupArgs([
        '--dry-run',
        '--older-than-days=30',
        '--batch-size=50',
      ]),
    ).toEqual({ dryRun: true, olderThanDays: 30, batchSize: 50 });
  });

  test.each([
    ['--older-than-days=0'],
    ['--batch-size=abc'],
    ['--batch-size=-1'],
  ])('잘못된 숫자(%s)는 오류여야 한다', (arg) => {
    expect(() => parseCleanupArgs([arg])).toThrow('1 이상의 정수');
  });

  test.each([['--dryrun'], ['--max-pending=1'], ['older']])(
    '모르는 인자(%s)는 오류여야 한다',
    (arg) => {
      expect(() => parseCleanupArgs([arg])).toThrow('알 수 없는 인자');
    },
  );
});
