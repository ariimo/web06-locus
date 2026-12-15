import { DEFAULT_RESYNC_OPTIONS, ResyncOptions } from './resync.types';

const readPositiveInt = (name: string, raw: string): number => {
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`--${name}은 1 이상의 정수여야 합니다: ${raw}`);
  }
  return value;
};

/**
 * CLI 인자를 옵션으로 바꾼다.
 * - 모르는 인자는 오타로 실수하기 쉬우므로 오류로 처리한다.
 */
export const parseResyncArgs = (argv: string[]): ResyncOptions => {
  const options = { ...DEFAULT_RESYNC_OPTIONS };

  for (const arg of argv) {
    if (arg === '--dry-run') {
      options.dryRun = true;
      continue;
    }

    const [name, value] = arg.split('=', 2);
    if (value === undefined) throw new Error(`알 수 없는 인자: ${arg}`);

    switch (name) {
      case '--batch-size':
        options.batchSize = readPositiveInt('batch-size', value);
        break;
      case '--max-pending':
        options.maxPending = readPositiveInt('max-pending', value);
        break;
      case '--max-wait':
        options.maxWaitMs = readPositiveInt('max-wait', value) * 1000;
        break;
      default:
        throw new Error(`알 수 없는 인자: ${arg}`);
    }
  }

  return options;
};
