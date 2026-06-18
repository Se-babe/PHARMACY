import { Controller, Get, Post, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PatientsService } from './patients.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Patients')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('patients')
export class PatientsController {
  constructor(private patientsService: PatientsService) {}

  @Get()
  findAll(@Query('search') search?: string) {
    return this.patientsService.findAll(search);
  }

  @Get('dashboard')
  getDashboard() {
    return this.patientsService.getDashboardStats();
  }

  @Get('non-adherent')
  @Roles(UserRole.PHARMACIST, UserRole.MANAGER, UserRole.ADMIN)
  getNonAdherent() {
    return this.patientsService.getNonAdherentPatients();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.patientsService.findOne(id);
  }

  @Get(':id/medication-history')
  getMedicationHistory(@Param('id') id: string) {
    return this.patientsService.getMedicationHistory(id);
  }

  @Post()
  @Roles(UserRole.PHARMACIST, UserRole.TECHNICIAN, UserRole.ADMIN, UserRole.CASHIER)
  create(@Body() body: Record<string, unknown>, @Req() req: { user: { id: string } }) {
    return this.patientsService.create({ ...body, createdBy: req.user.id } as Parameters<PatientsService['create']>[0]);
  }

  @Post(':id/lab-results')
  @Roles(UserRole.PHARMACIST, UserRole.ADMIN)
  addLabResult(@Param('id') id: string, @Body() body: { testName: string; value: string; unit?: string; notes?: string }) {
    return this.patientsService.addLabResult(id, body);
  }

  @Post(':id/refill-reminder')
  @Roles(UserRole.PHARMACIST, UserRole.ADMIN)
  scheduleReminder(
    @Param('id') id: string,
    @Body() body: { productName: string; dueDate: string },
  ) {
    return this.patientsService.scheduleRefillReminder(id, body.productName, new Date(body.dueDate));
  }
}
