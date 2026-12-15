import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Outbox, OutboxStatus, Prisma } from '@prisma/client';
import { OutboxEvent } from '@/common/constants/event-types.constants';

/**
 * 발행 재시도 상한. 5초 주기로 24시간에 해당한다.
 * - 발행 대상이 밀려 주기마다 시도하지 못하면 실제 시간은 더 길어진다.
 */
export const OUTBOX_MAX_RETRY_COUNT = (24 * 60 * 60) / 5;

/** 발행이 이 횟수만큼 실패하면 에러 로그로 알린다. 재시도는 계속한다. */
export const OUTBOX_ALERT_RETRY_COUNT = 5;

@Injectable()
export class OutboxService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(tx: Prisma.TransactionClient, data: OutboxEvent) {
    return tx.outbox.create({
      data: {
        aggregateType: data.aggregateType,
        aggregateId: BigInt(data.aggregateId),
        eventType: data.eventType,
        status: OutboxStatus.PENDING,
        // Prisma 타입에 맞게 조정
        payload: data.payload as Prisma.InputJsonValue,
      },
    });
  }

  async getPendingOutboxEvents(): Promise<Outbox[]> {
    return this.prisma.outbox.findMany({
      where: {
        status: { in: [OutboxStatus.PENDING, OutboxStatus.RETRY] },
      },
      take: 100,
      // 계속 실패하는 이벤트가 새 이벤트를 막지 않도록 적게 실패한 것부터 가져온다.
      orderBy: [{ retryCount: 'asc' }, { createdAt: 'asc' }],
    });
  }

  /** 아직 발행되지 않은(PENDING, RETRY) 이벤트 수 */
  async countPending(): Promise<number> {
    return this.prisma.outbox.count({
      where: { status: { in: [OutboxStatus.PENDING, OutboxStatus.RETRY] } },
    });
  }

  /** 기준 시각 이전에 처리가 끝난(DONE) 행 조건 */
  private doneBefore(cutoff: Date): Prisma.OutboxWhereInput {
    return { status: OutboxStatus.DONE, processedAt: { lt: cutoff } };
  }

  /** 기준 시각 이전에 처리가 끝난(DONE) 행의 수 */
  async countDoneBefore(cutoff: Date): Promise<number> {
    return this.prisma.outbox.count({ where: this.doneBefore(cutoff) });
  }

  /**
   * 기준 시각 이전에 처리가 끝난(DONE) 행을 오래된 id 순서로 최대 take개 지운다.
   * - 지운 행 수를 돌려준다. 지울 행이 없으면 0이다.
   * - 반드시 DELETE로만 지운다. id 시퀀스를 되돌리면(TRUNCATE ... RESTART IDENTITY)
   *   outbox id를 ES 버전으로 쓰는 동기화 규칙이 깨진다.
   */
  async deleteDoneBefore(cutoff: Date, take: number): Promise<number> {
    const rows = await this.prisma.outbox.findMany({
      where: this.doneBefore(cutoff),
      orderBy: { id: 'asc' },
      take,
      select: { id: true },
    });
    if (rows.length === 0) return 0;

    const { count } = await this.prisma.outbox.deleteMany({
      where: {
        id: { in: rows.map((row) => row.id) },
        status: OutboxStatus.DONE,
      },
    });
    return count;
  }

  /** 상태별 행 수 */
  async countByStatus(): Promise<Partial<Record<OutboxStatus, number>>> {
    const groups = await this.prisma.outbox.groupBy({
      by: ['status'],
      _count: { _all: true },
    });
    return Object.fromEntries(
      groups.map((group) => [group.status, group._count._all]),
    );
  }

  async updateStatus(id: bigint, status: OutboxStatus) {
    await this.prisma.outbox.update({
      where: { id },
      data: { status, processedAt: new Date() },
    });
  }

  /**
   * 발행 실패를 기록한다.
   * - retryCount를 1 증가시키고, 상한에 도달하면 DEAD, 아니면 RETRY로 전환
   * - 단일 인스턴스 전제: 현재 retryCount로 다음 상태를 계산해 한 번의 UPDATE로 반영
   */
  async markPublishFailed(
    outbox: Pick<Outbox, 'id' | 'retryCount'>,
  ): Promise<{ status: OutboxStatus; retryCount: number }> {
    const retryCount = outbox.retryCount + 1;
    const status =
      retryCount >= OUTBOX_MAX_RETRY_COUNT
        ? OutboxStatus.DEAD
        : OutboxStatus.RETRY;

    await this.prisma.outbox.update({
      where: { id: outbox.id },
      data: { status, retryCount: { increment: 1 }, processedAt: new Date() },
    });

    return { status, retryCount };
  }
}
