const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getMonthKeyFromISO(isoDate: string): string {
  if (!isoDate || isoDate.length < 7) return getCurrentMonthKey();
  return isoDate.slice(0, 7);
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const month = (Number(mStr) || 1) - 1;
  const date = new Date(year, month + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const monthIdx = (Number(mStr) || 1) - 1;
  const mon = MONTHS_SHORT[monthIdx] || 'Jan';
  return `${mon} ${year}`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  const day = parts[2].padStart(2, '0');
  const mon = MONTHS_SHORT[monthIdx] || 'Jan';
  return `${day} ${mon} ${year}`;
}

export function addMonthsToISO(isoDate: string, monthsToAdd: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) {
    return getTodayISO();
  }
  const [year, month, day] = parts;
  const targetMonthIndex = month - 1 + monthsToAdd;
  const targetDate = new Date(year, targetMonthIndex, 1);
  const daysInTargetMonth = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth() + 1,
    0,
  ).getDate();
  const clampedDay = Math.min(day, daysInTargetMonth);
  const finalY = targetDate.getFullYear();
  const finalM = String(targetDate.getMonth() + 1).padStart(2, '0');
  const finalD = String(clampedDay).padStart(2, '0');
  return `${finalY}-${finalM}-${finalD}`;
}

export function formatINR(amount: number, masked = false, showSign = false): string {
  if (masked) {
    return '₹••••••';
  }
  const absVal = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(absVal);

  if (amount < 0) {
    return `-₹${formatted}`;
  }
  if (showSign && amount > 0) {
    return `+₹${formatted}`;
  }
  return `₹${formatted}`;
}

export function formatCompactChannel(parts: Array<string | undefined>): string {
  return parts.filter((p) => p && p.trim().length > 0).join(' • ');
}

// Calendar-day difference avoids DST and timezone shifts in EMI countdowns.
export function formatEmiCountdown(dueDate: string, today = getTodayISO()): string {
  const days = Math.round((Date.parse(dueDate + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000);
  if (!Number.isFinite(days)) return 'Date unavailable';
  if (days === 0) return 'Due today';
  if (days < 0) return `${Math.abs(days)} day${days===-1?'':'s'} overdue`;
  return `Due in ${days} day${days===1?'':'s'}`;
}
