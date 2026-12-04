/// <reference types="vite/client" />

/**
 * Vite 환경 변수 타입 정의
 * Firebase/VITE_* 값은 .env에서만 로드하며 코드에 하드코딩하지 않음.
 */
interface ImportMetaEnv {
  readonly VITE_NAVER_CLIENT_ID: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  readonly VITE_FCM_VAPID_KEY?: string;
  /** 지도 시작 위치 "위도,경도" (예: 데모 배포). 없으면 내 위치에서 시작 */
  readonly VITE_MAP_START_CENTER?: string;
  readonly VITE_MAP_START_ZOOM?: string;
  /** 포트폴리오 데모 계정. 둘 다 있으면 데모 안내와 데모 로그인이 보인다 */
  readonly VITE_DEMO_EMAIL?: string;
  readonly VITE_DEMO_PASSWORD?: string;
  /** 'off'면 지도 장소 검색을 숨긴다 (네이버 검색 API 키가 없는 배포) */
  readonly VITE_PLACE_SEARCH?: string;
  /** 사이트 주소 (예: https://locus.io.kr). 링크 미리보기 태그에 쓴다 */
  readonly VITE_SITE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/**
 * Window 전역 타입 확장
 */
declare global {
  interface Window {
    navermap_authFailure?: () => void;
  }
}
