import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { NotificationProcessor } from './notification.processor';
import { QueueService } from './queue.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'notifications' }),
    NotificationsModule,
  ],
  providers: [NotificationProcessor, QueueService],
  exports: [QueueService],
})
export class QueueModule {}
