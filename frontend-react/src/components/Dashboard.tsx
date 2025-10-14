import type { FC } from 'react';
import { 
  DocumentTextIcon, 
  UsersIcon, 
  CloudArrowUpIcon,
  ChartBarIcon,
  VideoCameraIcon,
  CalendarIcon,
  EyeIcon 
} from '@heroicons/react/24/outline';
import { useApp } from '../context/AppContext';

interface DashboardProps {
  onViewChange: (view: 'schemas' | 'users' | 'upload' | 'attendance' | 'cameras' | 'events') => void;
}

const Dashboard: FC<DashboardProps> = ({ onViewChange }) => {
  const { schemas, pagination } = useApp();

  const stats = [
    {
      name: 'Total Schemas',
      value: schemas.length,
      icon: DocumentTextIcon,
      color: 'bg-blue-500',
      action: () => onViewChange('schemas'),
    },
    {
      name: 'Total Users',
      value: pagination.total,
      icon: UsersIcon,
      color: 'bg-green-500',
      action: () => onViewChange('users'),
    },
    {
      name: 'Active Schemas',
      value: schemas.filter(schema => schema.isActive).length,
      icon: ChartBarIcon,
      color: 'bg-purple-500',
      action: () => onViewChange('schemas'),
    },
    {
      name: 'Upload CSV',
      value: 'Import',
      icon: CloudArrowUpIcon,
      color: 'bg-orange-500',
      action: () => onViewChange('upload'),
    },
  ];

  const recentSchemas = schemas.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="bg-white overflow-hidden shadow rounded-lg">
        <div className="px-6 py-8">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900">
              Face Recognition Attendance Platform
            </h1>
            <p className="mt-2 text-lg text-gray-600">
              Complete attendance tracking system with AI-powered face recognition
            </p>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.name}
            className="bg-white overflow-hidden shadow rounded-lg cursor-pointer hover:shadow-lg transition-shadow duration-200"
            onClick={stat.action}
          >
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className={`${stat.color} rounded-md p-3`}>
                    <stat.icon className="h-6 w-6 text-white" />
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      {stat.name}
                    </dt>
                    <dd className="text-lg font-medium text-gray-900">
                      {typeof stat.value === 'number' ? stat.value.toLocaleString() : stat.value}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Schemas */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Recent Schemas</h3>
          </div>
          <div className="px-6 py-4">
            {recentSchemas.length > 0 ? (
              <div className="space-y-4">
                {recentSchemas.map((schema) => (
                  <div key={schema._id} className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {schema.schemaName}
                      </p>
                      <p className="text-sm text-gray-500">
                        {schema.fields.length} fields • Version {schema.version}
                      </p>
                    </div>
                    <div className="flex items-center">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        schema.isActive 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {schema.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6">
                <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">No schemas</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Get started by creating a new schema.
                </p>
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => onViewChange('schemas')}
                    className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
                  >
                    <DocumentTextIcon className="-ml-1 mr-2 h-5 w-5" />
                    Create Schema
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Quick Actions</h3>
          </div>
          <div className="px-6 py-4">
            <div className="space-y-4">
              <button
                onClick={() => onViewChange('schemas')}
                className="w-full flex items-center p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <DocumentTextIcon className="h-8 w-8 text-blue-600 mr-3" />
                <div className="text-left">
                  <p className="text-sm font-medium text-gray-900">Create New Schema</p>
                  <p className="text-sm text-gray-500">Define fields and validation rules</p>
                </div>
              </button>

              <button
                onClick={() => onViewChange('upload')}
                className="w-full flex items-center p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <CloudArrowUpIcon className="h-8 w-8 text-green-600 mr-3" />
                <div className="text-left">
                  <p className="text-sm font-medium text-gray-900">Upload CSV File</p>
                  <p className="text-sm text-gray-500">Import users from CSV file</p>
                </div>
              </button>

              <button
                onClick={() => onViewChange('attendance')}
                className="w-full flex items-center p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <EyeIcon className="h-8 w-8 text-red-600 mr-3" />
                <div className="text-left">
                  <p className="text-sm font-medium text-gray-900">Live Attendance</p>
                  <p className="text-sm text-gray-500">Real-time face recognition dashboard</p>
                </div>
              </button>

              <button
                onClick={() => onViewChange('cameras')}
                className="w-full flex items-center p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <VideoCameraIcon className="h-8 w-8 text-blue-600 mr-3" />
                <div className="text-left">
                  <p className="text-sm font-medium text-gray-900">Manage Cameras</p>
                  <p className="text-sm text-gray-500">Configure CCTV and webcam sources</p>
                </div>
              </button>

              <button
                onClick={() => onViewChange('events')}
                className="w-full flex items-center p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <CalendarIcon className="h-8 w-8 text-green-600 mr-3" />
                <div className="text-left">
                  <p className="text-sm font-medium text-gray-900">Create Events</p>
                  <p className="text-sm text-gray-500">Set up attendance tracking events</p>
                </div>
              </button>

              <button
                onClick={() => onViewChange('users')}
                className="w-full flex items-center p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <UsersIcon className="h-8 w-8 text-purple-600 mr-3" />
                <div className="text-left">
                  <p className="text-sm font-medium text-gray-900">Manage Users</p>
                  <p className="text-sm text-gray-500">View and edit user data</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Getting Started Guide */}
      {schemas.length === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <div className="flex">
            <div className="flex-shrink-0">
              <ChartBarIcon className="h-8 w-8 text-blue-600" />
            </div>
            <div className="ml-3">
              <h3 className="text-lg font-medium text-blue-900">Getting Started</h3>
              <div className="mt-2 text-sm text-blue-700">
                <ol className="list-decimal list-inside space-y-1">
                  <li>Create a schema to define your user data structure</li>
                  <li>Upload a CSV file with user data matching your schema</li>
                  <li>View and manage your imported users</li>
                </ol>
              </div>
              <div className="mt-4">
                <button
                  onClick={() => onViewChange('schemas')}
                  className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700"
                >
                  Create Your First Schema
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;