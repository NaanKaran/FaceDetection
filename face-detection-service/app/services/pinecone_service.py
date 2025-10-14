import pinecone
from pinecone import Pinecone, ServerlessSpec
from typing import List, Dict, Any, Optional, Tuple
import numpy as np
from datetime import datetime, timezone
import asyncio
import json

from app.config import settings
from app.models.face_model import FaceEmbedding, SearchFaceResult
from app.utils.logger import setup_logger

logger = setup_logger()


class PineconeService:
    """Service for managing face embeddings in Pinecone vector database"""
    
    def __init__(self):
        self.pc = None
        self.index = None
        self.index_name = settings.pinecone_index_name
        
    async def initialize(self):
        """Initialize Pinecone client and index"""
        try:
            # Initialize Pinecone
            if settings.pinecone_host:
                # Use custom host for local Pinecone instance
                self.pc = Pinecone(
                    api_key=settings.pinecone_api_key,
                    host=settings.pinecone_host
                )
            else:
                # Use standard Pinecone cloud service
                self.pc = Pinecone(api_key=settings.pinecone_api_key)
            
            # Check if index exists, create if not
            await self._ensure_index_exists()
            
            # Connect to index
            self.index = self.pc.Index(self.index_name)
            
            logger.info(f"Pinecone service initialized with index: {self.index_name}")
            
        except Exception as e:
            logger.error(f"Failed to initialize Pinecone service: {e}")
            raise
    
    async def _ensure_index_exists(self):
        """Ensure the Pinecone index exists, create if not"""
        try:
            # Get list of existing indexes
            existing_indexes = [index.name for index in self.pc.list_indexes()]
            
            if self.index_name not in existing_indexes:
                logger.info(f"Creating Pinecone index: {self.index_name}")
                
                self.pc.create_index(
                    name=self.index_name,
                    dimension=settings.pinecone_dimension,
                    metric=settings.pinecone_metric,
                    spec=ServerlessSpec(
                        cloud="aws",
                        region=settings.pinecone_environment
                    )
                )
                
                # Wait for index to be ready
                while not self.pc.describe_index(self.index_name).status['ready']:
                    await asyncio.sleep(1)
                    
                logger.info(f"Index {self.index_name} created successfully")
            else:
                logger.info(f"Index {self.index_name} already exists")
                
        except Exception as e:
            logger.error(f"Error ensuring index exists: {e}")
            raise
    
    async def store_face_embedding(self, face_embedding: FaceEmbedding) -> bool:
        """Store a face embedding in Pinecone"""
        try:
            # Prepare metadata
            metadata = {
                "user_id": face_embedding.user_id,
                "name": face_embedding.name,
                "created_at": face_embedding.created_at.isoformat(),
                **face_embedding.metadata
            }
            
            # Upsert to Pinecone
            self.index.upsert(
                vectors=[(
                    face_embedding.id,
                    face_embedding.embedding,
                    metadata
                )]
            )
            
            logger.info(f"Stored face embedding: {face_embedding.id} for user: {face_embedding.user_id}")
            return True
            
        except Exception as e:
            logger.error(f"Error storing face embedding: {e}")
            return False
    
    async def search_similar_faces(
        self, 
        query_embedding: List[float], 
        top_k: int = 10,
        threshold: Optional[float] = None,
        user_id: Optional[str] = None
    ) -> List[SearchFaceResult]:
        """Search for similar faces in Pinecone"""
        try:
            # Prepare filter
            filter_dict = {}
            if user_id:
                filter_dict["user_id"] = user_id
            
            # Search in Pinecone
            search_results = self.index.query(
                vector=query_embedding,
                top_k=top_k,
                include_metadata=True,
                filter=filter_dict if filter_dict else None
            )
            
            # Process results
            results = []
            similarity_threshold = threshold or settings.face_threshold
            
            for match in search_results.matches:
                if match.score >= similarity_threshold:
                    result = SearchFaceResult(
                        face_id=match.id,
                        user_id=match.metadata.get("user_id", ""),
                        name=match.metadata.get("name", "Unknown"),
                        similarity_score=float(match.score),
                        metadata=match.metadata
                    )
                    results.append(result)
            
            logger.info(f"Found {len(results)} similar faces above threshold {similarity_threshold}")
            return results
            
        except Exception as e:
            logger.error(f"Error searching similar faces: {e}")
            return []
    
    async def find_best_match(
        self, 
        query_embedding: List[float],
        threshold: Optional[float] = None
    ) -> Optional[SearchFaceResult]:
        """Find the best matching face"""
        results = await self.search_similar_faces(
            query_embedding=query_embedding,
            top_k=1,
            threshold=threshold
        )
        
        return results[0] if results else None
    
    async def delete_face_embedding(self, face_id: str) -> bool:
        """Delete a face embedding from Pinecone"""
        try:
            self.index.delete(ids=[face_id])
            logger.info(f"Deleted face embedding: {face_id}")
            return True
            
        except Exception as e:
            logger.error(f"Error deleting face embedding: {e}")
            return False
    
    async def delete_user_faces(self, user_id: str) -> int:
        """Delete all faces for a specific user"""
        try:
            # First, query to get all face IDs for the user
            search_results = self.index.query(
                vector=[0.0] * settings.pinecone_dimension,  # Dummy vector
                top_k=10000,  # Large number to get all results
                include_metadata=True,
                filter={"user_id": user_id}
            )
            
            # Extract face IDs
            face_ids = [match.id for match in search_results.matches]
            
            if face_ids:
                # Delete all faces for the user
                self.index.delete(ids=face_ids)
                logger.info(f"Deleted {len(face_ids)} faces for user: {user_id}")
            
            return len(face_ids)
            
        except Exception as e:
            logger.error(f"Error deleting user faces: {e}")
            return 0
    
    async def get_face_stats(self) -> Dict[str, Any]:
        """Get statistics about the face database"""
        try:
            # Get index stats
            index_stats = self.index.describe_index_stats()
            
            # Query all faces to get unique users (this is not efficient for large datasets)
            # In production, you might want to maintain a separate count
            search_results = self.index.query(
                vector=[0.0] * settings.pinecone_dimension,
                top_k=10000,
                include_metadata=True
            )
            
            unique_users = set()
            for match in search_results.matches:
                if "user_id" in match.metadata:
                    unique_users.add(match.metadata["user_id"])
            
            return {
                "total_faces": index_stats.total_vector_count,
                "total_users": len(unique_users),
                "index_stats": {
                    "dimension": index_stats.dimension,
                    "index_fullness": index_stats.index_fullness,
                    "total_vector_count": index_stats.total_vector_count
                },
                "last_updated": datetime.now(timezone.utc)
            }
            
        except Exception as e:
            logger.error(f"Error getting face stats: {e}")
            return {
                "total_faces": 0,
                "total_users": 0,
                "index_stats": {},
                "last_updated": datetime.now(timezone.utc)
            }
    
    async def close(self):
        """Close Pinecone connection"""
        # Pinecone client doesn't require explicit closing
        logger.info("Pinecone service closed")
        pass