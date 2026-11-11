@echo off
echo Starting SENTINEL-X Backend on http://127.0.0.1:8000 ...
set PYTHONPATH=%CD%\backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

