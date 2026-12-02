/** Слоты времени с шагом 30 минут в интервале [open, close). */
export function timeSlots(openTime: string, closeTime: string, stepMinutes = 30): string[] {
  const toMin = (value: string) => {
    const [h, m] = value.split(':').map(Number);
    return h * 60 + m;
  };
  const format = (total: number) => {
    const h = Math.floor(total / 60);
    const m = total % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };
  const open = toMin(openTime || '09:00');
  const close = toMin(closeTime || '21:00');
  if (!(close > open)) return [];
  const slots: string[] = [];
  for (let t = open; t < close; t += stepMinutes) slots.push(format(t));
  return slots;
}

export function maxHourlyDurationHours(openTime: string, closeTime: string, startTime: string): number {
  const toMin = (value: string) => {
    const [h, m] = value.split(':').map(Number);
    return h * 60 + m;
  };
  const remaining = toMin(closeTime || '21:00') - toMin(startTime || openTime || '09:00');
  return Math.max(1, Math.floor(remaining / 60));
}
