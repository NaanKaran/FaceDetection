import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Camera, AlertTriangle, CheckCircle, Settings } from 'lucide-react';

interface DetectionSettings {
  detectionInterval: number;
  confidenceThreshold: number;
  enableAntiSpoofing: boolean;
  enableLivenessDetection: boolean;
}

interface LiveFaceDetectionProps {
  isActive: boolean;
  onFaceDetected: (detection: {
    name: string;
    confidence: number;
    department?: string;
    role?: string;
  }) => void;
  settings: DetectionSettings;
}

interface DetectedFace {
  bbox: number[];
  confidence: number;
  name?: string;
  similarity?: number;
  userId?: string;
}

export const LiveFaceDetection: React.FC<LiveFaceDetectionProps> = ({
  isActive,
  onFaceDetected,
  settings
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [detectedFaces, setDetectedFaces] = useState<DetectedFace[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  // Initialize camera
  const initCamera = useCallback(async () => {
    try {
      setCameraError(null);
      
      // Get camera stream
      const constraints = {
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 }
        },
        audio: false
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (error) {
      console.error('Error accessing camera:', error);
      setCameraError('Failed to access camera. Please check permissions.');
    }
  }, []);

  // Stop camera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // Capture frame and detect faces
  const captureAndDetect = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || isProcessing) {
      return;
    }

    try {
      setIsProcessing(true);
      
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      if (!context) return;

      // Set canvas size to match video
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      // Draw current frame to canvas
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Convert canvas to base64
      const imageBase64 = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];

      // Send to face recognition service
      const response = await fetch('/api/attendance/live-feed/current-event/current-camera', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          imageBase64
        })
      });

      if (response.ok) {
        const data = await response.json();
        const faceResults = data.data;

        setDetectedFaces(faceResults.detectedFaces || []);

        // Notify parent component of recognized faces
        if (faceResults.recognizedFaces && faceResults.recognizedFaces.length > 0) {
          faceResults.recognizedFaces.forEach((face: any) => {
            if (face.confidence >= settings.confidenceThreshold) {
              onFaceDetected({
                name: face.name,
                confidence: face.confidence,
                department: face.metadata?.department,
                role: face.metadata?.role
              });
            }
          });
        }
      }
    } catch (error) {
      console.error('Error in face detection:', error);
    } finally {
      setIsProcessing(false);
    }
  }, [isProcessing, onFaceDetected, settings.confidenceThreshold]);

  // Start face detection interval
  const startDetection = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    intervalRef.current = setInterval(captureAndDetect, settings.detectionInterval);
  }, [captureAndDetect, settings.detectionInterval]);

  // Stop face detection interval
  const stopDetection = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setDetectedFaces([]);
  }, []);

  // Draw bounding boxes on detected faces
  const drawBoundingBoxes = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || detectedFaces.length === 0) {
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    if (!context) return;

    // Clear previous drawings
    context.clearRect(0, 0, canvas.width, canvas.height);

    // Draw bounding boxes for each detected face
    detectedFaces.forEach(face => {
      const [x, y, width, height] = face.bbox;
      
      // Determine color based on recognition status
      const isRecognized = face.name && face.confidence && face.confidence >= settings.confidenceThreshold;
      const color = isRecognized ? '#10B981' : '#F59E0B'; // Green for recognized, yellow for detected
      
      // Draw bounding box
      context.strokeStyle = color;
      context.lineWidth = 3;
      context.strokeRect(x, y, width - x, height - y);
      
      // Draw label background
      if (face.name) {
        const label = `${face.name} (${Math.round((face.confidence || 0) * 100)}%)`;
        const labelWidth = context.measureText(label).width + 10;
        const labelHeight = 25;
        
        context.fillStyle = color;
        context.fillRect(x, y - labelHeight, labelWidth, labelHeight);
        
        // Draw label text
        context.fillStyle = 'white';
        context.font = '14px Arial';
        context.fillText(label, x + 5, y - 8);
      }
    });
  }, [detectedFaces, settings.confidenceThreshold]);

  // Effect to handle active state changes
  useEffect(() => {
    if (isActive) {
      initCamera();
    } else {
      stopCamera();
      stopDetection();
    }

    return () => {
      stopCamera();
      stopDetection();
    };
  }, [isActive, initCamera, stopCamera, stopDetection]);

  // Effect to handle detection interval changes
  useEffect(() => {
    if (isActive && videoRef.current?.readyState === 4) {
      startDetection();
    } else {
      stopDetection();
    }
  }, [isActive, startDetection, stopDetection]);

  // Effect to draw bounding boxes
  useEffect(() => {
    drawBoundingBoxes();
  }, [detectedFaces, drawBoundingBoxes]);

  return (
    <div className="relative">
      <div className="relative bg-black rounded-lg overflow-hidden" style={{ aspectRatio: '16/9' }}>
        {/* Video Element */}
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          playsInline
          muted
        />
        
        {/* Canvas for drawing bounding boxes */}
        <canvas
          ref={canvasRef}
          className="absolute top-0 left-0 w-full h-full pointer-events-none"
          style={{ zIndex: 1 }}
        />
        
        {/* Status Indicators */}
        <div className="absolute top-4 left-4 flex items-center gap-2" style={{ zIndex: 2 }}>
          {isActive && !cameraError && (
            <div className="flex items-center gap-2 px-3 py-1 bg-black bg-opacity-60 rounded-full text-white text-sm">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
              LIVE
            </div>
          )}
          
          {isProcessing && (
            <div className="flex items-center gap-2 px-3 py-1 bg-black bg-opacity-60 rounded-full text-white text-sm">
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              Processing
            </div>
          )}
        </div>

        {/* Detection Stats */}
        <div className="absolute top-4 right-4 flex flex-col gap-2" style={{ zIndex: 2 }}>
          {detectedFaces.length > 0 && (
            <div className="px-3 py-1 bg-black bg-opacity-60 rounded-full text-white text-sm">
              {detectedFaces.length} face{detectedFaces.length !== 1 ? 's' : ''} detected
            </div>
          )}
          
          {detectedFaces.some(face => face.name) && (
            <div className="px-3 py-1 bg-green-600 bg-opacity-80 rounded-full text-white text-sm flex items-center gap-1">
              <CheckCircle className="w-4 h-4" />
              {detectedFaces.filter(face => face.name && (face.confidence || 0) >= settings.confidenceThreshold).length} recognized
            </div>
          )}
        </div>

        {/* Error State */}
        {cameraError && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-900 text-white">
            <div className="text-center">
              <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Camera Error</h3>
              <p className="text-gray-300 mb-4">{cameraError}</p>
              <button
                onClick={initCamera}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-md text-white font-medium"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {/* No Camera State */}
        {!isActive && !cameraError && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-900 text-white">
            <div className="text-center">
              <Camera className="w-16 h-16 text-gray-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Camera Inactive</h3>
              <p className="text-gray-300">Start face recognition to begin live detection</p>
            </div>
          </div>
        )}
      </div>

      {/* Detection Info */}
      {isActive && !cameraError && (
        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div className="bg-gray-100 p-3 rounded">
            <div className="font-medium text-gray-700">Detection Interval</div>
            <div className="text-gray-900">{settings.detectionInterval}ms</div>
          </div>
          <div className="bg-gray-100 p-3 rounded">
            <div className="font-medium text-gray-700">Confidence Threshold</div>
            <div className="text-gray-900">{Math.round(settings.confidenceThreshold * 100)}%</div>
          </div>
          <div className="bg-gray-100 p-3 rounded">
            <div className="font-medium text-gray-700">Anti-Spoofing</div>
            <div className="text-gray-900">{settings.enableAntiSpoofing ? 'Enabled' : 'Disabled'}</div>
          </div>
          <div className="bg-gray-100 p-3 rounded">
            <div className="font-medium text-gray-700">Liveness Detection</div>
            <div className="text-gray-900">{settings.enableLivenessDetection ? 'Enabled' : 'Disabled'}</div>
          </div>
        </div>
      )}
    </div>
  );
};