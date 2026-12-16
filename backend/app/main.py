import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import analytics, auth, dns, health, settings as settings_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)

app_settings = get_settings()

app = FastAPI(
    title="DomainFlow API",
    description="Interactive DNS Resolution, Caching, and Protocol Simulation Backend",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=app_settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(dns.router)
app.include_router(analytics.router)
app.include_router(settings_router.router)


@app.get("/")
def root() -> dict:
    return {
        "name": "DomainFlow API",
        "tagline": "Understand the Internet, One DNS Query at a Time.",
        "docs": "/docs",
        "health": "/api/health",
    }
