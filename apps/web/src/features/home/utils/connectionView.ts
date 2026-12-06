import type { Coordinates, PinMarkerData } from '@/shared/types/marker';

export interface ConnectionGraph {
  nodes: {
    publicId: string;
    location: { latitude: number; longitude: number };
  }[];
  edges: { fromRecordPublicId: string; toRecordPublicId: string }[];
}

export interface ConnectionSegment {
  from: Coordinates;
  to: Coordinates;
}

export interface ConnectionView {
  /** 지금 화면의 핀 위치끼리 잇는 연결선 */
  segments: ConnectionSegment[];
  /** 기준 기록을 대표하는 핀 */
  focusPinId: string | null;
  /** 연결된 기록(기준 기록 포함)을 대표하는 핀 */
  connectedPinIds: Set<string>;
}

/**
 * 연결 그래프를 지금 화면의 핀 기준으로 바꾼다.
 * - 줌에 따라 기록이 묶음 핀으로 합쳐지므로, 각 기록을 "지금 그 기록을 대표하는 핀"에 대응시킨다.
 *   그래서 축소하면 연결선도 핀과 함께 합쳐지고, 확대하면 함께 풀린다.
 * - 같은 묶음 안의 기록끼리의 선은 생략하고, 같은 두 핀 사이의 선은 한 번만 그린다.
 * - 화면 밖이라 핀이 없는 기록은 기록의 원래 위치를 쓴다.
 */
export function resolveConnectionView(
  graph: ConnectionGraph,
  pins: PinMarkerData[],
  clusterDataMap: Map<string, string[]>,
  focusRecordId: string,
): ConnectionView {
  const pinById = new Map(pins.map((pin) => [String(pin.id), pin]));

  // 기록 id → 그 기록을 대표하는 핀 id
  const pinIdByRecordId = new Map<string, string>();
  pins.forEach((pin) => {
    const pinId = String(pin.id);
    if (pin.variant === 'cluster') {
      clusterDataMap
        .get(pinId)
        ?.forEach((recordId) => pinIdByRecordId.set(recordId, pinId));
    } else {
      pinIdByRecordId.set(pinId, pinId);
    }
  });

  // 기록 id → 선의 끝점 (핀이 있으면 핀 위치, 없으면 기록 위치)
  const endpointByRecordId = new Map<
    string,
    { key: string; position: Coordinates }
  >();
  const connectedPinIds = new Set<string>();
  graph.nodes.forEach((node) => {
    const pinId = pinIdByRecordId.get(node.publicId);
    const pin = pinId ? pinById.get(pinId) : undefined;
    if (pinId && pin) {
      connectedPinIds.add(pinId);
      endpointByRecordId.set(node.publicId, {
        key: pinId,
        position: pin.position,
      });
    } else {
      endpointByRecordId.set(node.publicId, {
        key: `record:${node.publicId}`,
        position: {
          lat: node.location.latitude,
          lng: node.location.longitude,
        },
      });
    }
  });

  const segments: ConnectionSegment[] = [];
  const drawn = new Set<string>();
  graph.edges.forEach((edge) => {
    const from = endpointByRecordId.get(edge.fromRecordPublicId);
    const to = endpointByRecordId.get(edge.toRecordPublicId);
    if (!from || !to || from.key === to.key) return;

    const pairKey = [from.key, to.key].sort().join('|');
    if (drawn.has(pairKey)) return;
    drawn.add(pairKey);

    segments.push({ from: from.position, to: to.position });
  });

  return {
    segments,
    focusPinId: pinIdByRecordId.get(focusRecordId) ?? null,
    connectedPinIds,
  };
}
