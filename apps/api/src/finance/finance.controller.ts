import { Controller, Get, Post, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FinanceService } from './finance.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole, ClaimStatus } from '@prisma/client';

@ApiTags('Finance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('finance')
export class FinanceController {
  constructor(private financeService: FinanceService) {}

  @Get('dashboard')
  getDashboard() {
    return this.financeService.getDashboardStats();
  }

  @Get('daily-revenue')
  getDailyRevenue(@Query('date') date?: string) {
    return this.financeService.getDailyRevenue(date ? new Date(date) : undefined);
  }

  @Get('insurance-claims')
  getClaims(@Query('status') status?: ClaimStatus) {
    return this.financeService.getInsuranceClaims(status);
  }

  @Get('profit-margins')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  getMargins() {
    return this.financeService.getProfitMargins();
  }

  @Get('payables')
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.PROCUREMENT)
  getPayables() {
    return this.financeService.getOutstandingPayables();
  }

  @Post('insurance-claims')
  @Roles(UserRole.CASHIER, UserRole.PHARMACIST, UserRole.ADMIN)
  submitClaim(@Body() body: { dispenseEventId?: string; saleId?: string; insurerName: string; amountClaimed: number }) {
    return this.financeService.submitClaim(body);
  }

  @Post('insurance-claims/:id/status')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  updateClaimStatus(
    @Param('id') id: string,
    @Body() body: { status: ClaimStatus; approvedAmount?: number; rejectionReason?: string },
  ) {
    return this.financeService.updateClaimStatus(id, body.status, body.approvedAmount, body.rejectionReason);
  }

  @Post('till-reconciliation')
  @Roles(UserRole.CASHIER, UserRole.MANAGER, UserRole.ADMIN)
  reconcileTill(
    @Body()
    body: {
      branchId?: string;
      expectedCash: number;
      actualCash: number;
      expectedMobile: number;
      actualMobile: number;
      notes?: string;
    },
    @Req() req: { user: { id: string } },
  ) {
    return this.financeService.reconcileTill({ ...body, reconciledBy: req.user.id });
  }
}
