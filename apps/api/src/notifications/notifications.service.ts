import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.module';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private africasTalking: { SMS: { send: (opts: { to: string[]; message: string; from?: string }) => Promise<unknown> } } | null = null;

  constructor(
    private config: ConfigService,
    private prisma: PrismaService,
  ) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const AfricasTalking = require('africastalking')({
        apiKey: this.config.get('AFRICASTALKING_API_KEY') || 'sandbox',
        username: this.config.get('AFRICASTALKING_USERNAME') || 'sandbox',
      });
      this.africasTalking = AfricasTalking;
    } catch {
      this.logger.warn('Africa\'s Talking SDK not configured — SMS will be logged only');
    }
  }

  async sendSms(to: string, message: string) {
    const senderId = this.config.get('AFRICASTALKING_SENDER_ID') || 'PHARMACY';

    if (!this.africasTalking || this.config.get('AFRICASTALKING_API_KEY') === 'your-api-key') {
      this.logger.log(`[SMS MOCK] To: ${to} | Message: ${message}`);
      return { success: true, mock: true, to, message };
    }

    try {
      const result = await this.africasTalking!.SMS.send({
        to: [to.startsWith('+') ? to : `+256${to.replace(/^0/, '')}`],
        message,
        from: senderId,
      });
      return { success: true, result };
    } catch (error) {
      this.logger.error('SMS send failed', error);
      throw error;
    }
  }

  async sendRefillReminder(reminderId: string) {
    const reminder = await this.prisma.refillReminder.findUnique({
      where: { id: reminderId },
      include: { patient: true },
    });
    if (!reminder?.patient.phoneNumber) return null;

    const message = `Dear ${reminder.patient.fullName}, your ${reminder.productName} prescription refill is due on ${reminder.dueDate.toDateString()}. Visit us to collect. - Pharmacy PMS`;

    const result = await this.sendSms(reminder.patient.phoneNumber, message);

    await this.prisma.refillReminder.update({
      where: { id: reminderId },
      data: { sentAt: new Date(), status: 'SENT' },
    });

    return result;
  }

  async sendExpiryAlert(productName: string, batchNumber: string, daysUntilExpiry: number, phone: string) {
    const message = `STOCK ALERT: ${productName} (Batch ${batchNumber}) expires in ${daysUntilExpiry} days. Review inventory.`;
    return this.sendSms(phone, message);
  }
}
