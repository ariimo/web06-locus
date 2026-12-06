/**
 * 데모에서 꺼진 기능 자리에 보여주는 안내
 */
export default function DemoUnavailableNotice({
  message,
}: {
  message: string;
}) {
  return (
    <p className="rounded-2xl bg-gray-50 px-4 py-3 text-xs leading-relaxed text-gray-500">
      {message}
    </p>
  );
}
