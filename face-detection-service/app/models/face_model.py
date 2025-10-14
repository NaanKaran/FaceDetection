from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime
import uuid


class FaceEmbedding(BaseModel):
    """Face embedding model for Pinecone storage"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    embedding: List[float]
    metadata: Dict[str, Any] = Field(default_factory=dict)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class FaceDetectionResult(BaseModel):
    """Result of face detection"""
    bbox: List[float] = Field(description="Bounding box [x1, y1, x2, y2]")
    confidence: float = Field(description="Detection confidence score")
    landmarks: Optional[List[List[float]]] = Field(default=None, description="Facial landmarks")
    embedding: List[float] = Field(description="Face embedding vector")


class FaceRecognitionResult(BaseModel):
    """Result of face recognition"""
    face_id: Optional[str] = Field(default=None, description="Matched face ID")
    user_id: Optional[str] = Field(default=None, description="Matched user ID")
    name: Optional[str] = Field(default=None, description="Matched person name")
    similarity_score: float = Field(description="Similarity score (0-1)")
    bbox: List[float] = Field(description="Bounding box [x1, y1, x2, y2]")
    is_match: bool = Field(description="Whether similarity exceeds threshold")


class RegisterFaceRequest(BaseModel):
    """Request to register a new face"""
    user_id: str = Field(description="User ID to associate with the face")
    name: str = Field(description="Person's name")
    metadata: Optional[Dict[str, Any]] = Field(default_factory=dict, description="Additional metadata")


class RegisterFaceResponse(BaseModel):
    """Response after registering a face"""
    face_id: str = Field(description="Generated face ID")
    user_id: str = Field(description="Associated user ID")
    name: str = Field(description="Person's name")
    faces_detected: int = Field(description="Number of faces detected in image")
    message: str = Field(description="Success/error message")


class RecognizeFaceResponse(BaseModel):
    """Response for face recognition"""
    results: List[FaceRecognitionResult] = Field(description="Recognition results for all detected faces")
    total_faces: int = Field(description="Total number of faces detected")
    processing_time_ms: float = Field(description="Processing time in milliseconds")


class SearchFaceRequest(BaseModel):
    """Request to search for similar faces"""
    top_k: int = Field(default=10, description="Number of similar faces to return")
    threshold: Optional[float] = Field(default=None, description="Similarity threshold override")
    user_id: Optional[str] = Field(default=None, description="Filter by user ID")


class SearchFaceResult(BaseModel):
    """Single search result"""
    face_id: str = Field(description="Face ID")
    user_id: str = Field(description="Associated user ID")
    name: str = Field(description="Person's name")
    similarity_score: float = Field(description="Similarity score")
    metadata: Dict[str, Any] = Field(description="Face metadata")


class SearchFaceResponse(BaseModel):
    """Response for face search"""
    results: List[SearchFaceResult] = Field(description="Search results")
    query_embedding: List[float] = Field(description="Query face embedding")
    processing_time_ms: float = Field(description="Processing time in milliseconds")


class DeleteFaceResponse(BaseModel):
    """Response after deleting a face"""
    face_id: str = Field(description="Deleted face ID")
    success: bool = Field(description="Whether deletion was successful")
    message: str = Field(description="Success/error message")


class FaceStatsResponse(BaseModel):
    """Face database statistics"""
    total_faces: int = Field(description="Total number of faces in database")
    total_users: int = Field(description="Total number of unique users")
    index_stats: Dict[str, Any] = Field(description="Pinecone index statistics")
    last_updated: datetime = Field(description="Last update timestamp")