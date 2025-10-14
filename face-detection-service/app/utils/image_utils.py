import cv2
import numpy as np
from PIL import Image
import io
from typing import Union, Tuple
import base64

from app.config import settings


def preprocess_image(image: np.ndarray) -> np.ndarray:
    """Preprocess image for face detection"""
    # Convert BGR to RGB if needed
    if len(image.shape) == 3 and image.shape[2] == 3:
        # Assume BGR (OpenCV format)
        image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    
    return image


def normalize_embedding(embedding: np.ndarray) -> np.ndarray:
    """Normalize face embedding to unit vector"""
    embedding = embedding.astype(np.float32)
    norm = np.linalg.norm(embedding)
    if norm == 0:
        return embedding
    return embedding / norm


def decode_base64_image(base64_string: str) -> np.ndarray:
    """Decode base64 encoded image to numpy array"""
    try:
        # Remove data URL prefix if present
        if base64_string.startswith('data:image'):
            base64_string = base64_string.split(',')[1]
        
        # Decode base64
        image_bytes = base64.b64decode(base64_string)
        
        # Convert to PIL Image
        pil_image = Image.open(io.BytesIO(image_bytes))
        
        # Convert to RGB if needed
        if pil_image.mode != 'RGB':
            pil_image = pil_image.convert('RGB')
        
        # Convert to numpy array
        image_array = np.array(pil_image)
        
        return image_array
        
    except Exception as e:
        raise ValueError(f"Invalid base64 image: {e}")


def encode_image_to_base64(image: np.ndarray, format: str = "JPEG") -> str:
    """Encode numpy image array to base64 string"""
    try:
        # Convert to PIL Image
        if image.dtype != np.uint8:
            image = (image * 255).astype(np.uint8)
        
        pil_image = Image.fromarray(image)
        
        # Save to bytes
        buffer = io.BytesIO()
        pil_image.save(buffer, format=format)
        buffer.seek(0)
        
        # Encode to base64
        base64_string = base64.b64encode(buffer.getvalue()).decode()
        
        return f"data:image/{format.lower()};base64,{base64_string}"
        
    except Exception as e:
        raise ValueError(f"Failed to encode image: {e}")


def validate_image_file(file_content: bytes) -> bool:
    """Validate if file content is a valid image"""
    try:
        pil_image = Image.open(io.BytesIO(file_content))
        pil_image.verify()
        return True
    except Exception:
        return False


def resize_image(image: np.ndarray, target_size: Tuple[int, int]) -> np.ndarray:
    """Resize image while maintaining aspect ratio"""
    height, width = image.shape[:2]
    target_width, target_height = target_size
    
    # Calculate scaling factor
    scale = min(target_width / width, target_height / height)
    
    # Calculate new dimensions
    new_width = int(width * scale)
    new_height = int(height * scale)
    
    # Resize image
    resized = cv2.resize(image, (new_width, new_height), interpolation=cv2.INTER_AREA)
    
    # Create padded image if needed
    if new_width != target_width or new_height != target_height:
        # Create black canvas
        padded = np.zeros((target_height, target_width, 3), dtype=image.dtype)
        
        # Calculate padding
        y_offset = (target_height - new_height) // 2
        x_offset = (target_width - new_width) // 2
        
        # Place resized image on canvas
        padded[y_offset:y_offset + new_height, x_offset:x_offset + new_width] = resized
        
        return padded
    
    return resized


def draw_face_bbox(
    image: np.ndarray, 
    bbox: list, 
    label: str = "", 
    confidence: float = 0.0,
    color: tuple = (0, 255, 0)
) -> np.ndarray:
    """Draw bounding box and label on image"""
    x1, y1, x2, y2 = [int(coord) for coord in bbox]
    
    # Draw rectangle
    cv2.rectangle(image, (x1, y1), (x2, y2), color, 2)
    
    # Draw label if provided
    if label:
        label_text = f"{label}"
        if confidence > 0:
            label_text += f" ({confidence:.2f})"
        
        # Get text size
        (text_width, text_height), baseline = cv2.getTextSize(
            label_text, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2
        )
        
        # Draw background rectangle
        cv2.rectangle(
            image, 
            (x1, y1 - text_height - baseline - 5), 
            (x1 + text_width, y1), 
            color, 
            -1
        )
        
        # Draw text
        cv2.putText(
            image, 
            label_text, 
            (x1, y1 - baseline - 2), 
            cv2.FONT_HERSHEY_SIMPLEX, 
            0.6, 
            (0, 0, 0), 
            2
        )
    
    return image


def check_image_size(file_size: int) -> bool:
    """Check if image file size is within limits"""
    return file_size <= settings.max_file_size


def get_image_extension(filename: str) -> str:
    """Get file extension from filename"""
    return filename.lower().split('.')[-1] if '.' in filename else ""


def is_allowed_extension(filename: str) -> bool:
    """Check if file extension is allowed"""
    ext = f".{get_image_extension(filename)}"
    return ext in settings.allowed_extensions