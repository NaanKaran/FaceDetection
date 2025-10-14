import cv2
import numpy as np
from insightface.app import FaceAnalysis
from typing import List, Optional, Tuple, Dict, Any
import time
import uuid
from datetime import datetime, timezone
import asyncio
import concurrent.futures

from app.config import settings
from app.models.face_model import (
    FaceDetectionResult, 
    FaceRecognitionResult, 
    FaceEmbedding,
    RegisterFaceResponse,
    RecognizeFaceResponse,
    SearchFaceResponse,
    DeleteFaceResponse,
    FaceStatsResponse
)
from app.services.pinecone_service import PineconeService
from app.utils.logger import setup_logger
from app.utils.image_utils import preprocess_image, normalize_embedding

logger = setup_logger()


class FaceService:
    """Service for face detection and recognition using InsightFace"""
    
    def __init__(self, pinecone_service: PineconeService):
        self.face_app = None
        self.pinecone_service = pinecone_service
        self.executor = concurrent.futures.ThreadPoolExecutor(max_workers=2)
        
    async def initialize(self):
        """Initialize InsightFace model"""
        try:
            # Initialize InsightFace in thread pool (blocking operation)
            loop = asyncio.get_event_loop()
            self.face_app = await loop.run_in_executor(
                self.executor, 
                self._init_face_app
            )
            
            logger.info("Face detection service initialized successfully")
            
        except Exception as e:
            logger.error(f"Failed to initialize face detection service: {e}")
            raise
    
    def _init_face_app(self) -> FaceAnalysis:
        """Initialize InsightFace app (blocking operation)"""
        app = FaceAnalysis(name="buffalo_l", providers=["CPUExecutionProvider"])
        app.prepare(ctx_id=0, det_size=settings.face_detection_size)
        return app
    
    async def detect_faces(self, image: np.ndarray) -> List[FaceDetectionResult]:
        """Detect faces in an image"""
        try:
            # Preprocess image
            processed_image = preprocess_image(image)
            
            # Run face detection in thread pool
            loop = asyncio.get_event_loop()
            faces = await loop.run_in_executor(
                self.executor,
                self.face_app.get,
                processed_image
            )
            
            results = []
            for face in faces[:settings.max_faces_per_image]:
                # Normalize embedding
                embedding = normalize_embedding(face.embedding)
                
                result = FaceDetectionResult(
                    bbox=face.bbox.tolist(),
                    confidence=float(face.det_score),
                    landmarks=face.kps.tolist() if hasattr(face, 'kps') else None,
                    embedding=embedding.tolist()
                )
                results.append(result)
            
            logger.info(f"Detected {len(results)} faces in image")
            return results
            
        except Exception as e:
            logger.error(f"Error in face detection: {e}")
            return []
    
    async def register_face(
        self, 
        image: np.ndarray, 
        user_id: str, 
        name: str,
        metadata: Optional[Dict[str, Any]] = None
    ) -> RegisterFaceResponse:
        """Register a new face in the database"""
        try:
            start_time = time.time()
            
            # Detect faces in the image
            detected_faces = await self.detect_faces(image)
            
            if not detected_faces:
                return RegisterFaceResponse(
                    face_id="",
                    user_id=user_id,
                    name=name,
                    faces_detected=0,
                    message="No faces detected in the image"
                )
            
            # Use the largest face (first one, as they're sorted by size in detection)
            best_face = detected_faces[0]
            
            # Create face embedding record
            face_id = str(uuid.uuid4())
            face_embedding = FaceEmbedding(
                id=face_id,
                user_id=user_id,
                name=name,
                embedding=best_face.embedding,
                metadata=metadata or {},
                created_at=datetime.now(timezone.utc)
            )
            
            # Store in Pinecone
            success = await self.pinecone_service.store_face_embedding(face_embedding)
            
            if success:
                processing_time = (time.time() - start_time) * 1000
                logger.info(f"Registered face {face_id} for user {user_id} in {processing_time:.2f}ms")
                
                return RegisterFaceResponse(
                    face_id=face_id,
                    user_id=user_id,
                    name=name,
                    faces_detected=len(detected_faces),
                    message="Face registered successfully"
                )
            else:
                return RegisterFaceResponse(
                    face_id="",
                    user_id=user_id,
                    name=name,
                    faces_detected=len(detected_faces),
                    message="Failed to store face in database"
                )
                
        except Exception as e:
            logger.error(f"Error registering face: {e}")
            return RegisterFaceResponse(
                face_id="",
                user_id=user_id,
                name=name,
                faces_detected=0,
                message=f"Error registering face: {str(e)}"
            )
    
    async def recognize_faces(self, image: np.ndarray) -> RecognizeFaceResponse:
        """Recognize faces in an image"""
        try:
            start_time = time.time()
            
            # Detect faces
            detected_faces = await self.detect_faces(image)
            
            results = []
            for face in detected_faces:
                # Search for similar faces
                similar_faces = await self.pinecone_service.search_similar_faces(
                    query_embedding=face.embedding,
                    top_k=1,
                    threshold=settings.face_threshold
                )
                
                if similar_faces:
                    # Found a match
                    match = similar_faces[0]
                    result = FaceRecognitionResult(
                        face_id=match.face_id,
                        user_id=match.user_id,
                        name=match.name,
                        similarity_score=match.similarity_score,
                        bbox=face.bbox,
                        is_match=True
                    )
                else:
                    # No match found
                    result = FaceRecognitionResult(
                        face_id=None,
                        user_id=None,
                        name="Unknown",
                        similarity_score=0.0,
                        bbox=face.bbox,
                        is_match=False
                    )
                
                results.append(result)
            
            processing_time = (time.time() - start_time) * 1000
            logger.info(f"Recognized {len(results)} faces in {processing_time:.2f}ms")
            
            return RecognizeFaceResponse(
                results=results,
                total_faces=len(detected_faces),
                processing_time_ms=processing_time
            )
            
        except Exception as e:
            logger.error(f"Error recognizing faces: {e}")
            return RecognizeFaceResponse(
                results=[],
                total_faces=0,
                processing_time_ms=0.0
            )
    
    async def search_faces(
        self, 
        image: np.ndarray,
        top_k: int = 10,
        threshold: Optional[float] = None,
        user_id: Optional[str] = None
    ) -> SearchFaceResponse:
        """Search for similar faces"""
        try:
            start_time = time.time()
            
            # Detect faces (use the first/largest face)
            detected_faces = await self.detect_faces(image)
            
            if not detected_faces:
                return SearchFaceResponse(
                    results=[],
                    query_embedding=[],
                    processing_time_ms=0.0
                )
            
            query_face = detected_faces[0]
            
            # Search for similar faces
            similar_faces = await self.pinecone_service.search_similar_faces(
                query_embedding=query_face.embedding,
                top_k=top_k,
                threshold=threshold,
                user_id=user_id
            )
            
            processing_time = (time.time() - start_time) * 1000
            logger.info(f"Found {len(similar_faces)} similar faces in {processing_time:.2f}ms")
            
            return SearchFaceResponse(
                results=similar_faces,
                query_embedding=query_face.embedding,
                processing_time_ms=processing_time
            )
            
        except Exception as e:
            logger.error(f"Error searching faces: {e}")
            return SearchFaceResponse(
                results=[],
                query_embedding=[],
                processing_time_ms=0.0
            )
    
    async def delete_face(self, face_id: str) -> DeleteFaceResponse:
        """Delete a face from the database"""
        try:
            success = await self.pinecone_service.delete_face_embedding(face_id)
            
            return DeleteFaceResponse(
                face_id=face_id,
                success=success,
                message="Face deleted successfully" if success else "Failed to delete face"
            )
            
        except Exception as e:
            logger.error(f"Error deleting face: {e}")
            return DeleteFaceResponse(
                face_id=face_id,
                success=False,
                message=f"Error deleting face: {str(e)}"
            )
    
    async def delete_user_faces(self, user_id: str) -> Dict[str, Any]:
        """Delete all faces for a user"""
        try:
            deleted_count = await self.pinecone_service.delete_user_faces(user_id)
            
            return {
                "user_id": user_id,
                "deleted_count": deleted_count,
                "success": True,
                "message": f"Deleted {deleted_count} faces for user {user_id}"
            }
            
        except Exception as e:
            logger.error(f"Error deleting user faces: {e}")
            return {
                "user_id": user_id,
                "deleted_count": 0,
                "success": False,
                "message": f"Error deleting user faces: {str(e)}"
            }
    
    async def get_face_stats(self) -> FaceStatsResponse:
        """Get face database statistics"""
        try:
            stats = await self.pinecone_service.get_face_stats()
            
            return FaceStatsResponse(
                total_faces=stats["total_faces"],
                total_users=stats["total_users"],
                index_stats=stats["index_stats"],
                last_updated=stats["last_updated"]
            )
            
        except Exception as e:
            logger.error(f"Error getting face stats: {e}")
            return FaceStatsResponse(
                total_faces=0,
                total_users=0,
                index_stats={},
                last_updated=datetime.now(timezone.utc)
            )
    
    def __del__(self):
        """Cleanup resources"""
        if hasattr(self, 'executor'):
            self.executor.shutdown(wait=True)