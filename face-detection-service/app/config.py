from pydantic_settings import BaseSettings
from typing import Optional
import os


class Settings(BaseSettings):
    # API Configuration
    app_name: str = "Face Detection Service"
    version: str = "1.0.0"
    debug: bool = False
    host: str = "0.0.0.0"
    port: int = 8001
    
    # Pinecone Configuration
    pinecone_api_key: str
    pinecone_environment: str = "gcp-starter"
    pinecone_host: Optional[str] = None  # Local Pinecone instance
    pinecone_index_name: str = "face-embeddings"
    pinecone_dimension: int = 512  # InsightFace embedding dimension
    pinecone_metric: str = "cosine"
    
    # Face Recognition
    face_threshold: float = 0.30
    face_detection_size: tuple = (640, 640)
    max_faces_per_image: int = 10
    
    # Redis Configuration (for caching)
    redis_host: str = "localhost"
    redis_port: int = 6379
    redis_db: int = 0
    redis_password: Optional[str] = None
    
    # File Upload
    max_file_size: int = 10 * 1024 * 1024  # 10MB
    allowed_extensions: list = [".jpg", ".jpeg", ".png", ".bmp", ".webp"]
    upload_path: str = "./uploads"
    
    # Security
    secret_key: str = "your-secret-key-change-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    
    # Logging
    log_level: str = "INFO"
    log_file: str = "face_detection.log"
    
    class Config:
        env_file = ".env"
        case_sensitive = False


# Create settings instance
settings = Settings()

# Ensure upload directory exists
os.makedirs(settings.upload_path, exist_ok=True)