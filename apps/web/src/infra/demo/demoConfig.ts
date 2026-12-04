export interface DemoAccount {
  email: string;
  password: string;
}

/**
 * 포트폴리오 데모 계정
 * - 빌드 설정에 이메일과 비밀번호가 모두 있을 때만 데모 모드로 동작한다.
 * - 공개 데모용 계정이므로 화면에 그대로 보여준다.
 */
export const DEMO_ACCOUNT: DemoAccount | null =
  import.meta.env.VITE_DEMO_EMAIL && import.meta.env.VITE_DEMO_PASSWORD
    ? {
        email: import.meta.env.VITE_DEMO_EMAIL,
        password: import.meta.env.VITE_DEMO_PASSWORD,
      }
    : null;
