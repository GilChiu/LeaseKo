import { MaintenanceStatus } from '../../maintenance/domain/entities/maintenance-request.entity';

/** Small, dependency-free email templates for each notification type. */

export function invoiceReminderTemplate(input: {
  invoiceNumber: string;
  amount: number;
  dueDate: Date;
}): { subject: string; body: string } {
  const due = input.dueDate.toISOString().slice(0, 10);
  return {
    subject: `Reminder: invoice ${input.invoiceNumber} is due`,
    body: `Your invoice ${input.invoiceNumber} for ${input.amount.toLocaleString()} is due on ${due}. Please arrange payment.`,
  };
}

export function maintenanceUpdateTemplate(input: {
  title: string;
  status: MaintenanceStatus;
}): { subject: string; body: string } {
  const readable = input.status.replace('_', ' ').toLowerCase();
  return {
    subject: `Maintenance update: ${input.title}`,
    body: `Your maintenance request "${input.title}" is now ${readable}.`,
  };
}

export function leaseExpirationTemplate(input: {
  endDate: Date;
  daysRemaining: number;
}): { subject: string; body: string } {
  const end = input.endDate.toISOString().slice(0, 10);
  const soon =
    input.daysRemaining <= 0
      ? 'has reached its end date'
      : `expires in ${input.daysRemaining} day(s) (on ${end})`;
  return {
    subject: `Your lease ${soon.startsWith('has') ? 'has ended' : 'is expiring soon'}`,
    body: `Your lease ${soon}. Please contact your property manager to discuss renewal.`,
  };
}
