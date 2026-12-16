/**
 * Generates real bcrypt hashes (10 rounds) for demo seed accounts.
 * Usage: node database/generate-hashes.js [password]
 */
const path = require('path');
const fs = require('fs');

let bcrypt;
try {
  bcrypt = require(path.resolve(__dirname, '../backend/node_modules/bcrypt'));
} catch {
  bcrypt = require('bcrypt');
}

const password = process.argv[2] || 'Demo@123';
const SALT_ROUNDS = 10;

async function main() {
  const hash = await bcrypt.hash(password, SALT_ROUNDS);
  const verified = await bcrypt.compare(password, hash);
  console.log(`Password: ${password}`);
  console.log(`Bcrypt Hash (${SALT_ROUNDS} rounds): ${hash}`);
  console.log(`Verification check: ${verified}`);

  // If --apply-seed flag is passed, replace placeholder hash in database/seed.sql
  if (process.argv.includes('--apply-seed')) {
    const seedPath = path.resolve(__dirname, 'seed.sql');
    let sql = fs.readFileSync(seedPath, 'utf8');
    sql = sql.replace(/__DEMO_BCRYPT_HASH__/g, hash);
    fs.writeFileSync(seedPath, sql, 'utf8');
    console.log('Updated database/seed.sql with real bcrypt hash.');
  }
}

main().catch((err) => {
  console.error('Failed to generate hash:', err);
  process.exit(1);
});
