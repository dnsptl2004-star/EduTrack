const bcrypt = require('bcrypt');
const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { logAudit } = require('./audit.service');
const { SALT_ROUNDS } = require('./auth.service');
const {
  getTeacherByUserId,
  getStudentByUserId,
  getGuardianByUserId,
  assertCanAccessStudent,
} = require('./ownership.service');

const ALLOWED_SORT = {
  id: 's.id',
  full_name: 'u.full_name',
  admission_no: 's.admission_no',
  roll_no: 's.roll_no',
  class_name: 'c.name',
};

function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

async function listStudents(user, queryParams) {
  const { page, limit, offset, search, sortColumn, sortOrder } = parsePagination(queryParams, ALLOWED_SORT, 'id');
  const where = ['s.is_active = 1', 'u.is_active = 1'];
  const params = [];

  if (user.role === 'teacher') {
    const teacher = await getTeacherByUserId(user.id);
    where.push('s.section_id IN (SELECT DISTINCT section_id FROM teacher_assignments WHERE teacher_id = ? AND is_active = 1)');
    params.push(teacher.id);
  } else if (user.role === 'student') {
    const student = await getStudentByUserId(user.id);
    where.push('s.id = ?');
    params.push(student.id);
  } else if (user.role === 'parent') {
    const guardian = await getGuardianByUserId(user.id);
    where.push('s.id IN (SELECT student_id FROM student_guardian WHERE guardian_id = ?)');
    params.push(guardian.id);
  }

  if (search) {
    where.push('(u.full_name LIKE ? OR u.email LIKE ? OR s.admission_no LIKE ? OR s.roll_no LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (queryParams.classId) {
    where.push('s.class_id = ?');
    params.push(Number(queryParams.classId));
  }
  if (queryParams.sectionId) {
    where.push('s.section_id = ?');
    params.push(Number(queryParams.sectionId));
  }

  const whereClause = `WHERE ${where.join(' AND ')}`;
  const countRows = await query(
    `SELECT COUNT(*) AS total
     FROM students s
     JOIN users u ON u.id = s.user_id
     JOIN classes c ON c.id = s.class_id
     ${whereClause}`,
    params
  );
  const total = countRows[0]?.total || 0;

  const rows = await query(
    `SELECT s.id, s.user_id, u.full_name, u.email, u.phone, s.admission_no, s.roll_no,
            s.class_id, c.name AS class_name, c.code AS class_code,
            s.section_id, sec.name AS section_name, s.gender, s.date_of_birth, s.admission_date
     FROM students s
     JOIN users u ON u.id = s.user_id
     JOIN classes c ON c.id = s.class_id
     JOIN sections sec ON sec.id = s.section_id
     ${whereClause}
     ORDER BY ${sortColumn} ${sortOrder}
     LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  return {
    items: rows,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function getStudentById(user, studentId) {
  await assertCanAccessStudent(user, studentId);

  const rows = await query(
    `SELECT s.id, s.user_id, u.full_name, u.email, u.phone, s.admission_no, s.roll_no,
            s.class_id, c.name AS class_name, s.section_id, sec.name AS section_name,
            s.date_of_birth, s.gender, s.address, s.admission_date
     FROM students s
     JOIN users u ON u.id = s.user_id
     JOIN classes c ON c.id = s.class_id
     JOIN sections sec ON sec.id = s.section_id
     WHERE s.id = ? AND s.is_active = 1 LIMIT 1`,
    [studentId]
  );

  if (!rows.length) {
    throw new ApiError(404, 'Student not found');
  }

  const guardians = await query(
    `SELECT g.id, u.full_name, u.email, u.phone, g.occupation, sg.relationship, sg.is_primary
     FROM student_guardian sg
     JOIN guardians g ON g.id = sg.guardian_id AND g.is_active = 1
     JOIN users u ON u.id = g.user_id AND u.is_active = 1
     WHERE sg.student_id = ?`,
    [studentId]
  );

  return { ...rows[0], guardians };
}

async function linkGuardianInternal(conn, studentId, guardianData) {
  const [existingUsers] = await conn.execute(
    'SELECT id, role FROM users WHERE email = ? LIMIT 1',
    [guardianData.email]
  );

  let guardianUserId;
  if (existingUsers.length) {
    if (existingUsers[0].role !== 'parent') {
      throw new ApiError(400, `Email ${guardianData.email} belongs to a non-parent user`);
    }
    guardianUserId = existingUsers[0].id;
  } else {
    const hash = await bcrypt.hash(guardianData.password || 'Demo@123', SALT_ROUNDS);
    const [uRes] = await conn.execute(
      'INSERT INTO users (full_name, email, password_hash, role, phone, is_active) VALUES (?, ?, ?, ?, ?, 1)',
      [guardianData.fullName || 'Parent/Guardian', guardianData.email, hash, 'parent', guardianData.phone || null]
    );
    guardianUserId = uRes.insertId;
  }

  const [existingG] = await conn.execute('SELECT id FROM guardians WHERE user_id = ? LIMIT 1', [guardianUserId]);
  let guardianId;
  if (existingG.length) {
    guardianId = existingG[0].id;
  } else {
    const [gRes] = await conn.execute(
      'INSERT INTO guardians (user_id, occupation, address, is_active) VALUES (?, ?, ?, 1)',
      [guardianUserId, guardianData.occupation || null, null]
    );
    guardianId = gRes.insertId;
  }

  await conn.execute(
    `INSERT INTO student_guardian (student_id, guardian_id, relationship, is_primary) VALUES (?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE relationship = VALUES(relationship)`,
    [studentId, guardianId, guardianData.relationship || 'Guardian']
  );

  return guardianId;
}

async function admitStudent(data, adminId, ipAddress) {
  const result = await withTransaction(async (conn) => {
    const [sections] = await conn.execute(
      'SELECT id, class_id FROM sections WHERE id = ? AND class_id = ? AND is_active = 1 LIMIT 1',
      [data.sectionId, data.classId]
    );
    if (!sections.length) {
      throw new ApiError(400, 'Selected section does not belong to the specified class');
    }

    const [dupEmail] = await conn.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [data.email]);
    if (dupEmail.length) {
      throw new ApiError(409, `Student email "${data.email}" is already registered`);
    }

    const [dupAdm] = await conn.execute('SELECT id FROM students WHERE admission_no = ? LIMIT 1', [data.admissionNo]);
    if (dupAdm.length) {
      throw new ApiError(409, `Admission number "${data.admissionNo}" already exists`);
    }

    const [dupRoll] = await conn.execute(
      'SELECT id FROM students WHERE section_id = ? AND roll_no = ? LIMIT 1',
      [data.sectionId, data.rollNo]
    );
    if (dupRoll.length) {
      throw new ApiError(409, `Roll number "${data.rollNo}" is already taken in this section`);
    }

    const passwordHash = await bcrypt.hash(data.password || 'Demo@123', SALT_ROUNDS);
    const [uRes] = await conn.execute(
      'INSERT INTO users (full_name, email, password_hash, role, phone, is_active) VALUES (?, ?, ?, ?, ?, 1)',
      [data.fullName, data.email, passwordHash, 'student', data.phone || null]
    );

    const [sRes] = await conn.execute(
      `INSERT INTO students (user_id, admission_no, roll_no, class_id, section_id, date_of_birth, gender, address, admission_date, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        uRes.insertId,
        data.admissionNo,
        data.rollNo,
        data.classId,
        data.sectionId,
        data.dateOfBirth || null,
        data.gender || 'Male',
        data.address || null,
        data.admissionDate,
      ]
    );

    if (data.guardian && data.guardian.email) {
      await linkGuardianInternal(conn, sRes.insertId, data.guardian);
    }

    return { studentId: sRes.insertId, userId: uRes.insertId };
  });

  await logAudit({
    userId: adminId,
    action: 'STUDENT_ADMITTED',
    entityType: 'students',
    entityId: result.studentId,
    details: { admissionNo: data.admissionNo, email: data.email },
    ipAddress,
  });

  return getStudentById({ role: 'admin', id: adminId }, result.studentId);
}

