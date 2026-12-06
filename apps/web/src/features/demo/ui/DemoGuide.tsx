import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/router/routes';
import { DEMO_ACCOUNT } from '@/infra/demo/demoConfig';
import { DEMO_GUIDE_NOTICE, DEMO_GUIDE_STEPS } from '../constants/demoGuide';

const DEMO_GUIDE_SEEN_KEY = 'locus_demo_guide_seen';

const hasSeenGuide = () => {
  try {
    return localStorage.getItem(DEMO_GUIDE_SEEN_KEY) === 'true';
  } catch {
    return false;
  }
};

/**
 * 데모 둘러보기 안내
 * - 데모 모드에서만 보인다.
 * - 처음 들어왔을 때 한 번 열리고, 닫은 뒤에는 "데모 안내" 버튼으로 다시 열 수 있다.
 */
export default function DemoGuide() {
  const [isOpen, setIsOpen] = useState(() => !hasSeenGuide());
  const navigate = useNavigate();
  const location = useLocation();

  if (!DEMO_ACCOUNT) return null;

  const close = () => {
    setIsOpen(false);
    try {
      localStorage.setItem(DEMO_GUIDE_SEEN_KEY, 'true');
    } catch {
      // 저장하지 못해도 안내 사용에는 문제없다
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-24 right-4 z-40 flex items-center gap-2 rounded-full bg-gray-900 px-4 py-2.5 text-sm text-white shadow-lg hover:bg-gray-800 md:bottom-10 md:right-6"
        aria-label="데모 안내 다시 보기"
      >
        <span aria-hidden="true">🧭</span>
        데모 안내
      </button>
    );
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]"
        onClick={close}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-guide-title"
        className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[28px] bg-white p-6 shadow-2xl sm:p-8"
      >
        <p className="text-xs font-semibold tracking-wide text-[#FE8916]">
          PORTFOLIO DEMO
        </p>
        <h2
          id="demo-guide-title"
          className="mt-1 text-xl font-bold text-gray-900"
        >
          이렇게 둘러보세요
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-gray-500">
          Locus는 장소에 기억을 남기고, 같은 날의 기록을 이어 하루를 다시
          걸어보는 서비스예요.
        </p>

        <ol className="mt-5 space-y-4">
          {DEMO_GUIDE_STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-50 text-xs font-bold text-[#FE8916]">
                {index + 1}
              </span>
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {step.title}
                </p>
                <p className="mt-0.5 text-sm leading-relaxed text-gray-500">
                  {step.description}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <p className="mt-5 rounded-2xl bg-gray-50 p-3 text-xs leading-relaxed text-gray-500">
          {DEMO_GUIDE_NOTICE}
        </p>

        <button
          type="button"
          onClick={close}
          className="mt-5 w-full rounded-2xl bg-gray-900 py-3.5 text-sm font-semibold text-white hover:bg-gray-800"
        >
          둘러보기 시작
        </button>
        <button
          type="button"
          onClick={() => {
            close();
            void navigate(ROUTES.ONBOARDING, {
              state: { returnPath: location.pathname },
            });
          }}
          className="mt-2 w-full py-2 text-xs text-gray-400 hover:text-gray-600"
        >
          서비스 소개 보기
        </button>
      </div>
    </>
  );
}
