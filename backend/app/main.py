from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import time

from app.core.config import settings
from app.database.session import engine, Base
from app.api.v1 import (
    auth_endpoints,
    events_endpoints,
    incidents_endpoints,
    evidence_endpoints,
    research_audit_endpoints,
    overview_endpoints,
)

# Initialize database schema tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    description=settings.PROJECT_TAGLINE,
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS Middleware Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allow development frontend origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Middleware for request timing & headers
@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    start_time = time.time()
    response = await call_next(request)
    process_time = time.time() - start_time
    response.headers["X-Process-Time"] = f"{process_time:.4f}s"
    response.headers["X-Platform"] = "SENTINEL-X-v1.0"
    return response

# API Route Registrations
api_prefix = settings.API_V1_STR
app.include_router(auth_endpoints.router, prefix=f"{api_prefix}/auth", tags=["Authentication & RBAC"])
app.include_router(events_endpoints.router, prefix=f"{api_prefix}/events", tags=["Security Events & Threat Detection"])
app.include_router(incidents_endpoints.router, prefix=f"{api_prefix}/incidents", tags=["Incidents & Investigation"])
app.include_router(evidence_endpoints.router, prefix=f"{api_prefix}/evidence", tags=["Digital Forensics Evidence Vault"])
app.include_router(research_audit_endpoints.router, prefix=f"{api_prefix}", tags=["Research Lab & Hash-Chained Audit Logs"])
app.include_router(overview_endpoints.router, prefix=f"{api_prefix}/overview", tags=["SOC Overview Dashboard"])

@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": "SENTINEL-X Core API",
        "version": "1.0.0",
        "tagline": settings.PROJECT_TAGLINE
    }

