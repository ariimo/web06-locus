import { NestFactory } from '@nestjs/core';
import { OutboxCleanupModule } from '@/outbox-cleanup/outbox-cleanup.module';
import { OutboxCleanupService } from '@/outbox-cleanup/outbox-cleanup.service';
import { parseCleanupArgs } from '@/outbox-cleanup/cleanup-args';
import { formatCleanupReport } from '@/outbox-cleanup/cleanup-report.formatter';

/**
 * 처리가 끝난(DONE) Outbox 행 정리 CLI
 *   node dist/src/cli/cleanup-outbox.js [--dry-run] [--older-than-days=7] [--batch-size=1000]
 * 종료 코드: 0 정상, 1 실패
 */
async function main(): Promise<void> {
  const options = parseCleanupArgs(process.argv.slice(2));

  const app = await NestFactory.createApplicationContext(OutboxCleanupModule, {
    logger: ['log', 'warn', 'error'],
  });

  try {
    const report = await app.get(OutboxCleanupService).run(options);
    process.stdout.write(`\n${formatCleanupReport(report)}\n`);
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
