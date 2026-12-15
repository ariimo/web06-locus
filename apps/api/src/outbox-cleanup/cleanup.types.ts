export interface CleanupOptions {
  /** true면 지우지 않고 지울 건수만 보고한다 */
  dryRun: boolean;
  /** 처리가 끝난 지 이 일수가 지난 DONE 행만 지운다 */
  olderThanDays: number;
  /** 한 번에 지우는 행 수 */
  batchSize: number;
}

export const DEFAULT_CLEANUP_OPTIONS: CleanupOptions = {
  dryRun: false,
  olderThanDays: 7,
  batchSize: 1000,
};

export interface CleanupReport {
  dryRun: boolean;
  /** 이 시각 이전에 처리가 끝난 DONE 행이 대상이다 */
  cutoff: Date;
  /** 실행 시작 시점의 지울 대상 수 */
  eligible: number;
  /** 실제로 지운 수(dry-run이면 0) */
  deleted: number;
  /** 마지막 시점의 상태별 행 수 */
  remainingByStatus: Record<string, number>;
}
