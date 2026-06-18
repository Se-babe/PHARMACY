import { Controller, Get, Post, Body, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ComplianceService } from './compliance.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Compliance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('compliance')
export class ComplianceController {
  constructor(private complianceService: ComplianceService) {}

  @Get('dashboard')
  getDashboard() {
    return this.complianceService.getDashboardStats();
  }

  @Get('controlled-register')
  @Roles(UserRole.ADMIN, UserRole.PHARMACIST, UserRole.MANAGER)
  getControlledRegister() {
    return this.complianceService.getControlledDrugRegister();
  }

  @Get('recalls')
  getRecalls() {
    return this.complianceService.getActiveRecalls();
  }

  @Get('inspection-pack')
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.PHARMACIST)
  getInspectionPack() {
    return this.complianceService.getInspectionRegisters();
  }

  @Post('recalls')
  @Roles(UserRole.ADMIN, UserRole.PHARMACIST, UserRole.MANAGER)
  createRecall(
    @Body() body: { productName: string; batchNumbers: string[]; reason: string; issuedBy?: string },
  ) {
    return this.complianceService.createDrugRecall(body);
  }
}
