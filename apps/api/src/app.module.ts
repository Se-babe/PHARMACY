import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { InventoryModule } from './inventory/inventory.module';
import { DispensingModule } from './dispensing/dispensing.module';
import { PatientsModule } from './patients/patients.module';
import { ProcurementModule } from './procurement/procurement.module';
import { FinanceModule } from './finance/finance.module';
import { ComplianceModule } from './compliance/compliance.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { StaffModule } from './staff/staff.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AuditModule } from './audit/audit.module';
import { QueueModule } from './queue/queue.module';
import { DashboardModule } from './dashboard/dashboard.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
      },
    }),
    PrismaModule,
    AuthModule,
    InventoryModule,
    DispensingModule,
    PatientsModule,
    ProcurementModule,
    FinanceModule,
    ComplianceModule,
    AnalyticsModule,
    StaffModule,
    NotificationsModule,
    AuditModule,
    QueueModule,
    DashboardModule,
  ],
})
export class AppModule {}
