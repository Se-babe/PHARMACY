import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService) {}

  async getOverview() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [
      totalRevenue,
      totalDispenses,
      patientCount,
      lowStockCount,
      claimRejectionRate,
      topProducts,
    ] = await Promise.all([
      this.prisma.sale.aggregate({ _sum: { total: true }, where: { createdAt: { gte: thirtyDaysAgo } } }),
      this.prisma.dispenseEvent.count({ where: { dispensedAt: { gte: thirtyDaysAgo } } }),
      this.prisma.patient.count({ where: { deletedAt: null } }),
      this.getLowStockCount(),
      this.getClaimRejectionRate(),
      this.getTopProducts(10),
    ]);

    return {
      period: '30 days',
      totalRevenue: Number(totalRevenue._sum.total || 0),
      totalDispenses,
      patientCount,
      lowStockCount,
      claimRejectionRate,
      topProducts,
    };
  }

  private async getLowStockCount() {
    const products = await this.prisma.product.findMany({
      where: { deletedAt: null, isActive: true },
      include: { stockBatches: { where: { quantityRemaining: { gt: 0 } } } },
    });
    return products.filter(
      (p) => p.stockBatches.reduce((s, b) => s + b.quantityRemaining, 0) <= p.reorderLevel,
    ).length;
  }

  private async getClaimRejectionRate() {
    const [total, rejected] = await Promise.all([
      this.prisma.insuranceClaim.count({ where: { status: { not: 'DRAFT' } } }),
      this.prisma.insuranceClaim.count({ where: { status: 'REJECTED' } }),
    ]);
    return total > 0 ? Math.round((rejected / total) * 100) : 0;
  }

  async getTopProducts(limit = 10) {
    const items = await this.prisma.saleItem.groupBy({
      by: ['productId'],
      _sum: { quantity: true, totalPrice: true },
      orderBy: { _sum: { totalPrice: 'desc' } },
      take: limit,
    });

    const products = await this.prisma.product.findMany({
      where: { id: { in: items.map((i) => i.productId) } },
    });

    return items.map((item) => ({
      product: products.find((p) => p.id === item.productId),
      quantitySold: item._sum.quantity,
      revenue: Number(item._sum.totalPrice),
    }));
  }

  async getSlowMovers(days = 90) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    const products = await this.prisma.product.findMany({
      where: { deletedAt: null, isActive: true },
      include: {
        stockBatches: { where: { quantityRemaining: { gt: 0 } } },
        saleItems: { where: { sale: { createdAt: { gte: cutoff } } }, take: 1 },
      },
    });

    return products
      .filter((p) => p.stockBatches.length > 0 && p.saleItems.length === 0)
      .map((p) => ({
        name: p.name,
        stock: p.stockBatches.reduce((s, b) => s + b.quantityRemaining, 0),
        nearestExpiry: p.stockBatches.sort((a, b) => a.expiryDate.getTime() - b.expiryDate.getTime())[0]?.expiryDate,
      }));
  }

  async getPrescriberPatterns() {
    return this.prisma.prescription.groupBy({
      by: ['prescriberId'],
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 10,
    });
  }

  async getRevenueByPaymentMethod() {
    const sales = await this.prisma.sale.groupBy({
      by: ['paymentMethod'],
      _sum: { total: true },
      _count: { id: true },
    });
    return sales.map((s) => ({
      method: s.paymentMethod,
      total: Number(s._sum.total),
      count: s._count.id,
    }));
  }

  async getDashboardStats() {
    return this.getOverview();
  }
}
