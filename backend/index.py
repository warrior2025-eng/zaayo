# Vercel entrypoint: Vercel ka FastAPI support is file ka `app` khud dhoondh leta hai.
# Local pe isko use karne ki zaroorat nahi (wahan: uvicorn app.main:app).
from app.main import app  # noqa: F401
