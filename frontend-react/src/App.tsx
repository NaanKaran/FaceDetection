import { useState } from 'react';
import type { FC } from 'react';
import { Toaster } from 'react-hot-toast';
import { AppProvider, useApp } from './context/AppContext';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import SchemaForm from './components/SchemaForm';
import CsvUpload from './components/CsvUpload';
import DynamicUsersList from './components/DynamicUsersList';
import SimpleAttendanceDashboard from './components/SimpleAttendanceDashboard';
import SimpleCameraManager from './components/SimpleCameraManager';
import SimpleEventManager from './components/SimpleEventManager';
import BatchFaceRegistration from './components/BatchFaceRegistration';
import Button from './components/ui/Button';
import { PlusIcon, DocumentArrowUpIcon } from '@heroicons/react/24/outline';

type ViewType = 'dashboard' | 'schemas' | 'users' | 'upload' | 'attendance' | 'cameras' | 'events' | 'register-faces';

const AppContent: FC = () => {
  const [currentView, setCurrentView] = useState<ViewType>('dashboard');
  const [showSchemaForm, setShowSchemaForm] = useState(false);
  const [showCsvUpload, setShowCsvUpload] = useState(false);
  
  const {
    schemas,
    users,
    pagination,
    loading,
    createSchema,
    deleteSchema,
    loadUsers,
    deleteUser,
    updateUser,
    uploadCsv,
    checkImportStatus,
  } = useApp();

  const handleViewChange = (view: ViewType) => {
    setCurrentView(view);
    if (view === 'upload') {
      setShowCsvUpload(true);
    }
  };

  const renderSchemaManagement = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Schema Management</h2>
          <p className="mt-1 text-sm text-gray-600">
            Create and manage dynamic user schemas for your tenant
          </p>
        </div>
        <Button onClick={() => setShowSchemaForm(true)}>
          <PlusIcon className="h-4 w-4 mr-2" />
          Create Schema
        </Button>
      </div>

      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">
            Your Schemas ({schemas.length})
          </h3>
        </div>
        
        {schemas.length > 0 ? (
          <div className="divide-y divide-gray-200">
            {schemas.map((schema) => (
              <div key={schema._id} className="px-6 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3">
                      <h4 className="text-lg font-medium text-gray-900">
                        {schema.schemaName}
                      </h4>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        schema.isActive 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {schema.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-gray-500">
                      Version {schema.version} • {schema.fields.length} fields • 
                      Created {new Date(schema.createdAt).toLocaleDateString()}
                    </p>
                    
                    <div className="mt-2 flex flex-wrap gap-2">
                      {schema.fields.slice(0, 5).map((field) => (
                        <span
                          key={field.name}
                          className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-800"
                        >
                          {field.name} ({field.type})
                          {field.required && <span className="ml-1 text-red-600">*</span>}
                        </span>
                      ))}
                      {schema.fields.length > 5 && (
                        <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-600">
                          +{schema.fields.length - 5} more
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setShowCsvUpload(true);
                      }}
                    >
                      <DocumentArrowUpIcon className="h-4 w-4 mr-1" />
                      Upload CSV
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={async () => {
                        if (window.confirm('Are you sure you want to delete this schema?')) {
                          await deleteSchema(schema._id);
                        }
                      }}
                      loading={loading.deleteSchema}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto h-12 w-12 text-gray-400 mb-4">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No schemas yet</h3>
            <p className="text-gray-500 mb-6">Create your first schema to define user data structure</p>
            <Button onClick={() => setShowSchemaForm(true)}>
              <PlusIcon className="h-4 w-4 mr-2" />
              Create Schema
            </Button>
          </div>
        )}
      </div>
    </div>
  );

  const renderContent = () => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard onViewChange={handleViewChange} />;
      case 'schemas':
        return renderSchemaManagement();
      case 'users':
        return (
          <DynamicUsersList
            users={users}
            schemas={schemas}
            loading={loading.users}
            pagination={pagination}
            onLoadUsers={loadUsers}
            onDeleteUser={deleteUser}
            onUpdateUser={updateUser}
          />
        );
      case 'attendance':
        return <SimpleAttendanceDashboard />;
      case 'cameras':
        return <SimpleCameraManager />;
      case 'events':
        return <SimpleEventManager />;
      case 'register-faces':
        return <BatchFaceRegistration />;
      case 'upload':
        // This is handled by the modal, so show users list
        return (
          <DynamicUsersList
            users={users}
            schemas={schemas}
            loading={loading.users}
            pagination={pagination}
            onLoadUsers={loadUsers}
            onDeleteUser={deleteUser}
            onUpdateUser={updateUser}
          />
        );
      default:
        return <Dashboard onViewChange={handleViewChange} />;
    }
  };

  return (
    <>
      <Layout currentView={currentView} onViewChange={handleViewChange}>
        {renderContent()}
      </Layout>

      <SchemaForm
        isOpen={showSchemaForm}
        onClose={() => setShowSchemaForm(false)}
        onSubmit={createSchema}
        loading={loading.createSchema}
      />

      <CsvUpload
        isOpen={showCsvUpload}
        onClose={() => setShowCsvUpload(false)}
        schemas={schemas}
        onUpload={uploadCsv}
        onCheckStatus={checkImportStatus}
        loading={loading.uploadCsv}
      />

      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#363636',
            color: '#fff',
          },
          success: {
            duration: 3000,
            iconTheme: {
              primary: '#4ade80',
              secondary: '#fff',
            },
          },
          error: {
            duration: 5000,
            iconTheme: {
              primary: '#ef4444',
              secondary: '#fff',
            },
          },
        }}
      />
    </>
  );
};

const App: FC = () => {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
};

export default App;
