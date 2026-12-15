import { compareSnapshot } from '@/search-resync/record-compare';
import { RecordSyncPayload } from '@/records/type/record-sync.types';

const buildPayload = (
  overrides: Partial<RecordSyncPayload> = {},
): RecordSyncPayload => ({
  recordId: '7',
  publicId: 'pub-7',
  userId: '3',
  title: '제목',
  content: '내용',
  isFavorite: false,
  locationName: '강남역',
  locationAddress: '서울 강남구',
  tags: ['맛집', '데이트'],
  hasImages: true,
  thumbnailImage: 'https://cdn.example.com/t.webp',
  connectionsCount: 2,
  createdAt: '2026-01-02T03:04:05.000Z',
  ...overrides,
});

describe('compareSnapshot', () => {
  test('ES 문서가 없으면 MISSING이어야 한다', () => {
    expect(compareSnapshot(buildPayload(), undefined)).toEqual({
      status: 'MISSING',
    });
  });

  test('모든 필드가 같으면 SAME이어야 한다', () => {
    expect(compareSnapshot(buildPayload(), buildPayload())).toEqual({
      status: 'SAME',
    });
  });

  test('다른 필드의 이름을 모두 알려야 한다', () => {
    const es = buildPayload({
      title: '옛 제목',
      isFavorite: true,
      connectionsCount: 0,
    });

    expect(compareSnapshot(buildPayload(), es)).toEqual({
      status: 'MISMATCH',
      fields: ['title', 'isFavorite', 'connectionsCount'],
    });
  });

  test('태그는 순서가 달라도 같게 보고, 내용이 다르면 다르게 봐야 한다', () => {
    const reordered = buildPayload({ tags: ['데이트', '맛집'] });
    const removed = buildPayload({ tags: ['맛집'] });

    expect(compareSnapshot(buildPayload(), reordered).status).toBe('SAME');
    expect(compareSnapshot(buildPayload(), removed)).toEqual({
      status: 'MISMATCH',
      fields: ['tags'],
    });
  });

  test('null과 필드 없음은 같게 봐야 한다', () => {
    const db = buildPayload({ content: null, thumbnailImage: null });
    const { content: _content, thumbnailImage: _thumbnail, ...rest } = db;

    expect(compareSnapshot(db, rest).status).toBe('SAME');
  });

  test('빈 문자열은 null과 다르게 봐야 한다', () => {
    const db = buildPayload({ content: null });
    const es = buildPayload({ content: '' });

    expect(compareSnapshot(db, es)).toEqual({
      status: 'MISMATCH',
      fields: ['content'],
    });
  });

  test('표기만 다른 같은 시각은 같게 봐야 한다', () => {
    const es = buildPayload({ createdAt: '2026-01-02T12:04:05.000+09:00' });

    expect(compareSnapshot(buildPayload(), es).status).toBe('SAME');
  });

  test('저장 형태만 다른 숫자와 문자열은 같게 봐야 한다', () => {
    const es = {
      ...buildPayload(),
      recordId: 7,
      userId: 3,
    } as unknown as RecordSyncPayload;

    expect(compareSnapshot(buildPayload(), es).status).toBe('SAME');
  });
});
