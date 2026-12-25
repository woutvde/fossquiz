const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadDB() {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const initial = { quizzes: [], submissions: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    return { quizzes: [], submissions: [] };
  }
}

function saveDB(db) {
  ensureDataDir();
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

function uuid() {
  return crypto.randomUUID();
}

function generateCode(length = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

const store = {
  // --- Quizzes ---
  listQuizzes() {
    const db = loadDB();
    return db.quizzes.map(q => ({
      id: q.id,
      code: q.code,
      title: q.title,
      description: q.description,
      questionCount: q.questions.length,
      createdAt: q.createdAt,
      updatedAt: q.updatedAt,
    }));
  },

  getQuiz(idOrCode) {
    const db = loadDB();
    return db.quizzes.find(q => q.id === idOrCode || q.code === idOrCode) || null;
  },

  getQuizPublic(idOrCode) {
    const quiz = this.getQuiz(idOrCode);
    if (!quiz) return null;
    return {
      id: quiz.id,
      code: quiz.code,
      title: quiz.title,
      description: quiz.description,
      questions: quiz.questions.map(q => ({
        id: q.id,
        text: q.text,
        type: q.type,
        options: q.options,
      })),
      createdAt: quiz.createdAt,
    };
  },

  createQuiz(data) {
    const db = loadDB();
    let code = generateCode();
    while (db.quizzes.some(q => q.code === code)) {
      code = generateCode();
    }
    const now = new Date().toISOString();
    const quiz = {
      id: uuid(),
      code,
      title: data.title || 'Untitled Quiz',
      description: data.description || '',
      questions: (data.questions || []).map(q => ({
        id: uuid(),
        text: q.text || '',
        type: q.type || 'multiple_choice',
        options: q.options || [],
        correct: typeof q.correct === 'number' ? q.correct : 0,
      })),
      createdAt: now,
      updatedAt: now,
    };
    db.quizzes.push(quiz);
    saveDB(db);
    return quiz;
  },

  updateQuiz(id, data) {
    const db = loadDB();
    const idx = db.quizzes.findIndex(q => q.id === id);
    if (idx === -1) return null;
    const existing = db.quizzes[idx];
    const updated = {
      ...existing,
      title: data.title ?? existing.title,
      description: data.description ?? existing.description,
      questions: data.questions
        ? data.questions.map(q => ({
            id: q.id || uuid(),
            text: q.text || '',
            type: q.type || 'multiple_choice',
            options: q.options || [],
            correct: typeof q.correct === 'number' ? q.correct : 0,
          }))
        : existing.questions,
      updatedAt: new Date().toISOString(),
    };
    db.quizzes[idx] = updated;
    saveDB(db);
    return updated;
  },

  deleteQuiz(id) {
    const db = loadDB();
    const idx = db.quizzes.findIndex(q => q.id === id);
    if (idx === -1) return false;
    db.quizzes.splice(idx, 1);
    db.submissions = db.submissions.filter(s => s.quizId !== id);
    saveDB(db);
    return true;
  },

  // --- Submissions ---
  createSubmission(quizId, data) {
    const db = loadDB();
    const quiz = db.quizzes.find(q => q.id === quizId);
    if (!quiz) return null;

    const answers = (data.answers || []).map(a => ({
      questionId: a.questionId,
      selected: typeof a.selected === 'number' ? a.selected : -1,
    }));

    let score = 0;
    for (const answer of answers) {
      const question = quiz.questions.find(q => q.id === answer.questionId);
      if (question && question.correct === answer.selected) {
        score++;
      }
    }

    const submission = {
      id: uuid(),
      quizId,
      participantName: data.participantName || 'Anonymous',
      answers,
      score,
      totalQuestions: quiz.questions.length,
      submittedAt: new Date().toISOString(),
    };
    db.submissions.push(submission);
    saveDB(db);
    return submission;
  },

  listSubmissions(quizId) {
    const db = loadDB();
    return db.submissions
      .filter(s => s.quizId === quizId)
      .map(s => ({
        id: s.id,
        participantName: s.participantName,
        score: s.score,
        totalQuestions: s.totalQuestions,
        submittedAt: s.submittedAt,
      }))
      .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
  },

  getSubmission(id) {
    const db = loadDB();
    return db.submissions.find(s => s.id === id) || null;
  },

  getStats(quizId) {
    const db = loadDB();
    const subs = db.submissions.filter(s => s.quizId === quizId);
    if (subs.length === 0) {
      return { totalSubmissions: 0, averageScore: 0, highestScore: 0, lowestScore: 0 };
    }
    const scores = subs.map(s => s.score);
    return {
      totalSubmissions: subs.length,
      averageScore: scores.reduce((a, b) => a + b, 0) / scores.length,
      highestScore: Math.max(...scores),
      lowestScore: Math.min(...scores),
    };
  },
};

module.exports = store;
