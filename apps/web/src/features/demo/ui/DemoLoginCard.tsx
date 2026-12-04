import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/router/routes';
import { login, AuthError } from '@/infra/api/services/authService';
import { useAuthStore } from '@/features/auth/domain/authStore';
import type { DemoAccount } from '@/infra/demo/demoConfig';

/**
 * 데모 계정으로 바로 로그인하는 카드 (로그인 화면)
 */
export default function DemoLoginCard({ account }: { account: DemoAccount }) {
  const navigate = useNavigate();
  const setTokens = useAuthStore((state) => state.setTokens);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDemoLogin = async () => {
    setError(null);
    setIsLoading(true);
    try {
      const response = await login(account);
      void setTokens(response.data.accessToken);
      void navigate(ROUTES.HOME, { replace: true });
    } catch (err) {
      setError(
        err instanceof AuthError
          ? err.message
          : '데모 계정으로 로그인하지 못했어요. 잠시 후 다시 시도해 주세요.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="rounded-3xl border border-orange-100 bg-orange-50/60 p-5">
      <p className="text-xs font-semibold tracking-wide text-[#FE8916]">
        PORTFOLIO DEMO
      </p>
      <p className="mt-1 text-sm leading-relaxed text-gray-700">
        회원가입 없이 데모 계정으로 바로 둘러볼 수 있어요.
      </p>
      <button
        type="button"
        onClick={() => void handleDemoLogin()}
        disabled={isLoading}
        className="mt-4 w-full rounded-lg bg-[#FE8916] px-4 py-3 font-semibold text-white transition-colors hover:bg-[#E67800] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isLoading ? '로그인 중...' : '데모 계정으로 둘러보기'}
      </button>
      <p className="mt-3 text-xs text-gray-500">
        직접 입력: {account.email} / {account.password}
      </p>
      {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
    </section>
  );
}
