import { RecordSyncPayload } from '@/records/type/record-sync.types';

/** 필드를 어떤 규칙으로 비교할지. 새 필드가 생기면 여기서 컴파일 오류가 나서 비교 누락을 막는다. */
type CompareKind = 'text' | 'set' | 'time';

const COMPARE_KINDS = {
  recordId: 'text',
  publicId: 'text',
  userId: 'text',
  title: 'text',
  content: 'text',
  isFavorite: 'text',
  locationName: 'text',
  locationAddress: 'text',
  tags: 'set',
  hasImages: 'text',
  thumbnailImage: 'text',
  connectionsCount: 'text',
  createdAt: 'time',
} as const satisfies Record<keyof RecordSyncPayload, CompareKind>;

export type CompareResult =
  | { status: 'SAME' }
  | { status: 'MISSING' }
  | { status: 'MISMATCH'; fields: string[] };

/**
 * 비교용 값으로 바꾼다.
 * - null과 필드 없음은 같게 본다.
 * - tags는 순서를 무시한다.
 * - createdAt은 표기가 달라도 같은 시각이면 같게 본다.
 */
const toText = (value: unknown): string =>
  typeof value === 'string' ||
  typeof value === 'number' ||
  typeof value === 'boolean' ||
  typeof value === 'bigint'
    ? String(value)
    : JSON.stringify(value);

const normalize = (kind: CompareKind, value: unknown): string => {
  if (value === undefined || value === null) return 'null'; // 문자열 "null"은 따옴표가 붙어 구분된다

  if (kind === 'set') {
    const tags = Array.isArray(value) ? (value as unknown[]) : [value];
    return JSON.stringify(tags.map(toText).sort());
  }

  if (kind === 'time') {
    const time = Date.parse(toText(value));
    return Number.isNaN(time) ? toText(value) : String(time);
  }

  // 숫자 7과 문자열 "7"처럼 저장 형태만 다른 값은 같게 본다.
  return JSON.stringify(toText(value));
};

/**
 * DB 스냅샷과 ES 문서를 비교한다.
 * - ES 문서가 없으면 MISSING, 값이 다른 필드가 있으면 그 필드 이름과 함께 MISMATCH
 */
export const compareSnapshot = (
  db: RecordSyncPayload,
  es: Partial<Record<keyof RecordSyncPayload, unknown>> | undefined,
): CompareResult => {
  if (!es) return { status: 'MISSING' };

  const fields = (
    Object.keys(COMPARE_KINDS) as (keyof RecordSyncPayload)[]
  ).filter((field) => {
    const kind = COMPARE_KINDS[field];
    return normalize(kind, db[field]) !== normalize(kind, es[field]);
  });

  return fields.length === 0
    ? { status: 'SAME' }
    : { status: 'MISMATCH', fields };
};
