import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';
import { AuditAction } from '@prisma/client';

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async log(params: {
    userId?: string;
    action: AuditAction;
    tableName: string;
    recordId?: string;
    oldValue?: unknown;
    newValue?: unknown;
    ipAddress?: string;
  }) {
    return this.prisma.auditLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        tableName: params.tableName,
        recordId: params.recordId,
        oldValue: params.oldValue as object,
        newValue: params.newValue as object,
        ipAddress: params.ipAddress,
      },
    });
  }

  async findAll(filters?: { tableName?: string; userId?: string; limit?: number }) {
    return this.prisma.auditLog.findMany({
      where: {
        tableName: filters?.tableName,
        userId: filters?.userId,
      },
      include: { user: { select: { fullName: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: filters?.limit || 100,
    });
  }
}
