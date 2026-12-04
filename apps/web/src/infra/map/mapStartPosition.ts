export interface MapStartPosition {
  center: { lat: number; lng: number };
  zoom: number;
}

const DEFAULT_ZOOM = 13;
const MIN_ZOOM = 1;
const MAX_ZOOM = 21;

/**
 * 빌드 설정의 지도 시작 위치를 읽는다.
 * - center는 "위도,경도" 형식이다. 비어 있거나 잘못되면 null을 반환해, 기존처럼 내 위치에서 시작한다.
 * - zoom이 없거나 범위를 벗어나면 기본 줌을 쓴다.
 */
export function parseMapStartPosition(
  center: string | undefined,
  zoom: string | undefined,
): MapStartPosition | null {
  if (!center) return null;

  const parts = center.split(',').map((part) => Number(part.trim()));
  if (parts.length !== 2 || parts.some((value) => !Number.isFinite(value))) {
    return null;
  }

  const [lat, lng] = parts;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;

  const parsedZoom = Number(zoom);
  const isValidZoom =
    Number.isInteger(parsedZoom) &&
    parsedZoom >= MIN_ZOOM &&
    parsedZoom <= MAX_ZOOM;

  return {
    center: { lat, lng },
    zoom: isValidZoom ? parsedZoom : DEFAULT_ZOOM,
  };
}

/**
 * 데모 배포처럼 모든 사용자가 같은 곳에서 시작해야 할 때 쓰는 지도 시작 위치.
 * 설정하지 않으면 null이다.
 */
export const MAP_START_POSITION = parseMapStartPosition(
  import.meta.env.VITE_MAP_START_CENTER,
  import.meta.env.VITE_MAP_START_ZOOM,
);
