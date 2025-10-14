from fastapi import APIRouter, File, UploadFile, HTTPException, Form, Query, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
import cv2
import numpy as np
from PIL import Image
import io

from app.models.face_model import (
    RegisterFaceRequest,
    RegisterFaceResponse,
    RecognizeFaceResponse,
    SearchFaceRequest,
    SearchFaceResponse,
    DeleteFaceResponse,
    FaceStatsResponse
)
from app.services.face_service import FaceService
from app.utils.image_utils import (
    validate_image_file,
    is_allowed_extension,
    check_image_size,
    decode_base64_image
)
from app.config import settings
from app.utils.logger import setup_logger

logger = setup_logger()
router = APIRouter()


def get_face_service(request: Request) -> FaceService:
    """Get face service from app state"""
    return request.app.state.face_service


@router.post("/register", response_model=RegisterFaceResponse)
async def register_face(
    user_id: str = Form(..., description="User ID to associate with the face"),
    name: str = Form(..., description="Person's name"),
    file: UploadFile = File(..., description="Image file containing the face"),
    metadata: Optional[str] = Form(None, description="Additional metadata as JSON string"),
    request: Request = None
):
    """Register a new face in the database"""
    try:
        face_service = get_face_service(request)
        
        # Validate file
        if not is_allowed_extension(file.filename):
            raise HTTPException(
                status_code=400, 
                detail=f"File type not allowed. Allowed types: {settings.allowed_extensions}"
            )
        
        # Read file content
        file_content = await file.read()
        
        if not check_image_size(len(file_content)):
            raise HTTPException(
                status_code=400,
                detail=f"File size too large. Maximum size: {settings.max_file_size} bytes"
            )
        
        if not validate_image_file(file_content):
            raise HTTPException(status_code=400, detail="Invalid image file")
        
        # Convert to OpenCV format
        pil_image = Image.open(io.BytesIO(file_content))
        if pil_image.mode != 'RGB':
            pil_image = pil_image.convert('RGB')
        
        image_array = np.array(pil_image)
        
        # Parse metadata
        metadata_dict = {}
        if metadata:
            try:
                import json
                metadata_dict = json.loads(metadata)
            except json.JSONDecodeError:
                raise HTTPException(status_code=400, detail="Invalid metadata JSON")
        
        # Register face
        result = await face_service.register_face(
            image=image_array,
            user_id=user_id,
            name=name,
            metadata=metadata_dict
        )
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in register_face endpoint: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.post("/register/base64", response_model=RegisterFaceResponse)
async def register_face_base64(
    user_id: str,
    name: str,
    image_base64: str,
    metadata: Optional[Dict[str, Any]] = None,
    request: Request = None
):
    """Register a new face using base64 encoded image"""
    try:
        face_service = get_face_service(request)
        
        # Decode base64 image
        image_array = decode_base64_image(image_base64)
        
        # Register face
        result = await face_service.register_face(
            image=image_array,
            user_id=user_id,
            name=name,
            metadata=metadata or {}
        )
        
        return result
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error in register_face_base64 endpoint: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.post("/recognize", response_model=RecognizeFaceResponse)
async def recognize_faces(
    file: UploadFile = File(..., description="Image file to analyze"),
    request: Request = None
):
    """Recognize faces in an image"""
    try:
        face_service = get_face_service(request)
        
        # Validate file
        if not is_allowed_extension(file.filename):
            raise HTTPException(
                status_code=400,
                detail=f"File type not allowed. Allowed types: {settings.allowed_extensions}"
            )
        
        # Read and validate file
        file_content = await file.read()
        
        if not check_image_size(len(file_content)):
            raise HTTPException(
                status_code=400,
                detail=f"File size too large. Maximum size: {settings.max_file_size} bytes"
            )
        
        if not validate_image_file(file_content):
            raise HTTPException(status_code=400, detail="Invalid image file")
        
        # Convert to OpenCV format
        pil_image = Image.open(io.BytesIO(file_content))
        if pil_image.mode != 'RGB':
            pil_image = pil_image.convert('RGB')
        
        image_array = np.array(pil_image)
        
        # Recognize faces
        result = await face_service.recognize_faces(image_array)
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in recognize_faces endpoint: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


class RecognizeBase64Request(BaseModel):
    """Request model for base64 face recognition"""
    image_base64: str = Field(description="Base64 encoded image")

@router.post("/recognize/base64", response_model=RecognizeFaceResponse)
async def recognize_faces_base64(
    request_data: RecognizeBase64Request,
    request: Request = None
):
    """Recognize faces in a base64 encoded image"""
    try:
        face_service = get_face_service(request)
        
        # Decode base64 image
        image_array = decode_base64_image(request_data.image_base64)
        
        # Recognize faces
        result = await face_service.recognize_faces(image_array)
        
        return result
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error in recognize_faces_base64 endpoint: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.post("/search", response_model=SearchFaceResponse)
async def search_faces(
    file: UploadFile = File(..., description="Image file containing face to search"),
    top_k: int = Query(10, ge=1, le=100, description="Number of similar faces to return"),
    threshold: Optional[float] = Query(None, ge=0.0, le=1.0, description="Similarity threshold"),
    user_id: Optional[str] = Query(None, description="Filter by user ID"),
    request: Request = None
):
    """Search for similar faces"""
    try:
        face_service = get_face_service(request)
        
        # Validate file
        if not is_allowed_extension(file.filename):
            raise HTTPException(
                status_code=400,
                detail=f"File type not allowed. Allowed types: {settings.allowed_extensions}"
            )
        
        # Read and validate file
        file_content = await file.read()
        
        if not check_image_size(len(file_content)):
            raise HTTPException(
                status_code=400,
                detail=f"File size too large. Maximum size: {settings.max_file_size} bytes"
            )
        
        if not validate_image_file(file_content):
            raise HTTPException(status_code=400, detail="Invalid image file")
        
        # Convert to OpenCV format
        pil_image = Image.open(io.BytesIO(file_content))
        if pil_image.mode != 'RGB':
            pil_image = pil_image.convert('RGB')
        
        image_array = np.array(pil_image)
        
        # Search faces
        result = await face_service.search_faces(
            image=image_array,
            top_k=top_k,
            threshold=threshold,
            user_id=user_id
        )
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in search_faces endpoint: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.delete("/{face_id}", response_model=DeleteFaceResponse)
async def delete_face(
    face_id: str,
    request: Request = None
):
    """Delete a face from the database"""
    try:
        face_service = get_face_service(request)
        
        result = await face_service.delete_face(face_id)
        
        if not result.success:
            raise HTTPException(status_code=404, detail=result.message)
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in delete_face endpoint: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.delete("/user/{user_id}")
async def delete_user_faces(
    user_id: str,
    request: Request = None
):
    """Delete all faces for a specific user"""
    try:
        face_service = get_face_service(request)
        
        result = await face_service.delete_user_faces(user_id)
        
        return result
        
    except Exception as e:
        logger.error(f"Error in delete_user_faces endpoint: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.get("/stats", response_model=FaceStatsResponse)
async def get_face_stats(request: Request = None):
    """Get face database statistics"""
    try:
        face_service = get_face_service(request)
        
        result = await face_service.get_face_stats()
        
        return result
        
    except Exception as e:
        logger.error(f"Error in get_face_stats endpoint: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")