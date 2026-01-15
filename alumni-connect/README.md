# Alumni Connect App

Alumni Connect application for American University of Phnom Penh (AUPP).

## Tech Stack

- **Frontend:** Next.js 14+ (React, TypeScript, shadcn/ui)
- **Backend:** Python FastAPI
- **Database:** PostgreSQL 15+
- **File Storage:** Cloudflare R2
- **Deployment:** Cloudflare (Workers/Pages)

## Project Structure

```
alumni-connect/
├── frontend/          # Next.js application
├── backend/           # FastAPI application
├── docker/            # Docker configurations
├── .github/           # GitHub Actions workflows
└── docs/              # Documentation
```

## Getting Started

### Prerequisites

- Node.js 20+ LTS
- Python 3.11+
- Docker & Docker Compose
- PostgreSQL 15+ (or use Docker)

### Local Development

1. Clone the repository
2. Copy environment files:
   ```bash
   cp frontend/.env.example frontend/.env.local
   cp backend/.env.example backend/.env
   ```

3. Start with Docker Compose:
   ```bash
   docker-compose up -d
   ```

4. Or run services individually:

   **Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

   **Backend:**
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   pip install -r requirements.txt
   uvicorn app.main:app --reload
   ```

### Access Points

- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/api/docs
- ReDoc: http://localhost:8000/api/redoc

## Documentation

- [API Documentation](./docs/api.md)
- [Architecture](./docs/architecture.md)
- [Deployment Guide](./docs/deployment.md)
