import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StaffService } from './staff.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Staff')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('staff')
export class StaffController {
  constructor(private staffService: StaffService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  findAll() {
    return this.staffService.findAll();
  }

  @Get('dashboard')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  getDashboard() {
    return this.staffService.getDashboardStats();
  }

  @Get('expiring-licences')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  getExpiringLicences() {
    return this.staffService.getExpiringLicences();
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  findOne(@Param('id') id: string) {
    return this.staffService.findOne(id);
  }

  @Get(':id/activity')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  getActivity(@Param('id') id: string) {
    return this.staffService.getUserActivity(id);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(
    @Body()
    body: {
      fullName: string;
      email: string;
      password: string;
      role: UserRole;
      registrationNumber?: string;
      registrationExpiry?: string;
      phone?: string;
      branchId?: string;
    },
  ) {
    return this.staffService.create({
      ...body,
      registrationExpiry: body.registrationExpiry ? new Date(body.registrationExpiry) : undefined,
    });
  }
}
