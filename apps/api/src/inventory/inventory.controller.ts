import { Controller, Get, Post, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Inventory')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('inventory')
export class InventoryController {
  constructor(private inventoryService: InventoryService) {}

  @Get('products')
  findAll(@Query('search') search?: string) {
    return this.inventoryService.findAllProducts(search);
  }

  @Get('products/:id')
  findOne(@Param('id') id: string) {
    return this.inventoryService.getProduct(id);
  }

  @Get('stock-levels')
  getStockLevels() {
    return this.inventoryService.getStockLevels();
  }

  @Get('expiry-alerts')
  getExpiryAlerts(@Query('days') days?: string) {
    return this.inventoryService.getExpiryAlerts(days ? parseInt(days, 10) : 90);
  }

  @Get('dead-stock')
  getDeadStock(@Query('days') days?: string) {
    return this.inventoryService.getDeadStock(days ? parseInt(days, 10) : 90);
  }

  @Get('controlled-register')
  @Roles(UserRole.ADMIN, UserRole.PHARMACIST, UserRole.MANAGER)
  getControlledRegister() {
    return this.inventoryService.getControlledSubstanceRegister();
  }

  @Get('categories')
  getCategories() {
    return this.inventoryService.getCategories();
  }

  @Get('dashboard')
  getDashboard() {
    return this.inventoryService.getDashboardStats();
  }

  @Post('wastage')
  @Roles(UserRole.ADMIN, UserRole.PHARMACIST, UserRole.MANAGER)
  recordWastage(
    @Body() body: { batchId: string; quantity: number; reason: string },
    @Req() req: { user: { id: string } },
  ) {
    return this.inventoryService.recordWastage(
      body.batchId,
      body.quantity,
      body.reason,
      req.user.id,
    );
  }

  @Post('cold-chain')
  @Roles(UserRole.ADMIN, UserRole.PHARMACIST, UserRole.TECHNICIAN)
  logColdChain(
    @Body() body: { batchId: string; temperature: number; notes?: string },
    @Req() req: { user: { id: string } },
  ) {
    return this.inventoryService.logColdChain(
      body.batchId,
      body.temperature,
      req.user.id,
      body.notes,
    );
  }
}
