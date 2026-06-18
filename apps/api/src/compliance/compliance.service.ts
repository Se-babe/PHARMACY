import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.service';
import { AuditAction, RecallStatus, ScheduleClass } from '@prisma/client';

@Injectable()
export class ComplianceService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
  ) {}

  async logControlledDrugDispense(params: {
    productId: string;
    drugName: string;
    scheduleClass: ScheduleClass;
    quantity: number;
    pharmacistId: string;
    patientName?: string;
    digitalSignature?: string;
  }) {
    const lastLog = await this.prisma.controlledDrugLog.findFirst({
      where: { drugName: params.drugName },
      orderBy: { signedAt: 'desc' },
    });

    const previousBalance = lastLog?.runningBalance || 0;
    const batches = await this.prisma.stockBatch.findMany({
      where: { productId: params.productId, quantityRemaining: { gt: 0 } },
    });
    const currentStock = batches.reduce((s, b) => s + b.quantityRemaining, 0);

    return this.prisma.controlledDrugLog.create({
      data: {
        productId: params.productId,
        drugName: params.drugName,
        scheduleClass: params.scheduleClass,
        quantityOut: params.quantity,
        runningBalance: currentStock,
        pharmacistId: params.pharmacistId,
        patientName: params.patientName,
        reason: 'DISPENSE',
        digitalSignature: params.digitalSignature,
      },
    });
  }

  async getControlledDrugRegister() {
    return this.prisma.controlledDrugLog.findMany({
      include: { pharmacist: { select: { fullName: true, registrationNumber: true } } },
      orderBy: { signedAt: 'desc' },
      take: 500,
    });
  }

  async createDrugRecall(data: {
    productName: string;
    batchNumbers: string[];
    reason: string;
    issuedBy?: string;
  }) {
    const recall = await this.prisma.drugRecall.create({
      data: {
        productName: data.productName,
        batchNumbers: data.batchNumbers,
        reason: data.reason,
        issuedBy: data.issuedBy || 'NDA',
        status: RecallStatus.ACTIVE,
      },
    });

    for (const batchNumber of data.batchNumbers) {
      const batches = await this.prisma.stockBatch.findMany({
        where: { batchNumber },
        include: { product: true },
      });

      for (const batch of batches) {
        await this.prisma.recallItem.create({
          data: {
            recallId: recall.id,
            productId: batch.productId,
            batchId: batch.id,
            quantityAffected: batch.quantityRemaining,
          },
        });
      }
    }

    return recall;
  }

  async getActiveRecalls() {
    return this.prisma.drugRecall.findMany({
      where: { status: RecallStatus.ACTIVE },
      include: {
        items: {
          include: { product: true, batch: true },
        },
      },
      orderBy: { issuedAt: 'desc' },
    });
  }

  async getInspectionRegisters() {
    const [controlledDrugs, auditLog, recalls, expiringStock] = await Promise.all([
      this.getControlledDrugRegister(),
      this.prisma.auditLog.findMany({
        take: 100,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { fullName: true, role: true } } },
      }),
      this.getActiveRecalls(),
      this.prisma.stockBatch.findMany({
        where: {
          quantityRemaining: { gt: 0 },
          expiryDate: { lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
        },
        include: { product: true },
      }),
    ]);

    return {
      controlledDrugRegister: controlledDrugs,
      recentAuditLog: auditLog,
      activeRecalls: recalls,
      expiringWithin30Days: expiringStock,
      generatedAt: new Date().toISOString(),
    };
  }

  async getDashboardStats() {
    const [activeRecalls, controlledEntries, auditToday] = await Promise.all([
      this.prisma.drugRecall.count({ where: { status: RecallStatus.ACTIVE } }),
      this.prisma.controlledDrugLog.count(),
      this.prisma.auditLog.count({
        where: { createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } },
      }),
    ]);
    return { activeRecalls, controlledEntries, auditToday };
  }
}
