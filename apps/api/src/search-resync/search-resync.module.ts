import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '@/prisma/prisma.module';
import { ElasticsearchConfigModule } from '@/infra/elasticsearch/elasticsearch.module';
import { OutboxService } from '@/outbox/outbox.service';
import { RecordSnapshotService } from '@/records/services/records-snapshot.service';
import { RecordSnapshotPublisher } from '@/records/services/records-snapshot-publisher.service';
import { SearchResyncService } from './search-resync.service';

/**
 * 검색 재동기화 CLI 전용 모듈
 * - outbox에 쓰기만 하므로 OutboxModule(RabbitMQ 연결, 5초 주기 발행)은 가져오지 않는다.
 *   전달은 따로 떠 있는 서버가 한다.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    ElasticsearchConfigModule,
  ],
  providers: [
    OutboxService,
    RecordSnapshotService,
    RecordSnapshotPublisher,
    SearchResyncService,
  ],
})
export class SearchResyncModule {}
