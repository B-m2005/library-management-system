import { calculateFine } from './fine-calculator.js';

describe('calculateFine', () => {
  it('returns 0 when a book is returned on time (on or before the due date)', () => {
    const dueDate = new Date('2026-12-10T00:00:00.000Z');
    const sameDayReturn = new Date('2026-12-10T18:30:00.000Z');
    const earlyReturn = new Date('2026-12-08T12:00:00.000Z');

    expect(calculateFine(dueDate, sameDayReturn, 1.5)).toBe(0);
    expect(calculateFine(dueDate, earlyReturn, 1.5)).toBe(0);
  });

  it('calculates the overdue fine when a book is returned late', () => {
    const dueDate = new Date('2026-12-10T00:00:00.000Z');
    const lateReturn = new Date('2026-12-14T09:15:00.000Z');

    expect(calculateFine(dueDate, lateReturn, 1.5)).toBe(6);
    expect(calculateFine('2026-12-01', '2026-12-04', 0.5)).toBe(1.5);
  });

  it('uses the default daily rate when ratePerDay is omitted', () => {
    expect(calculateFine('2026-12-01', '2026-12-03')).toBe(2);
  });

  it('throws on invalid dates or negative rates', () => {
    expect(() => calculateFine('not-a-date', '2026-12-03', 1)).toThrow();
    expect(() => calculateFine('2026-12-01', '2026-12-03', -1)).toThrow();
  });
});
