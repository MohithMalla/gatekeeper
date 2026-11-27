/**
 * IST (Indian Standard Time, UTC+05:30) utility helpers.
 * Ensures vendors select and view timestamps in IST without timezone confusion,
 * while seamlessly converting to ISO 8601 UTC for backend and SCADA synchronization.
 */

export function getNowISTInputString(date = new Date()): string {
  // Format current date into Asia/Kolkata
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '11';
  const d = parts.find((p) => p.type === 'day')?.value || '24';
  const h = parts.find((p) => p.type === 'hour')?.value || '00';
  const min = parts.find((p) => p.type === 'minute')?.value || '00';
  return `${y}-${m}-${d}T${h}:${min}`;
}

export function parseISTInputToUTC(istString: string): string {
  if (!istString) return new Date().toISOString();
  // Append +05:30 so JavaScript parser knows it is strictly Indian Standard Time
  const withOffset = istString.includes('+') ? istString : `${istString}:00+05:30`;
  const d = new Date(withOffset);
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

export function formatToIST(dateStr: string | Date): string {
  try {
    const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
    if (isNaN(d.getTime())) return String(dateStr);
    return (
      d.toLocaleString('en-US', {
        timeZone: 'Asia/Kolkata',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }) + ' IST'
    );
  } catch {
    return String(dateStr);
  }
}

export function formatTimeISTShort(dateStr: string | Date): string {
  try {
    const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
    if (isNaN(d.getTime())) return String(dateStr);
    return (
      d.toLocaleString('en-US', {
        timeZone: 'Asia/Kolkata',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }) + ' IST'
    );
  } catch {
    return String(dateStr);
  }
}