async function updateStudent(studentId, data, adminId, ipAddress) {
  await withTransaction(async (conn) => {
    const [existing] = await conn.execute('SELECT id, user_id FROM students WHERE id = ? AND is_active = 1 LIMIT 1', [studentId]);
    if (!existing.length) throw new ApiError(404, 'Student not found');

    const [sections] = await conn.execute(
      'SELECT id FROM sections WHERE id = ? AND class_id = ? AND is_active = 1 LIMIT 1',
      [data.sectionId, data.classId]
    );
    if (!sections.length) throw new ApiError(400, 'Selected section does not belong to the specified class');

    const [dupRoll] = await conn.execute(
      'SELECT id FROM students WHERE section_id = ? AND roll_no = ? AND id <> ? LIMIT 1',
      [data.sectionId, data.rollNo, studentId]
    );
    if (dupRoll.length) {
      throw new ApiError(409, `Roll number "${data.rollNo}" is already taken in this section`);
    }

    await conn.execute('UPDATE users SET full_name = ?, phone = ? WHERE id = ?', [
      data.fullName,
      data.phone || null,
      existing[0].user_id,
    ]);

    await conn.execute(
      'UPDATE students SET roll_no = ?, class_id = ?, section_id = ?, date_of_birth = ?, gender = ?, address = ? WHERE id = ?',
      [data.rollNo, data.classId, data.sectionId, data.dateOfBirth || null, data.gender, data.address || null, studentId]
    );
  });

  await logAudit({
    userId: adminId,
    action: 'STUDENT_UPDATED',
    entityType: 'students',
    entityId: studentId,
    ipAddress,
  });

  return getStudentById({ role: 'admin', id: adminId }, studentId);
}

