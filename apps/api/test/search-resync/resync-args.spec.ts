import { parseResyncArgs } from '@/search-resync/resync-args';
import { DEFAULT_RESYNC_OPTIONS } from '@/search-resync/resync.types';

describe('parseResyncArgs', () => {
  test('인자가 없으면 기본값이어야 한다', () => {
    expect(parseResyncArgs([])).toEqual(DEFAULT_RESYNC_OPTIONS);
  });

  test('모든 옵션을 읽어야 한다', () => {
    expect(
      parseResyncArgs([
        '--dry-run',
        '--batch-size=50',
        '--max-pending=10',
        '--max-wait=30',
      ]),
    ).toEqual({
      ...DEFAULT_RESYNC_OPTIONS,
      dryRun: true,
      batchSize: 50,
      maxPending: 10,
      maxWaitMs: 30_000,
    });
  });

  test.each([
    ['--batch-size=0'],
    ['--batch-size=abc'],
    ['--max-pending=-1'],
    ['--max-wait=0'],
  ])('잘못된 숫자(%s)는 오류여야 한다', (arg) => {
    expect(() => parseResyncArgs([arg])).toThrow('1 이상의 정수');
  });

  test.each([['--dryrun'], ['--unknown=1'], ['dry-run']])(
    '모르는 인자(%s)는 오류여야 한다',
    (arg) => {
      expect(() => parseResyncArgs([arg])).toThrow('알 수 없는 인자');
    },
  );
});
