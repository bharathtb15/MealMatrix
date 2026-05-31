// Reset all user passwords in Railway DB
import mysql from 'mysql2/promise';

const conn = await mysql.createConnection({
  host: 'zephyr.proxy.rlwy.net',
  port: 37094,
  user: 'root',
  password: 'lPZvhEbKABWLCxwaykqphFTYIFdYoFUB',
  database: 'railway',
  ssl: { rejectUnauthorized: false },
});

// Hash for 'admin123'
const adminHash = '$2a$10$knoXad4ajy9mM0qOa6xMhO7cx5k8ACeNmALJB6pqrKd/AKycDHFJy';

await conn.query(
  `UPDATE users SET password_hash = ? WHERE email = 'admin@mealmatrix.com'`,
  [adminHash]
);
console.log('✅ Admin password updated → admin123');

// Also reset all regular users to same password
await conn.query(
  `UPDATE users SET password_hash = ? WHERE role = 'user'`,
  [adminHash]
);
console.log('✅ All user passwords updated → admin123');

// Verify
const [users] = await conn.query('SELECT name, email, role FROM users');
console.log('\n👤 Users in DB:');
users.forEach(u => console.log(`  ${u.role.toUpperCase()}: ${u.name} (${u.email})`));

await conn.end();
console.log('\n🎉 Done! Login with password: admin123');
