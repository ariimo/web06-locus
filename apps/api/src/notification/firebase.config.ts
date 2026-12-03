import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';

export const FIREBASE_PROVIDER = 'FIREBASE_ADMIN';

/**
 * Firebase Admin 앱
 * - 설정값이 하나라도 없으면 null을 제공해, 푸시 알림만 끄고 서버는 정상 기동한다.
 */
export const FirebaseProvider = {
  inject: [ConfigService],
  provide: FIREBASE_PROVIDER,
  useFactory: (configService: ConfigService): admin.app.App | null => {
    const projectId = configService.get<string>('FIREBASE_PROJECT_ID');
    const clientEmail = configService.get<string>('FIREBASE_CLIENT_EMAIL');
    const privateKey = configService
      .get<string>('FIREBASE_PRIVATE_KEY')
      ?.replace(/\\n/g, '\n');

    if (!projectId || !clientEmail || !privateKey) {
      new Logger('FirebaseProvider').warn(
        '⚠️ Firebase 설정이 없어 푸시 알림을 비활성화합니다.',
      );
      return null;
    }

    return admin.initializeApp({
      credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
    });
  },
};
