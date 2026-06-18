import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class QueueService {
  constructor(@InjectQueue('notifications') private notificationQueue: Queue) {}

  async queueSms(to: string, message: string) {
    return this.notificationQueue.add('send-sms', { to, message });
  }

  async queueRefillReminder(reminderId: string) {
    return this.notificationQueue.add('refill-reminder', { reminderId });
  }

  async queueExpiryAlert(data: {
    productName: string;
    batchNumber: string;
    daysUntilExpiry: number;
    phone: string;
  }) {
    return this.notificationQueue.add('expiry-alert', data);
  }

  async scheduleWeeklyReport(recipients: string[]) {
    return this.notificationQueue.add(
      'weekly-report',
      { recipients },
      { repeat: { pattern: '0 8 * * 1' } },
    );
  }
}
