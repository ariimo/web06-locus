import { CleanupReport } from './cleanup.types';

/** 보고서를 사람이 읽는 여러 줄 문자열로 만든다. */
export const formatCleanupReport = (report: CleanupReport): string => {
  const statuses = Object.entries(report.remainingByStatus)
    .map(([status, count]) => `${status} ${count}건`)
    .join(', ');

  const lines = [
    `Outbox 정리 ${report.dryRun ? '점검(dry-run)' : '실행'} 결과`,
    `- 기준: ${report.cutoff.toISOString()} 이전에 처리가 끝난 DONE 행`,
    `- 지울 대상: ${report.eligible}건`,
    report.dryRun
      ? '- dry-run이라 아무것도 지우지 않았어요.'
      : `- 지운 행: ${report.deleted}건`,
    `- 남은 행: ${statuses === '' ? '없음' : statuses}`,
  ];

  return lines.join('\n');
};
