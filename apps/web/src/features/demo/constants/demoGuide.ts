export interface DemoGuideStep {
  title: string;
  description: string;
}

/** 데모 계정의 데이터(apps/api/prisma/seed.portfolio.ts)에 맞춘 둘러보기 순서 */
export const DEMO_GUIDE_STEPS: DemoGuideStep[] = [
  {
    title: '성수동 핀을 눌러 보세요',
    description:
      '친구와 성수에서 보낸 하루의 기록 5개가 점선으로 이어져요. 모바일에서는 "이 장소와 연결된 기록 확인"을 눌러요.',
  },
  {
    title: '기록을 열고 연결 그래프를 따라가 보세요',
    description:
      '기다림 → 점심 → 도넛 → 고양이 → 산책. 기록 하나에서 그날의 흐름 전체로 이동할 수 있어요.',
  },
  {
    title: '검색창에 "도넛"이나 "노을"을 검색해 보세요',
    description:
      '제목, 내용, 장소, 태그를 한국어 형태소 단위로 찾아요. (Elasticsearch + nori)',
  },
  {
    title: '지도의 빈 곳을 눌러 기록을 남겨 보세요',
    description:
      '누른 위치의 주소가 자동으로 채워져요. 남긴 기록은 다른 기록과 연결할 수 있어요.',
  },
];

export const DEMO_GUIDE_NOTICE =
  '사진 업로드, 소셜 로그인, 푸시 알림은 데모에서 꺼져 있어요. 모두가 같은 데모 계정을 쓰므로 기록이 바뀌어 있을 수 있어요.';
