/**
 * Initializes the database schema and seed data using settings from backend/.env.
 * Works with both local MySQL 8 and cloud MySQL/TiDB (with TLS).
 */
const fs = require('fs');
const path = require('path');

const dotenv = require(path.resolve(__dirname, '../backend/node_modules/dotenv'));
const mysql = require(path.resolve(__dirname, '../backend/node_modules/mysql2/promise'));

dotenv.config({ path: path.resolve(__dirname, '../backend/.env'), override: true });

const dbHost = process.env.DB_HOST || '127.0.0.1';
const dbPort = Number(process.env.DB_PORT) || 3306;
const dbUser = process.env.DB_USER || 'root';
const dbPassword = process.env.DB_PASSWORD || '';
const dbName = process.env.DB_NAME || 'edutrack';
const useSsl = process.env.DB_SSL === 'true' || dbHost.includes('tidbcloud.com');

function splitStatements(sql) {
  const withoutComments = sql.replace(/^\s*--.*$/gm, '');
  return withoutComments
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

async function main() {
  const conn = await mysql.createConnection({
    host: dbHost,
    port: dbPort,
    user: dbUser,
    password: dbPassword,
    ...(useSsl ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } } : {}),
    multipleStatements: true,
  });

  try {
    console.log(`Connected to ${dbHost}:${dbPort} (TLS=${useSsl})`);
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${dbName}\``);

    const schemaRaw = fs.readFileSync(path.resolve(__dirname, 'schema.sql'), 'utf8');
    const seedRaw = fs.readFileSync(path.resolve(__dirname, 'seed.sql'), 'utf8');

    const schemaSql = schemaRaw
      .replace(/CREATE DATABASE IF NOT EXISTS\s+`?[\w-]+`?[\s\S]*?;/i, '')
      .replace(/USE\s+`?[\w-]+`?\s*;/i, '');
    const seedSql = seedRaw.replace(/USE\s+`?[\w-]+`?\s*;/i, '');

    console.log('Executing schema.sql...');
    for (const stmt of splitStatements(schemaSql)) {
      await conn.query(stmt);
    }

    console.log('Executing seed.sql...');
    for (const stmt of splitStatements(seedSql)) {
      await conn.query(stmt);
    }

    const tables = [
      'users', 'academic_sessions', 'classes', 'sections', 'subjects', 'class_subjects',
      'students', 'guardians', 'student_guardian', 'teachers', 'teacher_assignments',
      'attendance', 'timetable', 'assignments', 'assignment_submissions',
      'exams', 'exam_subjects', 'marks', 'announcements', 'audit_logs',
    ];

    console.log('\nVerified Row Counts:');
    for (const t of tables) {
      const [rows] = await conn.query(`SELECT COUNT(*) AS cnt FROM \`${t}\``);
      console.log(`  ${t.padEnd(24)} ${rows[0].cnt}`);
    }
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Database initialization failed:', err.message);
  process.exit(1);
});
