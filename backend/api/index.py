# Vercel serverless entry: saari requests yahan aati hain (vercel.json rewrite) aur FastAPI app handle karta hai.
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # backend/ ko import path me daalo

from app.main import app  # noqa: E402,F401
