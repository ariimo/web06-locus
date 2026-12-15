import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '@/prisma/prisma.module';
import { OutboxService } from '@/outbox/outbox.service';
import { OutboxCleanupService } from './outbox-cleanup.service';

/**
 * Outbox 정리 CLI 전용 모듈
 * - DB만 쓰므로 OutboxModule(RabbitMQ 연결, 5초 주기 발행)은 가져오지 않는다.
 */
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule],
  providers: [OutboxService, OutboxCleanupService],
})
export class OutboxCleanupModule {}