async function softDeleteStudent(studentId, adminId, ipAddress) {
  await withTransaction(async (conn) => {
    const [existing] = await conn.execute('SELECT id, user_id FROM students WHERE id = ? AND is_active = 1 LIMIT 1', [studentId]);
    if (!existing.length) throw new ApiError(404, 'Student not found');

    await conn.execute('UPDATE students SET is_active = 0 WHERE id = ?', [studentId]);
    await conn.execute('UPDATE users SET is_active = 0 WHERE id = ?', [existing[0].user_id]);
  });

  await logAudit({
    userId: adminId,
    action: 'STUDENT_DELETED',
    entityType: 'students',
    entityId: studentId,
    ipAddress,
  });

  return true;
}

async function linkGuardian(studentId, guardianData, adminId, ipAddress) {
  const guardianId = await withTransaction(async (conn) => {
    const [existing] = await conn.execute('SELECT id FROM students WHERE id = ? AND is_active = 1 LIMIT 1', [studentId]);
    if (!existing.length) throw new ApiError(404, 'Student not found');
    return linkGuardianInternal(conn, studentId, guardianData);
  });

  await logAudit({
    userId: adminId,
    action: 'GUARDIAN_LINKED',
    entityType: 'student_guardian',
    entityId: `${studentId}:${guardianId}`,
    details: { email: guardianData.email, relationship: guardianData.relationship },
    ipAddress,
  });

  return getStudentById({ role: 'admin', id: adminId }, studentId);
}

/**
 * Bulk imports students from CSV text, isolating per-row errors and returning a detailed report.
 */
async function bulkImportStudents(csvText, adminId, ipAddress) {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new ApiError(400, 'CSV must contain a header row and at least one student row');
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const requiredHeaders = ['full_name', 'email', 'admission_no', 'roll_no', 'class_code', 'section_name'];
  const missing = requiredHeaders.filter((h) => !headers.includes(h));
  if (missing.length) {
    throw new ApiError(400, `CSV missing required columns: ${missing.join(', ')}`);
  }

  const classSections = await query(
    `SELECT c.id AS class_id, UPPER(c.code) AS class_code, sec.id AS section_id, UPPER(sec.name) AS section_name
     FROM classes c
     JOIN sections sec ON sec.class_id = c.id AND sec.is_active = 1
     WHERE c.is_active = 1`
  );
  const csMap = new Map();
  classSections.forEach((r) => {
    csMap.set(`${r.class_code}::${r.section_name}`, { classId: r.class_id, sectionId: r.section_id });
  });

  let createdCount = 0;
  const errors = [];
  const todayStr = new Date().toISOString().slice(0, 10);

  for (let i = 1; i < lines.length; i++) {
    const rowNum = i + 1;
    const cols = parseCsvLine(lines[i]);
    const record = {};
    headers.forEach((h, idx) => {
      record[h] = cols[idx] || '';
    });

    try {
      if (!record.full_name || !record.email || !record.admission_no || !record.roll_no) {
        throw new Error('Missing required student fields (full_name, email, admission_no, roll_no)');
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email)) {
        throw new Error(`Invalid email format: ${record.email}`);
      }

      const csKey = `${record.class_code.toUpperCase()}::${record.section_name.toUpperCase()}`;
      const mapped = csMap.get(csKey);
      if (!mapped) {
        throw new Error(`Unknown class/section combination: ${record.class_code} / ${record.section_name}`);
      }

      const payload = {
        fullName: record.full_name,
        email: record.email.toLowerCase(),
        password: record.password || 'Demo@123',
        phone: record.phone || null,
        admissionNo: record.admission_no,
        rollNo: record.roll_no,
        classId: mapped.classId,
        sectionId: mapped.sectionId,
        dateOfBirth: record.date_of_birth || null,
        gender: ['Male', 'Female', 'Other'].includes(record.gender) ? record.gender : 'Male',
        address: record.address || null,
        admissionDate: record.admission_date || todayStr,
      };

      if (record.guardian_email) {
        payload.guardian = {
          fullName: record.guardian_name || 'Parent/Guardian',
          email: record.guardian_email.toLowerCase(),
          relationship: ['Father', 'Mother', 'Guardian'].includes(record.relationship)
            ? record.relationship
            : 'Guardian',
        };
      }

      await admitStudent(payload, adminId, ipAddress);
      createdCount++;
    } catch (err) {
      errors.push({
        row: rowNum,
        admissionNo: record.admission_no || '',
        email: record.email || '',
        error: err.code === 'ER_DUP_ENTRY' ? 'Duplicate email, admission number, or roll number' : err.message,
      });
    }
  }

  await logAudit({
    userId: adminId,
    action: 'STUDENTS_BULK_IMPORTED',
    entityType: 'students',
    details: { totalRows: lines.length - 1, createdCount, failedCount: errors.length },
    ipAddress,
  });

  return {
    totalRows: lines.length - 1,
    createdCount,
    failedCount: errors.length,
    errors,
  };
}

module.exports = {
  listStudents,
  getStudentById,
  admitStudent,
  updateStudent,
  softDeleteStudent,
  linkGuardian,
  bulkImportStudents,
};
