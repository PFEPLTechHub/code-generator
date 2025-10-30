const mysql = require('mysql2/promise');

class Database {
  constructor() {
    this.pool = null;
    this.init();
  }

  init() {
    const {
      MYSQL_HOST = '127.0.0.1',
      MYSQL_PORT = '3306',
      MYSQL_USER = 'root',
      MYSQL_PASSWORD = '',
      MYSQL_DATABASE = 'code_genrator',
    } = process.env;

    this.pool = mysql.createPool({
      host: MYSQL_HOST,
      port: Number(MYSQL_PORT),
      user: MYSQL_USER,
      password: MYSQL_PASSWORD,
      database: MYSQL_DATABASE,
      connectionLimit: 10,
    });

    // Initialize schema and data asynchronously
    this.initializeData();
  }

  async initializeData() {
    try {
      await this.ensureSchema();
      await this.insertSampleProjects();
      await this.insertSampleEmployee();
      console.log('Database initialized successfully');
    } catch (err) {
      console.error('Failed to initialize database:', err);
    }
  }

  async ensureSchema() {
    const conn = await this.pool.getConnection();
    try {
      await conn.query('CREATE DATABASE IF NOT EXISTS code_genrator');
      await conn.query('USE code_genrator');

      await conn.query(`
        CREATE TABLE IF NOT EXISTS project_details (
          project_details_uid BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          project_name VARCHAR(255) NOT NULL,
          project_code VARCHAR(64) NOT NULL UNIQUE
        ) ENGINE=InnoDB
      `);

      await conn.query(`
        CREATE TABLE IF NOT EXISTS employee_details (
          employee_details_uid BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          employee_name VARCHAR(255) NOT NULL,
          employee_id VARCHAR(128) NOT NULL UNIQUE,
          employee_password VARCHAR(255) NOT NULL
        ) ENGINE=InnoDB
      `);

      await conn.query(`
        CREATE TABLE IF NOT EXISTS code_details (
          code_details_uid BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          code_date_created DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          code_reason TEXT NOT NULL,
          code_creation_person_uid BIGINT UNSIGNED NOT NULL,
          code_document_filepath VARCHAR(1024),
          code_value VARCHAR(255) NOT NULL UNIQUE,
          code_project_details_uid BIGINT UNSIGNED NOT NULL,
          CONSTRAINT fk_code_employee
            FOREIGN KEY (code_creation_person_uid)
            REFERENCES employee_details(employee_details_uid)
            ON UPDATE CASCADE ON DELETE RESTRICT,
          CONSTRAINT fk_code_project
            FOREIGN KEY (code_project_details_uid)
            REFERENCES project_details(project_details_uid)
            ON UPDATE CASCADE ON DELETE RESTRICT
        ) ENGINE=InnoDB
      `);

      try {
        await conn.query('CREATE INDEX idx_code_project_uid ON code_details(code_project_details_uid)');
      } catch (e) {
        if (e && e.code !== 'ER_DUP_KEYNAME') throw e;
      }
      try {
        await conn.query('CREATE INDEX idx_code_employee_uid ON code_details(code_creation_person_uid)');
      } catch (e) {
        if (e && e.code !== 'ER_DUP_KEYNAME') throw e;
      }

      // Uploaded documents (standalone uploads not tied to a code_value)
      await conn.query(`
        CREATE TABLE IF NOT EXISTS uploaded_documents (
          uploaded_document_uid BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          project_code VARCHAR(64) NOT NULL,
          file_type VARCHAR(128) NOT NULL,
          file_path VARCHAR(1024) NOT NULL,
          uploaded_by BIGINT UNSIGNED NULL,
          uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB
      `);
    } finally {
      conn.release();
    }
  }

