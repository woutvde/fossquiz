# fossquiz

A free and open source quiz creation and hosting system. Self-hosted, no accounts, no billing, no limits.

## Features

- **Create quizzes** with multiple choice questions via a web-based admin panel
- **Share via short codes** — participants take quizzes at a simple URL, no sign-up required
- **Collect submissions** with automatic scoring
- **View results** with statistics (average, highest, lowest scores)
- **Zero dependencies** — pure Node.js, JSON file storage
- **Separate URLs** for control (`/admin`) and view (`/q/{code}`)

## Quick Start

```bash
# No npm install needed — zero dependencies!
node server.js
```

Open http://localhost:3000

| URL | Description |
|-----|-------------|
| `/` | Landing page |
| `/admin` | Control panel — create and manage quizzes |
| `/admin/quiz/new` | Create a new quiz |
| `/admin/quiz/{id}` | Edit a quiz |
| `/admin/results/{id}` | View submissions and stats |
| `/q/{code}` | Take a quiz (participant view) |

## Configuration

| Environment Variable | Default | Description |
|---------------------|---------|-------------|
| `PORT` | `3000` | Port to listen on |

```bash
PORT=8080 node server.js
```

## Data Storage

All data is stored in `data/db.json`. Back up this file to preserve your quizzes and submissions. Delete it to reset.

## API

### Quizzes

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/quizzes` | List all quizzes |
| `POST` | `/api/quizzes` | Create a quiz |
| `GET` | `/api/quizzes/{id}` | Get quiz (with answers) |
| `GET` | `/api/quizzes/{id}/public` | Get quiz (without answers) |
| `PUT` | `/api/quizzes/{id}` | Update a quiz |
| `DELETE` | `/api/quizzes/{id}` | Delete a quiz |

### Submissions

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/quizzes/{id}/submissions` | Submit answers |
| `GET` | `/api/quizzes/{id}/submissions` | List submissions |
| `GET` | `/api/quizzes/{id}/stats` | Get statistics |
| `GET` | `/api/submissions/{id}` | Get a submission |

### Example: Create a Quiz

```bash
curl -X POST http://localhost:3000/api/quizzes \
  -H 'Content-Type: application/json' \
  -d '{
    "title": "General Knowledge",
    "description": "Test your knowledge",
    "questions": [
      {
        "text": "What is the capital of France?",
        "options": ["London", "Paris", "Berlin", "Madrid"],
        "correct": 1
      }
    ]
  }'
```

### Example: Submit Answers

```bash
curl -X POST http://localhost:3000/api/quizzes/{quiz_id}/submissions \
  -H 'Content-Type: application/json' \
  -d '{
    "participantName": "Alice",
    "answers": [
      { "questionId": "...", "selected": 1 }
    ]
  }'
```

## Deployment

fossquiz is a single Node.js process. Deploy anywhere Node.js runs:

- **VPS / Dedicated server**: `node server.js` behind a reverse proxy (nginx, Caddy)
- **Docker**:
  ```dockerfile
  FROM node:22-alpine
  WORKDIR /app
  COPY . .
  EXPOSE 3000
  CMD ["node", "server.js"]
  ```
- **Platforms**: Railway, Fly.io, Render, etc.

## License

MIT — free and open source. Use it however you like.
