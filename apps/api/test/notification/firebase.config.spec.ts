import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';
import { FirebaseProvider } from '@/notification/firebase.config';

jest.mock('firebase-admin', () => ({
  initializeApp: jest.fn(() => ({ name: 'app' })),
  credential: { cert: jest.fn((account: unknown) => account) },
}));

const configWith = (values: Record<string, string | undefined>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;

describe('FirebaseProvider', () => {
  beforeEach(() => jest.clearAllMocks());

  test('Firebase 설정이 없으면 초기화하지 않고 null을 반환해야 한다', () => {
    const app = FirebaseProvider.useFactory(configWith({}));

    expect(app).toBeNull();
    expect(admin.initializeApp).not.toHaveBeenCalled();
  });

  test('일부 값만 있어도 초기화하지 않아야 한다', () => {
    const app = FirebaseProvider.useFactory(
      configWith({ FIREBASE_PROJECT_ID: 'locus' }),
    );

    expect(app).toBeNull();
  });

  test('모든 값이 있으면 줄바꿈을 복원해 초기화해야 한다', () => {
    const app = FirebaseProvider.useFactory(
      configWith({
        FIREBASE_PROJECT_ID: 'locus',
        FIREBASE_CLIENT_EMAIL: 'a@b.c',
        FIREBASE_PRIVATE_KEY: 'line1\\nline2',
      }),
    );

    expect(app).toEqual({ name: 'app' });
    expect(admin.credential.cert).toHaveBeenCalledWith({
      projectId: 'locus',
      clientEmail: 'a@b.c',
      privateKey: 'line1\nline2',
    });
  });
});
