import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.service';
import { ProcurementService } from '../procurement/procurement.service';
import { AuditAction, ScheduleClass } from '@prisma/client';

@Injectable()
export class InventoryService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private procurementService: ProcurementService,
  ) {}

  async findAllProducts(search?: string) {
    return this.prisma.product.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        ...(search && {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { genericName: { contains: search, mode: 'insensitive' } },
            { sku: { contains: search, mode: 'insensitive' } },
          ],
        }),
      },
      include: {
        category: true,
        supplier: true,
        stockBatches: {
          where: { quantityRemaining: { gt: 0 } },
          orderBy: { expiryDate: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async getProduct(id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: {
        category: true,
        supplier: true,
        stockBatches: { orderBy: { expiryDate: 'asc' } },
        genericEquivalents: { include: { genericProduct: true } },
      },
    });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async getStockLevels() {
    const products = await this.prisma.product.findMany({
      where: { deletedAt: null, isActive: true },
      include: {
        stockBatches: { where: { quantityRemaining: { gt: 0 } } },
      },
    });

    return products.map((p) => ({
      productId: p.id,
      name: p.name,
      sku: p.sku,
      reorderLevel: p.reorderLevel,
      totalStock: p.stockBatches.reduce((s, b) => s + b.quantityRemaining, 0),
      batches: p.stockBatches.length,
      needsReorder:
        p.stockBatches.reduce((s, b) => s + b.quantityRemaining, 0) <= p.reorderLevel,
    }));
  }

  async getExpiryAlerts(daysAhead = 90) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() + daysAhead);

    const batches = await this.prisma.stockBatch.findMany({
      where: {
        quantityRemaining: { gt: 0 },
        expiryDate: { lte: cutoff },
      },
      include: { product: true },
      orderBy: { expiryDate: 'asc' },
    });

    return batches.map((b) => {
      const daysUntilExpiry = Math.ceil(
        (b.expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24),
      );
      let alertLevel: 'CRITICAL' | 'WARNING' | 'NOTICE' = 'NOTICE';
      if (daysUntilExpiry <= 30) alertLevel = 'CRITICAL';
      else if (daysUntilExpiry <= 60) alertLevel = 'WARNING';

      return {
        batchId: b.id,
        productName: b.product.name,
        batchNumber: b.batchNumber,
        expiryDate: b.expiryDate,
        quantityRemaining: b.quantityRemaining,
        daysUntilExpiry,
        alertLevel,
      };
    });
  }

  async getDeadStock(days = 90) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    const products = await this.prisma.product.findMany({
      where: { deletedAt: null, isActive: true },
      include: {
        stockBatches: { where: { quantityRemaining: { gt: 0 } } },
        stockMovements: {
          where: { movementType: 'OUT', createdAt: { gte: cutoff } },
          take: 1,
        },
      },
    });

    return products
      .filter((p) => p.stockBatches.length > 0 && p.stockMovements.length === 0)
      .map((p) => ({
        productId: p.id,
        name: p.name,
        totalStock: p.stockBatches.reduce((s, b) => s + b.quantityRemaining, 0),
        value: p.stockBatches.reduce(
          (s, b) => s + Number(b.costPrice) * b.quantityRemaining,
          0,
        ),
      }));
  }

  async deductStock(
    productId: string,
    quantity: number,
    userId: string,
    referenceType: string,
    referenceId: string,
  ) {
    const batches = await this.prisma.stockBatch.findMany({
      where: { productId, quantityRemaining: { gt: 0 } },
      orderBy: { expiryDate: 'asc' }, // FEFO
    });

    let remaining = quantity;
    const deductions: { batchId: string; qty: number }[] = [];

    for (const batch of batches) {
      if (remaining <= 0) break;
      const deduct = Math.min(batch.quantityRemaining, remaining);
      await this.prisma.stockBatch.update({
        where: { id: batch.id },
        data: { quantityRemaining: batch.quantityRemaining - deduct },
      });
      deductions.push({ batchId: batch.id, qty: deduct });
      remaining -= deduct;
    }

    if (remaining > 0) {
      throw new NotFoundException(`Insufficient stock. Short by ${remaining} units.`);
    }

    for (const d of deductions) {
      await this.prisma.stockMovement.create({
        data: {
          productId,
          batchId: d.batchId,
          quantity: -d.qty,
          movementType: 'OUT',
          referenceType,
          referenceId,
          userId,
        },
      });
    }

    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    const totalStock = await this.getProductStock(productId);

    if (product && totalStock <= product.reorderLevel) {
      await this.procurementService.createAutoPO(productId, userId);
    }

    return { deductions, totalStock };
  }

  async getProductStock(productId: string) {
    const batches = await this.prisma.stockBatch.findMany({
      where: { productId, quantityRemaining: { gt: 0 } },
    });
    return batches.reduce((s, b) => s + b.quantityRemaining, 0);
  }

  async recordWastage(
    batchId: string,
    quantity: number,
    reason: string,
    userId: string,
  ) {
    const batch = await this.prisma.stockBatch.findUnique({
      where: { id: batchId },
      include: { product: true },
    });
    if (!batch) throw new NotFoundException('Batch not found');

    await this.prisma.stockBatch.update({
      where: { id: batchId },
      data: { quantityRemaining: batch.quantityRemaining - quantity },
    });

    await this.prisma.stockMovement.create({
      data: {
        productId: batch.productId,
        batchId,
        quantity: -quantity,
        movementType: 'WASTAGE',
        reason,
        userId,
      },
    });

    await this.auditService.log({
      userId,
      action: AuditAction.UPDATE,
      tableName: 'stock_batches',
      recordId: batchId,
      newValue: { quantity, reason, type: 'WASTAGE' },
    });

    return { success: true, productName: batch.product.name };
  }

  async logColdChain(
    batchId: string,
    temperature: number,
    recordedBy: string,
    notes?: string,
  ) {
    const batch = await this.prisma.stockBatch.findUnique({ where: { id: batchId } });
    if (!batch) throw new NotFoundException('Batch not found');

    const isWithinRange = temperature >= 2 && temperature <= 8;

    return this.prisma.coldChainLog.create({
      data: {
        batchId,
        temperature,
        recordedBy,
        isWithinRange,
        notes,
      },
    });
  }

  async getControlledSubstanceRegister() {
    return this.prisma.controlledDrugLog.findMany({
      include: { pharmacist: { select: { fullName: true, registrationNumber: true } } },
      orderBy: { signedAt: 'desc' },
      take: 200,
    });
  }

  async getCategories() {
    return this.prisma.productCategory.findMany({ orderBy: { name: 'asc' } });
  }

  async getDashboardStats() {
    const [productCount, lowStock, expiringSoon, deadStock] = await Promise.all([
      this.prisma.product.count({ where: { deletedAt: null, isActive: true } }),
      this.getStockLevels().then((s) => s.filter((p) => p.needsReorder).length),
      this.getExpiryAlerts(30).then((e) => e.length),
      this.getDeadStock().then((d) => d.length),
    ]);

    return { productCount, lowStock, expiringSoon, deadStock };
  }
}
