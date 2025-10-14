import React, { useState, useEffect } from 'react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Camera } from './CameraList';

interface CameraFormProps {
  camera?: Camera | null;
  onSuccess: () => void;
  onCancel: () => void;
}

interface FormData {
  name: string;
  type: 'webcam' | 'rtsp' | 'ip_camera';
  connectionString: string;
  isActive: boolean;
  location: string;
  description: string;
  settings: {
    resolution: string;
    fps: number;
    quality: number;
  };
}

export const CameraForm: React.FC<CameraFormProps> = ({
  camera,
  onSuccess,
  onCancel
}) => {
  const [formData, setFormData] = useState<FormData>({
    name: '',
    type: 'webcam',
    connectionString: '',
    isActive: true,
    location: '',
    description: '',
    settings: {
      resolution: '1080p',
      fps: 30,
      quality: 80,
    },
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const isEditing = !!camera;

  useEffect(() => {
    if (camera) {
      setFormData({
        name: camera.name,
        type: camera.type,
        connectionString: camera.connectionString,
        isActive: camera.isActive,
        location: camera.location || '',
        description: camera.description || '',
        settings: {
          resolution: camera.settings.resolution || '1080p',
          fps: camera.settings.fps || 30,
          quality: camera.settings.quality || 80,
        },
      });
    }
  }, [camera]);

  const handleInputChange = (field: string, value: any) => {
    if (field.startsWith('settings.')) {
      const settingsField = field.replace('settings.', '');
      setFormData(prev => ({
        ...prev,
        settings: {
          ...prev.settings,
          [settingsField]: value,
        },
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value,
      }));
    }
    
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Camera name is required';
    }

    if (!formData.connectionString.trim()) {
      newErrors.connectionString = 'Connection string is required';
    }

    // Validate connection string format based on type
    switch (formData.type) {
      case 'webcam':
        const deviceNumber = parseInt(formData.connectionString, 10);
        if (isNaN(deviceNumber) || deviceNumber < 0) {
          newErrors.connectionString = 'Webcam connection should be a device number (e.g., 0, 1, 2)';
        }
        break;
      case 'rtsp':
        if (!formData.connectionString.startsWith('rtsp://')) {
          newErrors.connectionString = 'RTSP URL must start with rtsp://';
        }
        break;
      case 'ip_camera':
        if (!formData.connectionString.startsWith('http://') && !formData.connectionString.startsWith('https://')) {
          newErrors.connectionString = 'IP camera URL must start with http:// or https://';
        }
        break;
    }

    if (formData.settings.fps < 1 || formData.settings.fps > 60) {
      newErrors.fps = 'FPS must be between 1 and 60';
    }

    if (formData.settings.quality < 1 || formData.settings.quality > 100) {
      newErrors.quality = 'Quality must be between 1 and 100';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleTestConnection = async () => {
    if (!formData.connectionString.trim()) {
      setErrors({ connectionString: 'Connection string is required for testing' });
      return;
    }

    setTesting(true);
    setTestResult(null);

    try {
      const response = await fetch('/api/cameras/test-connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          connectionString: formData.connectionString,
          type: formData.type,
        }),
      });

      const data = await response.json();
      
      if (response.ok) {
        setTestResult(data.data);
      } else {
        setTestResult({
          success: false,
          message: data.message || 'Connection test failed',
        });
      }
    } catch (err) {
      setTestResult({
        success: false,
        message: 'Failed to test connection',
      });
      console.error('Error testing connection:', err);
    } finally {
      setTesting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      const url = isEditing ? `/api/cameras/${camera._id}` : '/api/cameras';
      const method = isEditing ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        onSuccess();
      } else {
        const data = await response.json();
        if (data.errors) {
          setErrors(data.errors);
        } else {
          setErrors({ submit: data.message || 'Failed to save camera' });
        }
      }
    } catch (err) {
      setErrors({ submit: 'Failed to save camera' });
      console.error('Error saving camera:', err);
    } finally {
      setLoading(false);
    }
  };

  const getConnectionStringPlaceholder = () => {
    switch (formData.type) {
      case 'webcam':
        return 'e.g., 0 (device number)';
      case 'rtsp':
        return 'e.g., rtsp://username:password@192.168.1.100:554/stream';
      case 'ip_camera':
        return 'e.g., http://192.168.1.100:8080/video';
      default:
        return '';
    }
  };

  const resolutionOptions = [
    { value: '480p', label: '480p (640×480)' },
    { value: '720p', label: '720p (1280×720)' },
    { value: '1080p', label: '1080p (1920×1080)' },
    { value: '4K', label: '4K (3840×2160)' },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {errors.submit && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-md">
          <p className="text-red-600">{errors.submit}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Basic Information */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Basic Information</h3>
          
          <Input
            label="Camera Name *"
            value={formData.name}
            onChange={(e) => handleInputChange('name', e.target.value)}
            placeholder="e.g., Reception Desk Camera"
            error={errors.name}
          />

          <Select
            label="Camera Type *"
            value={formData.type}
            onChange={(value) => {
              handleInputChange('type', value);
              // Reset connection string when type changes
              handleInputChange('connectionString', '');
              setTestResult(null);
            }}
            options={[
              { value: 'webcam', label: 'Webcam' },
              { value: 'rtsp', label: 'RTSP Stream' },
              { value: 'ip_camera', label: 'IP Camera' },
            ]}
          />

          <div className="space-y-2">
            <Input
              label="Connection String *"
              value={formData.connectionString}
              onChange={(e) => handleInputChange('connectionString', e.target.value)}
              placeholder={getConnectionStringPlaceholder()}
              error={errors.connectionString}
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTestConnection}
                disabled={testing || !formData.connectionString.trim()}
                className="flex items-center gap-2"
              >
                {testing ? 'Testing...' : 'Test Connection'}
              </Button>
              {testResult && (
                <div className={`px-3 py-1 rounded text-sm ${
                  testResult.success 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-red-100 text-red-800'
                }`}>
                  {testResult.message}
                </div>
              )}
            </div>
          </div>

          <Input
            label="Location"
            value={formData.location}
            onChange={(e) => handleInputChange('location', e.target.value)}
            placeholder="e.g., Main Entrance, Conference Room A"
          />

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Optional description of the camera's purpose..."
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isActive"
              checked={formData.isActive}
              onChange={(e) => handleInputChange('isActive', e.target.checked)}
              className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
            />
            <label htmlFor="isActive" className="text-sm font-medium text-gray-700">
              Active
            </label>
          </div>
        </div>

        {/* Settings */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Camera Settings</h3>
          
          <Select
            label="Resolution"
            value={formData.settings.resolution}
            onChange={(value) => handleInputChange('settings.resolution', value)}
            options={resolutionOptions}
          />

          <Input
            label="Frame Rate (FPS)"
            type="number"
            value={formData.settings.fps}
            onChange={(e) => handleInputChange('settings.fps', parseInt(e.target.value, 10))}
            min="1"
            max="60"
            error={errors.fps}
          />

          <Input
            label="Quality (%)"
            type="number"
            value={formData.settings.quality}
            onChange={(e) => handleInputChange('settings.quality', parseInt(e.target.value, 10))}
            min="1"
            max="100"
            error={errors.quality}
          />
        </div>
      </div>

      {/* Form Actions */}
      <div className="flex justify-end gap-4 pt-6 border-t">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={loading}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={loading}
          className="flex items-center gap-2"
        >
          {loading ? 'Saving...' : isEditing ? 'Update Camera' : 'Add Camera'}
        </Button>
      </div>
    </form>
  );
};