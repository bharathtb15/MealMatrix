// Imports schema + seed into Railway, fixing all known issues
import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const conn = await mysql.createConnection({
  host: 'zephyr.proxy.rlwy.net',
  port: 37094,
  user: 'root',
  password: 'lPZvhEbKABWLCxwaykqphFTYIFdYoFUB',
  database: 'railway',
  multipleStatements: true,
  ssl: { rejectUnauthorized: false },
});
console.log('✅ Connected to Railway MySQL!');

function cleanSQL(sql) {
  return sql
    .replace(/^USE\s+\w+\s*;/gim, '')           // remove USE dbname;
    .replace(/^CREATE DATABASE.*?;/gim, '')       // remove CREATE DATABASE
    .replace(/--[^\n]*/g, '')                     // remove all -- comments
    .replace(/\/\*[\s\S]*?\*\//g, '')            // remove /* */ comments
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0)
    .map(s => s + ';');
}

// 1. Schema
console.log('\n📦 Running schema...');
const schemaSQL = fs.readFileSync(path.join(__dirname, '../database/railway_schema.sql'), 'utf8');
const schemaStatements = cleanSQL(schemaSQL);
for (const stmt of schemaStatements) {
  try { await conn.query(stmt); } catch (e) {
    if (e.code === 'ER_TABLE_EXISTS_ERROR' || e.code === 'ER_DUP_KEYNAME') continue;
    console.warn('Schema warn:', e.message.substring(0, 80));
  }
}
console.log('✅ Schema done!');

// 2. Seed - fix orders INSERT to include membership_discount
let seedSQL = fs.readFileSync(path.join(__dirname, '../database/seed.sql'), 'utf8');

// Fix orders insert to add membership_discount column
seedSQL = seedSQL.replace(
  'INSERT INTO orders (id, user_id, restaurant_id, total_amount, status, coupon_id, payment_id, delivery_address, special_instructions)',
  'INSERT INTO orders (id, user_id, restaurant_id, total_amount, membership_discount, status, coupon_id, payment_id, delivery_address, special_instructions)'
);
// Add 0.00 as membership_discount after total_amount in each values row
seedSQL = seedSQL.replace(
  /\(('ord-\d+'), ('u-[^']+'), ('r-[^']+'), ([\d.]+), ('(?:delivered|preparing|confirmed|pending)'), /g,
  "($1, $2, $3, $4, 0.00, $5, "
);

console.log('\n🌱 Running seed...');
const seedStatements = cleanSQL(seedSQL);
for (const stmt of seedStatements) {
  try { await conn.query(stmt); } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') continue;
    console.warn('Seed warn:', e.message.substring(0, 100));
  }
}
console.log('✅ Seed done!');

// 3. Verify
const [tables] = await conn.query('SHOW TABLES');
console.log(`\n📋 ${tables.length} tables created`);

const [admins] = await conn.query("SELECT name, email FROM users WHERE role='admin'");
console.log('\n👤 Admin accounts:');
admins.forEach(u => console.log(`  ${u.name} — ${u.email}`));

const [counts] = await conn.query(`
  SELECT 
    (SELECT COUNT(*) FROM users) as users,
    (SELECT COUNT(*) FROM restaurants) as restaurants,
    (SELECT COUNT(*) FROM foods) as foods,
    (SELECT COUNT(*) FROM memberships) as memberships
`);
console.log('\n📊 Row counts:', counts[0]);

await conn.end();
console.log('\n🎉 Railway DB setup complete!');
