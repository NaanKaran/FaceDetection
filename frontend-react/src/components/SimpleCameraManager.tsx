import React, { useState, useEffect } from 'react';
import { 
  VideoCameraIcon, 
  PlusIcon, 
  PencilIcon, 
  TrashIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon 
} from '@heroicons/react/24/outline';
import Button from './ui/Button';
import { apiService } from '../services/api';
import toast from 'react-hot-toast';

interface Camera {
  _id: string;
  name: string;
  type: 'webcam' | 'rtsp' | 'ip_camera';
  connectionString: string;
  isActive: boolean;
  location?: string;
  lastConnected?: string;
  createdAt?: string;
  updatedAt?: string;
}

const SimpleCameraManager: React.FC = () => {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingCamera, setEditingCamera] = useState<Camera | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    type: 'webcam' as Camera['type'],
    connectionString: '',
    location: '',
  });

  useEffect(() => {
    loadCameras();
  }, []);


  const loadCameras = async () => {
    try {
      setLoading(true);
      const response = await apiService.getCameras();
      
      if (response.success) {
        // Ensure data is an array
        const cameraData = Array.isArray(response.data) ? response.data : [];
        setCameras(cameraData);
      } else {
        setCameras([]); // Set empty array on error
        toast.error(response.message || 'Failed to load cameras');
      }
    } catch (error) {
      console.error('Error loading cameras:', error);
      setCameras([]); // Set empty array on error
      toast.error('Failed to load cameras');
    } finally {
      setLoading(false);
    }
  };

  const getCameraTypeLabel = (type: Camera['type']) => {
    switch (type) {
      case 'webcam': return 'Webcam';
      case 'rtsp': return 'RTSP Stream';
      case 'ip_camera': return 'IP Camera';
      default: return type;
    }
  };

  const testConnection = async (connectionString: string, type: string) => {
    try {
      const response = await apiService.testCameraConnection({ connectionString, type });
      if (response.success) {
        toast.success('Camera connection successful!');
        return true;
      } else {
        toast.error(response.message || 'Connection test failed');
        return false;
      }
    } catch (error) {
      toast.error('Connection test failed');
      return false;
    }
  };

  const getStatusIcon = (camera: Camera) => {
    if (!camera.isActive) {
      return <ExclamationTriangleIcon className="h-5 w-5 text-gray-400" />;
    }
    
    const isRecentlyConnected = camera.lastConnected && 
      new Date(camera.lastConnected).getTime() > Date.now() - (5 * 60 * 1000);
    
    return isRecentlyConnected 
      ? <CheckCircleIcon className="h-5 w-5 text-green-500" />
      : <ExclamationTriangleIcon className="h-5 w-5 text-yellow-500" />;
  };

  const getStatusText = (camera: Camera) => {
    if (!camera.isActive) return 'Inactive';
    
    const isRecentlyConnected = camera.lastConnected && 
      new Date(camera.lastConnected).getTime() > Date.now() - (5 * 60 * 1000);
    
    return isRecentlyConnected ? 'Connected' : 'Active';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const cameraData = {
        name: formData.name,
        type: formData.type,
        connectionString: formData.connectionString,
        location: formData.location,
        isActive: true,
      };

      let response;
      if (editingCamera) {
        response = await apiService.updateCamera(editingCamera._id, cameraData);
      } else {
        response = await apiService.createCamera(cameraData);
      }

      if (response.success) {
        toast.success(`Camera ${editingCamera ? 'updated' : 'created'} successfully!`);
        await loadCameras();
        setShowForm(false);
        setEditingCamera(null);
        setFormData({ name: '', type: 'webcam', connectionString: '', location: '' });
      } else {
        toast.error(response.message || `Failed to ${editingCamera ? 'update' : 'create'} camera`);
      }
    } catch (error) {
      console.error('Error saving camera:', error);
      toast.error(`Failed to ${editingCamera ? 'update' : 'create'} camera`);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (camera: Camera) => {
    setEditingCamera(camera);
    setFormData({
      name: camera.name,
      type: camera.type,
      connectionString: camera.connectionString,
      location: camera.location || '',
    });
    setShowForm(true);
  };

  const handleDelete = async (cameraId: string) => {
    if (confirm('Are you sure you want to delete this camera?')) {
      try {
        setLoading(true);
        const response = await apiService.deleteCamera(cameraId);
        if (response.success) {
          toast.success('Camera deleted successfully!');
          await loadCameras();
        } else {
          toast.error(response.message || 'Failed to delete camera');
        }
      } catch (error) {
        console.error('Error deleting camera:', error);
        toast.error('Failed to delete camera');
      } finally {
        setLoading(false);
      }
    }
  };

  const toggleStatus = async (cameraId: string) => {
    try {
      const camera = cameras.find(cam => cam._id === cameraId);
      if (!camera) return;

      const response = await apiService.updateCamera(cameraId, { 
        isActive: !camera.isActive 
      });
      
      if (response.success) {
        toast.success(`Camera ${!camera.isActive ? 'enabled' : 'disabled'} successfully!`);
        await loadCameras();
      } else {
        toast.error(response.message || 'Failed to update camera status');
      }
    } catch (error) {
      console.error('Error updating camera status:', error);
      toast.error('Failed to update camera status');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <VideoCameraIcon className="h-8 w-8 text-blue-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Camera Management</h1>
            <p className="text-gray-600">Configure and manage your cameras</p>
          </div>
        </div>
        
        <Button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2"
        >
          <PlusIcon className="h-5 w-5" />
          Add Camera
        </Button>
      </div>

      {/* Camera List */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">
            Cameras ({cameras.length})
          </h3>
        </div>

        <div className="divide-y divide-gray-200">
          {loading && cameras.length === 0 ? (
            <div className="px-6 py-12 text-center text-gray-500">
              Loading cameras...
            </div>
          ) : cameras.length === 0 ? (
            <div className="px-6 py-12 text-center text-gray-500">
              No cameras found. Add your first camera to get started.
            </div>
          ) : (
            cameras.map((camera) => (
              <div key={camera._id} className="px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <VideoCameraIcon className="h-6 w-6 text-gray-400" />
                    <div>
                      <h4 className="text-lg font-medium text-gray-900 flex items-center gap-2">
                        {camera.name}
                        {getStatusIcon(camera)}
                      </h4>
                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        <span>{getCameraTypeLabel(camera.type)}</span>
                        {camera.location && <span>• {camera.location}</span>}
                        <span>• {getStatusText(camera)}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="mt-2 font-mono text-sm text-gray-600 bg-gray-50 px-3 py-1 rounded">
                    {camera.connectionString}
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => testConnection(camera.connectionString, camera.type)}
                    disabled={loading}
                  >
                    Test
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleStatus(camera._id)}
                    className={camera.isActive ? 'text-red-600' : 'text-green-600'}
                    disabled={loading}
                  >
                    {camera.isActive ? 'Disable' : 'Enable'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEdit(camera)}
                    disabled={loading}
                  >
                    <PencilIcon className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(camera._id)}
                    className="text-red-600 hover:text-red-700"
                    disabled={loading}
                  >
                    <TrashIcon className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
            ))
          )}
        </div>
      </div>

      {/* Camera Form Modal */}
      {showForm && (
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black bg-opacity-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowForm(false);
          }}
        >
          <div className="relative bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            <form onSubmit={handleSubmit}>
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-900">
                    {editingCamera ? 'Edit Camera' : 'Add New Camera'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <span className="sr-only">Close</span>
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Camera Name
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Camera Type
                    </label>
                    <select
                      value={formData.type}
                      onChange={(e) => setFormData({...formData, type: e.target.value as Camera['type']})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="webcam">Webcam</option>
                      <option value="rtsp">RTSP Stream</option>
                      <option value="ip_camera">IP Camera</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Connection String
                    </label>
                    <input
                      type="text"
                      value={formData.connectionString}
                      onChange={(e) => setFormData({...formData, connectionString: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder={
                        formData.type === 'webcam' ? '0' :
                        formData.type === 'rtsp' ? 'rtsp://user:pass@192.168.1.100:554/stream' :
                        'http://192.168.1.100:8080/video'
                      }
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Location (Optional)
                    </label>
                    <input
                      type="text"
                      value={formData.location}
                      onChange={(e) => setFormData({...formData, location: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="e.g., Main Entrance, Conference Room A"
                    />
                  </div>
                </div>
              </div>
              
              <div className="bg-gray-50 px-6 py-3 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => testConnection(formData.connectionString, formData.type)}
                  disabled={!formData.connectionString || loading}
                >
                  Test Connection
                </Button>
                <Button 
                  type="submit" 
                  loading={loading}
                >
                  {editingCamera ? 'Update' : 'Add'} Camera
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SimpleCameraManager;