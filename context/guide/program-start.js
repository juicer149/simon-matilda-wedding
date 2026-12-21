import config from '../../prototype/config.js';

export const wedding = Object.freeze(config.wedding);

export function renderWeddingDates(page) {
  const date = new Date(wedding.date);
  for (const field of page.querySelectorAll('time[data-wedding-date]')) {
    const dateStyle = field.dataset.weddingDate === 'weekday' ? 'full' : 'long';
    const label = date.toLocaleDateString('sv-SE', { dateStyle, timeZone: 'UTC' });
    field.dateTime = wedding.date;
    field.textContent = label[0].toUpperCase() + label.slice(1);
  }
}

const venueClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: wedding.timeZone,
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

export function weddingTime(now = new Date()) {
  const local = Object.fromEntries(venueClock.formatToParts(now).map(p => [p.type, p.value]));
  const date = [local.year, local.month, local.day].join('-');
  // Compare calendar dates, independently of daylight saving transitions.
  const dayOffset = (Date.parse(date) - Date.parse(wedding.date)) / 86400000;
  return { dayOffset, minutes: dayOffset * 1440 + Number(local.hour) * 60 + Number(local.minute) };
}

// Times are in programme order. A drop in wall time marks midnight.
export function programStart(times, now = new Date()) {
  const { dayOffset, minutes } = weddingTime(now);
  if (dayOffset < 0 || dayOffset > 1) return 0;

  let previous = 0;
  let offset = 0;
  let current = 0;
  for (const [index, time] of times.entries()) {
    const [hour, minute] = time.split('.').map(Number);
    const start = hour * 60 + minute;
    if (start < previous) offset += 1440;
    if (offset + start > minutes) break;
    current = index;
    previous = start;
  }
  return current;
}
