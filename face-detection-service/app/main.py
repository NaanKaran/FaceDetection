from typing import Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from contextlib import asynccontextmanager
import uvicorn

from app.config import settings
from app.api.routes import faces, health
from app.services.face_service import FaceService
from app.services.pinecone_service import PineconeService
from app.utils.logger import setup_logger

# Initialize logger
logger = setup_logger()

# Global services
face_service: Optional[FaceService] = None
pinecone_service: Optional[PineconeService] = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    global face_service, pinecone_service
    
    logger.info("Starting Face Detection Service...")
    
    try:
        # Initialize Pinecone service
        pinecone_service = PineconeService()
        await pinecone_service.initialize()
        
        # Initialize Face service
        face_service = FaceService(pinecone_service)
        await face_service.initialize()
        
        # Store services in app state
        app.state.face_service = face_service
        app.state.pinecone_service = pinecone_service
        
        logger.info("Services initialized successfully")
        yield
        
    except Exception as e:
        logger.error(f"Failed to initialize services: {e}")
        raise HTTPException(status_code=500, detail="Service initialization failed")
    
    # Shutdown
    logger.info("Shutting down Face Detection Service...")
    if pinecone_service:
        await pinecone_service.close()


# Create FastAPI app
app = FastAPI(
    title=settings.app_name,
    version=settings.version,
    description="Face Detection and Recognition Service using InsightFace and Pinecone",
    lifespan=lifespan
)

# Add middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure properly in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(
    TrustedHostMiddleware, 
    allowed_hosts=["*"]  # Configure properly in production
)

# Include routers
app.include_router(health.router, prefix="/health", tags=["Health"])
app.include_router(faces.router, prefix="/api/v1/faces", tags=["Faces"])

# Import and include streaming router
from app.api.routes import stream
app.include_router(stream.router, prefix="/api/v1/stream", tags=["Streaming"])


@app.get("/")
async def root():
    return {
        "service": settings.app_name,
        "version": settings.version,
        "status": "running"
    }


if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug,
        log_level=settings.log_level.lower()
    )