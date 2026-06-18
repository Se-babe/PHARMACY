import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';
import { InventoryService } from '../inventory/inventory.service';
import { ComplianceService } from '../compliance/compliance.service';
import { AuditService } from '../audit/audit.service';
import {
  AuditAction,
  PaymentMethod,
  PrescriptionStatus,
  ScheduleClass,
} from '@prisma/client';

@Injectable()
export class DispensingService {
  constructor(
    private prisma: PrismaService,
    private inventoryService: InventoryService,
    private complianceService: ComplianceService,
    private auditService: AuditService,
  ) {}

  async checkInteractions(patientId: string, productIds: string[]) {
    const patient = await this.prisma.patient.findUnique({ where: { id: patientId } });
    if (!patient) throw new NotFoundException('Patient not found');

    const warnings: { type: string; severity: string; message: string }[] = [];

    for (const allergy of patient.knownAllergies) {
      for (const productId of productIds) {
        const product = await this.prisma.product.findUnique({ where: { id: productId } });
        if (
          product &&
          (product.name.toLowerCase().includes(allergy.toLowerCase()) ||
            product.genericName?.toLowerCase().includes(allergy.toLowerCase()))
        ) {
          warnings.push({
            type: 'ALLERGY',
            severity: 'SEVERE',
            message: `Patient allergic to ${allergy}. Product ${product.name} may contain this allergen.`,
          });
        }
      }
    }

    const history = await this.prisma.dispenseEvent.findMany({
      where: { prescription: { patientId } },
      include: { product: true },
      orderBy: { dispensedAt: 'desc' },
      take: 50,
    });

    const historyProductIds = history.map((h) => h.productId);

    for (const newProductId of productIds) {
      for (const existingId of historyProductIds) {
        const interaction = await this.prisma.drugInteraction.findFirst({
          where: {
            OR: [
              { drugAId: newProductId, drugBId: existingId },
              { drugAId: existingId, drugBId: newProductId },
            ],
          },
          include: { drugA: true, drugB: true },
        });
        if (interaction) {
          warnings.push({
            type: 'INTERACTION',
            severity: interaction.severity,
            message: interaction.description,
          });
        }
      }
    }

    for (const condition of patient.chronicConditions) {
      warnings.push({
        type: 'CHRONIC_CONDITION',
        severity: 'NOTICE',
        message: `Patient has ${condition}. Review dosing and counselling points.`,
      });
    }

    return { patientId, warnings, canProceed: !warnings.some((w) => w.severity === 'SEVERE') };
  }

  async dispense(params: {
    prescriptionId?: string;
    patientId?: string;
    productId: string;
    quantity: number;
    pharmacistId: string;
    paymentMethod: PaymentMethod;
    branchId?: string;
    counsellingNotes?: string;
    substitutionConsent?: boolean;
    pharmacistPin?: string;
  }) {
    const product = await this.prisma.product.findUnique({ where: { id: params.productId } });
    if (!product) throw new NotFoundException('Product not found');

    if (params.patientId) {
      const check = await this.checkInteractions(params.patientId, [params.productId]);
      if (!check.canProceed) {
        throw new BadRequestException({ message: 'Drug interaction or allergy detected', warnings: check.warnings });
      }
    }

    const stock = await this.inventoryService.getProductStock(params.productId);
    if (stock < params.quantity) {
      throw new BadRequestException(`Insufficient stock. Available: ${stock}, requested: ${params.quantity}`);
    }

    const { deductions } = await this.inventoryService.deductStock(
      params.productId,
      params.quantity,
      params.pharmacistId,
      'DISPENSE',
      params.prescriptionId || 'OTC',
    );

    let controlledDrugLogId: string | undefined;
    if (product.scheduleClass !== ScheduleClass.NONE) {
      if (!params.pharmacistPin) {
        throw new BadRequestException('Pharmacist PIN required for controlled substances');
      }
      const log = await this.complianceService.logControlledDrugDispense({
        productId: params.productId,
        drugName: product.name,
        scheduleClass: product.scheduleClass,
        quantity: params.quantity,
        pharmacistId: params.pharmacistId,
        digitalSignature: params.pharmacistPin,
      });
      controlledDrugLogId = log.id;
    }

    const dispenseEvent = await this.prisma.dispenseEvent.create({
      data: {
        prescriptionId: params.prescriptionId,
        productId: params.productId,
        batchId: deductions[0]?.batchId,
        quantityDispensed: params.quantity,
        sellingPrice: product.sellingPrice,
        pharmacistId: params.pharmacistId,
        labelPrinted: true,
        counsellingNotes: params.counsellingNotes,
        substitutionConsent: params.substitutionConsent || false,
        controlledDrugLogId,
      },
      include: { product: true, pharmacist: { select: { fullName: true } } },
    });

    if (params.prescriptionId) {
      await this.prisma.prescription.update({
        where: { id: params.prescriptionId },
        data: { status: PrescriptionStatus.DISPENSED },
      });
    }

    await this.auditService.log({
      userId: params.pharmacistId,
      action: AuditAction.DISPENSE,
      tableName: 'dispense_events',
      recordId: dispenseEvent.id,
      newValue: { product: product.name, quantity: params.quantity },
    });

    return dispenseEvent;
  }

