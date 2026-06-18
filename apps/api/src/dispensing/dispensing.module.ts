import { Module } from '@nestjs/common';
import { DispensingService } from './dispensing.service';
import { DispensingController } from './dispensing.controller';
import { InventoryModule } from '../inventory/inventory.module';
import { ComplianceModule } from '../compliance/compliance.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [InventoryModule, ComplianceModule, AuditModule],
  providers: [DispensingService],
  controllers: [DispensingController],
  exports: [DispensingService],
})
export class DispensingModule {}
