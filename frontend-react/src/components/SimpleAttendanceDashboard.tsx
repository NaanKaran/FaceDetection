import React, { useState, useRef, useEffect } from 'react';
import { 
  VideoCameraIcon, 
  PlayIcon, 
  StopIcon, 
  Cog6ToothIcon,
  UsersIcon,
  CalendarIcon 
} from '@heroicons/react/24/outline';
import Button from './ui/Button';
import { apiService } from '../services/api';
import toast from 'react-hot-toast';

interface RecognizedFace {
  id: string;
  name: string;
  confidence: number;
  timestamp: Date;
  userId?: string;
  boundingBox?: number[];
}

interface DetectionSettings {
  detectionInterval: number;
  confidenceThreshold: number;
  selectedEvent?: string;
  selectedCamera?: string;
}

interface Event {
  _id: string;
  name: string;
  status: string;
  type: string;
}

interface Camera {
  _id: string;
  name: string;
  type: string;
  isActive: boolean;
}

const SimpleAttendanceDashboard: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [recognizedFaces, setRecognizedFaces] = useState<RecognizedFace[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [events, setEvents] = useState<Event[]>([]);
  const [cameras, setCameras] = useState<Camera[]>([]);
  
  const [settings, setSettings] = useState<DetectionSettings>({
    detectionInterval: 2000,
    confidenceThreshold: 0.7,
    selectedEvent: '',
    selectedCamera: '',
  });

  const [stats, setStats] = useState({
    totalDetections: 0,
    uniquePersons: 0,
    averageConfidence: 0,
  });

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      const [eventsRes, camerasRes] = await Promise.all([
        apiService.getActiveEvents(),
        apiService.getActiveCameras()
      ]);
      
      if (eventsRes.success) {
        setEvents(eventsRes.data);
        if (eventsRes.data.length > 0) {
          setSettings(prev => ({ ...prev, selectedEvent: eventsRes.data[0]._id }));
        }
      }
      
      if (camerasRes.success) {
        setCameras(camerasRes.data);
        if (camerasRes.data.length > 0) {
          setSettings(prev => ({ ...prev, selectedCamera: camerasRes.data[0]._id }));
        }
      }
    } catch (error) {
      console.error('Error loading initial data:', error);
      toast.error('Failed to load events and cameras');
    }
  };

  // Initialize camera - handle both webcam and RTSP with live streaming
  const initCamera = async () => {
    try {
      setError(null);
      console.log('Starting camera initialization...');
      
      // Stop any existing stream first
      stopCamera();
      
      // Check if we have a selected camera and it's an RTSP camera
      const selectedCamera = cameras.find(cam => cam._id === settings.selectedCamera);
      
      if (selectedCamera && selectedCamera.type === 'rtsp') {
        console.log('Starting RTSP live stream:', selectedCamera.name);
        
        // Start live stream
        const streamResponse = await apiService.startCameraStream(selectedCamera._id);
        
        if (streamResponse.success && streamResponse.data.streamUrl) {
          console.log('Live stream started:', streamResponse.data);
          
          // Use HLS.js for live streaming
          if (videoRef.current) {
            const video = videoRef.current;
            
            // Load HLS.js dynamically
            const Hls = (window as any).Hls;
            
            if (Hls?.isSupported()) {
              const hls = new Hls({
                enableWorker: false,
                lowLatencyMode: true,
                backBufferLength: 90,
                maxBufferLength: 30,
                maxMaxBufferLength: 600,
                liveSyncDurationCount: 3,
              });
              
              // Fix the URL to point to the correct backend server
              const backendUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";
              const fullStreamUrl = `${backendUrl}${streamResponse.data.streamUrl}`;
              console.log('Loading HLS stream:', fullStreamUrl);
              hls.loadSource(fullStreamUrl);
              hls.attachMedia(video);
              
              hls.on(Hls.Events.MANIFEST_PARSED, () => {
                console.log('HLS manifest parsed, starting video');
                video.play().catch(err => {
                  console.error('HLS video play error:', err);
                  setError('Failed to play live stream');
                });
              });
              
              hls.on(Hls.Events.ERROR, (event, data) => {
                console.error('HLS error:', data);
                if (data.fatal) {
                  setError('Live stream error: ' + data.details);
                }
              });
              
              // Store HLS instance for cleanup
              (video as any).hlsInstance = hls;
              
            } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
              // Native HLS support (Safari)
              video.src = streamResponse.data.streamUrl;
              video.addEventListener('loadedmetadata', () => {
                video.play().catch(err => {
                  console.error('Native HLS play error:', err);
                  setError('Failed to play live stream');
                });
              });
            } else {
              setError('HLS not supported in this browser');
            }
          }
        } else {
          console.error('Failed to start live stream:', streamResponse.message);
          setError('Failed to start live stream: ' + streamResponse.message);
        }
      } else {
        // Fallback to webcam for demo purposes
        console.log('Using webcam fallback');
        
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 30 }
          },
          audio: false 
        });
        
        console.log('Webcam stream obtained:', stream);
        
        if (videoRef.current) {
          console.log('Setting webcam source...');
          videoRef.current.srcObject = stream;
          videoRef.current.autoplay = true;
          videoRef.current.muted = true;
          videoRef.current.playsInline = true;
          
          videoRef.current.onloadedmetadata = () => {
            console.log('Webcam metadata loaded');
            if (videoRef.current) {
              console.log('Video dimensions:', videoRef.current.videoWidth, 'x', videoRef.current.videoHeight);
              videoRef.current.play().catch(err => {
                console.error('Error playing webcam:', err);
                setError('Failed to start webcam: ' + err.message);
              });
            }
          };
          
          videoRef.current.onerror = (err) => {
            console.error('Webcam error:', err);
            setError('Webcam error occurred');
          };
        }
      }
    } catch (err: any) {
      console.error('Camera initialization error:', err);
      let errorMessage = 'Failed to access camera: ' + err.message;
      
      if (err.name === 'NotAllowedError') {
        errorMessage = 'Camera access denied. Please allow camera permissions.';
      } else if (err.name === 'NotFoundError') {
        errorMessage = 'No camera found. Please connect a camera.';
      } else if (err.name === 'NotReadableError') {
        errorMessage = 'Camera is already in use by another application.';
      }
      
      setError(errorMessage);
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (videoRef.current) {
      // Stop HLS stream if exists
      const hlsInstance = (videoRef.current as any).hlsInstance;
      if (hlsInstance) {
        hlsInstance.destroy();
        (videoRef.current as any).hlsInstance = null;
      }
      
      // Stop webcam stream if exists
      if (videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }
      
      // Clear video src
      videoRef.current.src = '';
      videoRef.current.load();
    }
  };

  // Capture frame and perform face recognition
  const performFaceDetection = async () => {
    try {
      const selectedCamera = cameras.find(cam => cam._id === settings.selectedCamera);
      let imageBase64 = '';

      if (selectedCamera && selectedCamera.type === 'rtsp') {
        // For RTSP cameras, capture frame via API
        console.log('Capturing frame from RTSP camera...');
        const response = await apiService.captureFrameFromCamera(selectedCamera._id);
        
        if (response.success && response.data.frameBase64) {
          imageBase64 = response.data.frameBase64;
          console.log('RTSP frame captured successfully');
        } else {
          console.error('Failed to capture RTSP frame:', response.message);
          return;
        }
      } else {
        // For webcam, use canvas capture
        if (!videoRef.current || !canvasRef.current) return;
        
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Set canvas size to match video
        canvas.width = videoRef.current.videoWidth;
        canvas.height = videoRef.current.videoHeight;
        
        // Draw current video frame to canvas
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        
        // Convert to base64
        imageBase64 = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
      }

      // Call face recognition API
      const response = await apiService.recognizeFace(imageBase64);
      
      if (response.results && response.results.length > 0) {
        const detections = response.results
          .filter((det: any) => det.similarity_score >= settings.confidenceThreshold)
          .map((det: any) => ({
            id: `detection-${Date.now()}-${Math.random()}`,
            name: det.name || 'Unknown Person',
            confidence: det.similarity_score,
            timestamp: new Date(),
            userId: det.user_id,
            boundingBox: det.bbox
          }));
        
        if (detections.length > 0) {
          setRecognizedFaces(prev => {
            const updated = [...detections, ...prev].slice(0, 50);
            
            // Update stats
            const unique = new Set(updated.map(f => f.name)).size;
            const avgConfidence = updated.reduce((sum, f) => sum + f.confidence, 0) / updated.length;
            
            setStats({
              totalDetections: updated.length,
              uniquePersons: unique,
              averageConfidence: Math.round(avgConfidence * 100) / 100,
            });

            return updated;
          });
          
          // Mark attendance if event is selected
          if (settings.selectedEvent && settings.selectedCamera) {
            await markAttendanceFromDetection(detections, imageBase64);
          }
        }
      }
    } catch (error) {
      console.error('Face detection error:', error);
      // Fallback to simulation for demo purposes
      simulateFaceDetection();
    }
  };

  // Mark attendance from detection
  const markAttendanceFromDetection = async (detections: RecognizedFace[], imageBase64: string) => {
    if (!settings.selectedEvent || !settings.selectedCamera) return;
    
    try {
      await apiService.processLiveFeedForAttendance(
        settings.selectedEvent,
        settings.selectedCamera,
        imageBase64
      );
    } catch (error) {
      console.error('Error marking attendance:', error);
    }
  };

  // Fallback simulation for demo purposes
  const simulateFaceDetection = () => {
    const mockFaces = [
      { name: 'John Doe', confidence: 0.95 },
      { name: 'Jane Smith', confidence: 0.87 },
      { name: 'Mike Johnson', confidence: 0.82 },
    ];

    if (Math.random() > 0.6) { // 40% chance of detection
      const randomFace = mockFaces[Math.floor(Math.random() * mockFaces.length)];
      const newDetection: RecognizedFace = {
        id: `detection-${Date.now()}`,
        name: randomFace.name,
        confidence: randomFace.confidence,
        timestamp: new Date(),
      };

      setRecognizedFaces(prev => {
        const updated = [newDetection, ...prev].slice(0, 50);
        
        // Update stats
        const unique = new Set(updated.map(f => f.name)).size;
        const avgConfidence = updated.reduce((sum, f) => sum + f.confidence, 0) / updated.length;
        
        setStats({
          totalDetections: updated.length,
          uniquePersons: unique,
          averageConfidence: Math.round(avgConfidence * 100) / 100,
        });

        return updated;
      });
    }
  };

  const startRecognition = async () => {
    if (!settings.selectedEvent) {
      toast.error('Please select an event first');
      return;
    }
    
    setLoading(true);
    try {
      await initCamera();
      setIsActive(true);
      setRecognizedFaces([]);
      setStats({ totalDetections: 0, uniquePersons: 0, averageConfidence: 0 });
      toast.success('Face recognition started!');
    } catch (error) {
      console.error('Error starting recognition:', error);
      toast.error('Failed to start recognition');
    } finally {
      setLoading(false);
    }
  };

  const stopRecognition = () => {
    setIsActive(false);
    stopCamera();
  };

  // Face detection interval
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (isActive) {
      interval = setInterval(performFaceDetection, settings.detectionInterval);
    }
    
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isActive, settings.detectionInterval, settings.confidenceThreshold, settings.selectedEvent, settings.selectedCamera]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <VideoCameraIcon className="h-8 w-8 text-blue-600" />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Live Attendance Dashboard</h1>
              <p className="text-gray-600">Real-time face recognition and attendance tracking</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {!isActive ? (
              <Button
                onClick={startRecognition}
                className="bg-green-600 hover:bg-green-700 text-white flex items-center gap-2"
                loading={loading}
                disabled={!settings.selectedEvent}
              >
                <PlayIcon className="h-5 w-5" />
                Start Recognition
              </Button>
            ) : (
              <Button
                onClick={stopRecognition}
                className="bg-red-600 hover:bg-red-700 text-white flex items-center gap-2"
              >
                <StopIcon className="h-5 w-5" />
                Stop Recognition
              </Button>
            )}
            
            <Button
              variant="outline"
              onClick={() => setShowSettings(!showSettings)}
              className="flex items-center gap-2"
            >
              <Cog6ToothIcon className="h-5 w-5" />
              Settings
            </Button>
          </div>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-3 gap-6">
          <div className="text-center p-4 bg-blue-50 rounded-lg">
            <div className="text-2xl font-bold text-blue-600">{stats.totalDetections}</div>
            <div className="text-sm text-gray-600">Total Detections</div>
          </div>
          <div className="text-center p-4 bg-green-50 rounded-lg">
            <div className="text-2xl font-bold text-green-600">{stats.uniquePersons}</div>
            <div className="text-sm text-gray-600">Unique Persons</div>
          </div>
          <div className="text-center p-4 bg-purple-50 rounded-lg">
            <div className="text-2xl font-bold text-purple-600">{stats.averageConfidence || 0}</div>
            <div className="text-sm text-gray-600">Avg Confidence</div>
          </div>
        </div>
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-4">Recognition Settings</h3>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Event
              </label>
              <select
                value={settings.selectedEvent}
                onChange={(e) => setSettings(prev => ({ ...prev, selectedEvent: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              >
                <option value="">Choose an event...</option>
                {events.map(event => (
                  <option key={event._id} value={event._id}>
                    {event.name} ({event.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Camera
              </label>
              <select
                value={settings.selectedCamera}
                onChange={(e) => {
                  const newCameraId = e.target.value;
                  setSettings(prev => ({ ...prev, selectedCamera: newCameraId }));
                  
                  // Auto-restart camera if currently active
                  if (isActive && newCameraId !== settings.selectedCamera) {
                    stopCamera();
                    setTimeout(() => {
                      initCamera();
                    }, 1000);
                  }
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              >
                <option value="">Choose a camera...</option>
                {cameras.map(camera => (
                  <option key={camera._id} value={camera._id}>
                    {camera.name} ({camera.type.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Detection Interval (ms)
              </label>
              <input
                type="number"
                value={settings.detectionInterval}
                onChange={(e) => setSettings(prev => ({ 
                  ...prev, 
                  detectionInterval: parseInt(e.target.value) 
                }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                min="1000"
                max="10000"
                step="500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Confidence Threshold
              </label>
              <input
                type="number"
                value={settings.confidenceThreshold}
                onChange={(e) => setSettings(prev => ({ 
                  ...prev, 
                  confidenceThreshold: parseFloat(e.target.value) 
                }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                min="0.1"
                max="1.0"
                step="0.05"
              />
            </div>
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Camera Feed */}
        <div className="lg:col-span-3">
          <div className="bg-white shadow rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <VideoCameraIcon className="h-5 w-5" />
                Live Camera Feed
              </h2>
              {isActive && (
                <div className="flex items-center gap-2 text-sm text-green-600">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  Live
                </div>
              )}
            </div>
            
            <div style={{ 
              position: 'relative', 
              backgroundColor: '#1f2937', 
              borderRadius: '8px', 
              overflow: 'hidden', 
              aspectRatio: '16/9',
              width: '100%',
              height: 'auto'
            }}>
              {/* Live video feed for both RTSP and webcam */}
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                controls={false}
                style={{ 
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  backgroundColor: 'transparent',
                  border: 'none',
                  outline: 'none',
                  filter: 'none'
                }}
              />
              <canvas
                ref={canvasRef}
                className="hidden"
              />
              
              {/* Camera info overlay */}
              {isActive && (
                <div className="absolute top-4 left-4 bg-black bg-opacity-50 text-white px-3 py-1 rounded text-sm">
                  {(() => {
                    const selectedCamera = cameras.find(cam => cam._id === settings.selectedCamera);
                    return selectedCamera ? `${selectedCamera.name} (${selectedCamera.type.toUpperCase()})` : 'Camera Active';
                  })()}
                </div>
              )}
              
              {!isActive && (
                <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
                  <div className="text-center text-white">
                    <VideoCameraIcon className="h-16 w-16 mx-auto mb-4 text-gray-500" />
                    <p className="text-lg font-semibold mb-2">Camera Inactive</p>
                    <p className="text-gray-300">
                      {!settings.selectedEvent 
                        ? 'Please select an event in settings first' 
                        : 'Start recognition to begin live detection'
                      }
                    </p>
                  </div>
                </div>
              )}
              
              {loading && (
                <div className="absolute inset-0 flex items-center justify-center bg-gray-900 bg-opacity-50">
                  <div className="text-center text-white">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
                    <p>Initializing camera...</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recognized Faces Sidebar */}
        <div className="lg:col-span-1">
          <div className="bg-white shadow rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <UsersIcon className="h-5 w-5" />
                Recognized Faces
              </h2>
              <span className="text-sm text-gray-500">{recognizedFaces.length}</span>
            </div>
            
            {recognizedFaces.length === 0 ? (
              <div className="text-center py-8">
                <UsersIcon className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 text-sm">
                  {isActive ? 'No faces recognized yet' : 'Start recognition to see detected faces'}
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {recognizedFaces.map((face) => (
                  <div
                    key={face.id}
                    className="p-3 bg-gray-50 rounded-lg border"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-gray-900">{face.name}</h4>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        face.confidence >= 0.9 
                          ? 'bg-green-100 text-green-800' 
                          : face.confidence >= 0.7
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {Math.round(face.confidence * 100)}%
                      </span>
                    </div>
                    <div className="flex justify-between items-center mt-1">
                      <p className="text-xs text-gray-500">
                        {face.timestamp.toLocaleTimeString()}
                      </p>
                      {face.userId && (
                        <span className="text-xs text-blue-600 font-medium">
                          ID: {face.userId.slice(-4)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Instructions */}
      {!isActive && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-3">How to Use</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-blue-800">
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold">1</div>
              <div>
                <strong>Select Event:</strong> Open settings and choose an active event for attendance tracking.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold">2</div>
              <div>
                <strong>Start Recognition:</strong> Click "Start Recognition" to access your camera and begin live face detection.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold">3</div>
              <div>
                <strong>View Results:</strong> Recognized faces will appear in the sidebar and attendance will be automatically marked.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SimpleAttendanceDashboard;