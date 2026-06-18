import { Controller, Get, Post, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ProcurementService } from './procurement.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole, POStatus } from '@prisma/client';

@ApiTags('Procurement')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('procurement')
export class ProcurementController {
  constructor(private procurementService: ProcurementService) {}

  @Get('suppliers')
  getSuppliers() {
    return this.procurementService.findAllSuppliers();
  }

  @Get('purchase-orders')
  getPOs(@Query('status') status?: POStatus) {
    return this.procurementService.findAllPOs(status);
  }

  @Get('dashboard')
  getDashboard() {
    return this.procurementService.getDashboardStats();
  }

  @Get('price-comparison')
  comparePrices(@Query('product') product: string) {
    return this.procurementService.comparePrices(product);
  }

  @Post('purchase-orders/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.PHARMACIST)
  approvePO(@Param('id') id: string, @Req() req: { user: { id: string; role: string } }) {
    return this.procurementService.approvePO(id, req.user.id, req.user.role);
  }

  @Post('goods-received')
  @Roles(UserRole.PROCUREMENT, UserRole.ADMIN, UserRole.MANAGER)
  receiveGoods(
    @Body()
    body: {
      purchaseOrderId: string;
      items: { productId: string; quantity: number; batchNumber: string; expiryDate: string; costPrice: number }[];
    },
    @Req() req: { user: { id: string } },
  ) {
    return this.procurementService.receiveGoods({
      purchaseOrderId: body.purchaseOrderId,
      items: body.items.map((i) => ({ ...i, expiryDate: new Date(i.expiryDate) })),
      receivedById: req.user.id,
    });
  }

  @Post('invoices/:id/match')
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.PROCUREMENT)
  threeWayMatch(@Param('id') id: string) {
    return this.procurementService.threeWayMatch(id);
  }
}
