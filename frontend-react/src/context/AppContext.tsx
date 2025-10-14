import { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode, FC } from 'react';
import type {
  Schema,
  DynamicUser,
  CreateSchemaRequest,
  DynamicUserQueryParams,
  ApiResponse,
  LoadingState,
} from '../types';
import { apiService } from '../services/api';
import { toast } from 'react-hot-toast';

interface AppState {
  schemas: Schema[];
  users: DynamicUser[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  loading: LoadingState;
}

interface AppContextType extends AppState {
  // Schema actions
  loadSchemas: () => Promise<void>;
  createSchema: (data: CreateSchemaRequest) => Promise<void>;
  deleteSchema: (schemaId: string) => Promise<void>;
  
  // User actions
  loadUsers: (params?: DynamicUserQueryParams) => Promise<void>;
  deleteUser: (userId: string) => Promise<void>;
  updateUser: (userId: string, data: any) => Promise<void>;
  
  // CSV actions
  uploadCsv: (file: File, schemaId: string) => Promise<{ batchId: string; message: string }>;
  checkImportStatus: (batchId: string) => Promise<any>;
  
  // Utility
  setTenantId: (tenantId: string) => void;
  setUserId: (userId: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

interface AppProviderProps {
  children: ReactNode;
}

export const AppProvider: FC<AppProviderProps> = ({ children }) => {
  const [state, setState] = useState<AppState>({
    schemas: [],
    users: [],
    pagination: {
      total: 0,
      page: 1,
      limit: 10,
      totalPages: 0,
    },
    loading: {},
  });

  const setLoading = (key: string, loading: boolean) => {
    setState(prev => ({
      ...prev,
      loading: {
        ...prev.loading,
        [key]: loading,
      },
    }));
  };

  // Schema actions
  const loadSchemas = async () => {
    setLoading('schemas', true);
    try {
      const response: ApiResponse<Schema[]> = await apiService.getSchemas();
      if (response.success && response.data) {
        setState(prev => ({
          ...prev,
          schemas: response.data!,
        }));
      }
    } catch (error: any) {
      console.error('Error loading schemas:', error);
      toast.error(error.response?.data?.message || 'Failed to load schemas');
    } finally {
      setLoading('schemas', false);
    }
  };

  const createSchema = async (data: CreateSchemaRequest) => {
    setLoading('createSchema', true);
    try {
      const response = await apiService.createSchema(data);
      if (response.success) {
        await loadSchemas(); // Refresh schemas list
        toast.success('Schema created successfully!');
      }
    } catch (error: any) {
      console.error('Error creating schema:', error);
      const message = error.response?.data?.message || 'Failed to create schema';
      toast.error(message);
      throw error;
    } finally {
      setLoading('createSchema', false);
    }
  };

  const deleteSchema = async (schemaId: string) => {
    setLoading('deleteSchema', true);
    try {
      const response = await apiService.deleteSchema(schemaId);
      if (response.success) {
        await loadSchemas(); // Refresh schemas list
        toast.success('Schema deleted successfully!');
      }
    } catch (error: any) {
      console.error('Error deleting schema:', error);
      const message = error.response?.data?.message || 'Failed to delete schema';
      toast.error(message);
      throw error;
    } finally {
      setLoading('deleteSchema', false);
    }
  };

  // User actions
  const loadUsers = async (params: DynamicUserQueryParams = {}) => {
    setLoading('users', true);
    try {
      const queryParams = {
        page: 1,
        limit: 10,
        ...params,
      };

      const response: ApiResponse<DynamicUser[]> = await apiService.getDynamicUsers(queryParams);
      
      if (response.success && response.data) {
        setState(prev => ({
          ...prev,
          users: response.data!,
          pagination: response.pagination || {
            total: response.data!.length,
            page: queryParams.page || 1,
            limit: queryParams.limit || 10,
            totalPages: Math.ceil(response.data!.length / (queryParams.limit || 10)),
          },
        }));
      }
    } catch (error: any) {
      console.error('Error loading users:', error);
      toast.error(error.response?.data?.message || 'Failed to load users');
    } finally {
      setLoading('users', false);
    }
  };

  const deleteUser = async (userId: string) => {
    const response = await apiService.deleteDynamicUser(userId);
    if (!response.success) {
      throw new Error(response.message || 'Failed to delete user');
    }
  };

  const updateUser = async (userId: string, data: any) => {
    const response = await apiService.updateDynamicUser(userId, data);
    if (!response.success) {
      throw new Error(response.message || 'Failed to update user');
    }
  };

  // CSV actions
  const uploadCsv = async (file: File, schemaId: string) => {
    setLoading('uploadCsv', true);
    try {
      const response = await apiService.uploadCsv(file, schemaId);
      if (response.success && response.data) {
        return response.data;
      }
      throw new Error(response.message || 'Upload failed');
    } catch (error: any) {
      console.error('Error uploading CSV:', error);
      const message = error.response?.data?.message || 'Failed to upload CSV';
      toast.error(message);
      throw error;
    } finally {
      setLoading('uploadCsv', false);
    }
  };

  const checkImportStatus = async (batchId: string) => {
    try {
      const response = await apiService.getImportStatus(batchId);
      if (response.success && response.data) {
        return response.data;
      }
      throw new Error(response.message || 'Failed to get import status');
    } catch (error: any) {
      console.error('Error checking import status:', error);
      throw error;
    }
  };

  // Utility functions
  const setTenantId = (tenantId: string) => {
    apiService.setTenantId(tenantId);
  };

  const setUserId = (userId: string) => {
    apiService.setUserId(userId);
  };

  // Load initial data
  useEffect(() => {
    loadSchemas();
    loadUsers();
  }, []);

  const contextValue: AppContextType = {
    ...state,
    loadSchemas,
    createSchema,
    deleteSchema,
    loadUsers,
    deleteUser,
    updateUser,
    uploadCsv,
    checkImportStatus,
    setTenantId,
    setUserId,
  };

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = (): AppContextType => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

export default AppContext;