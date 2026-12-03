import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';
import 'dotenv/config';

// ============================================
// 포트폴리오용 데모 계정과 기록을 만든다.
// - 사진 없이 서울의 장소 기록, 태그, 연결을 만든다.
// - 검색(ES)에도 반영되도록 기록마다 Outbox에 전체 스냅샷 이벤트를 넣는다.
//   (API 서버의 퍼블리셔가 RabbitMQ를 거쳐 ES에 저장한다)
// - 데모 계정이 이미 있으면 아무것도 하지 않는다.
// 실행: pnpm --filter @locus/api exec ts-node prisma/seed.portfolio.ts
// ============================================

const DEMO_EMAIL = process.env.DEMO_EMAIL ?? 'demo@locus.io.kr';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD;

const TAGS = ['산책', '카페', '야경', '맛집', '데이트', '사진'] as const;
type TagName = (typeof TAGS)[number];

interface SeedRecord {
  key: string;
  title: string;
  content: string;
  locationName: string;
  locationAddress: string;
  latitude: number;
  longitude: number;
  tags: TagName[];
  isFavorite?: boolean;
  daysAgo: number;
}

const RECORDS: SeedRecord[] = [
  {
    key: 'gyeongbok',
    title: '경복궁 야간 개장',
    content:
      '조명이 켜진 근정전이 생각보다 훨씬 웅장했다. 경회루 연못에 비친 불빛이 오래 기억에 남을 것 같다.',
    locationName: '경복궁',
    locationAddress: '서울 종로구 사직로 161',
    latitude: 37.5796,
    longitude: 126.977,
    tags: ['야경', '사진'],
    isFavorite: true,
    daysAgo: 21,
  },
  {
    key: 'bukchon',
    title: '북촌 한옥마을 골목 산책',
    content:
      '경복궁에서 걸어서 넘어왔다. 언덕 위에서 내려다본 기와지붕들이 예뻤고, 조용히 걸어야 하는 골목이라 천천히 둘러봤다.',
    locationName: '북촌한옥마을',
    locationAddress: '서울 종로구 계동길 37',
    latitude: 37.5826,
    longitude: 126.9836,
    tags: ['산책', '사진'],
    daysAgo: 21,
  },
  {
    key: 'ikseon',
    title: '익선동에서 브런치',
    content:
      '좁은 한옥 골목 안에 숨어 있는 카페. 프렌치토스트가 맛있어서 다음에 또 오기로 했다.',
    locationName: '익선동 한옥거리',
    locationAddress: '서울 종로구 수표로28길',
    latitude: 37.5743,
    longitude: 126.9898,
    tags: ['카페', '맛집'],
    daysAgo: 18,
  },
  {
    key: 'naksan',
    title: '낙산공원 성곽길 노을',
    content:
      '혜화역에서 올라가 성곽을 따라 걸었다. 해 질 무렵 도심 불빛이 하나씩 켜지는 걸 보며 한참 앉아 있었다.',
    locationName: '낙산공원',
    locationAddress: '서울 종로구 낙산길 41',
    latitude: 37.5806,
    longitude: 127.0075,
    tags: ['산책', '야경'],
    daysAgo: 15,
  },
  {
    key: 'cheonggye',
    title: '퇴근길 청계천',
    content:
      '사무실에서 나와 물소리를 들으며 걸었다. 짧은 산책인데도 머리가 맑아지는 기분.',
    locationName: '청계천',
    locationAddress: '서울 종로구 창신동',
    latitude: 37.5692,
    longitude: 126.9787,
    tags: ['산책'],
    daysAgo: 12,
  },
  {
    key: 'namsan',
    title: '남산타워에서 본 서울',
    content:
      '케이블카 대신 산책로로 올라갔다. 전망대에서 보는 서울 야경은 여전히 최고.',
    locationName: 'N서울타워',
    locationAddress: '서울 용산구 남산공원길 105',
    latitude: 37.5512,
    longitude: 126.9882,
    tags: ['야경', '데이트'],
    isFavorite: true,
    daysAgo: 10,
  },
  {
    key: 'seoulforest',
    title: '서울숲 피크닉',
    content:
      '돗자리를 펴고 샌드위치를 먹었다. 사슴 우리 근처는 아이들이 많아 활기찼다.',
    locationName: '서울숲',
    locationAddress: '서울 성동구 뚝섬로 273',
    latitude: 37.5444,
    longitude: 127.0374,
    tags: ['산책', '데이트'],
    daysAgo: 8,
  },
  {
    key: 'seongsu',
    title: '성수동 카페 투어',
    content:
      '서울숲에서 나와 성수동 카페 거리를 걸었다. 오래된 공장을 고친 카페의 높은 천장이 인상적이었다.',
    locationName: '성수동 카페거리',
    locationAddress: '서울 성동구 연무장길',
    latitude: 37.5446,
    longitude: 127.0557,
    tags: ['카페', '사진'],
    daysAgo: 8,
  },
  {
    key: 'yeouido',
    title: '여의도 한강공원 자전거',
    content:
      '따릉이를 빌려 강변을 달렸다. 바람이 시원해서 생각보다 멀리까지 다녀왔다.',
    locationName: '여의도 한강공원',
    locationAddress: '서울 영등포구 여의동로 330',
    latitude: 37.5284,
    longitude: 126.9335,
    tags: ['산책'],
    daysAgo: 6,
  },
  {
    key: 'mangwon',
    title: '망원시장 먹거리 탐방',
    content:
      '고로케와 닭강정을 사 들고 시장을 한 바퀴 돌았다. 저렴하고 푸짐해서 만족.',
    locationName: '망원시장',
    locationAddress: '서울 마포구 포은로8길 14',
    latitude: 37.5559,
    longitude: 126.9061,
    tags: ['맛집'],
    daysAgo: 4,
  },
  {
    key: 'mangwonpark',
    title: '망원 한강공원 노을',
    content:
      '시장에서 산 간식을 들고 강변으로 갔다. 성산대교 너머로 지는 해가 예뻤다.',
    locationName: '망원 한강공원',
    locationAddress: '서울 마포구 마포나루길 467',
    latitude: 37.5554,
    longitude: 126.8956,
    tags: ['산책', '야경'],
    daysAgo: 4,
  },
  {
    key: 'hongdae',
    title: '홍대 거리 공연',
    content:
      '걷고 싶은 거리에서 버스킹을 구경했다. 처음 듣는 밴드였는데 노래가 좋아서 이름을 적어 왔다.',
    locationName: '홍대 걷고싶은거리',
    locationAddress: '서울 마포구 어울마당로',
    latitude: 37.5536,
    longitude: 126.9227,
    tags: ['데이트'],
    daysAgo: 2,
  },
];

