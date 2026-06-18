import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard.controller';
import { InventoryModule } from '../inventory/inventory.module';
import { DispensingModule } from '../dispensing/dispensing.module';
import { PatientsModule } from '../patients/patients.module';
import { ProcurementModule } from '../procurement/procurement.module';
import { FinanceModule } from '../finance/finance.module';
import { ComplianceModule } from '../compliance/compliance.module';
import { AnalyticsModule } from '../analytics/analytics.module';
import { StaffModule } from '../staff/staff.module';

@Module({
  imports: [
    InventoryModule,
    DispensingModule,
    PatientsModule,
    ProcurementModule,
    FinanceModule,
    ComplianceModule,
    AnalyticsModule,
    StaffModule,
  ],
  controllers: [DashboardController],
})
export class DashboardModule {}
