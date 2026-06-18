import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('analytics')
export class AnalyticsController {
  constructor(private analyticsService: AnalyticsService) {}

  @Get('overview')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  getOverview() {
    return this.analyticsService.getOverview();
  }

  @Get('dashboard')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  getDashboard() {
    return this.analyticsService.getDashboardStats();
  }

  @Get('top-products')
  getTopProducts(@Query('limit') limit?: string) {
    return this.analyticsService.getTopProducts(limit ? parseInt(limit, 10) : 10);
  }

  @Get('slow-movers')
  getSlowMovers(@Query('days') days?: string) {
    return this.analyticsService.getSlowMovers(days ? parseInt(days, 10) : 90);
  }

  @Get('prescriber-patterns')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  getPrescriberPatterns() {
    return this.analyticsService.getPrescriberPatterns();
  }

  @Get('revenue-by-method')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  getRevenueByMethod() {
    return this.analyticsService.getRevenueByPaymentMethod();
  }
}
