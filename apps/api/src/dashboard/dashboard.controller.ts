import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { InventoryService } from '../inventory/inventory.service';
import { DispensingService } from '../dispensing/dispensing.service';
import { PatientsService } from '../patients/patients.service';
import { ProcurementService } from '../procurement/procurement.service';
import { FinanceService } from '../finance/finance.service';
import { ComplianceService } from '../compliance/compliance.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { StaffService } from '../staff/staff.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(
    private inventory: InventoryService,
    private dispensing: DispensingService,
    private patients: PatientsService,
    private procurement: ProcurementService,
    private finance: FinanceService,
    private compliance: ComplianceService,
    private analytics: AnalyticsService,
    private staff: StaffService,
  ) {}

  @Get()
  async getOverview() {
    const [
      inventory,
      dispensing,
      patients,
      procurement,
      finance,
      compliance,
      analytics,
      staff,
    ] = await Promise.all([
      this.inventory.getDashboardStats(),
      this.dispensing.getDashboardStats(),
      this.patients.getDashboardStats(),
      this.procurement.getDashboardStats(),
      this.finance.getDashboardStats(),
      this.compliance.getDashboardStats(),
      this.analytics.getOverview(),
      this.staff.getDashboardStats(),
    ]);

    return {
      modules: {
        inventory,
        dispensing,
        patients,
        procurement,
        finance,
        compliance,
        analytics,
        staff,
      },
      generatedAt: new Date().toISOString(),
    };
  }
}
