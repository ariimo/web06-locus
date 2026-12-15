import { readPositiveInt } from '@/cli/cli-args';
import { CleanupOptions, DEFAULT_CLEANUP_OPTIONS } from './cleanup.types';

/**
 * CLI 인자를 옵션으로 바꾼다.
 * - 모르는 인자는 오타로 실수하기 쉬우므로 오류로 처리한다.
 */
export const parseCleanupArgs = (argv: string[]): CleanupOptions => {
  const options = { ...DEFAULT_CLEANUP_OPTIONS };

  for (const arg of argv) {
    if (arg === '--dry-run') {
      options.dryRun = true;
      continue;
    }

    const [name, value] = arg.split('=', 2);
    if (value === undefined) throw new Error(`알 수 없는 인자: ${arg}`);

    switch (name) {
      case '--older-than-days':
        options.olderThanDays = readPositiveInt('older-than-days', value);
        break;
      case '--batch-size':
        options.batchSize = readPositiveInt('batch-size', value);
        break;
      default:
        throw new Error(`알 수 없는 인자: ${arg}`);
    }
  }

  return options;
};