// 함께 다녀온 곳끼리 연결한다.
const CONNECTIONS: [string, string][] = [
  ['gyeongbok', 'bukchon'],
  ['bukchon', 'ikseon'],
  ['naksan', 'ikseon'],
  ['seoulforest', 'seongsu'],
  ['mangwon', 'mangwonpark'],
  ['mangwonpark', 'hongdae'],
  ['namsan', 'gyeongbok'],
];

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000);

async function seed() {
  if (!DEMO_PASSWORD) {
    throw new Error('DEMO_PASSWORD 환경변수가 필요합니다.');
  }

  const existing = await prisma.user.findUnique({
    where: { email: DEMO_EMAIL },
  });
  if (existing) {
    console.log(`데모 계정(${DEMO_EMAIL})이 이미 있어 건너뜁니다.`);
    return;
  }

  const password = await bcrypt.hash(DEMO_PASSWORD, 10);

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: DEMO_EMAIL,
        password,
        nickname: '로커스',
        provider: 'LOCAL',
      },
    });

    const tagIds = new Map<TagName, bigint>();
    for (const name of TAGS) {
      const tag = await tx.tag.create({
        data: { name, isSystem: false, userId: user.id },
      });
      tagIds.set(name, tag.id);
    }

    const recordIds = new Map<string, bigint>();
    for (const r of RECORDS) {
      const createdAt = daysAgo(r.daysAgo);
      const record = await tx.record.create({
        data: {
          userId: user.id,
          title: r.title,
          content: r.content,
          locationName: r.locationName,
          locationAddress: r.locationAddress,
          isFavorite: r.isFavorite ?? false,
          createdAt,
        },
      });
      await tx.$executeRaw`
        UPDATE locus.records
        SET location = ST_SetSRID(ST_MakePoint(${r.longitude}, ${r.latitude}), 4326)
        WHERE id = ${record.id}
      `;
      await tx.recordTag.createMany({
        data: r.tags.map((name) => ({
          recordId: record.id,
          tagId: tagIds.get(name)!,
        })),
      });
      recordIds.set(r.key, record.id);
    }

    for (const [from, to] of CONNECTIONS) {
      const fromId = recordIds.get(from)!;
      const toId = recordIds.get(to)!;
      await tx.connection.createMany({
        data: [
          { userId: user.id, fromRecordId: fromId, toRecordId: toId },
          { userId: user.id, fromRecordId: toId, toRecordId: fromId },
        ],
      });
      await tx.record.updateMany({
        where: { id: { in: [fromId, toId] } },
        data: { connectionsCount: { increment: 1 } },
      });
    }

    // 최종 상태로 검색 문서 스냅샷을 만든다. (RecordSyncPayload와 같은 모양)
    for (const id of recordIds.values()) {
      const row = await tx.record.findUniqueOrThrow({
        where: { id },
        include: { tags: { include: { tag: true } } },
      });
      await tx.outbox.create({
        data: {
          aggregateType: 'Record',
          aggregateId: row.id,
          eventType: 'RECORD_CREATED',
          payload: {
            recordId: row.id.toString(),
            publicId: row.publicId,
            userId: row.userId.toString(),
            title: row.title,
            content: row.content,
            isFavorite: row.isFavorite,
            locationName: row.locationName,
            locationAddress: row.locationAddress,
            tags: row.tags.map(({ tag }) => tag.name),
            hasImages: false,
            thumbnailImage: null,
            connectionsCount: row.connectionsCount,
            createdAt: row.createdAt.toISOString(),
          },
        },
      });
    }
  });

  console.log(
    `데모 계정(${DEMO_EMAIL})과 기록 ${RECORDS.length}개, 연결 ${CONNECTIONS.length}개를 만들었습니다.`,
  );
}

seed()
  .catch((error) => {
    console.error('데모 데이터 생성 실패:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
