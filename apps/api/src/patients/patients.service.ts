import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '@prisma/client';

@Injectable()
export class PatientsService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
  ) {}

  async findAll(search?: string) {
    return this.prisma.patient.findMany({
      where: {
        deletedAt: null,
        ...(search && {
          OR: [
            { fullName: { contains: search, mode: 'insensitive' } },
            { phoneNumber: { contains: search } },
            { nhifNumber: { contains: search } },
          ],
        }),
      },
      orderBy: { fullName: 'asc' },
      take: 100,
    });
  }

  async findOne(id: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id, deletedAt: null },
      include: {
        prescriptions: {
          include: { items: true, prescriber: true },
          orderBy: { receivedDate: 'desc' },
        },
        labResults: { orderBy: { recordedAt: 'desc' } },
        adherenceRecords: { orderBy: { expectedDate: 'desc' }, take: 20 },
        refillReminders: { orderBy: { dueDate: 'asc' } },
      },
    });
    if (!patient) throw new NotFoundException('Patient not found');
    return patient;
  }

  async create(data: {
    fullName: string;
    dateOfBirth?: Date;
    sex?: string;
    phoneNumber?: string;
    email?: string;
    insuranceId?: string;
    nhifNumber?: string;
    chronicConditions?: string[];
    knownAllergies?: string[];
    nextOfKinName?: string;
    nextOfKinPhone?: string;
    consentMethod?: string;
    createdBy?: string;
  }) {
    const patient = await this.prisma.patient.create({
      data: {
        ...data,
        consentDate: new Date(),
      },
    });

    await this.auditService.log({
      userId: data.createdBy,
      action: AuditAction.CREATE,
      tableName: 'patients',
      recordId: patient.id,
      newValue: { fullName: patient.fullName },
    });

    return patient;
  }

  async getMedicationHistory(patientId: string) {
    return this.prisma.dispenseEvent.findMany({
      where: { prescription: { patientId } },
      include: {
        product: true,
        pharmacist: { select: { fullName: true } },
        prescription: { include: { prescriber: true } },
      },
      orderBy: { dispensedAt: 'desc' },
    });
  }

  async addLabResult(patientId: string, data: { testName: string; value: string; unit?: string; notes?: string }) {
    return this.prisma.labResult.create({
      data: { patientId, ...data },
    });
  }

  async getNonAdherentPatients() {
    const records = await this.prisma.adherenceRecord.findMany({
      where: { isAdherent: false, expectedDate: { lte: new Date() } },
      include: { patient: true },
      orderBy: { expectedDate: 'desc' },
    });
    return records;
  }

  async scheduleRefillReminder(patientId: string, productName: string, dueDate: Date) {
    return this.prisma.refillReminder.create({
      data: { patientId, productName, dueDate },
    });
  }

  async getDashboardStats() {
    const [total, withChronic, nonAdherent] = await Promise.all([
      this.prisma.patient.count({ where: { deletedAt: null } }),
      this.prisma.patient.count({ where: { deletedAt: null, NOT: { chronicConditions: { equals: [] } } } }),
      this.getNonAdherentPatients().then((r) => r.length),
    ]);
    return { total, withChronic, nonAdherent };
  }
}
