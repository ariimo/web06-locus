export interface ResyncOptions {
  /** true면 outbox에 아무것도 쓰지 않고 차이만 보고한다 */
  dryRun: boolean;
  /** 한 번에 읽고 잠그는 기록 수 */
  batchSize: number;
  /** 대기 중인 outbox가 이보다 많으면 비워질 때까지 기다린다 */
  maxPending: number;
  /** 위에서 기다리는 최대 시간(ms). 넘으면 중단한다 */
  maxWaitMs: number;
}

export const DEFAULT_RESYNC_OPTIONS: ResyncOptions = {
  dryRun: false,
  batchSize: 200,
  maxPending: 500,
  maxWaitMs: 5 * 60 * 1000,
};

export interface ResyncReport {
  dryRun: boolean;
  /** DB에서 읽은 기록 수 */
  dbScanned: number;
  /** ES에서 읽은 문서 수 */
  esScanned: number;
  /** DB에는 있는데 ES에 없는 기록 */
  missing: number;
  /** 양쪽에 있지만 값이 다른 기록 */
  mismatched: number;
  /** ES에만 있고 DB에는 없는 문서 */
  orphaned: number;
  /** 다른 필드별 건수 */
  mismatchFields: Record<string, number>;
  /** 종류별 id 예시(최대 SAMPLE_LIMIT개) */
  samples: { missing: string[]; mismatched: string[]; orphaned: string[] };
  /** outbox에 넣은 이벤트 수(dry-run이면 0) */
  eventsPublished: number;
  /** 마지막 시점에 아직 발행되지 않은 outbox 수. dry-run이면 null */
  pendingOutbox: number | null;
  /** 중간에 멈췄다면 이유 */
  aborted: string | null;
}

export const SAMPLE_LIMIT = 10;

export const hasDifferences = (report: ResyncReport): boolean =>
  report.missing + report.mismatched + report.orphaned > 0;
