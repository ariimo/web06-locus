interface TagStyle {
  emoji: string;
  background: string;
}

/** 자주 쓰는 태그는 어울리는 그림과 색을, 나머지는 태그 이름으로 정해진 색을 쓴다 */
const TAG_STYLES: Record<string, TagStyle> = {
  친구: { emoji: '🙌', background: 'from-amber-100 to-orange-200' },
  데이트: { emoji: '💕', background: 'from-pink-100 to-rose-200' },
  가족: { emoji: '🏡', background: 'from-lime-100 to-green-200' },
  혼자: { emoji: '🚶', background: 'from-sky-100 to-blue-200' },
  맛집: { emoji: '🍜', background: 'from-orange-100 to-red-200' },
  카페: { emoji: '☕', background: 'from-stone-100 to-amber-200' },
  산책: { emoji: '🌿', background: 'from-emerald-100 to-teal-200' },
  야경: { emoji: '🌃', background: 'from-indigo-200 to-violet-300' },
  고양이: { emoji: '🐈', background: 'from-yellow-100 to-amber-200' },
  퇴근길: { emoji: '🌙', background: 'from-slate-200 to-indigo-200' },
};

const FALLBACK_BACKGROUNDS = [
  'from-orange-100 to-amber-200',
  'from-violet-100 to-purple-200',
  'from-teal-100 to-cyan-200',
  'from-rose-100 to-pink-200',
  'from-lime-100 to-emerald-200',
];

const getTagStyle = (tag: string | undefined): TagStyle => {
  if (!tag) return { emoji: '📍', background: FALLBACK_BACKGROUNDS[0] };
  const known = TAG_STYLES[tag];
  if (known) return known;
  const hash = [...tag].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return {
    emoji: '📍',
    background: FALLBACK_BACKGROUNDS[hash % FALLBACK_BACKGROUNDS.length],
  };
};

interface RecordTagThumbnailProps {
  tags: string[];
  /** 카드 안의 작은 썸네일은 md, 상세 화면의 큰 영역은 lg */
  size?: 'md' | 'lg';
  className?: string;
}

/**
 * 사진이 없는 기록의 썸네일
 * - 모든 카드가 같은 기본 이미지로 보이지 않도록, 첫 번째 태그로 그림과 색을 정한다.
 */
export function RecordTagThumbnail({
  tags,
  size = 'md',
  className = '',
}: RecordTagThumbnailProps) {
  const firstTag = tags[0];
  const { emoji, background } = getTagStyle(firstTag);

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center gap-1 bg-linear-to-br ${background} ${className}`}
      aria-hidden="true"
    >
      <span
        className={`leading-none ${size === 'lg' ? 'text-7xl' : 'text-3xl'}`}
      >
        {emoji}
      </span>
      {firstTag && (
        <span
          className={`max-w-full truncate px-1 font-semibold text-gray-700/80 ${
            size === 'lg' ? 'text-base' : 'text-[11px]'
          }`}
        >
          #{firstTag}
        </span>
      )}
    </div>
  );
}
