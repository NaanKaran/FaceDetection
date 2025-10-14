import React, { useState, useEffect } from 'react';
import { CheckCircle, XCircle, AlertCircle, Loader } from 'lucide-react';
import  Button  from '../ui/Button';
import type { Camera } from './CameraList';

interface TestConnectionProps {
  camera: Camera;
  onClose: () => void;
}

interface TestResult {
  success: boolean;
  message: string;
  details?: any;
}

export const TestConnection: React.FC<TestConnectionProps> = ({
  camera,
  onClose
}) => {
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [autoTest, setAutoTest] = useState(true);

  useEffect(() => {
    if (autoTest) {
      runTest();
      setAutoTest(false);
    }
  }, [autoTest]);

  const runTest = async () => {
    setTesting(true);
    setResult(null);

    try {
      const response = await fetch('/api/cameras/test-connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          connectionString: camera.connectionString,
          type: camera.type,
        }),
      });

      const data = await response.json();
      
      if (response.ok) {
        setResult(data.data);
      } else {
        setResult({
          success: false,
          message: data.message || 'Connection test failed',
        });
      }
    } catch (err) {
      setResult({
        success: false,
        message: 'Failed to perform connection test',
      });
      console.error('Error testing connection:', err);
    } finally {
      setTesting(false);
    }
  };

  const getStatusIcon = () => {
    if (testing) {
      return <Loader className="w-8 h-8 text-blue-500 animate-spin" />;
    }
    
    if (!result) {
      return <AlertCircle className="w-8 h-8 text-gray-400" />;
    }

    return result.success 
      ? <CheckCircle className="w-8 h-8 text-green-500" />
      : <XCircle className="w-8 h-8 text-red-500" />;
  };

  const getStatusText = () => {
    if (testing) {
      return 'Testing connection...';
    }
    
    if (!result) {
      return 'Ready to test';
    }

    return result.success ? 'Connection successful!' : 'Connection failed';
  };

  const getStatusColor = () => {
    if (testing) return 'text-blue-600';
    if (!result) return 'text-gray-600';
    return result.success ? 'text-green-600' : 'text-red-600';
  };

  const formatConnectionString = (str: string, type: string) => {
    // Don't show sensitive information in RTSP URLs
    if (type === 'rtsp' && str.includes('@')) {
      const parts = str.split('@');
      if (parts.length === 2) {
        const protocol = parts[0].split('://')[0];
        const credentials = parts[0].split('://')[1];
        const masked = credentials.replace(/[^:]/g, '*');
        return `${protocol}://${masked}@${parts[1]}`;
      }
    }
    return str;
  };

  return (
    <div className="space-y-6">
      {/* Camera Info */}
      <div className="bg-gray-50 p-4 rounded-lg">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="font-medium text-gray-700">Name:</span>
            <div className="text-gray-900">{camera.name}</div>
          </div>
          <div>
            <span className="font-medium text-gray-700">Type:</span>
            <div className="text-gray-900 capitalize">{camera.type.replace('_', ' ')}</div>
          </div>
          <div className="col-span-2">
            <span className="font-medium text-gray-700">Connection:</span>
            <div className="font-mono text-gray-900 break-all">
              {formatConnectionString(camera.connectionString, camera.type)}
            </div>
          </div>
          {camera.location && (
            <div className="col-span-2">
              <span className="font-medium text-gray-700">Location:</span>
              <div className="text-gray-900">{camera.location}</div>
            </div>
          )}
        </div>
      </div>

      {/* Test Status */}
      <div className="text-center py-8">
        <div className="flex flex-col items-center gap-4">
          {getStatusIcon()}
          <div className={`text-lg font-medium ${getStatusColor()}`}>
            {getStatusText()}
          </div>
        </div>
      </div>

      {/* Test Result */}
      {result && (
        <div className={`p-4 rounded-lg border ${
          result.success 
            ? 'bg-green-50 border-green-200' 
            : 'bg-red-50 border-red-200'
        }`}>
          <div className={`font-medium ${
            result.success ? 'text-green-800' : 'text-red-800'
          }`}>
            {result.success ? 'Success' : 'Failed'}
          </div>
          <div className={`text-sm mt-1 ${
            result.success ? 'text-green-700' : 'text-red-700'
          }`}>
            {result.message}
          </div>
          
          {/* Additional Details */}
          {result.details && (
            <div className="mt-3 pt-3 border-t border-gray-200">
              <div className="text-sm font-medium text-gray-700 mb-2">Details:</div>
              <div className="text-xs text-gray-600 space-y-1">
                {result.details.status && (
                  <div>Status: {result.details.status}</div>
                )}
                {result.details.headers && (
                  <div>Content-Type: {result.details.headers['content-type'] || 'N/A'}</div>
                )}
                {result.details.error && (
                  <div>Error: {result.details.error}</div>
                )}
                {result.details.code && (
                  <div>Code: {result.details.code}</div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Test Instructions */}
      <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
        <div className="font-medium text-blue-800 mb-2">Test Information:</div>
        <div className="text-sm text-blue-700 space-y-1">
          {camera.type === 'webcam' && (
            <div>• Webcam tests validate the device number format only</div>
          )}
          {camera.type === 'rtsp' && (
            <div>• RTSP tests validate URL format (streaming test requires ffmpeg)</div>
          )}
          {camera.type === 'ip_camera' && (
            <div>• IP camera tests attempt HTTP connection to the URL</div>
          )}
          <div>• A successful test doesn't guarantee video stream functionality</div>
          <div>• For full verification, test with actual video capture software</div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-between pt-4 border-t">
        <Button
          variant="outline"
          onClick={runTest}
          disabled={testing}
          className="flex items-center gap-2"
        >
          {testing ? <Loader className="w-4 h-4 animate-spin" /> : null}
          {testing ? 'Testing...' : 'Test Again'}
        </Button>
        
        <Button
          onClick={onClose}
          disabled={testing}
        >
          Close
        </Button>
      </div>
    </div>
  );
};