import React, { useState, useEffect } from 'react';
import { UserGroupIcon, CheckCircleIcon, XCircleIcon, ArrowPathIcon } from '@heroicons/react/24/outline';
import Button from './ui/Button';
import { humanFaceService } from '../services/humanFaceService';
import axios from 'axios';
import toast from 'react-hot-toast';

interface User {
  _id: string;
  userData: {
    full_name?: string;
    user_id?: string;
    picture_url?: string;
    [key: string]: any;
  };
  schemaId: string;
  tenantId: string;
}

interface RegistrationResult {
  userId: string;
  name: string;
  success: boolean;
  message: string;
}

const BatchFaceRegistration: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isHumanReady, setIsHumanReady] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [results, setResults] = useState<RegistrationResult[]>([]);
  const [stats, setStats] = useState({ total: 0, success: 0, failed: 0 });

  useEffect(() => {
    loadUsers();
    initializeHuman();
  }, []);

  const initializeHuman = async () => {
    try {
      toast.loading('Loading face detection models...', { id: 'init' });
      await humanFaceService.initialize();
      setIsHumanReady(true);
      toast.success('Face detection ready!', { id: 'init' });
    } catch (error) {
      console.error('Failed to initialize Human:', error);
      toast.error('Failed to load face detection', { id: 'init' });
    }
  };

  const loadUsers = async () => {
    try {
      const response = await axios.get('/api/dynamic-users?limit=1000');
      if (response.data.success) {
        // Filter users that have picture_url
        const usersWithPhotos = response.data.data.filter((user: User) =>
          user.userData.picture_url
        );
        setUsers(usersWithPhotos);
        console.log(`Found ${usersWithPhotos.length} users with photos`);
      }
    } catch (error) {
      console.error('Error loading users:', error);
      toast.error('Failed to load users');
    }
  };

  const getUserDisplayName = (user: User) => {
    return user.userData.full_name || user.userData.user_id || `User ${user._id.slice(-6)}`;
  };

  const registerSingleUser = async (user: User): Promise<RegistrationResult> => {
    const userName = getUserDisplayName(user);

    try {
      // Get image URL from user data
      const imageUrl = user.userData.picture_url;

      if (!imageUrl) {
        return {
          userId: user._id,
          name: userName,
          success: false,
          message: 'No photo URL found'
        };
      }

      // Fetch image from URL
      console.log(`Fetching image for ${userName}: ${imageUrl}`);
      const imageResponse = await fetch(imageUrl);

      if (!imageResponse.ok) {
        return {
          userId: user._id,
          name: userName,
          success: false,
          message: `Failed to fetch image: ${imageResponse.statusText}`
        };
      }

      const imageBlob = await imageResponse.blob();
      const imageFile = new File([imageBlob], 'face.jpg', { type: imageBlob.type });

      // Detect face and get embedding
      console.log(`Detecting face for ${userName}...`);
      const faces = await humanFaceService.detectFacesFromFile(imageFile);

      if (faces.length === 0) {
        return {
          userId: user._id,
          name: userName,
          success: false,
          message: 'No face detected in image'
        };
      }

      if (faces.length > 1) {
        return {
          userId: user._id,
          name: userName,
          success: false,
          message: `Multiple faces detected (${faces.length})`
        };
      }

      const face = faces[0];

      // Store embedding in backend
      console.log(`Storing embedding for ${userName}...`);
      const response = await axios.post('/api/embeddings/store', {
        userId: user._id,
        name: userName,
        embedding: face.embedding,
        metadata: {
          tenantId: user.tenantId,
          schemaId: user.schemaId,
          registeredAt: new Date().toISOString(),
          confidence: face.confidence,
          imageUrl: imageUrl
        }
      });

      if (response.data.success) {
        return {
          userId: user._id,
          name: userName,
          success: true,
          message: `Success! (Confidence: ${Math.round(face.confidence * 100)}%)`
        };
      } else {
        return {
          userId: user._id,
          name: userName,
          success: false,
          message: response.data.message || 'Failed to store embedding'
        };
      }
    } catch (error: any) {
      console.error(`Error registering ${userName}:`, error);
      return {
        userId: user._id,
        name: userName,
        success: false,
        message: error.message || 'Unknown error'
      };
    }
  };

  const startBatchRegistration = async () => {
    if (!isHumanReady) {
      toast.error('Face detection is still loading...');
      return;
    }

    if (users.length === 0) {
      toast.error('No users with photos found');
      return;
    }

    setIsProcessing(true);
    setResults([]);
    setCurrentIndex(0);
    setStats({ total: users.length, success: 0, failed: 0 });

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < users.length; i++) {
      setCurrentIndex(i + 1);
      const user = users[i];

      const result = await registerSingleUser(user);
      setResults(prev => [...prev, result]);

      if (result.success) {
        successCount++;
        toast.success(`✓ ${result.name}`, { duration: 2000 });
      } else {
        failCount++;
        console.error(`Failed for ${result.name}: ${result.message}`);
      }

      setStats({ total: users.length, success: successCount, failed: failCount });

      // Small delay between requests to avoid overwhelming the system
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    setIsProcessing(false);
    toast.success(`Completed! ${successCount} successful, ${failCount} failed`);
  };

  const progress = stats.total > 0 ? (currentIndex / stats.total) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <UserGroupIcon className="h-8 w-8 text-blue-600" />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Batch Face Registration</h1>
              <p className="text-gray-600">Register all users with existing photos</p>
            </div>
          </div>

          <Button
            onClick={startBatchRegistration}
            disabled={isProcessing || !isHumanReady || users.length === 0}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            {isProcessing ? (
              <>
                <ArrowPathIcon className="h-5 w-5 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <ArrowPathIcon className="h-5 w-5 mr-2" />
                Start Registration
              </>
            )}
          </Button>
        </div>

        {!isHumanReady && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <p className="text-yellow-800">Loading face detection models... Please wait.</p>
          </div>
        )}

        {/* Statistics */}
        <div className="grid grid-cols-4 gap-4 mt-4">
          <div className="bg-gray-50 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-gray-900">{users.length}</div>
            <div className="text-sm text-gray-600">Users with Photos</div>
          </div>
          <div className="bg-blue-50 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-blue-600">{currentIndex}/{stats.total}</div>
            <div className="text-sm text-gray-600">Processing</div>
          </div>
          <div className="bg-green-50 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-green-600">{stats.success}</div>
            <div className="text-sm text-gray-600">Successful</div>
          </div>
          <div className="bg-red-50 rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-red-600">{stats.failed}</div>
            <div className="text-sm text-gray-600">Failed</div>
          </div>
        </div>

        {/* Progress Bar */}
        {isProcessing && (
          <div className="mt-4">
            <div className="flex justify-between text-sm text-gray-600 mb-2">
              <span>Progress</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="bg-blue-600 h-3 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Results */}
      {results.length > 0 && (
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Results</h2>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {results.map((result, index) => (
              <div
                key={index}
                className={`flex items-center justify-between p-3 rounded-lg border ${
                  result.success
                    ? 'bg-green-50 border-green-200'
                    : 'bg-red-50 border-red-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  {result.success ? (
                    <CheckCircleIcon className="h-6 w-6 text-green-600 flex-shrink-0" />
                  ) : (
                    <XCircleIcon className="h-6 w-6 text-red-600 flex-shrink-0" />
                  )}
                  <div>
                    <div className="font-medium">{result.name}</div>
                    <div className="text-sm text-gray-600">{result.message}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-blue-900 mb-3">How It Works</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm text-blue-800">
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">1</div>
            <div>Loads all users with picture_url from database</div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">2</div>
            <div>Fetches each user's photo from the URL</div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">3</div>
            <div>Detects face and generates embedding</div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">4</div>
            <div>Stores embedding in database for recognition</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BatchFaceRegistration;
