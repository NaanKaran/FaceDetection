import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Card } from './ui/card';
import { Button } from './ui/Button';
import LiveFaceDetection from './face/LiveFaceDetection';
import RecognizedFacesSidebar from './face/RecognizedFacesSidebar';
import { CameraList } from './cameras/CameraList';
import { EventList } from './events/EventList';
import { Camera, StopCircle, Settings, Users, Calendar, BarChart3, Play, Eye } from 'lucide-react';

interface RecognizedFace {
  id: string;
  name: string;
  confidence: number;
  timestamp: Date;
  image?: string;
  department?: string;
  role?: string;
}

interface DetectionSettings {
  detectionInterval: number;
  confidenceThreshold: number;
  enableAntiSpoofing: boolean;
  enableLivenessDetection: boolean;
}

interface ActiveEvent {
  _id: string;
  name: string;
  startTime: string;
  endTime: string;
  assignedUsers: string[];
  assignedCameras: string[];
}

interface AttendanceStats {
  totalUsers: number;
  presentUsers: number;
  absentUsers: number;
  lateUsers: number;
  attendanceRate: number;
}

const AttendanceDashboard: React.FC = () => {
  const [activeView, setActiveView] = useState<'live' | 'cameras' | 'events'>('live');
  const [isActive, setIsActive] = useState(false);
  const [recognizedFaces, setRecognizedFaces] = useState<RecognizedFace[]>([]);
  const [currentDetections, setCurrentDetections] = useState<RecognizedFace[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [activeEvent, setActiveEvent] = useState<ActiveEvent | null>(null);
  const [attendanceStats, setAttendanceStats] = useState<AttendanceStats | null>(null);
  
  const [settings, setSettings] = useState<DetectionSettings>({
    detectionInterval: 1000,
    confidenceThreshold: 0.7,
    enableAntiSpoofing: true,
    enableLivenessDetection: true,
  });

  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch active event on component mount
  useEffect(() => {
    fetchActiveEvent();
  }, []);

  // Fetch attendance stats when active event changes
  useEffect(() => {
    if (activeEvent) {
      fetchAttendanceStats();
      const statsInterval = setInterval(fetchAttendanceStats, 10000); // Update every 10 seconds
      
      return () => clearInterval(statsInterval);
    }
  }, [activeEvent]);

  const fetchActiveEvent = async () => {
    try {
      const response = await fetch('/api/events/active');
      const data = await response.json();
      
      if (response.ok && data.data.length > 0) {
        setActiveEvent(data.data[0]); // Use first active event
      }
    } catch (err) {
      console.error('Error fetching active event:', err);
    }
  };

  const fetchAttendanceStats = async () => {
    if (!activeEvent) return;
    
    try {
      const response = await fetch(`/api/attendance/event/${activeEvent._id}/stats`);
      const data = await response.json();
      
      if (response.ok) {
        setAttendanceStats(data.data);
      }
    } catch (err) {
      console.error('Error fetching attendance stats:', err);
    }
  };

  const handleFaceDetected = useCallback((detection: Omit<RecognizedFace, 'id' | 'timestamp'>) => {
    const newDetection: RecognizedFace = {
      ...detection,
      id: `detection-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date(),
    };

    // Update current detections (for live display)
    setCurrentDetections(prev => {
      const filtered = prev.filter(d => d.name !== detection.name);
      return [newDetection, ...filtered].slice(0, 5); // Keep last 5 detections
    });

    // Add to recognized faces list (for history)
    setRecognizedFaces(prev => {
      const updated = [newDetection, ...prev];
      return updated.slice(0, 100); // Keep last 100 detections
    });

    // Send to backend for attendance marking if event is active
    if (activeEvent && detection.confidence >= settings.confidenceThreshold) {
      markAttendance(newDetection);
    }
  }, [activeEvent, settings.confidenceThreshold]);

  const markAttendance = async (detection: RecognizedFace) => {
    if (!activeEvent) return;

    try {
      // This would typically be handled by the live feed processing endpoint
      const response = await fetch(`/api/attendance/live-feed/${activeEvent._id}/camera-id`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          imageBase64: detection.image || ''
        })
      });

      if (response.ok) {
        // Refresh attendance stats
        fetchAttendanceStats();
      }
    } catch (err) {
      console.error('Error marking attendance:', err);
    }
  };

  const startRecognition = async () => {
    try {
      setIsLoading(true);
      setError(null);
      setIsActive(true);
      
      // Clear previous data
      setRecognizedFaces([]);
      setCurrentDetections([]);

      setIsLoading(false);
    } catch (err) {
      setError('Failed to start face recognition: ' + (err as Error).message);
      setIsLoading(false);
    }
  };

  const stopRecognition = () => {
    setIsActive(false);
    setCurrentDetections([]);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
  };

  const clearHistory = () => {
    setRecognizedFaces([]);
  };

  const renderActiveView = () => {
    switch (activeView) {
      case 'cameras':
        return <CameraList />;
      case 'events':
        return <EventList />;
      case 'live':
      default:
        return (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Camera Feed */}
            <div className="lg:col-span-3">
              <Card className="p-4">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-semibold flex items-center">
                    <Camera className="w-5 h-5 mr-2" />
                    Live Camera Feed
                  </h2>
                  {isActive && (
                    <div className="flex items-center gap-2 text-sm text-green-600">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                      Recording
                    </div>
                  )}
                </div>
                
                <LiveFaceDetection
                  isActive={isActive}
                  onFaceDetected={handleFaceDetected}
                  settings={settings}
                />

                {/* Current Detections Overlay */}
                {currentDetections.length > 0 && (
                  <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-md">
                    <h3 className="font-medium text-green-800 mb-2">Current Detections:</h3>
                    <div className="flex flex-wrap gap-2">
                      {currentDetections.map((detection) => (
                        <div
                          key={detection.id}
                          className="px-3 py-1 bg-green-100 border border-green-300 rounded-full text-sm"
                        >
                          <span className="font-medium">{detection.name}</span>
                          <span className="text-green-600 ml-2">
                            ({Math.round(detection.confidence * 100)}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            </div>

            {/* Recognized Faces Sidebar */}
            <div className="lg:col-span-1">
              <Card className="p-4 h-fit">
                <RecognizedFacesSidebar
                  recognizedFaces={recognizedFaces}
                  isActive={isActive}
                  onClearHistory={clearHistory}
                />
              </Card>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Attendance Dashboard</h1>
          <p className="text-gray-600">Real-time face recognition and attendance tracking system</p>
          
          {/* Active Event Info */}
          {activeEvent && (
            <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Calendar className="w-5 h-5 text-blue-600" />
                <span className="font-medium text-blue-900">Active Event: {activeEvent.name}</span>
              </div>
              <div className="flex items-center gap-4 text-sm text-blue-700">
                <span>Start: {new Date(activeEvent.startTime).toLocaleString()}</span>
                <span>End: {new Date(activeEvent.endTime).toLocaleString()}</span>
                <span>{activeEvent.assignedUsers.length} participants</span>
                <span>{activeEvent.assignedCameras.length} cameras</span>
              </div>
            </div>
          )}
        </div>

        {/* Navigation */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2 bg-white p-1 rounded-lg shadow">
            <Button
              variant={activeView === 'live' ? 'default' : 'ghost'}
              onClick={() => setActiveView('live')}
              className="flex items-center gap-2"
            >
              <Eye className="w-4 h-4" />
              Live Recognition
            </Button>
            <Button
              variant={activeView === 'cameras' ? 'default' : 'ghost'}
              onClick={() => setActiveView('cameras')}
              className="flex items-center gap-2"
            >
              <Camera className="w-4 h-4" />
              Cameras
            </Button>
            <Button
              variant={activeView === 'events' ? 'default' : 'ghost'}
              onClick={() => setActiveView('events')}
              className="flex items-center gap-2"
            >
              <Calendar className="w-4 h-4" />
              Events
            </Button>
          </div>

          {/* Control Panel - Only show for live view */}
          {activeView === 'live' && (
            <div className="flex items-center gap-4">
              {!isActive ? (
                <Button
                  onClick={startRecognition}
                  disabled={isLoading}
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 flex items-center gap-2"
                >
                  <Play className="w-4 h-4" />
                  {isLoading ? 'Starting...' : 'Start Recognition'}
                </Button>
              ) : (
                <Button
                  onClick={stopRecognition}
                  className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 flex items-center gap-2"
                >
                  <StopCircle className="w-4 h-4" />
                  Stop Recognition
                </Button>
              )}
              
              <Button
                onClick={() => setShowSettings(!showSettings)}
                variant="outline"
                className="px-4 py-2 flex items-center gap-2"
              >
                <Settings className="w-4 h-4" />
                Settings
              </Button>
            </div>
          )}
        </div>

        {/* Attendance Statistics */}
        {activeView === 'live' && attendanceStats && (
          <div className="mb-6 grid grid-cols-2 md:grid-cols-5 gap-4">
            <Card className="p-4 text-center">
              <div className="text-2xl font-bold text-blue-600">{attendanceStats.totalUsers}</div>
              <div className="text-sm text-gray-600">Total Users</div>
            </Card>
            <Card className="p-4 text-center">
              <div className="text-2xl font-bold text-green-600">{attendanceStats.presentUsers}</div>
              <div className="text-sm text-gray-600">Present</div>
            </Card>
            <Card className="p-4 text-center">
              <div className="text-2xl font-bold text-yellow-600">{attendanceStats.lateUsers}</div>
              <div className="text-sm text-gray-600">Late</div>
            </Card>
            <Card className="p-4 text-center">
              <div className="text-2xl font-bold text-red-600">{attendanceStats.absentUsers}</div>
              <div className="text-sm text-gray-600">Absent</div>
            </Card>
            <Card className="p-4 text-center">
              <div className="text-2xl font-bold text-purple-600">{attendanceStats.attendanceRate}%</div>
              <div className="text-sm text-gray-600">Attendance Rate</div>
            </Card>
          </div>
        )}

        {/* Settings Panel */}
        {activeView === 'live' && showSettings && (
          <Card className="mb-6 p-4">
            <h3 className="text-lg font-semibold mb-4">Recognition Settings</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Detection Interval (ms)
                </label>
                <input
                  type="number"
                  value={settings.detectionInterval}
                  onChange={(e) => setSettings(prev => ({ ...prev, detectionInterval: parseInt(e.target.value) }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  min="500"
                  max="5000"
                  step="100"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Confidence Threshold
                </label>
                <input
                  type="number"
                  value={settings.confidenceThreshold}
                  onChange={(e) => setSettings(prev => ({ ...prev, confidenceThreshold: parseFloat(e.target.value) }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                />
              </div>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="antiSpoofing"
                  checked={settings.enableAntiSpoofing}
                  onChange={(e) => setSettings(prev => ({ ...prev, enableAntiSpoofing: e.target.checked }))}
                  className="mr-2"
                />
                <label htmlFor="antiSpoofing" className="text-sm font-medium text-gray-700">
                  Anti-Spoofing
                </label>
              </div>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="livenessDetection"
                  checked={settings.enableLivenessDetection}
                  onChange={(e) => setSettings(prev => ({ ...prev, enableLivenessDetection: e.target.checked }))}
                  className="mr-2"
                />
                <label htmlFor="livenessDetection" className="text-sm font-medium text-gray-700">
                  Liveness Detection
                </label>
              </div>
            </div>
          </Card>
        )}

        {/* Error Display */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md">
            <div className="flex">
              <div className="text-red-800">
                <strong>Error:</strong> {error}
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        {renderActiveView()}

        {/* Instructions - Only show for live view when not active */}
        {activeView === 'live' && !isActive && (
          <Card className="mt-6 p-6 bg-blue-50 border-blue-200">
            <h3 className="text-lg font-semibold text-blue-900 mb-3">How to Use the Attendance Dashboard</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-blue-800">
              <div className="flex items-start">
                <div className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold mr-3 mt-0.5">
                  1
                </div>
                <div>
                  <strong>Setup Event:</strong> Create an event and assign users and cameras before starting recognition.
                </div>
              </div>
              <div className="flex items-start">
                <div className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold mr-3 mt-0.5">
                  2
                </div>
                <div>
                  <strong>Start Recognition:</strong> Click "Start Recognition" to begin live face detection and attendance marking.
                </div>
              </div>
              <div className="flex items-start">
                <div className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold mr-3 mt-0.5">
                  3
                </div>
                <div>
                  <strong>Monitor Results:</strong> View real-time attendance statistics and recognized faces in the sidebar.
                </div>
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};

export default AttendanceDashboard;