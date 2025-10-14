import React, { useState, useEffect } from 'react';
import { 
  VideoCameraIcon as Camera, 
  PencilIcon as Edit, 
  TrashIcon as Trash2, 
  PlusIcon as Plus, 
  EyeIcon as Eye,
  BeakerIcon as TestTube,
  WifiIcon as Wifi,
  NoSymbolIcon as WifiOff 
} from '@heroicons/react/24/outline';
import  Button  from '../ui/Button';
import Modal from '../ui/Modal';
import  Table  from '../ui/Table';
import  Pagination  from '../ui/Pagination';
import { CameraForm } from './CameraForm';
import { TestConnection } from './TestConnection';

export interface Camera {
  _id: string;
  name: string;
  type: 'webcam' | 'rtsp' | 'ip_camera';
  connectionString: string;
  isActive: boolean;
  location?: string;
  description?: string;
  settings: {
    resolution?: string;
    fps?: number;
    quality?: number;
  };
  lastConnected?: string;
  createdAt: string;
  updatedAt: string;
}

interface CameraListProps {
  onCameraSelect?: (camera: Camera) => void;
  selectable?: boolean;
}

export const CameraList: React.FC<CameraListProps> = ({
  onCameraSelect,
  selectable = false
}) => {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCamera, setSelectedCamera] = useState<Camera | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showTest, setShowTest] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filter, setFilter] = useState({
    type: '',
    isActive: '',
  });

  const itemsPerPage = 10;

  useEffect(() => {
    fetchCameras();
  }, [currentPage, filter]);

  const fetchCameras = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
        ...(filter.type && { type: filter.type }),
        ...(filter.isActive && { isActive: filter.isActive }),
      });

      const response = await fetch(`/api/cameras?${params}`);
      const data = await response.json();

      if (response.ok) {
        setCameras(data.data.cameras);
        setTotalPages(Math.ceil(data.data.total / itemsPerPage));
      } else {
        setError(data.message || 'Failed to fetch cameras');
      }
    } catch (err) {
      setError('Failed to fetch cameras');
      console.error('Error fetching cameras:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (camera: Camera) => {
    setSelectedCamera(camera);
    setShowForm(true);
  };

  const handleDelete = async (camera: Camera) => {
    if (!confirm(`Are you sure you want to delete camera "${camera.name}"?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/cameras/${camera._id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        fetchCameras();
      } else {
        const data = await response.json();
        setError(data.message || 'Failed to delete camera');
      }
    } catch (err) {
      setError('Failed to delete camera');
      console.error('Error deleting camera:', err);
    }
  };

  const handleTest = (camera: Camera) => {
    setSelectedCamera(camera);
    setShowTest(true);
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setSelectedCamera(null);
    fetchCameras();
  };

  const getCameraTypeIcon = (type: string) => {
    switch (type) {
      case 'webcam':
        return <Camera className="w-4 h-4" />;
      case 'rtsp':
        return <Wifi className="w-4 h-4" />;
      case 'ip_camera':
        return <Eye className="w-4 h-4" />;
      default:
        return <Camera className="w-4 h-4" />;
    }
  };

  const getStatusIndicator = (camera: Camera) => {
    const isRecentlyConnected = camera.lastConnected && 
      new Date(camera.lastConnected).getTime() > Date.now() - (5 * 60 * 1000); // 5 minutes

    return (
      <div className="flex items-center gap-2">
        {camera.isActive ? (
          <>
            {isRecentlyConnected ? (
              <Wifi className="w-4 h-4 text-green-500" />
            ) : (
              <WifiOff className="w-4 h-4 text-yellow-500" />
            )}
            <span className={`text-sm ${isRecentlyConnected ? 'text-green-600' : 'text-yellow-600'}`}>
              {isRecentlyConnected ? 'Connected' : 'Active'}
            </span>
          </>
        ) : (
          <>
            <WifiOff className="w-4 h-4 text-gray-400" />
            <span className="text-sm text-gray-500">Inactive</span>
          </>
        )}
      </div>
    );
  };

  const columns = [
    {
      key: 'name',
      label: 'Name',
      render: (camera: Camera) => (
        <div className="flex items-center gap-2">
          {getCameraTypeIcon(camera.type)}
          <div>
            <div className="font-medium">{camera.name}</div>
            {camera.location && (
              <div className="text-sm text-gray-500">{camera.location}</div>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      label: 'Type',
      render: (camera: Camera) => (
        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium capitalize">
          {camera.type.replace('_', ' ')}
        </span>
      ),
    },
    {
      key: 'connectionString',
      label: 'Connection',
      render: (camera: Camera) => (
        <div className="font-mono text-sm text-gray-600 max-w-xs truncate">
          {camera.connectionString}
        </div>
      ),
    },
    {
      key: 'settings',
      label: 'Settings',
      render: (camera: Camera) => (
        <div className="text-sm text-gray-600">
          {camera.settings.resolution || 'Default'} • {camera.settings.fps || 30}fps
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: getStatusIndicator,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (camera: Camera) => (
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleTest(camera)}
            className="p-1"
            title="Test Connection"
          >
            <TestTube className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleEdit(camera)}
            className="p-1"
            title="Edit Camera"
          >
            <Edit className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleDelete(camera)}
            className="p-1 text-red-600 hover:text-red-700"
            title="Delete Camera"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
          {selectable && (
            <Button
              size="sm"
              onClick={() => onCameraSelect?.(camera)}
              className="ml-2"
            >
              Select
            </Button>
          )}
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading cameras...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Camera className="w-6 h-6 text-blue-600" />
          <h2 className="text-2xl font-bold text-gray-900">Camera Management</h2>
        </div>
        <Button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Add Camera
        </Button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-gray-700">Type:</label>
          <select
            value={filter.type}
            onChange={(e) => setFilter({ ...filter, type: e.target.value })}
            className="px-3 py-1 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Types</option>
            <option value="webcam">Webcam</option>
            <option value="rtsp">RTSP</option>
            <option value="ip_camera">IP Camera</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-gray-700">Status:</label>
          <select
            value={filter.isActive}
            onChange={(e) => setFilter({ ...filter, isActive: e.target.value })}
            className="px-3 py-1 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-md">
          <p className="text-red-600">{error}</p>
          <button
            onClick={() => setError(null)}
            className="text-red-600 hover:text-red-700 text-sm underline mt-1"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-lg shadow">
        <Table
          data={cameras}
          columns={columns}
          emptyMessage="No cameras found"
        />
        
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </div>
        )}
      </div>

      {/* Camera Form Modal */}
      {showForm && (
        <Modal
          title={selectedCamera ? 'Edit Camera' : 'Add New Camera'}
          onClose={() => {
            setShowForm(false);
            setSelectedCamera(null);
          }}
          size="lg"
        >
          <CameraForm
            camera={selectedCamera}
            onSuccess={handleFormSuccess}
            onCancel={() => {
              setShowForm(false);
              setSelectedCamera(null);
            }}
          />
        </Modal>
      )}

      {/* Test Connection Modal */}
      {showTest && selectedCamera && (
        <Modal
          title={`Test Connection - ${selectedCamera.name}`}
          onClose={() => {
            setShowTest(false);
            setSelectedCamera(null);
          }}
          size="md"
        >
          <TestConnection
            camera={selectedCamera}
            onClose={() => {
              setShowTest(false);
              setSelectedCamera(null);
            }}
          />
        </Modal>
      )}
    </div>
  );
};