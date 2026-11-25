export const callbacksSchema = `CREATE TABLE IF NOT EXISTS callbacks (
  id INTEGER PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  sector TEXT,
  company TEXT,
  comments TEXT,
  email TEXT,
  location TEXT
) STRICT;`;

export const addCallbackLocation = 'ALTER TABLE callbacks ADD COLUMN location TEXT';
export const insertCallback = 'INSERT INTO callbacks (created_at, name, phone, sector, company, comments, email, location) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';

const madridClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
  fractionalSecondDigits: 3, hourCycle: 'h23', timeZoneName: 'longOffset',
});

export function madridTimestamp(date = new Date()) {
  const parts = Object.fromEntries(madridClock.formatToParts(date).map(({ type, value }) => [type, value]));
  const { year, month, day, hour, minute, second, fractionalSecond, timeZoneName } = parts;
  return `${year}-${month}-${day}T${hour}:${minute}:${second}.${fractionalSecond}${timeZoneName.slice(3)}`;
}

export function callbackParameters({ name, phone, sector, company, comments, email, location = null, createdAt = madridTimestamp() }) {
  return [createdAt, name, phone, sector, company, comments, email, location];
}
