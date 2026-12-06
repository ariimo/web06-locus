/**
 * 지도 장소 검색 사용 여부
 * - 장소 검색은 API 서버의 네이버 검색 API 키가 필요하다.
 * - 키가 없는 배포(예: 포트폴리오 데모)에서는 VITE_PLACE_SEARCH=off 로 검색창을 숨긴다.
 */
export const PLACE_SEARCH_ENABLED = import.meta.env.VITE_PLACE_SEARCH !== 'off';
