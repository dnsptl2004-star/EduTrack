"""
Initializes the database schema and seed data using settings from backend/.env.
Works with both local MySQL 8 and TiDB Cloud (with TLS).
"""
import os
import re
from pathlib import Path
from dotenv import load_dotenv
import pymysql

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / 'backend' / '.env', override=True)

DB_HOST = os.getenv('DB_HOST', '127.0.0.1')
DB_PORT = int(os.getenv('DB_PORT', '3306'))
DB_USER = os.getenv('DB_USER', 'root')
DB_PASSWORD = os.getenv('DB_PASSWORD', '')
DB_NAME = os.getenv('DB_NAME', 'edutrack')
DB_SSL = os.getenv('DB_SSL', 'false').lower() == 'true' or 'tidbcloud.com' in DB_HOST


def split_statements(sql_text):
    no_comments = re.sub(r'^\s*--.*$', '', sql_text, flags=re.MULTILINE)
    return [s.strip() for s in re.split(r';\s*(?:\r?\n|$)', no_comments) if s.strip()]


def main():
    conn_kwargs = dict(
        host=DB_HOST,
        port=DB_PORT,
        user=DB_USER,
        password=DB_PASSWORD,
        charset='utf8mb4',
        autocommit=True,
    )
    if DB_SSL:
        conn_kwargs['ssl'] = {'ssl_mode': 'VERIFY_IDENTITY'}

    conn = pymysql.connect(**conn_kwargs)
    try:
        print(f'Connected to {DB_HOST}:{DB_PORT} (TLS={DB_SSL})')
        with conn.cursor() as cur:
            cur.execute(f'CREATE DATABASE IF NOT EXISTS `{DB_NAME}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci')
            cur.execute(f'USE `{DB_NAME}`')

            schema_raw = (BASE_DIR / 'database' / 'schema.sql').read_text(encoding='utf-8')
            seed_raw = (BASE_DIR / 'database' / 'seed.sql').read_text(encoding='utf-8')

            schema_sql = re.sub(r'CREATE DATABASE IF NOT EXISTS\s+`?[\w-]+`?[\s\S]*?;', '', schema_raw, flags=re.IGNORECASE)
            schema_sql = re.sub(r'USE\s+`?[\w-]+`?\s*;', '', schema_sql, flags=re.IGNORECASE)
            seed_sql = re.sub(r'USE\s+`?[\w-]+`?\s*;', '', seed_raw, flags=re.IGNORECASE)

            print('Executing schema.sql...')
            for stmt in split_statements(schema_sql):
                cur.execute(stmt)

            print('Executing seed.sql...')
            for stmt in split_statements(seed_sql):
                cur.execute(stmt)

            tables = [
                'users', 'academic_sessions', 'classes', 'sections', 'subjects', 'class_subjects',
                'students', 'guardians', 'student_guardian', 'teachers', 'teacher_assignments',
                'attendance', 'timetable', 'assignments', 'assignment_submissions',
                'exams', 'exam_subjects', 'marks', 'announcements', 'audit_logs',
            ]
            print('\nVerified Row Counts:')
            for t in tables:
                cur.execute(f'SELECT COUNT(*) FROM `{t}`')
                print(f'  {t:<24} {cur.fetchone()[0]}')
    finally:
        conn.close()


if __name__ == '__main__':
    main()
