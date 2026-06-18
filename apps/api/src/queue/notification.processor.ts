import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';
import { NotificationsService } from '../notifications/notifications.service';

@Processor('notifications')
export class NotificationProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationProcessor.name);

  constructor(private notificationsService: NotificationsService) {
    super();
  }

  async process(job: Job) {
    this.logger.log(`Processing job ${job.name}: ${job.id}`);

    switch (job.name) {
      case 'send-sms':
        return this.notificationsService.sendSms(job.data.to, job.data.message);
      case 'refill-reminder':
        return this.notificationsService.sendRefillReminder(job.data.reminderId);
      case 'expiry-alert':
        return this.notificationsService.sendExpiryAlert(
          job.data.productName,
          job.data.batchNumber,
          job.data.daysUntilExpiry,
          job.data.phone,
        );
      default:
        this.logger.warn(`Unknown job: ${job.name}`);
    }
  }
}
