import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { query } from "../db/index.js";

export class UserModel {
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
}
