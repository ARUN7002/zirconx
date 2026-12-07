import { Reminder, RecurrenceRule } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;

export function getNextOccurrence(from: number, rule: RecurrenceRule): number {
  const d = new Date(from);
  const step = Math.max(1, rule.interval || 1);
  let unit: 'days' | 'weeks' | 'months';

  if (rule.frequency === 'daily') unit = 'days';
  else if (rule.frequency === 'weekly') unit = 'weeks';
  else if (rule.frequency === 'monthly') unit = 'months';
  else unit = rule.intervalUnit || 'days';

  if (unit === 'months') {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + step);
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, lastDay));
    return d.getTime();
  }

  d.setDate(d.getDate() + (unit === 'weeks' ? 7 * step : step));
  return d.getTime();
}

export function buildOccurrenceId(parentId: string, occurrence: number): string {
  return parentId + '_' + occurrence;
}

export function generateNextReminder(
  reminder: Reminder,
  existingIds: Set<string>,
  now: number = Date.now()
): Reminder | null {
  const rule = reminder.recurrence;
  if (!rule) return null;

  const parentId = reminder.parentReminderId || reminder.id;
  let next = getNextOccurrence(reminder.occurrenceTimestamp || reminder.dueTimestamp, rule);

  // Skip missed occurrences so we never create reminders in the past
  while (next <= now) {
    next = getNextOccurrence(next, rule);
  }

  if (rule.endsAt && next > rule.endsAt) return null;

  const id = buildOccurrenceId(parentId, next);
  if (existingIds.has(id)) return null;

  return {
    ...reminder,
    id,
    parentReminderId: parentId,
    occurrenceTimestamp: next,
    dueTimestamp: next,
    createdAt: now,
    status: 'active',
    snoozeCount: 0,
  };
}