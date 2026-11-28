# Tests ke liye alag temporary SQLite DB (asli zaayo.db / Neon ko kabhi touch nahi karta)
import os
import tempfile

_tmp = tempfile.mkdtemp(prefix="zaayo-test-")
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(_tmp, 'test.db')}"
os.environ.pop("VERCEL", None)
os.environ["ZAAYO_DEMO_DELIVERY_ON"] = "0"  # tests switch delivery on themselves
