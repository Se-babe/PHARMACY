import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '@prisma/client';

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private notificationsService: NotificationsService) {}

  @Post('sms')
  @Roles(UserRole.ADMIN, UserRole.PHARMACIST, UserRole.MANAGER)
  sendSms(@Body() body: { to: string; message: string }) {
    return this.notificationsService.sendSms(body.to, body.message);
  }

  @Post('refill-reminder/:id')
  @Roles(UserRole.ADMIN, UserRole.PHARMACIST)
  sendRefillReminder(@Body() body: { reminderId: string }) {
    return this.notificationsService.sendRefillReminder(body.reminderId);
  }
}
