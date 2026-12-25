const http = require('http');
const fs = require('fs');
const path = require('path');
const store = require('./lib/store');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJSON(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function sendError(res, status, message) {
  sendJSON(res, status, { error: message });
}

function serveStatic(res, filePath) {
  const ext = path.extname(filePath);
  const contentType = MIME[ext] || 'application/octet-stream';
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1e6) {
        reject(new Error('Body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

// --- API Routes ---

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  // parts: ['api', ...rest]
  const resource = parts[1];
  const id = parts[2];
  const action = parts[3];

  // GET /api/quizzes
  if (req.method === 'GET' && resource === 'quizzes' && !id) {
    return sendJSON(res, 200, store.listQuizzes());
  }

  // POST /api/quizzes
  if (req.method === 'POST' && resource === 'quizzes' && !id) {
    try {
      const body = await readBody(req);
      const quiz = store.createQuiz(body);
      return sendJSON(res, 201, quiz);
    } catch (e) {
      return sendError(res, 400, e.message);
    }
  }

  // GET /api/quizzes/:id
  if (req.method === 'GET' && resource === 'quizzes' && id && !action) {
    const quiz = store.getQuiz(id);
    if (!quiz) return sendError(res, 404, 'Quiz not found');
    return sendJSON(res, 200, quiz);
  }

  // GET /api/quizzes/:id/public  (stripped of correct answers)
  if (req.method === 'GET' && resource === 'quizzes' && id && action === 'public') {
    const quiz = store.getQuizPublic(id);
    if (!quiz) return sendError(res, 404, 'Quiz not found');
    return sendJSON(res, 200, quiz);
  }

  // PUT /api/quizzes/:id
  if (req.method === 'PUT' && resource === 'quizzes' && id && !action) {
    try {
      const body = await readBody(req);
      const quiz = store.updateQuiz(id, body);
      if (!quiz) return sendError(res, 404, 'Quiz not found');
      return sendJSON(res, 200, quiz);
    } catch (e) {
      return sendError(res, 400, e.message);
    }
  }

  // DELETE /api/quizzes/:id
  if (req.method === 'DELETE' && resource === 'quizzes' && id && !action) {
    const ok = store.deleteQuiz(id);
    if (!ok) return sendError(res, 404, 'Quiz not found');
    return sendJSON(res, 200, { ok: true });
  }

  // GET /api/quizzes/:id/submissions
  if (req.method === 'GET' && resource === 'quizzes' && id && action === 'submissions') {
    const quiz = store.getQuiz(id);
    if (!quiz) return sendError(res, 404, 'Quiz not found');
    return sendJSON(res, 200, store.listSubmissions(quiz.id));
  }

  // GET /api/quizzes/:id/stats
  if (req.method === 'GET' && resource === 'quizzes' && id && action === 'stats') {
    const quiz = store.getQuiz(id);
    if (!quiz) return sendError(res, 404, 'Quiz not found');
    return sendJSON(res, 200, store.getStats(quiz.id));
  }

  // POST /api/quizzes/:id/submissions  (submit answers)
  if (req.method === 'POST' && resource === 'quizzes' && id && action === 'submissions') {
    try {
      const quiz = store.getQuiz(id);
      if (!quiz) return sendError(res, 404, 'Quiz not found');
      const body = await readBody(req);
      const submission = store.createSubmission(quiz.id, body);
      return sendJSON(res, 201, {
        id: submission.id,
        score: submission.score,
        totalQuestions: submission.totalQuestions,
        submittedAt: submission.submittedAt,
      });
    } catch (e) {
      return sendError(res, 400, e.message);
    }
  }

  // GET /api/submissions/:id
  if (req.method === 'GET' && resource === 'submissions' && id) {
    const sub = store.getSubmission(id);
    if (!sub) return sendError(res, 404, 'Submission not found');
    return sendJSON(res, 200, sub);
  }

  return sendError(res, 404, 'API endpoint not found');
}

// --- Page Routes ---

function handlePage(req, res, url) {
  const pathname = url.pathname;

  // Landing page
  if (pathname === '/' || pathname === '/index.html') {
    return serveStatic(res, path.join(PUBLIC_DIR, 'index.html'));
  }

  // Admin control panel
  if (pathname === '/admin' || pathname === '/admin/') {
    return serveStatic(res, path.join(PUBLIC_DIR, 'admin.html'));
  }

  // Admin - edit quiz
  if (pathname.startsWith('/admin/quiz/')) {
    return serveStatic(res, path.join(PUBLIC_DIR, 'admin-edit.html'));
  }

  // Admin - results
  if (pathname.startsWith('/admin/results/')) {
    return serveStatic(res, path.join(PUBLIC_DIR, 'admin-results.html'));
  }

  // Play quiz
  if (pathname.startsWith('/q/')) {
    return serveStatic(res, path.join(PUBLIC_DIR, 'play.html'));
  }

  // Static assets
  if (pathname.startsWith('/static/')) {
    const filePath = path.join(PUBLIC_DIR, pathname);
    // Prevent directory traversal
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
    return serveStatic(res, filePath);
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
}

// --- Server ---

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  // CORS for API
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  try {
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
    } else {
      handlePage(req, res, url);
    }
  } catch (e) {
    console.error(e);
    sendError(res, 500, 'Internal server error');
  }
});

server.listen(PORT, () => {
  console.log(`fossquiz running at http://localhost:${PORT}`);
  console.log(`  Admin panel:  http://localhost:${PORT}/admin`);
  console.log(`  Play quiz:    http://localhost:${PORT}/q/{code}`);
});
