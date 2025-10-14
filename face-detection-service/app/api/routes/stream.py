from fastapi import APIRouter, HTTPException, Request, BackgroundTasks
from fastapi.responses import StreamingResponse
from typing import Optional, Dict, Any
import cv2
import numpy as np
import asyncio
import time
import uuid
from datetime import datetime, timezone
import json
import threading
from collections import deque

from app.services.face_service import FaceService
from app.utils.logger import setup_logger
from app.config import settings

logger = setup_logger()
router = APIRouter()

# Global dictionary to store active streams
active_streams: Dict[str, Dict[str, Any]] = {}
stream_lock = threading.Lock()

class VideoStream:
    def __init__(self, source: str, stream_id: str, face_service: FaceService):
        self.source = source
        self.stream_id = stream_id
        self.face_service = face_service
        self.cap = None
        self.is_active = False
        self.last_frame = None
        self.detections = deque(maxlen=10)  # Keep last 10 detections
        self.thread = None
        
    async def initialize(self):
        """Initialize video capture"""
        try:
            # Determine source type and initialize capture
            if self.source.startswith('rtsp://'):
                # RTSP stream
                self.cap = cv2.VideoCapture(self.source, cv2.CAP_FFMPEG)
                self.cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
            elif self.source.startswith('http://') or self.source.startswith('https://'):
                # HTTP stream
                self.cap = cv2.VideoCapture(self.source)
            else:
                # Webcam (device number)
                device_num = int(self.source)
                self.cap = cv2.VideoCapture(device_num)
                
            if not self.cap.isOpened():
                raise Exception(f"Failed to open video source: {self.source}")
                
            # Set some properties for better streaming
            self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
            self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)
            self.cap.set(cv2.CAP_PROP_FPS, 30)
            
            self.is_active = True
            logger.info(f"Video stream {self.stream_id} initialized successfully")
            return True
            
        except Exception as e:
            logger.error(f"Error initializing video stream {self.stream_id}: {e}")
            return False
    
    def start_processing(self):
        """Start background processing thread"""
        if self.thread is None or not self.thread.is_alive():
            self.thread = threading.Thread(target=self._process_frames, daemon=True)
            self.thread.start()
    
    def _process_frames(self):
        """Background thread to process frames"""
        while self.is_active and self.cap and self.cap.isOpened():
            try:
                ret, frame = self.cap.read()
                if not ret:
                    time.sleep(0.1)
                    continue
                    
                self.last_frame = frame.copy()
                
                # Run face detection every few frames to avoid overload
                if len(self.detections) == 0 or time.time() - self.detections[-1].get('timestamp', 0) > 1.0:
                    asyncio.run(self._detect_faces(frame))
                    
                time.sleep(0.033)  # ~30 FPS
                
            except Exception as e:
                logger.error(f"Error processing frame in stream {self.stream_id}: {e}")
                time.sleep(1.0)
    
    async def _detect_faces(self, frame):
        """Detect faces in frame"""
        try:
            detections = await self.face_service.detect_faces(frame)
            
            detection_data = {
                'timestamp': time.time(),
                'faces': []
            }
            
            for detection in detections:
                face_data = {
                    'bbox': detection.bbox,
                    'confidence': detection.confidence,
                    'embedding': detection.embedding
                }
                detection_data['faces'].append(face_data)
                
            self.detections.append(detection_data)
            
        except Exception as e:
            logger.error(f"Error detecting faces: {e}")
    
    def get_frame(self):
        """Get latest frame with face detection overlays"""
        if self.last_frame is None:
            return None
            
        frame = self.last_frame.copy()
        
        # Draw face detection boxes if we have recent detections
        if self.detections:
            latest_detection = self.detections[-1]
            if time.time() - latest_detection['timestamp'] < 2.0:  # Show detections for 2 seconds
                for face in latest_detection['faces']:
                    bbox = face['bbox']
                    confidence = face['confidence']
                    
                    # Draw bounding box
                    x1, y1, x2, y2 = [int(coord) for coord in bbox]
                    color = (0, 255, 0) if confidence > 0.7 else (0, 255, 255)
                    cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)
                    
                    # Draw confidence
                    label = f"{confidence:.2f}"
                    cv2.putText(frame, label, (x1, y1 - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)
        
        return frame
    
    def get_detections(self):
        """Get recent face detections"""
        return list(self.detections)
    
    def stop(self):
        """Stop the video stream"""
        self.is_active = False
        if self.cap:
            self.cap.release()
        if self.thread and self.thread.is_alive():
            self.thread.join(timeout=5.0)


def get_face_service(request: Request) -> FaceService:
    """Get face service from app state"""
    return request.app.state.face_service


@router.post("/start")
async def start_stream(
    source: str,
    request: Request,
    background_tasks: BackgroundTasks
):
    """Start a new video stream"""
    try:
        face_service = get_face_service(request)
        
        # Generate unique stream ID
        stream_id = str(uuid.uuid4())
        
        # Create and initialize stream
        stream = VideoStream(source, stream_id, face_service)
        
        if not await stream.initialize():
            raise HTTPException(status_code=400, detail="Failed to initialize video stream")
        
        # Store in active streams
        with stream_lock:
            active_streams[stream_id] = {
                'stream': stream,
                'created_at': datetime.now(timezone.utc),
                'source': source
            }
        
        # Start background processing
        stream.start_processing()
        
        logger.info(f"Started video stream {stream_id} for source: {source}")
        
        return {
            "stream_id": stream_id,
            "source": source,
            "status": "started",
            "created_at": active_streams[stream_id]['created_at']
        }
        
    except Exception as e:
        logger.error(f"Error starting video stream: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{stream_id}")
async def stop_stream(stream_id: str):
    """Stop a video stream"""
    try:
        with stream_lock:
            if stream_id not in active_streams:
                raise HTTPException(status_code=404, detail="Stream not found")
            
            stream_data = active_streams[stream_id]
            stream = stream_data['stream']
            
            # Stop the stream
            stream.stop()
            
            # Remove from active streams
            del active_streams[stream_id]
        
        logger.info(f"Stopped video stream {stream_id}")
        
        return {
            "stream_id": stream_id,
            "status": "stopped"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error stopping video stream: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{stream_id}/video")
async def stream_video(stream_id: str):
    """Stream video frames"""
    try:
        with stream_lock:
            if stream_id not in active_streams:
                raise HTTPException(status_code=404, detail="Stream not found")
            
            stream = active_streams[stream_id]['stream']
        
        def generate_frames():
            while stream.is_active:
                frame = stream.get_frame()
                if frame is not None:
                    # Encode frame as JPEG
                    _, buffer = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, 80])
                    frame_bytes = buffer.tobytes()
                    
                    yield (b'--frame\r\n'
                           b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n')
                else:
                    time.sleep(0.033)  # ~30 FPS
        
        return StreamingResponse(
            generate_frames(),
            media_type="multipart/x-mixed-replace; boundary=frame"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error streaming video: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{stream_id}/detections")
async def get_stream_detections(stream_id: str):
    """Get recent face detections from stream"""
    try:
        with stream_lock:
            if stream_id not in active_streams:
                raise HTTPException(status_code=404, detail="Stream not found")
            
            stream = active_streams[stream_id]['stream']
        
        detections = stream.get_detections()
        
        return {
            "stream_id": stream_id,
            "detections": detections,
            "count": len(detections)
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting stream detections: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/active")
async def get_active_streams():
    """Get list of active streams"""
    try:
        with stream_lock:
            streams_info = []
            for stream_id, stream_data in active_streams.items():
                streams_info.append({
                    "stream_id": stream_id,
                    "source": stream_data['source'],
                    "created_at": stream_data['created_at'],
                    "is_active": stream_data['stream'].is_active
                })
        
        return {
            "active_streams": streams_info,
            "count": len(streams_info)
        }
        
    except Exception as e:
        logger.error(f"Error getting active streams: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/{stream_id}/recognize")
async def recognize_faces_in_stream(
    stream_id: str,
    request: Request
):
    """Perform face recognition on latest frame from stream"""
    try:
        face_service = get_face_service(request)
        
        with stream_lock:
            if stream_id not in active_streams:
                raise HTTPException(status_code=404, detail="Stream not found")
            
            stream = active_streams[stream_id]['stream']
        
        frame = stream.get_frame()
        if frame is None:
            raise HTTPException(status_code=400, detail="No frame available")
        
        # Perform face recognition
        result = await face_service.recognize_faces(frame)
        
        return {
            "stream_id": stream_id,
            "recognition_result": result,
            "timestamp": datetime.now(timezone.utc)
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error recognizing faces in stream: {e}")
        raise HTTPException(status_code=500, detail=str(e))