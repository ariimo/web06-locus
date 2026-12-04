import { PrismaClient, Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';
import 'dotenv/config';

// ============================================
// 포트폴리오용 데모 계정과 기록을 만든다.
// - "하루 코스" 단위로 기록을 남기고, 같은 날의 기록을 순서대로 연결한다.
// - 사진은 넣지 않는다.
// - 검색(ES)에도 반영되도록 기록마다 Outbox에 전체 스냅샷 이벤트를 넣는다.
//   (API 서버의 퍼블리셔가 RabbitMQ를 거쳐 ES에 저장한다)
// - 데모 계정이 이미 있으면 건너뛴다. DEMO_RESET=1 이면 데모 계정의 기록을 지우고 다시 만든다.
// 실행: pnpm --filter @locus/api db:seed:portfolio
// ============================================

const DEMO_EMAIL = process.env.DEMO_EMAIL ?? 'demo@locus.io.kr';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD;
const RESET = process.env.DEMO_RESET === '1';

const TAGS = [
  '친구',
  '데이트',
  '가족',
  '혼자',
  '맛집',
  '카페',
  '산책',
  '야경',
  '고양이',
  '퇴근길',
] as const;
type TagName = (typeof TAGS)[number];

interface SeedRecord {
  title: string;
  content: string;
  locationName: string;
  locationAddress: string;
  latitude: number;
  longitude: number;
  tags: TagName[];
  time: string; // HH:mm (한국 시간)
  isFavorite?: boolean;
}

interface SeedDay {
  daysAgo: number;
  // 같은 날의 기록은 순서대로 연결한다
  connected: boolean;
  records: SeedRecord[];
}

const DAYS: SeedDay[] = [
  {
    // 친구와 성수
    daysAgo: 2,
    connected: true,
    records: [
      {
        title: '친구 기다리는 중',
        content:
          '성수역 3번 출구 앞. 개추운데,, 이 친구 15분이나 늦는단다. 핫팩 챙겨 올 걸.',
        locationName: '성수역 3번 출구',
        locationAddress: '서울 성동구 성수동2가',
        latitude: 37.5446,
        longitude: 127.056,
        tags: ['친구'],
        time: '12:10',
      },
      {
        title: '늦은 값으로 얻어먹은 점심',
        content:
          '밥 먹으러 왔다. 친구가 늦어서 미안하다고 밥 산단다. 사랑해 친구야. 진짜 맛있게 먹었다.',
        locationName: '성수동 골목 식당',
        locationAddress: '서울 성동구 성수동2가',
        latitude: 37.5431,
        longitude: 127.0532,
        tags: ['친구', '맛집'],
        time: '12:50',
      },
      {
        title: '요즘 유행하는 도넛',
        content:
          '요새 유행하는 도넛 먹으러 왔다. 줄 30분 섰는데 크림 도넛은 인정. 배불러서 하나는 포장.',
        locationName: '성수동 도넛 가게',
        locationAddress: '서울 성동구 성수동1가',
        latitude: 37.5472,
        longitude: 127.0434,
        tags: ['친구', '카페'],
        time: '14:20',
        isFavorite: true,
      },
      {
        title: '가는 길에 만난 고양이',
        content:
          '서울숲 가는 길에 고양이를 만났다. 사람을 하나도 안 무서워함. 츄르 사 올 걸 그랬다.',
        locationName: '서울숲 입구',
        locationAddress: '서울 성동구 뚝섬로 273',
        latitude: 37.5444,
        longitude: 127.0374,
        tags: ['친구', '고양이'],
        time: '15:30',
      },
      {
        title: '두 정거장 걸어가기',
        content:
          '오늘 너무 많이 먹었다. 죄책감을 덜려고 두 정거장은 걸어가기로 했다. 노을이 예뻐서 다 용서됨.',
        locationName: '뚝섬역',
        locationAddress: '서울 성동구 성수동1가',
        latitude: 37.5473,
        longitude: 127.0473,
        tags: ['친구', '산책'],
        time: '17:20',
      },
    ],
  },
  {
    // 연인과 망원
    daysAgo: 6,
    connected: true,
    records: [
      {
        title: '망원시장 간식 털기',
        content:
          '고로케, 닭강정, 꽈배기까지. 둘이 들기 버거울 만큼 샀다. 피크닉 준비 완료.',
        locationName: '망원시장',
        locationAddress: '서울 마포구 포은로8길 14',
        latitude: 37.5559,
        longitude: 126.9061,
        tags: ['데이트', '맛집'],
        time: '13:00',
      },
      {
        title: '한강 돗자리 피크닉',
        content:
          '바람 불어서 돗자리가 세 번 날아갔다. 그래도 강 보면서 먹는 닭강정은 최고.',
        locationName: '망원 한강공원',
        locationAddress: '서울 마포구 마포나루길 467',
        latitude: 37.5554,
        longitude: 126.8956,
        tags: ['데이트', '산책'],
        time: '14:40',
      },
      {
        title: '합정 카페에서 몸 녹이기',
        content:
          '한강에서 오래 있었더니 손이 꽁꽁. 따뜻한 라떼 마시면서 오늘 찍은 사진 정리했다.',
        locationName: '합정동 카페',
        locationAddress: '서울 마포구 합정동',
        latitude: 37.5497,
        longitude: 126.9137,
        tags: ['데이트', '카페'],
        time: '16:50',
      },
      {
        title: '홍대 버스킹',
        content:
          '걷고싶은거리에서 처음 듣는 밴드 공연. 노래가 좋아서 둘 다 밴드 이름을 메모했다.',
        locationName: '홍대 걷고싶은거리',
        locationAddress: '서울 마포구 어울마당로',
        latitude: 37.5536,
        longitude: 126.9227,
        tags: ['데이트', '야경'],
        time: '19:30',
        isFavorite: true,
      },
    ],
  },
  {
    // 혼자 종로 산책
    daysAgo: 9,
    connected: true,
    records: [
      {
        title: '평일 오전 경복궁',
        content:
          '연차 쓰고 혼자 왔다. 평일 오전이라 한산해서 근정전 앞을 오래 서성였다.',
        locationName: '경복궁',
        locationAddress: '서울 종로구 사직로 161',
        latitude: 37.5796,
        longitude: 126.977,
        tags: ['혼자', '산책'],
        time: '10:30',
      },
      {
        title: '북촌 골목에서 길 잃기',
        content:
          '지도 안 보고 걸었더니 같은 골목을 세 번 지났다. 그래도 기와지붕 사이로 보이는 하늘이 예뻤다.',
        locationName: '북촌한옥마을',
        locationAddress: '서울 종로구 계동길 37',
        latitude: 37.5826,
        longitude: 126.9836,
        tags: ['혼자', '산책'],
        time: '12:00',
      },
      {
        title: '익선동 혼밥',
        content:
          '한옥 개조한 식당에서 혼자 칼국수. 혼자라서 바로 앉을 수 있었다. 혼자 다니는 날의 장점.',
        locationName: '익선동 한옥거리',
        locationAddress: '서울 종로구 수표로28길',
        latitude: 37.5743,
        longitude: 126.9898,
        tags: ['혼자', '맛집'],
        time: '13:30',
      },
      {
        title: '낙산공원 성곽길 노을',
        content:
          '성곽 따라 올라가서 해 지는 걸 끝까지 봤다. 도시 불빛이 하나씩 켜지는 게 좋았다.',
        locationName: '낙산공원',
        locationAddress: '서울 종로구 낙산길 41',
        latitude: 37.5806,
        longitude: 127.0075,
        tags: ['혼자', '야경'],
        time: '17:40',
        isFavorite: true,
      },
    ],
  },
  {
    // 부모님과 남산
    daysAgo: 13,
    connected: true,
    records: [
      {
        title: '부모님 마중',
        content:
          '서울 구경 오신 부모님을 명동역에서 만났다. 엄마는 벌써 쇼핑백을 두 개 들고 계셨다.',
        locationName: '명동역',
        locationAddress: '서울 중구 명동',
        latitude: 37.5609,
        longitude: 126.9863,
        tags: ['가족'],
        time: '15:00',
      },
      {
        title: '남산 케이블카',
        content:
          '아빠가 케이블카는 처음이라고 하셔서 놀랐다. 창밖 보시면서 계속 사진 찍으셨다.',
        locationName: '남산 케이블카',
        locationAddress: '서울 중구 소파로 83',
        latitude: 37.5569,
        longitude: 126.9827,
        tags: ['가족'],
        time: '16:10',
      },
      {
        title: '남산타워 야경',
        content:
          '해 질 때까지 기다렸다가 야경을 봤다. 엄마가 "서울이 이렇게 컸나" 하셨다.',
        locationName: 'N서울타워',
        locationAddress: '서울 용산구 남산공원길 105',
        latitude: 37.5512,
        longitude: 126.9882,
        tags: ['가족', '야경'],
        time: '18:00',
      },
      {
        title: '남대문시장 갈치조림',
        content:
          '내려와서 갈치조림 골목. 아빠가 오늘 제일 맛있는 건 이거라고 하셨다. 케이블카 진 거임.',
        locationName: '남대문시장',
        locationAddress: '서울 중구 남대문시장4길 21',
        latitude: 37.5594,
        longitude: 126.9774,
        tags: ['가족', '맛집'],
        time: '19:30',
      },
    ],
  },
  {
    daysAgo: 1,
    connected: false,
    records: [
      {
        title: '퇴근길 청계천',
        content:
          '야근하고 나오니 물소리가 좋아서 한 정거장 걸었다. 머리가 조금 맑아졌다.',
        locationName: '청계천',
        locationAddress: '서울 종로구 서린동',
        latitude: 37.5692,
        longitude: 126.9787,
        tags: ['퇴근길', '산책'],
        time: '21:20',
      },
    ],
  },
  {
    daysAgo: 11,
    connected: false,
    records: [
      {
        title: '을지로 노포 회식',
        content:
          '팀 회식으로 을지로 노포. 골뱅이무침은 역시 여기. 다음엔 친구들이랑 와야지.',
        locationName: '을지로3가',
        locationAddress: '서울 중구 을지로3가',
        latitude: 37.566,
        longitude: 126.991,
        tags: ['퇴근길', '맛집'],
        time: '20:00',
      },
    ],
  },
  {
    daysAgo: 17,
    connected: false,
    records: [
      {
        title: '여의도 한강 자전거',
        content:
          '따릉이 빌려서 강변을 달렸다. 바람이 시원해서 생각보다 멀리까지 다녀옴.',
        locationName: '여의도 한강공원',
        locationAddress: '서울 영등포구 여의동로 330',
        latitude: 37.5284,
        longitude: 126.9335,
        tags: ['혼자', '산책'],
        time: '16:00',
      },
    ],
  },
];

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 오늘(한국 시간)로부터 daysAgo일 전의 HH:mm(한국 시간) */
const kstAt = (daysAgo: number, time: string): Date => {
  const [hour, minute] = time.split(':').map(Number);
  const nowKst = new Date(Date.now() + KST_OFFSET_MS);
  return new Date(
    Date.UTC(
      nowKst.getUTCFullYear(),
      nowKst.getUTCMonth(),
      nowKst.getUTCDate() - daysAgo,
      hour,
      minute,
    ) - KST_OFFSET_MS,
  );
};

/** 데모 계정의 기록과 태그를 지우고, 검색에서도 지워지도록 삭제 이벤트를 남긴다. */
async function clearDemoData(tx: Prisma.TransactionClient, userId: bigint) {
  const records = await tx.record.findMany({
    where: { userId },
    select: { id: true, publicId: true },
  });

  for (const record of records) {
    await tx.outbox.create({
      data: {
        aggregateType: 'Record',
        aggregateId: record.id,
        eventType: 'RECORD_DELETED',
        payload: { publicId: record.publicId, userId: userId.toString() },
      },
    });
  }

  // 연결, 태그 연결, 이미지는 cascade로 함께 지워진다
  await tx.record.deleteMany({ where: { userId } });
  await tx.tag.deleteMany({ where: { userId } });

  return records.length;
}

async function createDemoData(tx: Prisma.TransactionClient, userId: bigint) {
  const tagIds = new Map<TagName, bigint>();
  for (const name of TAGS) {
    const tag = await tx.tag.create({
      data: { name, isSystem: false, userId },
    });
    tagIds.set(name, tag.id);
  }

  const recordIds: bigint[] = [];
  let connectionCount = 0;

  for (const day of DAYS) {
    const dayRecordIds: bigint[] = [];

    for (const r of day.records) {
      const record = await tx.record.create({
        data: {
          userId,
          title: r.title,
          content: r.content,
          locationName: r.locationName,
          locationAddress: r.locationAddress,
          isFavorite: r.isFavorite ?? false,
          createdAt: kstAt(day.daysAgo, r.time),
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
      dayRecordIds.push(record.id);
    }

    // 같은 날의 기록을 순서대로 잇는다 (1-2, 2-3, ...)
    if (day.connected) {
      for (let i = 0; i < dayRecordIds.length - 1; i += 1) {
        const fromId = dayRecordIds[i];
        const toId = dayRecordIds[i + 1];
        await tx.connection.createMany({
          data: [
            { userId, fromRecordId: fromId, toRecordId: toId },
            { userId, fromRecordId: toId, toRecordId: fromId },
          ],
        });
        await tx.record.updateMany({
          where: { id: { in: [fromId, toId] } },
          data: { connectionsCount: { increment: 1 } },
        });
        connectionCount += 1;
      }
    }

    recordIds.push(...dayRecordIds);
  }

  // 최종 상태로 검색 문서 스냅샷을 만든다. (RecordSyncPayload와 같은 모양)
  for (const id of recordIds) {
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

  return { recordCount: recordIds.length, connectionCount };
}

async function seed() {
  if (!DEMO_PASSWORD) {
    throw new Error('DEMO_PASSWORD 환경변수가 필요합니다.');
  }

  const existing = await prisma.user.findUnique({
    where: { email: DEMO_EMAIL },
  });
  if (existing && !RESET) {
    console.log(
      `데모 계정(${DEMO_EMAIL})이 이미 있어 건너뜁니다. 다시 만들려면 DEMO_RESET=1 로 실행하세요.`,
    );
    return;
  }

  const password = await bcrypt.hash(DEMO_PASSWORD, 10);

  const result = await prisma.$transaction(
    async (tx) => {
      const user = existing
        ? await tx.user.update({
            where: { id: existing.id },
            data: { password },
          })
        : await tx.user.create({
            data: {
              email: DEMO_EMAIL,
              password,
              nickname: '로커스',
              provider: 'LOCAL',
            },
          });

      const deleted = existing ? await clearDemoData(tx, user.id) : 0;
      const created = await createDemoData(tx, user.id);
      return { deleted, ...created };
    },
    { timeout: 60_000 },
  );

  if (existing) {
    console.log(`기존 데모 기록 ${result.deleted}개를 지웠습니다.`);
  }
  console.log(
    `데모 계정(${DEMO_EMAIL})에 기록 ${result.recordCount}개, 연결 ${result.connectionCount}개를 만들었습니다.`,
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
