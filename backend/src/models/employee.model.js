import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { query } from "../db/index.js";

export class EmployeeModel {
  /**
   * Find employee by employee_code
   * @param {string} employeeCode
   * @returns {Promise<Object|null>}
   */
  static async findByEmployeeCode(employeeCode) {
    const text = `
      SELECT 
        e.employee_code,
        e.first_name,
        e.last_name,
        e.email,
        e.phone,
        e.role,
        e.department_code,
        e.shift_id,
        e.base_salary,
        e.salary_type,
        e.is_active,
        e.password_hash,
        e.created_at,
        e.updated_at,
        d.name as department_name,
        s.shift_name
      FROM employees e
      LEFT JOIN departments d ON e.department_code = d.department_code
      LEFT JOIN shifts s ON e.shift_id = s.id
      WHERE e.employee_code = $1
    `;
    const result = await query(text, [employeeCode]);
    return result.rows[0] || null;
  }

  /**
   * Find employee by email
   * @param {string} email
   * @returns {Promise<Object|null>}
   */
  static async findByEmail(email) {
    if (!email) return null;
    const text = `
      SELECT * FROM employees WHERE email = $1
    `;
    const result = await query(text, [email]);
    return result.rows[0] || null;
  }

  /**
   * Create a new employee
   * @param {Object} employeeData
   * @returns {Promise<Object>}
   */
  static async create(employeeData) {
    const {
      employeeCode,
      firstName,
      lastName,
      email = null,
      phone = null,
      role = "EMPLOYEE",
      departmentCode,
      shiftId,
      baseSalary = 0.0,
      salaryType = "MONTHLY",
      password,
    } = employeeData;

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const text = `
      INSERT INTO employees (
        employee_code,
        first_name,
        last_name,
        email,
        phone,
        role,
        department_code,
        shift_id,
        base_salary,
        salary_type,
        is_active,
        password_hash
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING 
        employee_code,
        first_name,
        last_name,
        email,
        phone,
        role,
        department_code,
        shift_id,
        base_salary,
        salary_type,
        is_active,
        created_at,
        updated_at;
    `;

    const values = [
      employeeCode,
      firstName,
      lastName,
      email,
      phone,
      role,
      departmentCode,
      shiftId,
      baseSalary,
      salaryType,
      true,
      passwordHash,
    ];

    const result = await query(text, values);
    return result.rows[0];
  }

  /**
   * Update password hash for an employee
   * @param {string} employeeCode
   * @param {string} newPassword
   * @returns {Promise<boolean>}
   */
  static async updatePassword(employeeCode, newPassword) {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    const text = `
      UPDATE employees
      SET password_hash = $1, updated_at = NOW()
      WHERE employee_code = $2
      RETURNING employee_code;
    `;

    const result = await query(text, [passwordHash, employeeCode]);
    return result.rowCount > 0;
  }

  /**
   * Compare plain text password against stored hash
   * @param {string} plainPassword
   * @param {string} hashedPassword
   * @returns {Promise<boolean>}
   */
  static async comparePassword(plainPassword, hashedPassword) {
    return await bcrypt.compare(plainPassword, hashedPassword);
  }

  /**
   * Generate JWT Access Token
   * @param {Object} user
   * @returns {string}
   */
  static generateAccessToken(user) {
    return jwt.sign(
      {
        employeeCode: user.employee_code,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
        departmentCode: user.department_code,
      },
      process.env.ACCESS_TOKEN_SECRET,
      {
        expiresIn: process.env.ACCESS_TOKEN_EXPIRY || "1d",
      }
    );
  }

  /**
   * Generate JWT Refresh Token
   * @param {Object} user
   * @returns {string}
   */
  static generateRefreshToken(user) {
    return jwt.sign(
      {
        employeeCode: user.employee_code,
      },
      process.env.REFRESH_TOKEN_SECRET,
      {
        expiresIn: process.env.REFRESH_TOKEN_EXPIRY || "10d",
      }
    );
  }

  /**
   * Verify Access Token
   * @param {string} token
   * @returns {Object}
   */
  static verifyAccessToken(token) {
    return jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
  }

