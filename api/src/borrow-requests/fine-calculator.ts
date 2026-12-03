const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const DEFAULT_FINE_RATE_PER_DAY = 1.0;

function toUtcMidnightMs(value: Date | string): number {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid date provided to calculateFine');
  }
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/**
 * Computes the overdue fine in currency units based on full calendar days
 * elapsed after `dueDate` up to `returnDate`.
 */
export function calculateFine(
  dueDate: Date | string,
  returnDate: Date | string,
  ratePerDay: number = DEFAULT_FINE_RATE_PER_DAY,
): number {
  if (!Number.isFinite(ratePerDay) || ratePerDay < 0) {
    throw new Error('ratePerDay must be a non-negative finite number');
  }

  const dueMidnight = toUtcMidnightMs(dueDate);
  const returnMidnight = toUtcMidnightMs(returnDate);

  if (returnMidnight <= dueMidnight) {
    return 0;
  }

  const daysLate = Math.round((returnMidnight - dueMidnight) / MS_PER_DAY);
  return Math.round(daysLate * ratePerDay * 100) / 100;
}
