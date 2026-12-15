# SmartDocs-AI-V2

SmartDocs AI is a web app to upload PDF documents and chat with an AI about them.

- Backend: FastAPI + PostgreSQL + pgvector (`backend/`)
- Frontend: React + Vite + TypeScript (`frontend/`)

## Requirements

- Python 3.12 or newer
- Node.js 18 or newer
- Docker (for the PostgreSQL container)

## 1. Start the database

```bash
docker run -d --name smartdocs-postgres \
  -e POSTGRES_USER=smartdocs \
  -e POSTGRES_PASSWORD=smartdocs_dev_password \
  -e POSTGRES_DB=smartdocs \
  -p 5432:5432 pgvector/pgvector:pg16
```

## 2. Start the backend

```bash
cd backend
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements.txt   # Windows
# source .venv/bin/activate && pip install -r requirements.txt  # macOS / Linux
.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

The API runs at http://127.0.0.1:8000 and the API docs at http://127.0.0.1:8000/docs.

## 3. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

## 4. Configure AI chat

The chat page uses any OpenAI-compatible chat completions API. Put these
settings in `backend/.env` (the same file that holds `DATABASE_URL` and
`JWT_SECRET_KEY`):

| Variable      | Required | Default                     | Meaning                                                      |
| ------------- | -------- | --------------------------- | ------------------------------------------------------------ |
| `AI_API_KEY`  | yes      | -                           | The secret key from your AI provider. Without it, the chat page shows "AI chat is not configured". |
| `AI_BASE_URL` | no       | `https://api.openai.com/v1` | The API address of the provider. The app adds `/chat/completions` to it. |
| `AI_MODEL`    | no       | `gpt-4o-mini`               | The model name. It must be a name that your provider accepts. |

Example (OpenAI):

```env
AI_API_KEY=sk-...
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
```

Example (OpenRouter):

```env
AI_API_KEY=sk-or-...
AI_BASE_URL=https://openrouter.ai/api/v1
AI_MODEL=openai/gpt-4o-mini
```

### Step by step

1. Get an API key from your provider. Copy it. Do not share it.
2. Open `backend/.env`.
3. Add these three lines at the end of the file. Use the values of your provider.

   ```env
   AI_API_KEY=your-key-here
   AI_BASE_URL=https://your-provider.example/v1
   AI_MODEL=your-model-name
   ```

   The key must start with `sk-or-` if you use OpenRouter. Use `AI_BASE_URL=https://openrouter.ai/api/v1`
   and a model name with a slash, for example `openai/gpt-4o-mini`.
4. Save the file.
5. Stop the backend with `Ctrl+C` and start it again with the command in section 2.
   The app reads `backend/.env` only at start.
6. Open http://localhost:5173, sign in, and open the Chat page.
7. Select one or more documents, type a question and send it. The answer comes from the selected documents.

Notes:

- Keep `backend/.env` out of git. Do not commit the key.
- To check the model name, run `curl -s http://127.0.0.1:8000/chat/status` with a token, or look at the Chat page.
- The app sends the text of the selected PDFs to the provider. Scanned PDFs without a text layer cannot be used.
- The chat keeps the last 10 messages and up to 40000 characters of document text.

### If the chat still says it is not configured

- The chat page shows "AI chat is not configured" when `AI_API_KEY` is empty. Check that the line has a value after the `=` sign, and that there are no spaces or quotes around the key.
- `AI_BASE_URL` must not end with `/chat/completions`. The app adds that part itself.
- The model name must be one that your provider accepts. On OpenRouter, most model names contain a slash, for example `openai/gpt-4o-mini`.
- The answer "AI service error (401)" means the key is wrong or out of date.
- The answer "AI service error (404)" means `AI_MODEL` is not valid for your provider.
- Restart the backend after every change to `backend/.env`.
