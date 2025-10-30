require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Database = require('./database');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// Ensure uploads and temp directories
function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}
ensureDir('uploads');
ensureDir(path.join('uploads', 'tmp'));

// Configure multer for file uploads (upload to tmp first)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join('uploads', 'tmp'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const safeExt = path.extname(file.originalname);
    cb(null, 'document-' + uniqueSuffix + safeExt);
  }
});

const upload = multer({ storage: storage });

// Initialize database
const db = new Database();

// Helper function to get current financial year
function getCurrentFinancialYear() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 0-based to 1-based

  if (month >= 4) { // April onwards
    return `${year}-${(year + 1).toString().slice(-2)}`;
  } else { // January to March
    return `${year - 1}-${year.toString().slice(-2)}`;
  }
}

// Routes
app.get('/api/projects', async (req, res) => {
  try {
    const projects = await db.getAllProjects();
    res.json(projects);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/generate-code', async (req, res) => {
  try {
    const { projectCode, reason } = req.body;

    if (!projectCode || !reason) {
      return res.status(400).json({ error: 'Project code and reason are required' });
    }

    const financialYear = getCurrentFinancialYear();
    const incrementalNumber = await db.getNextIncrementalNumber(projectCode, financialYear);
    const generatedCode = `PFEPL/${financialYear}/${projectCode}/${incrementalNumber}`;

    // Save to database
    await db.saveGeneratedCode(projectCode, generatedCode, reason);

    res.json({
      generatedCode,
      financialYear,
      incrementalNumber
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/upload-document', upload.single('document'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { generatedCode } = req.body;

    if (!generatedCode) {
      // Clean up uploaded file if no generated code provided
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Generated code is required' });
    }

    // Determine project folder from generated code (PFEPL/YY-YY/PROJECT/XXXX)
    const parts = String(generatedCode).split('/');
    const projectCode = parts[2];

    // Resolve project name from DB for folder naming
    let projectName = projectCode;
    try {
      const project = await db.getProjectByCode(projectCode);
      if (project && project.project_name) {
        projectName = project.project_name;
      }
    } catch (_) {}

    // Sanitize folder name
    const safeFolder = String(projectName)
      .replace(/[^\w\-\s]/g, '')
      .trim()
      .replace(/\s+/g, '_');

    const targetDir = path.join('uploads', safeFolder);
    ensureDir(targetDir);

    // Move file from tmp to project folder
    const targetPath = path.join(targetDir, path.basename(req.file.path));
    fs.renameSync(req.file.path, targetPath);

    // Update the generated code record with document path (serve-relative)
    const relativePath = targetPath.replace(/\\/g, '/');
    await db.updateDocumentPathByCodeValue(generatedCode, relativePath);

    res.json({
      message: 'Document uploaded successfully',
      filePath: `/${relativePath}`,
      fileName: path.basename(targetPath)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Revoke a generated code (delete record by code_value)
app.post('/api/revoke-code', async (req, res) => {
  try {
    const { code_value } = req.body;
    if (!code_value) {
      return res.status(400).json({ error: 'code_value is required' });
    }
    await db.revokeCode(code_value);
    res.json({ message: 'Code revoked successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to revoke code' });
  }
});

// New: Upload standalone document with project and file type
app.post('/api/docs/upload', upload.single('document'), async (req, res) => {
  try {
    const { projectCode, fileType } = req.body;
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    if (!projectCode || !fileType) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Project and file type are required' });
    }

    // Resolve project name for folder structure
    let folderName = projectCode;
    try {
      const project = await db.getProjectByCode(projectCode);
      if (project && project.project_name) folderName = project.project_name;
    } catch (_) {}

    const safeFolder = String(folderName).replace(/[^\w\-\s]/g, '').trim().replace(/\s+/g, '_');
    const typeFolder = String(fileType).replace(/[^\w\-\s]/g, '').trim().replace(/\s+/g, '_');
    const targetDir = path.join('uploads', safeFolder, typeFolder);
    ensureDir(targetDir);
    const targetPath = path.join(targetDir, path.basename(req.file.path));
    fs.renameSync(req.file.path, targetPath);
    const relativePath = targetPath.replace(/\\/g, '/');

    await db.insertUploadedDocument(projectCode, fileType, relativePath, 1);

    res.json({ message: 'Uploaded', filePath: `/${relativePath}` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// List uploaded documents with optional filters
app.get('/api/docs', async (req, res) => {
  try {
    const { startDate, endDate, projectCode, fileType } = req.query;
    const docs = await db.getUploadedDocuments({ startDate, endDate, projectCode, fileType });
    res.json(docs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Employee management endpoints
app.get('/api/employees', async (req, res) => {
  try {
    const [rows] = await db.pool.query('SELECT * FROM employee_details ORDER BY employee_name');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/employees', async (req, res) => {
  try {
    const { name, id, password } = req.body;
    if (!name || !id || !password) {
      return res.status(400).json({ message: 'All fields are required' });
    }
    
    const [result] = await db.pool.query(
      'INSERT INTO employee_details (employee_name, employee_id, employee_password) VALUES (?, ?, ?)',
      [name, id, password]
    );
    res.json({ message: 'Employee added successfully', id: result.insertId });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(400).json({ message: 'Employee ID already exists' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Project creation endpoint
app.post('/api/projects', async (req, res) => {
  try {
    const { name, code } = req.body;
    if (!name || !code) {
      return res.status(400).json({ message: 'All fields are required' });
    }
    
    const [result] = await db.pool.query(
      'INSERT INTO project_details (project_name, project_code) VALUES (?, ?)',
      [name, code]
    );
    res.json({ message: 'Project added successfully', id: result.insertId });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(400).json({ message: 'Project code already exists' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Get code history for a specific project
app.get('/api/history', async (req, res) => {
  try {
    const { project_uid } = req.query;
    
    if (!project_uid) {
      return res.status(400).json({ error: 'Project UID is required' });
    }

    const history = await db.getCodeHistory(project_uid);
    res.json(history);
  } catch (error) {
    console.error('Error fetching code history:', error);
    res.status(500).json({ error: 'Failed to fetch code history' });
  }
});

// Project summary (aggregated per project)
app.get('/api/summary', async (req, res) => {
  try {
    const summary = await db.getProjectSummary();
    res.json(summary);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get code details by code value
app.get('/api/code-details', async (req, res) => {
  try {
    const { code_value } = req.query;
    
    if (!code_value) {
      return res.status(400).json({ error: 'Code value is required' });
    }

    const details = await db.getCodeDetails(code_value);
    res.json(details);
  } catch (error) {
    console.error('Error fetching code details:', error);
    res.status(500).json({ error: 'Failed to fetch code details' });
  }
});

// Authentication endpoints
app.post('/api/auth/login', async (req, res) => {
  try {
    const { employee_id, password } = req.body;
    
    if (!employee_id || !password) {
      return res.status(400).json({ message: 'Employee ID and password are required' });
    }

    const user = await db.authenticateUser(employee_id, password);
    if (user) {
      res.json({ 
        message: 'Login successful', 
        user: {
          id: user.employee_details_uid,
          name: user.employee_name,
          employee_id: user.employee_id
        }
      });
    } else {
      res.status(401).json({ message: 'Invalid credentials' });
    }
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
