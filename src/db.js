import { DatabaseSync } from 'node:sqlite';

// Demo catcher network (seed data — clearly a demonstration roster, not real
// people; phone numbers are fictional 04xx placeholders). Licensed catchers
// only; `venomous` = licensed/equipped for venomous species.
export const SEED_CATCHERS = [
  { id: 'catcher-mia', name: 'Mia Torres', region: 'melbourne-inner', suburbs: 'carlton fitzroy brunswick richmond collingwood northcote footscray melbourne cbd', eta_min: 25, phone: '+61 400 000 101', venomous: 1 },
  { id: 'catcher-dave', name: 'Dave Nguyen', region: 'melbourne-north', suburbs: 'preston reservoir coburg thomastown epping lalor bundoora', eta_min: 35, phone: '+61 400 000 102', venomous: 1 },
  { id: 'catcher-sarah', name: 'Sarah Okafor', region: 'melbourne-east', suburbs: 'box hill ringwood doncaster balwyn camberwell hawthorn kew', eta_min: 40, phone: '+61 400 000 103', venomous: 1 },
  { id: 'catcher-jack', name: 'Jack Murphy', region: 'melbourne-west', suburbs: 'sunshine werribee point cook hoppers crossing williamstown altona', eta_min: 45, phone: '+61 400 000 104', venomous: 0 },
  { id: 'catcher-priya', name: 'Priya Sharma', region: 'brisbane', suburbs: 'brisbane ipswich logan caboolture redcliffe strathpine', eta_min: 30, phone: '+61 400 000 105', venomous: 1 },
  { id: 'catcher-tom', name: 'Tom Walker', region: 'sydney', suburbs: 'sydney parramatta blacktown chatswood bondi manly hornsby', eta_min: 50, phone: '+61 400 000 106', venomous: 1 },
];

export function openDb(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS catchers (
      id TEXT PRIMARY KEY, name TEXT, region TEXT, suburbs TEXT,
      eta_min INTEGER, phone TEXT, venomous INTEGER);
    CREATE TABLE IF NOT EXISTS dispatches (
      id TEXT PRIMARY KEY, session_id TEXT, caller_phone TEXT, suburb TEXT,
      risk_level TEXT, suspected TEXT, catcher_id TEXT, catcher_name TEXT,
      eta_min INTEGER, state TEXT, created_at INTEGER);
  `);
  const ins = db.prepare(
    'INSERT OR IGNORE INTO catchers (id,name,region,suburbs,eta_min,phone,venomous) VALUES (?,?,?,?,?,?,?)');
  for (const c of SEED_CATCHERS) ins.run(c.id, c.name, c.region, c.suburbs, c.eta_min, c.phone, c.venomous);
  return db;
}
