// Time at the venue, whatever clock the guest's phone is set to.

// Calendar days from the wedding day (negative before it) and minutes from
// its midnight. Compares dates, so daylight saving never shifts a day.
export function weddingTime({weddingDate, timeZone}, now = new Date()) {
  const local = Object.fromEntries(new Intl.DateTimeFormat('sv-SE', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map(part => [part.type, part.value]))
  const days = (Date.parse([local.year, local.month, local.day].join('-')) - Date.parse(weddingDate)) / 86400000
  return {days, minutes: days * 1440 + Number(local.hour) * 60 + Number(local.minute)}
}

// Minutes from midnight for times in programme order. An earlier time than
// the one before belongs to the next day.
export function scheduleMinutes(times) {
  let previous = -1, day = 0
  return times.map(time => {
    const [hours, minutes] = time.split(':').map(Number)
    const value = hours * 60 + minutes
    if (value < previous) day++
    previous = value
    return day * 1440 + value
  })
}
