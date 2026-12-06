import { RECORD_PLACEHOLDER_IMAGE } from '@/shared/constants/record';

/** 기록에 실제 사진이 있는지 (없을 때 쓰는 기본 이미지는 사진으로 보지 않는다) */
export const hasRecordImage = (imageUrl?: string | null): imageUrl is string =>
  Boolean(imageUrl) && imageUrl !== RECORD_PLACEHOLDER_IMAGE;
