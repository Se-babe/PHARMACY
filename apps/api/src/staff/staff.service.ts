import { Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.module';
import { UserRole } from '@prisma/client';

@Injectable()
export class StaffService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.staff.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        registrationNumber: true,
        registrationExpiry: true,
        phone: true,
        branchId: true,
        isActive: true,
        hiredDate: true,
        branch: true,
      },
      orderBy: { fullName: 'asc' },
    });
  }

  async findOne(id: string) {
    const staff = await this.prisma.staff.findFirst({
      where: { id, deletedAt: null },
      include: {
        branch: true,
        leaveRequests: { orderBy: { createdAt: 'desc' }, take: 10 },
        shifts: { orderBy: { startTime: 'desc' }, take: 10 },
        trainingRecords: { orderBy: { completedAt: 'desc' } },
      },
    });
    if (!staff) throw new NotFoundException('Staff not found');
    const { passwordHash, ...rest } = staff;
    return rest;
  }

  async create(data: {
    fullName: string;
    email: string;
    password: string;
    role: UserRole;
    registrationNumber?: string;
    registrationExpiry?: Date;
    phone?: string;
    branchId?: string;
  }) {
    const passwordHash = await bcrypt.hash(data.password, 10);
    const { password, ...rest } = data;
    return this.prisma.staff.create({
      data: { ...rest, passwordHash },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        registrationNumber: true,
        isActive: true,
      },
    });
  }

  async getExpiringLicences(days = 60) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() + days);
    return this.prisma.staff.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        registrationExpiry: { lte: cutoff },
        role: { in: [UserRole.PHARMACIST, UserRole.TECHNICIAN] },
      },
      select: {
        id: true,
        fullName: true,
        role: true,
        registrationNumber: true,
        registrationExpiry: true,
      },
    });
  }

  async getUserActivity(userId: string) {
    return this.prisma.auditLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async getDashboardStats() {
    const [total, pharmacists, expiringLicences] = await Promise.all([
      this.prisma.staff.count({ where: { deletedAt: null, isActive: true } }),
      this.prisma.staff.count({ where: { role: UserRole.PHARMACIST, isActive: true } }),
      this.getExpiringLicences().then((s) => s.length),
    ]);
    return { total, pharmacists, expiringLicences };
  }
}
