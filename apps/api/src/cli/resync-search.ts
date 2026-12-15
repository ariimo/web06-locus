import { NestFactory } from '@nestjs/core';
import { SearchResyncModule } from '@/search-resync/search-resync.module';
import { SearchResyncService } from '@/search-resync/search-resync.service';
import { parseResyncArgs } from '@/search-resync/resync-args';
import { formatResyncReport } from '@/search-resync/resync-report.formatter';
import { hasDifferences } from '@/search-resync/resync.types';

/**
 * 검색 재동기화 CLI
 *   node dist/src/cli/resync-search.js [--dry-run] [--batch-size=200] [--max-pending=500] [--max-wait=300]
 * 종료 코드: 0 정상(dry-run이면 차이 없음), 1 실패·중단(dry-run이면 차이 있음)
 */
async function main(): Promise<void> {
  const options = parseResyncArgs(process.argv.slice(2));

  const app = await NestFactory.createApplicationContext(SearchResyncModule, {
    logger: ['log', 'warn', 'error'],
  });

  try {
    const report = await app.get(SearchResyncService).run(options);
    process.stdout.write(`\n${formatResyncReport(report)}\n`);

    const failed = report.aborted !== null;
    const differs = options.dryRun && hasDifferences(report);
    process.exitCode = failed || differs ? 1 : 0;
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
