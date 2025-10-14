import React, { useState, useEffect } from 'react';
import { 
  CalendarIcon, 
  PlusIcon, 
  PencilIcon, 
  TrashIcon,
  PlayIcon,
  StopIcon,
  UsersIcon,
  VideoCameraIcon,
  ClockIcon
} from '@heroicons/react/24/outline';
import Button from './ui/Button';
import { apiService } from '../services/api';
import toast from 'react-hot-toast';

interface Event {
  _id: string;
  name: string;
  type: 'attendance' | 'meeting' | 'training' | 'conference';
  status: 'scheduled' | 'active' | 'completed' | 'cancelled';
  startTime: string | Date;
  endTime: string | Date;
  assignedUsers: string[];
  assignedCameras: string[];
  location?: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
}

interface Camera {
  _id: string;
  name: string;
  type: string;
  isActive: boolean;
}

interface DynamicUser {
  _id: string;
  data: Record<string, any>;
}

const SimpleEventManager: React.FC = () => {
  const [events, setEvents] = useState<Event[]>([]);
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [users, setUsers] = useState<DynamicUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    type: 'attendance' as Event['type'],
    startTime: '',
    endTime: '',
    location: '',
    description: '',
    assignedUsers: [] as string[],
    assignedCameras: [] as string[],
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    await Promise.all([
      loadEvents(),
      loadCameras(),
      loadUsers()
    ]);
  };

  const loadEvents = async () => {
    try {
      setLoading(true);
      const response = await apiService.getEvents();
      if (response.success) {
        // Ensure data is an array
        const eventData = Array.isArray(response.data) ? response.data : [];
        setEvents(eventData);
      } else {
        setEvents([]); // Set empty array on error
        toast.error(response.message || 'Failed to load events');
      }
    } catch (error) {
      console.error('Error loading events:', error);
      setEvents([]); // Set empty array on error
      toast.error('Failed to load events');
    } finally {
      setLoading(false);
    }
  };

  const loadCameras = async () => {
    try {
      const response = await apiService.getActiveCameras();
      if (response.success) {
        setCameras(response.data);
      }
    } catch (error) {
      console.error('Error loading cameras:', error);
    }
  };

  const loadUsers = async () => {
    try {
      const response = await apiService.getDynamicUsers({ limit: 100 });
      if (response.success && Array.isArray(response.data)) {
        setUsers(response.data);
      } else {
        setUsers([]);
      }
    } catch (error) {
      console.error('Error loading users:', error);
      setUsers([]);
    }
  };

  const getStatusBadge = (status: Event['status']) => {
    const colors = {
      scheduled: 'bg-blue-100 text-blue-800',
      active: 'bg-green-100 text-green-800',
      completed: 'bg-gray-100 text-gray-800',
      cancelled: 'bg-red-100 text-red-800',
    };

    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${colors[status]}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  const getTypeIcon = (type: Event['type']) => {
    switch (type) {
      case 'attendance': return <UsersIcon className="h-5 w-5 text-blue-500" />;
      case 'meeting': return <UsersIcon className="h-5 w-5 text-green-500" />;
      case 'training': return <CalendarIcon className="h-5 w-5 text-purple-500" />;
      case 'conference': return <CalendarIcon className="h-5 w-5 text-orange-500" />;
    }
  };

  const formatDateTime = (date: string | Date) => {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString() + ' ' + dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const eventData = {
        name: formData.name,
        type: formData.type,
        startTime: new Date(formData.startTime),
        endTime: new Date(formData.endTime),
        location: formData.location,
        description: formData.description,
        assignedUsers: formData.assignedUsers,
        assignedCameras: formData.assignedCameras,
      };

      let response;
      if (editingEvent) {
        response = await apiService.updateEvent(editingEvent._id, eventData);
      } else {
        response = await apiService.createEvent(eventData);
      }

      if (response.success) {
        toast.success(`Event ${editingEvent ? 'updated' : 'created'} successfully!`);
        await loadEvents();
        setShowForm(false);
        setEditingEvent(null);
        resetForm();
      } else {
        toast.error(response.message || `Failed to ${editingEvent ? 'update' : 'create'} event`);
      }
    } catch (error) {
      console.error('Error saving event:', error);
      toast.error(`Failed to ${editingEvent ? 'update' : 'create'} event`);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      type: 'attendance',
      startTime: '',
      endTime: '',
      location: '',
      description: '',
      assignedUsers: [],
      assignedCameras: [],
    });
  };

  const handleEdit = (event: Event) => {
    setEditingEvent(event);
    const startTime = typeof event.startTime === 'string' 
      ? new Date(event.startTime) 
      : event.startTime;
    const endTime = typeof event.endTime === 'string' 
      ? new Date(event.endTime) 
      : event.endTime;
    
    setFormData({
      name: event.name,
      type: event.type,
      startTime: startTime.toISOString().slice(0, 16),
      endTime: endTime.toISOString().slice(0, 16),
      location: event.location || '',
      description: event.description || '',
      assignedUsers: event.assignedUsers,
      assignedCameras: event.assignedCameras,
    });
    setShowForm(true);
  };

  const handleDelete = async (eventId: string) => {
    if (confirm('Are you sure you want to delete this event?')) {
      try {
        setLoading(true);
        const response = await apiService.deleteEvent(eventId);
        if (response.success) {
          toast.success('Event deleted successfully!');
          await loadEvents();
        } else {
          toast.error(response.message || 'Failed to delete event');
        }
      } catch (error) {
        console.error('Error deleting event:', error);
        toast.error('Failed to delete event');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleStartStop = async (eventId: string) => {
    try {
      const event = events.find(evt => evt._id === eventId);
      if (!event) return;

      let response;
      if (event.status === 'scheduled') {
        response = await apiService.startEvent(eventId);
      } else if (event.status === 'active') {
        response = await apiService.completeEvent(eventId);
      } else {
        return;
      }

      if (response.success) {
        toast.success(
          event.status === 'scheduled' 
            ? 'Event started successfully!' 
            : 'Event completed successfully!'
        );
        await loadEvents();
      } else {
        toast.error(response.message || 'Failed to update event status');
      }
    } catch (error) {
      console.error('Error updating event status:', error);
      toast.error('Failed to update event status');
    }
  };

  const getUserName = (userId: string) => {
    const user = users.find(u => u._id === userId);
    return user?.data?.name || user?.data?.firstName || `User ${userId.slice(-4)}`;
  };

  const getCameraName = (cameraId: string) => {
    const camera = cameras.find(c => c._id === cameraId);
    return camera?.name || `Camera ${cameraId.slice(-4)}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <CalendarIcon className="h-8 w-8 text-blue-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Event Management</h1>
            <p className="text-gray-600">Create and manage attendance events</p>
          </div>
        </div>
        
        <Button
          onClick={() => {
            console.log('Create Event button clicked');
            setShowForm(true);
          }}
          className="flex items-center gap-2"
        >
          <PlusIcon className="h-5 w-5" />
          Create Event
        </Button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-4 gap-6">
        <div className="bg-blue-50 p-6 rounded-lg text-center">
          <div className="text-2xl font-bold text-blue-600">
            {events.filter(e => e.status === 'scheduled').length}
          </div>
          <div className="text-sm text-gray-600">Scheduled</div>
        </div>
        <div className="bg-green-50 p-6 rounded-lg text-center">
          <div className="text-2xl font-bold text-green-600">
            {events.filter(e => e.status === 'active').length}
          </div>
          <div className="text-sm text-gray-600">Active</div>
        </div>
        <div className="bg-gray-50 p-6 rounded-lg text-center">
          <div className="text-2xl font-bold text-gray-600">
            {events.filter(e => e.status === 'completed').length}
          </div>
          <div className="text-sm text-gray-600">Completed</div>
        </div>
        <div className="bg-purple-50 p-6 rounded-lg text-center">
          <div className="text-2xl font-bold text-purple-600">
            {events.length}
          </div>
          <div className="text-sm text-gray-600">Total Events</div>
        </div>
      </div>

      {/* Event List */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">
            Events ({events.length})
          </h3>
        </div>

        <div className="divide-y divide-gray-200">
          {loading && events.length === 0 ? (
            <div className="px-6 py-12 text-center text-gray-500">
              Loading events...
            </div>
          ) : events.length === 0 ? (
            <div className="px-6 py-12 text-center text-gray-500">
              No events found. Create your first event to get started.
            </div>
          ) : (
            events.map((event) => (
              <div key={event._id} className="px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    {getTypeIcon(event.type)}
                    <div>
                      <h4 className="text-lg font-medium text-gray-900 flex items-center gap-2">
                        {event.name}
                        {getStatusBadge(event.status)}
                      </h4>
                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        <div className="flex items-center gap-1">
                          <ClockIcon className="h-4 w-4" />
                          {formatDateTime(event.startTime)} - {formatDateTime(event.endTime)}
                        </div>
                        {event.location && <span>• {event.location}</span>}
                      </div>
                    </div>
                  </div>
                  
                  <div className="mt-2 flex items-center gap-4 text-sm text-gray-600">
                    <div className="flex items-center gap-1">
                      <UsersIcon className="h-4 w-4" />
                      {event.assignedUsers.length} users
                    </div>
                    <div className="flex items-center gap-1">
                      <VideoCameraIcon className="h-4 w-4" />
                      {event.assignedCameras.length} cameras
                    </div>
                    <span className="capitalize">{event.type}</span>
                  </div>
                  
                  {event.description && (
                    <p className="mt-2 text-sm text-gray-600">{event.description}</p>
                  )}
                </div>
                
                <div className="flex items-center gap-2">
                  {(event.status === 'scheduled' || event.status === 'active') && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleStartStop(event._id)}
                      className={event.status === 'scheduled' ? 'text-green-600' : 'text-red-600'}
                      disabled={loading}
                    >
                      {event.status === 'scheduled' ? (
                        <>
                          <PlayIcon className="h-4 w-4 mr-1" />
                          Start
                        </>
                      ) : (
                        <>
                          <StopIcon className="h-4 w-4 mr-1" />
                          Complete
                        </>
                      )}
                    </Button>
                  )}
                  {event.status !== 'active' && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(event)}
                        disabled={loading}
                      >
                        <PencilIcon className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(event._id)}
                        className="text-red-600 hover:text-red-700"
                        disabled={loading}
                      >
                        <TrashIcon className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
            ))
          )}
        </div>
      </div>

      {/* Event Form Modal */}
      {showForm && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowForm(false);
          }}
        >
          <div className="relative bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-screen overflow-y-auto">
            <form onSubmit={handleSubmit}>
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-900">
                    {editingEvent ? 'Edit Event' : 'Create New Event'}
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
                          Event Name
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
                          Event Type
                        </label>
                        <select
                          value={formData.type}
                          onChange={(e) => setFormData({...formData, type: e.target.value as Event['type']})}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="attendance">Attendance</option>
                          <option value="meeting">Meeting</option>
                          <option value="training">Training</option>
                          <option value="conference">Conference</option>
                        </select>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Start Time
                          </label>
                          <input
                            type="datetime-local"
                            value={formData.startTime}
                            onChange={(e) => setFormData({...formData, startTime: e.target.value})}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            End Time
                          </label>
                          <input
                            type="datetime-local"
                            value={formData.endTime}
                            onChange={(e) => setFormData({...formData, endTime: e.target.value})}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            required
                          />
                        </div>
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Location
                        </label>
                        <input
                          type="text"
                          value={formData.location}
                          onChange={(e) => setFormData({...formData, location: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="e.g., Conference Room A, Main Office"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Description
                        </label>
                        <textarea
                          value={formData.description}
                          onChange={(e) => setFormData({...formData, description: e.target.value})}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          rows={3}
                          placeholder="Brief description of the event"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Assign Cameras
                        </label>
                        <div className="max-h-32 overflow-y-auto border border-gray-300 rounded-md p-2">
                          {cameras.length === 0 ? (
                            <p className="text-sm text-gray-500">No active cameras available</p>
                          ) : (
                            cameras.map((camera) => (
                              <label key={camera._id} className="flex items-center space-x-2 py-1">
                                <input
                                  type="checkbox"
                                  checked={formData.assignedCameras.includes(camera._id)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setFormData({
                                        ...formData,
                                        assignedCameras: [...formData.assignedCameras, camera._id]
                                      });
                                    } else {
                                      setFormData({
                                        ...formData,
                                        assignedCameras: formData.assignedCameras.filter(id => id !== camera._id)
                                      });
                                    }
                                  }}
                                  className="rounded text-blue-600"
                                />
                                <span className="text-sm">{camera.name}</span>
                              </label>
                            ))
                          )}
                        </div>
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Assign Users
                        </label>
                        <div className="max-h-32 overflow-y-auto border border-gray-300 rounded-md p-2">
                          {users.length === 0 ? (
                            <p className="text-sm text-gray-500">No users available</p>
                          ) : (
                            users.map((user) => (
                              <label key={user._id} className="flex items-center space-x-2 py-1">
                                <input
                                  type="checkbox"
                                  checked={formData.assignedUsers.includes(user._id)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setFormData({
                                        ...formData,
                                        assignedUsers: [...formData.assignedUsers, user._id]
                                      });
                                    } else {
                                      setFormData({
                                        ...formData,
                                        assignedUsers: formData.assignedUsers.filter(id => id !== user._id)
                                      });
                                    }
                                  }}
                                  className="rounded text-blue-600"
                                />
                                <span className="text-sm">{getUserName(user._id)}</span>
                              </label>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
              </div>
              
              <div className="bg-gray-50 px-6 py-3 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowForm(false);
                    setEditingEvent(null);
                    resetForm();
                  }}
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  loading={loading}
                >
                  {editingEvent ? 'Update' : 'Create'} Event
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SimpleEventManager;