import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';
import { ClaimStatus } from '@prisma/client';

@Injectable()
export class FinanceService {
  constructor(private prisma: PrismaService) {}

  async getDailyRevenue(date?: Date) {
    const target = date || new Date();
    const start = new Date(target);
    start.setHours(0, 0, 0, 0);
    const end = new Date(target);
    end.setHours(23, 59, 59, 999);

    const sales = await this.prisma.sale.findMany({
      where: { createdAt: { gte: start, lte: end } },
      include: { payments: true },
    });

    const total = sales.reduce((s, sale) => s + Number(sale.total), 0);
    const byMethod: Record<string, number> = {};
    for (const sale of sales) {
      byMethod[sale.paymentMethod] = (byMethod[sale.paymentMethod] || 0) + Number(sale.total);
    }

    return { date: start.toISOString().split('T')[0], total, transactionCount: sales.length, byMethod };
  }

  async getInsuranceClaims(status?: ClaimStatus) {
    return this.prisma.insuranceClaim.findMany({
      where: status ? { status } : undefined,
      include: {
        dispenseEvent: { include: { product: true } },
        sale: true,
      },
      orderBy: { submittedAt: 'desc' },
    });
  }

  async submitClaim(data: {
    dispenseEventId?: string;
    saleId?: string;
    insurerName: string;
    amountClaimed: number;
  }) {
    return this.prisma.insuranceClaim.create({
      data: {
        ...data,
        status: ClaimStatus.SUBMITTED,
        submittedAt: new Date(),
      },
    });
  }

  async updateClaimStatus(id: string, status: ClaimStatus, approvedAmount?: number, rejectionReason?: string) {
    return this.prisma.insuranceClaim.update({
      where: { id },
      data: {
        status,
        approvedAmount,
        rejectionReason,
        settledAt: status === ClaimStatus.SETTLED ? new Date() : undefined,
      },
    });
  }

  async reconcileTill(data: {
    branchId?: string;
    expectedCash: number;
    actualCash: number;
    expectedMobile: number;
    actualMobile: number;
    reconciledBy: string;
    notes?: string;
  }) {
    const variance = data.actualCash - data.expectedCash + (data.actualMobile - data.expectedMobile);
    return this.prisma.tillReconciliation.create({
      data: { ...data, variance },
    });
  }

  async getProfitMargins() {
    const items = await this.prisma.saleItem.findMany({
      include: { product: true },
      take: 500,
      orderBy: { sale: { createdAt: 'desc' } },
    });

    const margins = items.map((item) => {
      const revenue = Number(item.totalPrice);
      const cost = Number(item.costPrice) * item.quantity;
      const margin = revenue - cost;
      const marginPct = revenue > 0 ? (margin / revenue) * 100 : 0;
      return {
        productName: item.product.name,
        revenue,
        cost,
        margin,
        marginPct: Math.round(marginPct * 100) / 100,
      };
    });

    return margins.slice(0, 50);
  }

  async getOutstandingPayables() {
    return this.prisma.invoice.findMany({
      where: { status: { in: ['APPROVED', 'MATCHED'] }, paidAt: null },
      include: { supplier: true },
      orderBy: { invoiceDate: 'asc' },
    });
  }

  async getDashboardStats() {
    const [todayRevenue, pendingClaims, payables] = await Promise.all([
      this.getDailyRevenue(),
      this.prisma.insuranceClaim.count({ where: { status: ClaimStatus.SUBMITTED } }),
      this.prisma.invoice.count({ where: { paidAt: null, status: { in: ['APPROVED', 'MATCHED'] } } }),
    ]);
    return {
      todayRevenue: todayRevenue.total,
      transactionsToday: todayRevenue.transactionCount,
      pendingClaims,
      outstandingPayables: payables,
    };
  }
}
