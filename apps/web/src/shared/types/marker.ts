export interface Coordinates {
  lat: number;
  lng: number;
}

export type PinVariant = 'record' | 'current' | 'cluster';

/** 연결선이 보이는 동안의 강조: 기준 기록 / 연결된 기록 / 나머지 */
export type PinEmphasis = 'focus' | 'connected' | 'dimmed';

export interface PinMarkerData {
  id: string | number;
  position: Coordinates;
  variant: PinVariant;
  /** 클러스터 핀일 때만: 해당 그리드 내 기록 개수 */
  count?: number;
  emphasis?: PinEmphasis;
}

export interface PinMarkerProps {
  pin: PinMarkerData;
  isSelected?: boolean;
  onClick?: (id: string | number) => void;
}
