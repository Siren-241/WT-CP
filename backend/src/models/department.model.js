import { query } from "../db/index.js";

export class DepartmentModel {
  /**
   * Find department by department_code
   * @param {string} departmentCode
   * @returns {Promise<Object|null>}
   */
  static async findByCode(departmentCode) {
    const text = `
      SELECT 
        department_code,
        name,
        is_mobile_enabled,
        created_at,
        updated_at
      FROM departments
      WHERE department_code = $1;
    `;
    const result = await query(text, [departmentCode]);
    return result.rows[0] || null;
  }

  /**
   * Get all departments
   * @returns {Promise<Array<Object>>}
   */
  static async findAll() {
    const text = `
      SELECT 
        department_code,
        name,
        is_mobile_enabled,
        created_at,
        updated_at
      FROM departments
      ORDER BY name ASC;
    `;
    const result = await query(text);
    return result.rows;
  }

  /**
   * Create a new department
   * @param {Object} data
   * @param {string} data.departmentCode
   * @param {string} data.name
   * @param {boolean} [data.isMobileEnabled=false]
   * @returns {Promise<Object>}
   */
  static async create({ departmentCode, name, isMobileEnabled = false }) {
    const text = `
      INSERT INTO departments (
        department_code,
        name,
        is_mobile_enabled,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, NOW(), NOW())
      RETURNING 
        department_code,
        name,
        is_mobile_enabled,
        created_at,
        updated_at;
    `;
    const values = [departmentCode, name, isMobileEnabled];
    const result = await query(text, values);
    return result.rows[0];
  }

  /**
   * Update department by department_code
   * @param {string} departmentCode
   * @param {Object} data
   * @param {string} [data.name]
   * @param {boolean} [data.isMobileEnabled]
   * @returns {Promise<Object|null>}
   */
  static async update(departmentCode, { name, isMobileEnabled }) {
    // Dynamic update based on provided fields
    const updates = [];
    const values = [];
    let paramIndex = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramIndex++}`);
      values.push(name);
    }

    if (isMobileEnabled !== undefined) {
      updates.push(`is_mobile_enabled = $${paramIndex++}`);
      values.push(isMobileEnabled);
    }

    if (updates.length === 0) {
      return await this.findByCode(departmentCode);
    }

    updates.push(`updated_at = NOW()`);
    values.push(departmentCode);

    const text = `
      UPDATE departments
      SET ${updates.join(", ")}
      WHERE department_code = $${paramIndex}
      RETURNING 
        department_code,
        name,
        is_mobile_enabled,
        created_at,
        updated_at;
    `;

    const result = await query(text, values);
    return result.rows[0] || null;
  }

  /**
   * Count employees assigned to a department
   * @param {string} departmentCode
   * @returns {Promise<number>}
   */
  static async countAssignedEmployees(departmentCode) {
    const text = `
      SELECT COUNT(*)::int as count
      FROM employees
      WHERE department_code = $1;
    `;
    const result = await query(text, [departmentCode]);
    return result.rows[0]?.count || 0;
  }

  /**
   * Delete department by department_code
   * @param {string} departmentCode
   * @returns {Promise<boolean>}
   */
  static async delete(departmentCode) {
    const text = `
      DELETE FROM departments
      WHERE department_code = $1;
    `;
    const result = await query(text, [departmentCode]);
    return result.rowCount > 0;
  }
}
