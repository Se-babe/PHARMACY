import { Controller, Get, Post, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DispensingService } from './dispensing.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole, PaymentMethod } from '@prisma/client';

@ApiTags('Dispensing')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('dispensing')
export class DispensingController {
  constructor(private dispensingService: DispensingService) {}

  @Get('dashboard')
  getDashboard() {
    return this.dispensingService.getDashboardStats();
  }

  @Get('recent')
  getRecent(@Query('limit') limit?: string) {
    return this.dispensingService.getRecentDispenses(limit ? parseInt(limit, 10) : 20);
  }

  @Get('counselling/:productId')
  getCounselling(@Param('productId') productId: string) {
    return this.dispensingService.getCounsellingPrompts(productId);
  }

  @Post('check-interactions')
  @Roles(UserRole.PHARMACIST, UserRole.TECHNICIAN, UserRole.ADMIN)
  checkInteractions(@Body() body: { patientId: string; productIds: string[] }) {
    return this.dispensingService.checkInteractions(body.patientId, body.productIds);
  }

  @Post('dispense')
  @Roles(UserRole.PHARMACIST, UserRole.ADMIN)
  dispense(
    @Body()
    body: {
      prescriptionId?: string;
      patientId?: string;
      productId: string;
      quantity: number;
      paymentMethod: PaymentMethod;
      branchId?: string;
      counsellingNotes?: string;
      substitutionConsent?: boolean;
      pharmacistPin?: string;
    },
    @Req() req: { user: { id: string } },
  ) {
    return this.dispensingService.dispense({
      ...body,
      pharmacistId: req.user.id,
    });
  }

  @Post('otc-sale')
  @Roles(UserRole.CASHIER, UserRole.PHARMACIST, UserRole.TECHNICIAN, UserRole.ADMIN)
  createOtcSale(
    @Body()
    body: {
      items: { productId: string; quantity: number }[];
      paymentMethod: PaymentMethod;
      branchId?: string;
      patientId?: string;
      discount?: number;
    },
    @Req() req: { user: { id: string } },
  ) {
    return this.dispensingService.createOtcSale({
      ...body,
      cashierId: req.user.id,
    });
  }
}
