import { useState } from 'react';
import type { ReactNode, FC } from 'react';
import {
  Bars3Icon,
  XMarkIcon,
  HomeIcon,
  DocumentTextIcon,
  UsersIcon,
  CloudArrowUpIcon,
  VideoCameraIcon,
  CalendarIcon,
  EyeIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';
import clsx from 'clsx';

interface LayoutProps {
  children: ReactNode;
  currentView: 'dashboard' | 'schemas' | 'users' | 'upload' | 'attendance' | 'cameras' | 'events' | 'register-faces';
  onViewChange: (view: 'dashboard' | 'schemas' | 'users' | 'upload' | 'attendance' | 'cameras' | 'events' | 'register-faces') => void;
}

const navigation = [
  { name: 'Dashboard', id: 'dashboard', icon: HomeIcon },
  { name: 'Live Attendance', id: 'attendance', icon: EyeIcon },
  { name: 'Register Faces', id: 'register-faces', icon: UserGroupIcon },
  { name: 'Cameras', id: 'cameras', icon: VideoCameraIcon },
  { name: 'Events', id: 'events', icon: CalendarIcon },
  { name: 'Schemas', id: 'schemas', icon: DocumentTextIcon },
  { name: 'Users', id: 'users', icon: UsersIcon },
  { name: 'Upload CSV', id: 'upload', icon: CloudArrowUpIcon },
] as const;

const Layout: FC<LayoutProps> = ({ children, currentView, onViewChange }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile sidebar */}
      <div className={clsx(
        'fixed inset-0 z-50 lg:hidden',
        sidebarOpen ? 'block' : 'hidden'
      )}>
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75" onClick={() => setSidebarOpen(false)} />
        <div className="fixed inset-y-0 left-0 flex w-64 flex-col bg-white shadow-xl">
          <div className="flex h-16 items-center justify-between px-6">
            <h1 className="text-xl font-bold text-gray-900">Attendance Platform</h1>
            <button
              type="button"
              className="text-gray-400 hover:text-gray-500"
              onClick={() => setSidebarOpen(false)}
            >
              <XMarkIcon className="h-6 w-6" />
            </button>
          </div>
          <nav className="flex-1 px-4 py-4 space-y-2">
            {navigation.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  onViewChange(item.id);
                  setSidebarOpen(false);
                }}
                className={clsx(
                  'w-full flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors',
                  currentView === item.id
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                )}
              >
                <item.icon className="mr-3 h-5 w-5" />
                {item.name}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Desktop sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        <div className="flex min-h-0 flex-1 flex-col border-r border-gray-200 bg-white">
          <div className="flex h-16 items-center px-6 border-b border-gray-200">
            <h1 className="text-xl font-bold text-gray-900">Attendance Platform</h1>
          </div>
          <nav className="flex-1 px-4 py-4 space-y-2">
            {navigation.map((item) => (
              <button
                key={item.id}
                onClick={() => onViewChange(item.id)}
                className={clsx(
                  'w-full flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors',
                  currentView === item.id
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                )}
              >
                <item.icon className="mr-3 h-5 w-5" />
                {item.name}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <div className="flex h-16 items-center justify-between bg-white px-4 shadow-sm border-b border-gray-200">
          <button
            type="button"
            className="lg:hidden"
            onClick={() => setSidebarOpen(true)}
          >
            <Bars3Icon className="h-6 w-6 text-gray-500" />
          </button>
          
          <div className="flex items-center space-x-4">
            <h2 className="text-lg font-semibold text-gray-900 capitalize">
              {currentView === 'dashboard' ? 'Dashboard' :
               currentView === 'attendance' ? 'Live Attendance' :
               currentView === 'register-faces' ? 'Batch Face Registration' :
               currentView === 'cameras' ? 'Camera Management' :
               currentView === 'events' ? 'Event Management' :
               currentView === 'schemas' ? 'Schema Management' :
               currentView === 'users' ? 'Dynamic Users' :
               'CSV Upload'}
            </h2>
          </div>

          <div className="flex items-center space-x-4">
            <div className="text-sm text-gray-500">
              Tenant: <span className="font-medium">demo-tenant-123</span>
            </div>
          </div>
        </div>

        {/* Page content */}
        <main className="flex-1 p-6">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;