  async createOtcSale(params: {
    items: { productId: string; quantity: number }[];
    paymentMethod: PaymentMethod;
    cashierId: string;
    branchId?: string;
    patientId?: string;
    discount?: number;
  }) {
    const saleNumber = `SALE-${Date.now()}`;
    let subtotal = 0;
    const saleItems: {
      productId: string;
      batchId?: string;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
      costPrice: number;
    }[] = [];

    for (const item of params.items) {
      const product = await this.prisma.product.findUnique({
        where: { id: item.productId },
        include: { stockBatches: { where: { quantityRemaining: { gt: 0 } }, take: 1 } },
      });
      if (!product) throw new NotFoundException(`Product ${item.productId} not found`);

      const { deductions } = await this.inventoryService.deductStock(
        item.productId,
        item.quantity,
        params.cashierId,
        'SALE',
        saleNumber,
      );

      const lineTotal = Number(product.sellingPrice) * item.quantity;
      subtotal += lineTotal;
      saleItems.push({
        productId: item.productId,
        batchId: deductions[0]?.batchId,
        quantity: item.quantity,
        unitPrice: Number(product.sellingPrice),
        totalPrice: lineTotal,
        costPrice: Number(product.stockBatches[0]?.costPrice || 0),
      });
    }

    const discount = params.discount || 0;
    const vatAmount = (subtotal - discount) * 0.18;
    const total = subtotal - discount + vatAmount;

    const sale = await this.prisma.sale.create({
      data: {
        saleNumber,
        branchId: params.branchId,
        patientId: params.patientId,
        cashierId: params.cashierId,
        subtotal,
        discount,
        vatAmount,
        total,
        paymentMethod: params.paymentMethod,
        isOtc: true,
        items: { create: saleItems },
        payments: {
          create: { amount: total, method: params.paymentMethod },
        },
      },
      include: { items: { include: { product: true } }, payments: true },
    });

    return sale;
  }

  async getCounsellingPrompts(productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { category: true },
    });
    if (!product) throw new NotFoundException('Product not found');

    const prompts: Record<string, string[]> = {
      default: [
        'Take medication exactly as prescribed',
        'Complete the full course even if you feel better',
        'Store in a cool, dry place away from children',
        'Report any unusual side effects to your pharmacist or doctor',
      ],
      Antibiotics: [
        'Take at evenly spaced intervals',
        'Do not skip doses — this can cause resistance',
        'Avoid alcohol during treatment',
      ],
      'Controlled Substances': [
        'This is a controlled medicine — do not share with others',
        'Keep in a secure location',
        'Return unused medication to the pharmacy for safe disposal',
      ],
    };

    const category = product.category?.name || 'default';
    return {
      productName: product.name,
      prompts: prompts[category] || prompts.default,
    };
  }

  async getRecentDispenses(limit = 20) {
    return this.prisma.dispenseEvent.findMany({
      include: {
        product: true,
        pharmacist: { select: { fullName: true } },
        prescription: { include: { patient: true } },
      },
      orderBy: { dispensedAt: 'desc' },
      take: limit,
    });
  }

  async getDashboardStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [dispensedToday, salesToday, pendingPrescriptions] = await Promise.all([
      this.prisma.dispenseEvent.count({ where: { dispensedAt: { gte: today } } }),
      this.prisma.sale.count({ where: { createdAt: { gte: today } } }),
      this.prisma.prescription.count({ where: { status: PrescriptionStatus.PENDING } }),
    ]);

    return { dispensedToday, salesToday, pendingPrescriptions };
  }
}
