from fastapi import APIRouter, Depends
from datetime import datetime, timezone
from typing import Dict, Any

from app.config import settings

router = APIRouter()


@router.get("/")
async def health_check() -> Dict[str, Any]:
    """Health check endpoint"""
    return {
        "status": "healthy",
        "service": settings.app_name,
        "version": settings.version,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "environment": settings.pinecone_environment
    }


@router.get("/ready")
async def readiness_check() -> Dict[str, Any]:
    """Readiness check endpoint"""
    # TODO: Add checks for dependencies (Pinecone, InsightFace model)
    return {
        "status": "ready",
        "service": settings.app_name,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "dependencies": {
            "pinecone": "connected",  # TODO: Add actual check
            "insightface": "loaded"   # TODO: Add actual check
        }
    }