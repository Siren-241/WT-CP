import { getClient, query } from "../db/index.js";

export const DEFAULT_DEPARTMENT_CODE = "DEFAULT";
export const DEFAULT_DEPARTMENT_NAME = "Default department";

export class DepartmentModel {
  /**
   * Ensure the non-deletable system Default department exists.
   * @param {import("pg").PoolClient|null} [client=null]
   * @returns {Promise<Object>}
   */
  static async ensureDefaultDepartment(client = null) {
    const exec = client ? client.query.bind(client) : query;
    const text = `
      INSERT INTO departments (
        department_code,
        name,
        is_mobile_enabled,
        created_at,
        updated_at
      ) VALUES ($1, $2, false, NOW(), NOW())
      ON CONFLICT (department_code) DO UPDATE
      SET name = EXCLUDED.name,
          updated_at = NOW()
      RETURNING
        department_code,
        name,
        is_mobile_enabled,
        created_at,
        updated_at;
    `;
    const result = await exec(text, [DEFAULT_DEPARTMENT_CODE, DEFAULT_DEPARTMENT_NAME]);
    return result.rows[0];
  }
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
      ORDER BY CASE WHEN department_code = 'DEFAULT' THEN 1 ELSE 0 END, name ASC;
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

  /**
   * Reassign all employees from a department into the system Default department
   * and delete the target department inside a single transaction.
   * @param {string} departmentCode
   * @returns {Promise<{deleted: boolean, reassignedCount: number}>}
   */
  static async reassignAndDelete(departmentCode) {
    const client = await getClient();
    try {
      await client.query("BEGIN");
      await this.ensureDefaultDepartment(client);

      const reassignResult = await client.query(
        `UPDATE employees
         SET department_code = $1,
             updated_at = NOW()
         WHERE department_code = $2`,
        [DEFAULT_DEPARTMENT_CODE, departmentCode]
      );

      const deleteResult = await client.query(
        `DELETE FROM departments
         WHERE department_code = $1`,
        [departmentCode]
      );

      await client.query("COMMIT");
      return {
        deleted: deleteResult.rowCount > 0,
        reassignedCount: reassignResult.rowCount || 0,
      };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}
