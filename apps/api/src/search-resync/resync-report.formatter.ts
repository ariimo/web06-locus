import { ResyncReport, hasDifferences } from './resync.types';

const listSamples = (ids: string[], total: number): string =>
  ids.length === 0
    ? ''
    : `  (id: ${ids.join(', ')}${total > ids.length ? ' …' : ''})`;

/** 보고서를 사람이 읽는 여러 줄 문자열로 만든다. */
export const formatResyncReport = (report: ResyncReport): string => {
  const lines = [
    `검색 재동기화 ${report.dryRun ? '점검(dry-run)' : '실행'} 결과`,
    `- 읽은 기록: DB ${report.dbScanned}건, ES ${report.esScanned}건`,
    `- ES에 없음(누락): ${report.missing}건${listSamples(report.samples.missing, report.missing)}`,
    `- 값이 다름(불일치): ${report.mismatched}건${listSamples(report.samples.mismatched, report.mismatched)}`,
  ];

  const fieldEntries = Object.entries(report.mismatchFields);
  if (fieldEntries.length > 0) {
    lines.push(
      `    다른 필드: ${fieldEntries.map(([field, count]) => `${field} ${count}건`).join(', ')}`,
    );
  }

  lines.push(
    `- DB에 없음(유령 문서): ${report.orphaned}건${listSamples(report.samples.orphaned, report.orphaned)}`,
  );

  if (report.dryRun) {
    lines.push(
      hasDifferences(report)
        ? '- dry-run이라 아무것도 쓰지 않았어요.'
        : '- 차이가 없어요.',
    );
  } else {
    lines.push(`- outbox에 넣은 이벤트: ${report.eventsPublished}건`);
    if ((report.pendingOutbox ?? 0) > 0) {
      lines.push(
        `- 아직 발행되지 않은 outbox ${report.pendingOutbox}건: 비워진 뒤 --dry-run으로 다시 확인하세요.`,
      );
    }
  }

  if (report.aborted) lines.push(`- 중단됨: ${report.aborted}`);

  return lines.join('\n');
};
