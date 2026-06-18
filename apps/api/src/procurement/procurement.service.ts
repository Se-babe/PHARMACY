import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.service';
import { AuditAction, POStatus } from '@prisma/client';

@Injectable()
export class ProcurementService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
  ) {}

  async findAllSuppliers() {
    return this.prisma.supplier.findMany({
      where: { deletedAt: null, isActive: true },
      orderBy: { performanceScore: 'desc' },
    });
  }

  async findAllPOs(status?: POStatus) {
    return this.prisma.purchaseOrder.findMany({
      where: status ? { status } : undefined,
      include: {
        supplier: true,
        raisedBy: { select: { fullName: true } },
        approvedBy: { select: { fullName: true } },
        items: { include: { product: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createAutoPO(productId: string, userId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { supplier: true },
    });
    if (!product?.supplierId) return null;

    const existingDraft = await this.prisma.purchaseOrder.findFirst({
      where: { status: POStatus.DRAFT, items: { some: { productId } } },
    });
    if (existingDraft) return existingDraft;

    const poNumber = `PO-${Date.now()}`;
    const unitPrice = Number(product.sellingPrice) * 0.7;

    return this.prisma.purchaseOrder.create({
      data: {
        poNumber,
        supplierId: product.supplierId,
        status: POStatus.DRAFT,
        raisedById: userId,
        totalValue: unitPrice * product.reorderQuantity,
        items: {
          create: {
            productId,
            quantity: product.reorderQuantity,
            unitPrice,
            totalPrice: unitPrice * product.reorderQuantity,
          },
        },
      },
      include: { supplier: true, items: { include: { product: true } } },
    });
  }

  async approvePO(poId: string, approverId: string, approverRole: string) {
    if (!['ADMIN', 'MANAGER', 'PHARMACIST'].includes(approverRole)) {
      throw new BadRequestException('You cannot approve purchase orders');
    }

    const po = await this.prisma.purchaseOrder.findUnique({ where: { id: poId } });
    if (!po) throw new NotFoundException('PO not found');
    if (po.raisedById === approverId) {
      throw new BadRequestException('Cannot approve your own purchase order');
    }

    const updated = await this.prisma.purchaseOrder.update({
      where: { id: poId },
      data: { status: POStatus.APPROVED, approvedById: approverId },
      include: { supplier: true, items: { include: { product: true } } },
    });

    await this.auditService.log({
      userId: approverId,
      action: AuditAction.APPROVE,
      tableName: 'purchase_orders',
      recordId: poId,
    });

    return updated;
  }

  async receiveGoods(params: {
    purchaseOrderId: string;
    items: { productId: string; quantity: number; batchNumber: string; expiryDate: Date; costPrice: number }[];
    receivedById: string;
  }) {
    const po = await this.prisma.purchaseOrder.findUnique({
      where: { id: params.purchaseOrderId },
      include: { supplier: true },
    });
    if (!po) throw new NotFoundException('PO not found');

    const grnNumber = `GRN-${Date.now()}`;
    const grn = await this.prisma.goodsReceivedNote.create({
      data: {
        grnNumber,
        purchaseOrderId: params.purchaseOrderId,
        receivedById: params.receivedById,
      },
    });

    for (const item of params.items) {
      await this.prisma.stockBatch.create({
        data: {
          productId: item.productId,
          supplierId: po.supplierId,
          batchNumber: item.batchNumber,
          expiryDate: item.expiryDate,
          quantityReceived: item.quantity,
          quantityRemaining: item.quantity,
          costPrice: item.costPrice,
          grnId: grn.id,
        },
      });

      await this.prisma.stockMovement.create({
        data: {
          productId: item.productId,
          quantity: item.quantity,
          movementType: 'IN',
          referenceType: 'GRN',
          referenceId: grn.id,
          userId: params.receivedById,
        },
      });
    }

    await this.prisma.purchaseOrder.update({
      where: { id: params.purchaseOrderId },
      data: { status: POStatus.RECEIVED },
    });

    await this.auditService.log({
      userId: params.receivedById,
      action: AuditAction.RECEIVE,
      tableName: 'goods_received_notes',
      recordId: grn.id,
    });

    return grn;
  }

  async threeWayMatch(invoiceId: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { purchaseOrder: { include: { items: true, grns: { include: { batches: true } } } } },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');

    const poTotal = Number(invoice.purchaseOrder?.totalValue || 0);
    const invoiceTotal = Number(invoice.totalAmount);
    const receivedQty = invoice.purchaseOrder?.grns.reduce(
      (sum, grn) => sum + grn.batches.reduce((s, b) => s + b.quantityReceived, 0),
      0,
    ) || 0;
    const orderedQty = invoice.purchaseOrder?.items.reduce((s, i) => s + i.quantity, 0) || 0;

    const discrepancies: string[] = [];
    if (Math.abs(poTotal - invoiceTotal) > 0.01) {
      discrepancies.push(`Price mismatch: PO ${poTotal} vs Invoice ${invoiceTotal}`);
    }
    if (receivedQty !== orderedQty) {
      discrepancies.push(`Quantity mismatch: Ordered ${orderedQty}, Received ${receivedQty}`);
    }

    const status = discrepancies.length === 0 ? 'MATCHED' : 'DISPUTED';
    await this.prisma.invoice.update({
      where: { id: invoiceId },
      data: { status: status as 'MATCHED' | 'DISPUTED', matchNotes: discrepancies.join('; ') || 'All matched' },
    });

    return { invoiceId, status, discrepancies, matched: discrepancies.length === 0 };
  }

  async comparePrices(productName: string) {
    return this.prisma.supplierQuote.findMany({
      where: { productName: { contains: productName, mode: 'insensitive' } },
      include: { supplier: true },
      orderBy: { unitPrice: 'asc' },
    });
  }

  async getDashboardStats() {
    const [pendingPOs, draftPOs, suppliers] = await Promise.all([
      this.prisma.purchaseOrder.count({ where: { status: POStatus.PENDING_APPROVAL } }),
      this.prisma.purchaseOrder.count({ where: { status: POStatus.DRAFT } }),
      this.prisma.supplier.count({ where: { isActive: true } }),
    ]);
    return { pendingPOs, draftPOs, suppliers };
  }
}