  async insertSampleProjects() {
    const conn = await this.pool.getConnection();
    try {
      const sampleProjects = [
        { name: 'Urban Village Infrastructure', code: 'UVRILP' },
        { name: 'Smart City Development', code: 'SCD' },
        { name: 'Digital Transformation', code: 'DIGIT' },
        { name: 'Green Energy Initiative', code: 'GEI' },
        { name: 'Healthcare Modernization', code: 'HCM' }
      ];

      for (const project of sampleProjects) {
        await conn.query(
          'INSERT IGNORE INTO project_details (project_name, project_code) VALUES (?, ?)',
          [project.name, project.code]
        );
      }
    } finally {
      conn.release();
    }
  }

  async insertSampleEmployee() {
    const conn = await this.pool.getConnection();
    try {
      await conn.query(
        'INSERT IGNORE INTO employee_details (employee_details_uid, employee_name, employee_id, employee_password) VALUES (1, ?, ?, ?)',
        ['Admin User', 'admin', '$2b$10$examplehashforlocaldevdontuseinprod']
      );
    } finally {
      conn.release();
    }
  }

  getAllProjects() {
    return (async () => {
      const [rows] = await this.pool.query('SELECT project_details_uid AS id, project_name, project_code FROM project_details ORDER BY project_name');
      return rows;
    })();
  }

  async getProjectByCode(projectCode) {
    const [rows] = await this.pool.query('SELECT * FROM project_details WHERE project_code = ? LIMIT 1', [projectCode]);
    return rows[0] || null;
  }

  async getNextIncrementalNumber(projectCode, financialYear) {
    const pattern = `PFEPL/${financialYear}/${projectCode}/%`;
    const [rows] = await this.pool.query(
      "SELECT MAX(CAST(SUBSTRING(code_value, -4) AS UNSIGNED)) AS max_num FROM code_details WHERE code_value LIKE ?",
      [pattern]
    );
    const maxNum = rows && rows[0] && rows[0].max_num ? rows[0].max_num : 0;
    const nextNum = Number(maxNum) + 1;
    return nextNum.toString().padStart(4, '0');
  }

  async saveGeneratedCode(projectCode, generatedCode, reason, createdByEmployeeUid = 1) {
    const project = await this.getProjectByCode(projectCode);
    if (!project) {
      throw new Error('Project not found');
    }
    const [result] = await this.pool.query(
      'INSERT INTO code_details (code_reason, code_creation_person_uid, code_document_filepath, code_value, code_project_details_uid) VALUES (?, ?, NULL, ?, ?)',
      [reason, createdByEmployeeUid, generatedCode, project.project_details_uid]
    );
    return { id: result.insertId };
  }

  async updateDocumentPathByCodeValue(generatedCode, documentPath) {
    await this.pool.query(
      'UPDATE code_details SET code_document_filepath = ? WHERE code_value = ? LIMIT 1',
      [documentPath, generatedCode]
    );
    return true;
  }

  async revokeCode(codeValue) {
    // Delete generated code so the incremental number can be reused
    await this.pool.query('DELETE FROM code_details WHERE code_value = ? LIMIT 1', [codeValue]);
    return true;
  }

  async insertUploadedDocument(projectCode, fileType, filePath, uploadedBy = 1) {
    const [result] = await this.pool.query(
      'INSERT INTO uploaded_documents (project_code, file_type, file_path, uploaded_by) VALUES (?, ?, ?, ?)',
      [projectCode, fileType, filePath, uploadedBy]
    );
    return { id: result.insertId };
  }

  async getUploadedDocuments({ startDate = null, endDate = null, projectCode = null, fileType = null } = {}) {
    const clauses = [];
    const params = [];
    if (startDate) { clauses.push('ud.uploaded_at >= ?'); params.push(startDate); }
    if (endDate) { clauses.push('ud.uploaded_at <= ?'); params.push(endDate); }
    if (projectCode) { clauses.push('ud.project_code = ?'); params.push(projectCode); }
    if (fileType) { clauses.push('ud.file_type = ?'); params.push(fileType); }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await this.pool.query(
      `SELECT 
          ud.uploaded_document_uid AS id,
          ud.project_code,
          ud.file_type,
          ud.file_path,
          ud.uploaded_by,
          ud.uploaded_at,
          CASE 
            WHEN ud.uploaded_by IS NULL THEN 'Admin User'
            ELSE COALESCE(NULLIF(e.employee_name, ''), 'Admin User')
          END AS employee_name,
          e.employee_id
       FROM uploaded_documents ud 
       LEFT JOIN employee_details e ON ud.uploaded_by = e.employee_details_uid 
       ${where} ORDER BY ud.uploaded_at DESC`,
      params
    );
    return rows;
  }