  /**
   * Verify Refresh Token
   * @param {string} token
   * @returns {Object}
   */
  static verifyRefreshToken(token) {
    return jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
  }

  // =========================================================
  // Employee CRUD & Filtering (Point 3: Employee Management)
  // =========================================================

  /**
   * Retrieve paginated list of employees with optional filters.
   * @param {Object} options
   * @param {number} [options.page=1]
   * @param {number} [options.limit=50]
   * @param {string} [options.departmentCode]
   * @param {boolean} [options.isActive]
   * @param {boolean} [options.hardwareAssigned] - true = has biometric, false = no biometric
   * @returns {Promise<{employees: Array, totalRecords: number, currentPage: number, totalPages: number}>}
   */
  static async findAll({ page = 1, limit = 50, departmentCode, isActive, hardwareAssigned } = {}) {
    const conditions = [];
    const values = [];
    let paramIndex = 1;

    if (departmentCode !== undefined) {
      conditions.push(`e.department_code = $${paramIndex++}`);
      values.push(departmentCode);
    }

    if (isActive !== undefined) {
      conditions.push(`e.is_active = $${paramIndex++}`);
      values.push(isActive);
    }

    if (hardwareAssigned === true) {
      conditions.push(`e.face_embedding IS NOT NULL`);
    } else if (hardwareAssigned === false) {
      conditions.push(`e.face_embedding IS NULL`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const offset = (page - 1) * limit;
    values.push(limit);
    const limitParam = `$${paramIndex++}`;
    values.push(offset);
    const offsetParam = `$${paramIndex++}`;

    const text = `
      SELECT 
        e.employee_code,
        e.first_name,
        e.last_name,
        e.email,
        e.phone,
        e.role,
        e.department_code,
        e.shift_id,
        e.base_salary,
        e.salary_type,
        e.is_active,
        (e.face_embedding IS NOT NULL) AS has_biometric_data,
        e.created_at,
        e.updated_at,
        d.name AS department_name,
        s.shift_name,
        COUNT(*) OVER() AS total_records
      FROM employees e
      LEFT JOIN departments d ON e.department_code = d.department_code
      LEFT JOIN shifts s ON e.shift_id = s.id
      ${whereClause}
      ORDER BY e.created_at DESC
      LIMIT ${limitParam} OFFSET ${offsetParam};
    `;

    const result = await query(text, values);
    const totalRecords = result.rows.length > 0 ? parseInt(result.rows[0].total_records, 10) : 0;
    const totalPages = Math.ceil(totalRecords / limit);

    return {
      employees: result.rows,
      totalRecords,
      currentPage: page,
      totalPages,
    };
  }

  /**
   * Find employee by code with detailed profile including biometric status.
   * @param {string} employeeCode
   * @returns {Promise<Object|null>}
   */
  static async findByCode(employeeCode) {
    const text = `
      SELECT 
        e.employee_code,
        e.first_name,
        e.last_name,
        e.email,
        e.phone,
        e.role,
        e.department_code,
        e.shift_id,
        e.base_salary,
        e.salary_type,
        e.is_active,
        (e.face_embedding IS NOT NULL) AS has_biometric_data,
        e.created_at,
        e.updated_at,
        d.name AS department_name,
        s.shift_name
      FROM employees e
      LEFT JOIN departments d ON e.department_code = d.department_code
      LEFT JOIN shifts s ON e.shift_id = s.id
      WHERE e.employee_code = $1;
    `;
    const result = await query(text, [employeeCode]);
    return result.rows[0] || null;
  }

  /**
   * Update employee profile fields.
   * @param {string} employeeCode
   * @param {Object} fields
   * @returns {Promise<Object|null>}
   */
  static async update(employeeCode, fields) {
    const fieldMap = {
      firstName: "first_name",
      lastName: "last_name",
      email: "email",
      phone: "phone",
      role: "role",
      departmentCode: "department_code",
      shiftId: "shift_id",
      baseSalary: "base_salary",
      salaryType: "salary_type",
      isActive: "is_active",
    };

    const updates = [];
    const values = [];
    let paramIndex = 1;

    for (const [key, dbCol] of Object.entries(fieldMap)) {
      if (fields[key] !== undefined) {
        updates.push(`${dbCol} = $${paramIndex++}`);
        values.push(fields[key]);
      }
    }

    if (updates.length === 0) {
      return await this.findByCode(employeeCode);
    }

    updates.push(`updated_at = NOW()`);
    values.push(employeeCode);

    const text = `
      UPDATE employees
      SET ${updates.join(", ")}
      WHERE employee_code = $${paramIndex}
      RETURNING employee_code;
    `;

    const result = await query(text, values);
    return result.rows[0] || null;
  }

  // =========================================================
  // Face Biometric Operations (One-Time Enrollment & Match)
  // =========================================================

  /**
   * Store a 512-d face embedding once when face_embedding is still NULL.
   * Never overwrites an already-enrolled employee embedding.
   * @param {string} employeeCode
   * @param {string} vectorString - pgvector format string e.g. '[0.12,-0.45,...]'
   * @returns {Promise<boolean>}
   */
  static async enrollBiometricsOnce(employeeCode, vectorString) {
    const text = `
      UPDATE employees
      SET face_embedding = $1::vector, updated_at = NOW()
      WHERE employee_code = $2
        AND face_embedding IS NULL
      RETURNING employee_code;
    `;
    const result = await query(text, [vectorString, employeeCode]);
    return result.rowCount > 0;
  }

  /**
   * Enroll or update a 512-d face embedding vector for an employee.
   * Used for explicit initial enrollment or intentional re-enrollment from Profile/HR.
   * @param {string} employeeCode
   * @param {string} vectorString - pgvector format string e.g. '[0.12,-0.45,...]'
   * @returns {Promise<boolean>}
   */
  static async updateBiometrics(employeeCode, vectorString) {
    const text = `
      UPDATE employees
      SET face_embedding = $1::vector, updated_at = NOW()
      WHERE employee_code = $2
      RETURNING employee_code;
    `;
    const result = await query(text, [vectorString, employeeCode]);
    return result.rowCount > 0;
  }

  /**
   * Delete stored biometric vector for an employee.
   * @param {string} employeeCode
   * @returns {Promise<boolean>}
   */
  static async deleteBiometrics(employeeCode) {
    const text = `
      UPDATE employees
      SET face_embedding = NULL, updated_at = NOW()
      WHERE employee_code = $1
      RETURNING employee_code;
    `;
    const result = await query(text, [employeeCode]);
    return result.rowCount > 0;
  }

  /**
   * Compare a query vector against a stored employee face embedding using pgvector cosine distance.
   * @param {string} employeeCode
   * @param {string} vectorString - pgvector format string
   * @returns {Promise<{similarity: number}|null>}
   */
  static async compareBiometrics(employeeCode, vectorString) {
    const text = `
      SELECT 
        1 - (face_embedding <=> $1::vector) AS similarity
      FROM employees
      WHERE employee_code = $2 AND face_embedding IS NOT NULL;
    `;
    const result = await query(text, [vectorString, employeeCode]);
    return result.rows[0] || null;
  }

  /**
   * Find the best biometric match across all active employees with stored embeddings.
   * @param {string} vectorString - pgvector format string
   * @param {number} [threshold=0.42] - Minimum cosine similarity threshold
   * @returns {Promise<Object|null>} - Best matching employee with similarity score
   */
  static async findBestBiometricMatch(vectorString, threshold = 0.42) {
    const text = `
      SELECT 
        employee_code,
        first_name,
        last_name,
        department_code,
        shift_id,
        1 - (face_embedding <=> $1::vector) AS similarity
      FROM employees
      WHERE face_embedding IS NOT NULL
        AND is_active = true
      ORDER BY face_embedding <=> $1::vector ASC
      LIMIT 1;
    `;
    const result = await query(text, [vectorString]);
    const match = result.rows[0];
    if (match && parseFloat(match.similarity) >= threshold) {
      return match;
    }
    return null;
  }
}
