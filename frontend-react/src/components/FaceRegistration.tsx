import React, { useState, useRef, useEffect } from 'react';
import { UserPlusIcon, CameraIcon, CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline';
import Button from './ui/Button';
import { humanFaceService } from '../services/humanFaceService';
import axios from 'axios';
import toast from 'react-hot-toast';

interface User {
  _id: string;
  userData: {
    full_name?: string;
    user_id?: string;
    [key: string]: any;
  };
  schemaId: string;
  tenantId: string;
}

const FaceRegistration: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isHumanReady, setIsHumanReady] = useState(false);
  const [registrationStatus, setRegistrationStatus] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    loadUsers();
    initializeHuman();

    return () => {
      stopCamera();
    };
  }, []);

  const initializeHuman = async () => {
    try {
      await humanFaceService.initialize();
      setIsHumanReady(true);
      console.log('Human face service initialized');
    } catch (error) {
      console.error('Failed to initialize Human:', error);
      toast.error('Failed to load face detection');
    }
  };

  const loadUsers = async () => {
    try {
      const response = await axios.get('/api/dynamic-users?limit=100');
      if (response.data.success) {
        setUsers(response.data.data);
      }
    } catch (error) {
      console.error('Error loading users:', error);
      toast.error('Failed to load users');
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 }
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
      }
      setIsCapturing(true);
    } catch (error) {
      console.error('Camera error:', error);
      toast.error('Failed to access camera');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCapturing(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const video = videoRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);

    const imageData = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedImage(imageData);
    stopCamera();
  };

  const retakePhoto = () => {
    setCapturedImage(null);
    setRegistrationStatus(null);
    startCamera();
  };

  const registerFace = async () => {
    if (!selectedUser || !capturedImage || !isHumanReady) return;

    setIsProcessing(true);
    setRegistrationStatus(null);

    try {
      // Convert base64 to blob
      const base64Data = capturedImage.split(',')[1];
      const blob = await fetch(capturedImage).then(r => r.blob());
      const file = new File([blob], 'face.jpg', { type: 'image/jpeg' });

      // Detect face and get embedding
      console.log('Detecting face...');
      const faces = await humanFaceService.detectFacesFromFile(file);

      if (faces.length === 0) {
        setRegistrationStatus({
          success: false,
          message: 'No face detected. Please try again with better lighting.'
        });
        return;
      }

      if (faces.length > 1) {
        setRegistrationStatus({
          success: false,
          message: `Multiple faces detected (${faces.length}). Please ensure only one person is in the frame.`
        });
        return;
      }

      const face = faces[0];
      console.log(`Face detected with confidence: ${Math.round(face.confidence * 100)}%`);

      // Get user name
      const userName = selectedUser.userData.full_name ||
                       selectedUser.userData.user_id ||
                       selectedUser._id.slice(-6);

      // Store embedding in backend
      console.log('Storing embedding...');
      const response = await axios.post('/api/embeddings/store', {
        userId: selectedUser._id,
        name: userName,
        embedding: face.embedding,
        metadata: {
          tenantId: selectedUser.tenantId,
          schemaId: selectedUser.schemaId,
          registeredAt: new Date().toISOString(),
          confidence: face.confidence
        }
      });

      if (response.data.success) {
        setRegistrationStatus({
          success: true,
          message: `Face registered successfully! (Confidence: ${Math.round(face.confidence * 100)}%)`
        });
        toast.success(`Face registered for ${userName}`);

        // Reset after success
        setTimeout(() => {
          setCapturedImage(null);
          setSelectedUser(null);
          setRegistrationStatus(null);
        }, 3000);
      }
    } catch (error: any) {
      console.error('Registration error:', error);
      setRegistrationStatus({
        success: false,
        message: error.response?.data?.message || 'Failed to register face'
      });
      toast.error('Face registration failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const getUserDisplayName = (user: User) => {
    return user.userData.full_name || user.userData.user_id || `User ${user._id.slice(-6)}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex items-center gap-3 mb-4">
          <UserPlusIcon className="h-8 w-8 text-blue-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Register Face</h1>
            <p className="text-gray-600">Register user faces for attendance recognition</p>
          </div>
        </div>

        {!isHumanReady && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <p className="text-yellow-800">Loading face detection models...</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User Selection */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Select User</h2>

          {users.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No users found</p>
              <p className="text-sm mt-2">Please import users first</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {users.map(user => (
                <button
                  key={user._id}
                  onClick={() => setSelectedUser(user)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    selectedUser?._id === user._id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
                  }`}
                >
                  <div className="font-medium">{getUserDisplayName(user)}</div>
                  {user.userData.user_id && (
                    <div className="text-sm text-gray-500">ID: {user.userData.user_id}</div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Camera & Registration */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Capture Face</h2>

          {!selectedUser ? (
            <div className="text-center py-12 text-gray-500">
              <CameraIcon className="h-16 w-16 mx-auto mb-4 text-gray-400" />
              <p>Select a user first</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-gray-100 rounded-lg p-3">
                <p className="text-sm text-gray-600">Registering face for:</p>
                <p className="font-semibold text-gray-900">{getUserDisplayName(selectedUser)}</p>
              </div>

              {/* Camera/Image Display */}
              <div className="relative bg-black rounded-lg overflow-hidden" style={{ aspectRatio: '4/3' }}>
                {capturedImage ? (
                  <img src={capturedImage} alt="Captured" className="w-full h-full object-cover" />
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    {!isCapturing && (
                      <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
                        <CameraIcon className="h-16 w-16 text-gray-500" />
                      </div>
                    )}
                  </>
                )}
                <canvas ref={canvasRef} className="hidden" />
              </div>

              {/* Status Messages */}
              {registrationStatus && (
                <div
                  className={`rounded-lg p-4 flex items-start gap-3 ${
                    registrationStatus.success
                      ? 'bg-green-50 border border-green-200'
                      : 'bg-red-50 border border-red-200'
                  }`}
                >
                  {registrationStatus.success ? (
                    <CheckCircleIcon className="h-6 w-6 text-green-600 flex-shrink-0" />
                  ) : (
                    <XCircleIcon className="h-6 w-6 text-red-600 flex-shrink-0" />
                  )}
                  <p
                    className={
                      registrationStatus.success ? 'text-green-800' : 'text-red-800'
                    }
                  >
                    {registrationStatus.message}
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3">
                {!isCapturing && !capturedImage && (
                  <Button
                    onClick={startCamera}
                    disabled={!isHumanReady}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    <CameraIcon className="h-5 w-5 mr-2" />
                    Start Camera
                  </Button>
                )}

                {isCapturing && (
                  <>
                    <Button
                      onClick={capturePhoto}
                      className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                    >
                      Capture Photo
                    </Button>
                    <Button onClick={stopCamera} variant="outline">
                      Cancel
                    </Button>
                  </>
                )}

                {capturedImage && !isProcessing && (
                  <>
                    <Button
                      onClick={registerFace}
                      disabled={!isHumanReady}
                      className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                    >
                      Register Face
                    </Button>
                    <Button onClick={retakePhoto} variant="outline">
                      Retake
                    </Button>
                  </>
                )}

                {isProcessing && (
                  <Button disabled className="flex-1">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2" />
                    Processing...
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-blue-900 mb-3">Instructions</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm text-blue-800">
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">1</div>
            <div>Select a user from the list</div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">2</div>
            <div>Click "Start Camera" and position face clearly</div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">3</div>
            <div>Capture photo when ready</div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">4</div>
            <div>Click "Register Face" to save</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FaceRegistration;