  async getCodeHistory(projectUid) {
    try {
      const [rows] = await this.pool.query(`
        SELECT 
          cd.code_value,
          cd.code_date_created as timestamp,
          cd.code_reason as reason,
          COALESCE(ed.employee_name, 'Unknown User') as generated_by,
          CASE 
            WHEN cd.code_document_filepath IS NOT NULL AND cd.code_document_filepath != '' 
            THEN true 
            ELSE false 
          END as document_uploaded
        FROM code_details cd
        LEFT JOIN employee_details ed ON cd.code_creation_person_uid = ed.employee_details_uid
        WHERE cd.code_project_details_uid = ?
        ORDER BY cd.code_date_created DESC
      `, [projectUid]);
      return rows;
    } catch (error) {
      console.error('Error fetching code history:', error);
      throw error;
    }
  }

  async getProjectSummary() {
    const [rows] = await this.pool.query(`
      SELECT 
        p.project_details_uid AS id,
        p.project_name,
        p.project_code,
        COUNT(cd.code_details_uid) AS total_codes,
        COALESCE(
          (SELECT cd2.code_value 
           FROM code_details cd2 
           WHERE cd2.code_project_details_uid = p.project_details_uid 
           ORDER BY cd2.code_date_created DESC 
           LIMIT 1), 
          'No codes generated'
        ) AS last_code_number,
        SUM(CASE WHEN cd.code_details_uid IS NOT NULL AND (cd.code_document_filepath IS NULL OR cd.code_document_filepath = '') THEN 1 ELSE 0 END) AS attachments_missing
      FROM project_details p
      LEFT JOIN code_details cd ON cd.code_project_details_uid = p.project_details_uid
      GROUP BY p.project_details_uid, p.project_name, p.project_code
      ORDER BY p.project_name
    `);
    return rows;
  }

  async getCodeDetails(codeValue) {
    try {
      const [rows] = await this.pool.query(`
        SELECT 
          cd.code_value,
          cd.code_date_created as timestamp,
          cd.code_reason as reason,
          cd.code_document_filepath as document_path,
          COALESCE(ed.employee_name, 'Unknown User') as generated_by,
          CASE 
            WHEN cd.code_document_filepath IS NOT NULL AND cd.code_document_filepath != '' 
            THEN true 
            ELSE false 
          END as document_uploaded
        FROM code_details cd
        LEFT JOIN employee_details ed ON cd.code_creation_person_uid = ed.employee_details_uid
        WHERE cd.code_value = ?
        LIMIT 1
      `, [codeValue]);
      return rows[0] || null;
    } catch (error) {
      console.error('Error fetching code details:', error);
      throw error;
    }
  }

  async authenticateUser(employeeId, password) {
    try {
      const [rows] = await this.pool.query(
        'SELECT * FROM employee_details WHERE employee_id = ? LIMIT 1',
        [employeeId]
      );
      
      if (rows.length === 0) {
        return null;
      }
      
      const user = rows[0];
      
      // Special case for admin user with hashed password
      if (employeeId === 'admin' && password === 'admin' && 
          user.employee_password === '$2b$10$examplehashforlocaldevdontuseinprod') {
        return user;
      }
      
      // Check if password matches (plain text comparison)
      if (user.employee_password === password) {
        return user;
      }
      
      return null;
    } catch (error) {
      console.error('Error authenticating user:', error);
      throw error;
    }
  }

}

module.exports = Database;
