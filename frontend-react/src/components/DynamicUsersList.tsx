import { useState, useEffect, useMemo, useRef } from 'react';
import type { FC } from 'react';
import { MagnifyingGlassIcon, FunnelIcon, PencilIcon, TrashIcon, EyeIcon, EyeSlashIcon, AdjustmentsHorizontalIcon } from '@heroicons/react/24/outline';
import Button from './ui/Button';
import Input from './ui/Input';
import Select from './ui/Select';
import Table from './ui/Table';
import type { TableColumn } from './ui/Table';
import Pagination from './ui/Pagination';
import Modal from './ui/Modal';
import type { DynamicUser, Schema, DynamicUserQueryParams } from '../types';
import { toast } from 'react-hot-toast';

interface DynamicUsersListProps {
  users: DynamicUser[];
  schemas: Schema[];
  loading: boolean;
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  onLoadUsers: (params: DynamicUserQueryParams) => Promise<void>;
  onDeleteUser: (userId: string) => Promise<void>;
  onUpdateUser: (userId: string, data: any) => Promise<void>;
}

interface EditUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: DynamicUser | null;
  schema: Schema | null;
  onSave: (userData: Record<string, any>) => Promise<void>;
  loading: boolean;
}

const EditUserModal: FC<EditUserModalProps> = ({
  isOpen,
  onClose,
  user,
  schema,
  onSave,
  loading,
}) => {
  const [formData, setFormData] = useState<Record<string, any>>({});

  useEffect(() => {
    if (user && schema) {
      console.log('EditUserModal - user:', user);
      console.log('EditUserModal - schema:', schema);
      console.log('EditUserModal - user.schemaId:', user.schemaId, typeof user.schemaId);
      setFormData(user.userData);
    }
  }, [user, schema]);

  const handleSave = async () => {
    try {
      await onSave(formData);
      onClose();
      toast.success('User updated successfully!');
    } catch (error) {
      console.error('Error updating user:', error);
      toast.error('Failed to update user');
    }
  };

  const handleInputChange = (fieldName: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [fieldName]: value,
    }));
  };

  const renderField = (field: any) => {
    const value = formData[field.name] || '';

    switch (field.type) {
      case 'boolean':
        return (
          <label key={field.name} className="flex items-center">
            <input
              type="checkbox"
              checked={!!value}
              onChange={(e) => handleInputChange(field.name, e.target.checked)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="ml-2 text-sm text-gray-700">{field.name}</span>
          </label>
        );
      
      case 'number':
        return (
          <Input
            key={field.name}
            label={field.name}
            type="number"
            value={value}
            onChange={(e) => handleInputChange(field.name, e.target.value)}
            required={field.required}
          />
        );
      
      case 'date':
        return (
          <Input
            key={field.name}
            label={field.name}
            type="date"
            value={value ? new Date(value).toISOString().split('T')[0] : ''}
            onChange={(e) => handleInputChange(field.name, e.target.value)}
            required={field.required}
          />
        );
      
      case 'image':
        return (
          <div key={field.name} className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              {field.name}
              {field.required && <span className="text-red-500">*</span>}
            </label>
            <div className="space-y-2">
              <Input
                placeholder="Enter image URL or file path"
                value={value}
                onChange={(e) => handleInputChange(field.name, e.target.value)}
                required={field.required}
              />
              {value && (
                <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                  <img 
                    src={value} 
                    alt="Preview" 
                    className="h-16 w-16 object-cover rounded border"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjI0IiBoZWlnaHQ9IjI0IiBmaWxsPSIjZjNmNGY2Ii8+CjxwYXRoIGQ9Im0xMiA5IDMgM0wxMiAxNWwtMy0zIDMtM1oiIGZpbGw9IiM5Y2EzYWYiLz4KPC9zdmc+';
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-600 truncate">{value}</p>
                    <p className="text-xs text-gray-400">
                      {value.startsWith('http') ? 'URL' : 'File path'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      
      default:
        return (
          <Input
            key={field.name}
            label={field.name}
            type={field.type === 'email' ? 'email' : 'text'}
            value={value}
            onChange={(e) => handleInputChange(field.name, e.target.value)}
            required={field.required}
          />
        );
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit User" size="lg">
      {!schema && user && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-md">
          <p className="text-red-800">Schema not found for user. Cannot edit user data.</p>
          <p className="text-sm text-red-600 mt-1">Schema ID: {String(user.schemaId)}</p>
        </div>
      )}
      {!user && isOpen && (
        <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-md">
          <p className="text-yellow-800">No user selected for editing.</p>
        </div>
      )}
      {schema && user && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {schema.fields.map(renderField)}
          </div>
          <div className="flex justify-end space-x-3 pt-4">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={loading}>
              Save Changes
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};

const DynamicUsersList: FC<DynamicUsersListProps> = ({
  users,
  schemas,
  loading,
  pagination,
  onLoadUsers,
  onDeleteUser,
  onUpdateUser,
}) => {
  const [search, setSearch] = useState('');
  const [selectedSchema, setSelectedSchema] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [editingUser, setEditingUser] = useState<DynamicUser | null>(null);
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);
  const [updateLoading, setUpdateLoading] = useState(false);
  const [showColumnSelector, setShowColumnSelector] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(['_id', 'schemaName', 'createdAt']));
  const columnSelectorRef = useRef<HTMLDivElement>(null);

  const schemaOptions = useMemo(() => [
    { value: '', label: 'All Schemas' },
    ...schemas.map(schema => ({
      value: schema._id,
      label: schema.schemaName,
    })),
  ], [schemas]);


  // Close column selector when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (columnSelectorRef.current && !columnSelectorRef.current.contains(event.target as Node)) {
        setShowColumnSelector(false);
      }
    };

    if (showColumnSelector) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [showColumnSelector]);

  // Auto-include first few user data fields when users are loaded or schema filter changes
  useEffect(() => {
    if (schemas.length > 0 && visibleColumns.size <= 4) { // Only when minimal columns are visible
      const newVisibleColumns = new Set(visibleColumns);
      
      if (selectedSchema) {
        // If specific schema selected, add its first few fields
        const schema = schemas.find(s => s._id === selectedSchema);
        if (schema && schema.fields.length > 0) {
          schema.fields.slice(0, 3).forEach(field => {
            newVisibleColumns.add(`userData.${field.name}`);
          });
        }
      } else {
        // If "All Schemas" selected, add first few fields from each schema
        let fieldsAdded = 0;
        for (const schema of schemas) {
          if (fieldsAdded >= 3) break;
          for (const field of schema.fields.slice(0, 3)) {
            if (fieldsAdded >= 3) break;
            newVisibleColumns.add(`userData.${field.name}`);
            fieldsAdded++;
          }
        }
      }
      
      if (newVisibleColumns.size > visibleColumns.size) {
        setVisibleColumns(newVisibleColumns);
      }
    }
  }, [schemas, selectedSchema, visibleColumns.size]);

  const handleSearch = () => {
    const params: DynamicUserQueryParams = {
      page: 1,
      limit: pagination.limit,
      search: search || undefined,
      schemaId: selectedSchema || undefined,
      sortBy,
      sortOrder,
    };
    onLoadUsers(params);
  };

  const handleReset = () => {
    setSearch('');
    setSelectedSchema('');
    setSortBy('createdAt');
    setSortOrder('desc');
    onLoadUsers({
      page: 1,
      limit: pagination.limit,
    });
  };

  const handleSort = (key: string) => {
    const newOrder = sortBy === key && sortOrder === 'desc' ? 'asc' : 'desc';
    setSortBy(key);
    setSortOrder(newOrder);
    
    onLoadUsers({
      page: pagination.page,
      limit: pagination.limit,
      search: search || undefined,
      schemaId: selectedSchema || undefined,
      sortBy: key,
      sortOrder: newOrder,
    });
  };

  const handlePageChange = (page: number) => {
    onLoadUsers({
      page,
      limit: pagination.limit,
      search: search || undefined,
      schemaId: selectedSchema || undefined,
      sortBy,
      sortOrder,
    });
  };

  const handleItemsPerPageChange = (limit: number) => {
    onLoadUsers({
      page: 1,
      limit,
      search: search || undefined,
      schemaId: selectedSchema || undefined,
      sortBy,
      sortOrder,
    });
  };

  const handleDelete = async (userId: string) => {
    if (window.confirm('Are you sure you want to delete this user?')) {
      try {
        setDeleteLoading(userId);
        await onDeleteUser(userId);
        toast.success('User deleted successfully!');
        
        // Reload current page
        onLoadUsers({
          page: pagination.page,
          limit: pagination.limit,
          search: search || undefined,
          schemaId: selectedSchema || undefined,
          sortBy,
          sortOrder,
        });
      } catch (error) {
        console.error('Error deleting user:', error);
        toast.error('Failed to delete user');
      } finally {
        setDeleteLoading(null);
      }
    }
  };

  const handleUpdate = async (userData: Record<string, any>) => {
    if (!editingUser) return;
    
    setUpdateLoading(true);
    try {
      await onUpdateUser(editingUser._id, { userData });
      setEditingUser(null);
      
      // Reload current page
      onLoadUsers({
        page: pagination.page,
        limit: pagination.limit,
        search: search || undefined,
        schemaId: selectedSchema || undefined,
        sortBy,
        sortOrder,
      });
    } finally {
      setUpdateLoading(false);
    }
  };

  const formatValue = (value: any, type: string) => {
    if (value === null || value === undefined) return '-';
    
    switch (type) {
      case 'boolean':
        return value ? 'Yes' : 'No';
      case 'date':
        return new Date(value).toLocaleDateString();
      case 'number':
        return typeof value === 'number' ? value.toLocaleString() : value;
      case 'image':
        let cleanValue = String(value);
        let imageUrl: string;
        
        // Handle different image value formats
        if (cleanValue.startsWith('http://') || cleanValue.startsWith('https://')) {
          // External URL - use as is
          imageUrl = cleanValue;
        } else if (cleanValue.startsWith('/images/')) {
          // Already correct relative path
          imageUrl = cleanValue;
        } else if (cleanValue.startsWith('/api/images/')) {
          // Backend API path - convert to proxy path
          imageUrl = cleanValue.replace('/api/images/', '/images/');
        } else if (cleanValue.match(/^[a-f0-9]{24}$/)) {
          // MongoDB ObjectId - add /images/ prefix
          imageUrl = `/images/${cleanValue}`;
        } else {
          // Fallback - assume it's a file ID
          imageUrl = `/images/${cleanValue}`;
        }
        
        // Debug logging
        console.log('Image Debug:', {
          originalValue: value,
          cleanValue,
          finalImageUrl: imageUrl
        });
        
        return (
          <div className="flex items-center space-x-2">
            <img 
              src={imageUrl} 
              alt="Image" 
              className="h-12 w-12 object-cover rounded-lg border hover:scale-110 transition-transform cursor-pointer"
              onLoad={() => {
                console.log('Image loaded successfully:', imageUrl);
              }}
              onError={(e) => {
                console.error('Image failed to load:', imageUrl);
                console.error('Error event:', e);
                const target = e.target as HTMLImageElement;
                
                // Prevent infinite error loops
                if (!target.dataset.errorHandled) {
                  target.dataset.errorHandled = 'true';
                  
                  // Try different URL formats as fallback
                  if (cleanValue.match(/^[a-f0-9]{24}$/) && !target.src.includes('/api/images/')) {
                    // Try with /api/images/ prefix
                    target.src = `/api/images/${cleanValue}`;
                    return;
                  }
                  
                  // Fall back to placeholder SVG
                  target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDgiIGhlaWdodD0iNDgiIHZpZXdCb3g9IjAgMCA0OCA0OCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjQ4IiBoZWlnaHQ9IjQ4IiBmaWxsPSIjZjNmNGY2IiByeD0iNCIvPgo8cGF0aCBkPSJNMTYgMTZoMTZ2MTZIMTZ6IiBmaWxsPSIjZTVlN2ViIi8+CjxwYXRoIGQ9Im0yMCAyMCA0IDRMMjAgMjhsLTQtNCA0LTRaIiBmaWxsPSIjOWNhM2FmIi8+CjwvcmVnPjwvc3ZnPg==';
                  target.alt = 'Image not found';
                }
              }}
              onClick={() => {
                // Open image in new tab with full URL
                window.open(imageUrl, '_blank');
              }}
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs text-gray-500 truncate" title={imageUrl}>
                {(String(value).includes('/images/') || String(value).includes('/api/images/')) ? 'GridFS Image' : 'External URL'}
              </div>
              <div className="text-xs text-gray-400 truncate max-w-24">
                {cleanValue.split('/').pop() || value}
              </div>
            </div>
          </div>
        );
      default:
        return String(value);
    }
  };

  // Get all available columns for the column selector
  const getAllAvailableColumns = useMemo(() => {
    const columns = [
      { key: '_id', label: 'ID', category: 'System' },
      { key: 'schemaName', label: 'Schema', category: 'System' },
      { key: 'createdAt', label: 'Created Date', category: 'System' },
      { key: 'updatedAt', label: 'Updated Date', category: 'System' },
    ];

    const addedFields = new Set<string>();

    if (selectedSchema) {
      // If a specific schema is selected, show only that schema's fields
      const schema = schemas.find(s => s._id === selectedSchema);
      if (schema) {
        console.log('Adding fields for schema:', schema.schemaName);
        console.log('Schema fields:', schema.fields);

        schema.fields.forEach(field => {
          if (!addedFields.has(field.name)) {
            columns.push({
              key: `userData.${field.name}`,
              label: `${field.name} (${schema.schemaName})`,
              category: 'User Data'
            });
            addedFields.add(field.name);
          }
        });
      }
    } else {
      // If "All Schemas" is selected, show fields from all schemas
      schemas.forEach(schema => {
        schema.fields.forEach(field => {
          const fieldKey = `userData.${field.name}`;
          if (!addedFields.has(fieldKey)) {
            columns.push({
              key: fieldKey,
              label: `${field.name} (${schema.schemaName})`,
              category: 'User Data'
            });
            addedFields.add(fieldKey);
          }
        });
      });
    }

    return columns;
  }, [schemas, selectedSchema]);

  const toggleColumnVisibility = (columnKey: string) => {
    const newVisibleColumns = new Set(visibleColumns);
    if (newVisibleColumns.has(columnKey)) {
      newVisibleColumns.delete(columnKey);
    } else {
      newVisibleColumns.add(columnKey);
    }
    setVisibleColumns(newVisibleColumns);
  };

  const resetColumnVisibility = () => {
    setVisibleColumns(new Set(['_id', 'schemaName', 'createdAt']));
  };

  const showAllColumns = () => {
    setVisibleColumns(new Set(getAllAvailableColumns.map(col => col.key)));
  };

  const getTableColumns = (): TableColumn[] => {
    const allColumns: TableColumn[] = [
      {
        key: '_id',
        header: 'ID',
        width: '100px',
        render: (value: string) => (
          <span className="font-mono text-xs text-gray-500">
            {value.substring(0, 8)}...
          </span>
        ),
      },
      {
        key: 'schemaName',
        header: 'Schema',
        render: (_: any, row: DynamicUser) => {
          // Handle case where schemaId might be populated object or string
          const schemaId = typeof row?.schemaId === 'object' ? (row.schemaId as any)?._id : row?.schemaId;
          const schema = schemas.find(s => s._id === schemaId);
          const name = schema?.schemaName || (typeof row?.schemaId === 'object' ? (row.schemaId as any)?.schemaName : '') || '';
      
          // Defensive: Only render schema name, never the whole object
          return name ? (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
              {name}
            </span>
          ) : (
            <span className="text-red-600 text-xs">
              Unknown Schema ({String(schemaId)})
            </span>
          );
        },
      },
      {
        key: 'createdAt',
        header: 'Created',
        sortable: true,
        render: (value: string) => <span>{new Date(value).toLocaleString()}</span>,
      },
      {
        key: 'updatedAt',
        header: 'Updated',
        sortable: true,
        render: (value: string) => <span>{new Date(value).toLocaleString()}</span>,
      },
    ];

    // Add dynamic columns based on available fields from all schemas
    const addedFieldKeys = new Set<string>();
    
    const safeRenderValue = (value: any, type: string) => {
      if (value === null || value === undefined) return '-';
      // If value is a valid React element, return as is
      if (typeof value === 'object' && value !== null && value.$$typeof) {
        return value;
      }
      // If value is an array, render as comma-separated string
      if (Array.isArray(value)) {
        return value.length > 0
          ? <span className="font-mono text-xs text-gray-400">{value.map(v => typeof v === 'object' ? JSON.stringify(v) : String(v)).join(', ')}</span>
          : '-';
      }
      // If value is a plain object, render as JSON string
      if (typeof value === 'object') {
        try {
          return <span className="font-mono text-xs text-gray-400">{JSON.stringify(value)}</span>;
        } catch {
          return <span className="font-mono text-xs text-gray-400">[Object]</span>;
        }
      }
      return formatValue(value, type);
    };

    if (selectedSchema) {
      // If specific schema selected, only add fields from that schema
      const schema = schemas.find(s => s._id === selectedSchema);
      if (schema) {
        console.log('Adding fields for schema:', schema.schemaName);
        schema.fields.forEach(field => {
          const fieldKey = `userData.${field.name}`;
          if (!addedFieldKeys.has(fieldKey)) {
            allColumns.push({
              key: fieldKey,
              header: field.name,
              sortable: true,
              width: field.type === 'image' ? '140px' : undefined,
              render: (value: any, row: DynamicUser) => {
                const schemaId = typeof row?.schemaId === 'object' ? (row.schemaId as any)?._id : row?.schemaId;
                const userSchema = schemas.find(s => s._id === schemaId) || (typeof row?.schemaId === 'object' ? row.schemaId as Schema : null);
                const fieldDef = userSchema?.fields.find(f => f.name === field.name);
                return fieldDef ? safeRenderValue(value, fieldDef.type) : '-';
              },
            });
            addedFieldKeys.add(fieldKey);
          }
        });
      }
    } else {
      // If "All Schemas" selected, add fields from all schemas
      schemas.forEach(schema => {
        schema.fields.forEach(field => {
          const fieldKey = `userData.${field.name}`;
          if (!addedFieldKeys.has(fieldKey)) {
            allColumns.push({
              key: fieldKey,
              header: field.name,
              sortable: true,
              width: field.type === 'image' ? '140px' : undefined,
              render: (value: any, row: DynamicUser) => {

                const schemaId = typeof row?.schemaId === 'object' ? (row.schemaId as any)?._id : row?.schemaId;
                const userSchema = schemas.find(s => s._id === schemaId) || (typeof row?.schemaId === 'object' ? row.schemaId as Schema : null);
                const fieldDef = userSchema?.fields.find(f => f.name === field.name);
                return fieldDef ? safeRenderValue(value, fieldDef.type) : '-';
              },
            });
            addedFieldKeys.add(fieldKey);
          }
        });
      });
    }

    // Always include actions column
    allColumns.push({
      key: 'actions',
      header: 'Actions',
      width: '120px',
      render: (_: any, row: DynamicUser) => (
        <div className="flex space-x-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setEditingUser(row)}
            className="p-1"
          >
            <PencilIcon className="h-4 w-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleDelete(row._id)}
            loading={deleteLoading === row._id}
            className="p-1 text-red-600 hover:text-red-700"
          >
            <TrashIcon className="h-4 w-4" />
          </Button>
        </div>
      ),
    });

    // Filter columns based on visibility
    const filteredColumns = allColumns.filter(column => 
      visibleColumns.has(column.key) || column.key === 'actions'
    );
    
    
    return filteredColumns;
  };

  

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-white p-6 rounded-lg shadow">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-4">
          <Input
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            startIcon={<MagnifyingGlassIcon />}
          />
          
          <Select
            value={selectedSchema}
            onChange={(e) => setSelectedSchema(e.target.value)}
            options={schemaOptions}
          />
          
          <div className="relative" ref={columnSelectorRef}>
            <Button 
              variant="outline" 
              onClick={() => setShowColumnSelector(!showColumnSelector)}
              className="w-full flex items-center justify-center"
            >
              <AdjustmentsHorizontalIcon className="h-4 w-4 mr-2" />
              Columns ({visibleColumns.size})
            </Button>
            
            {showColumnSelector && (
              <div className="absolute top-full left-0 mt-1 w-80 bg-white border border-gray-200 rounded-lg shadow-lg z-20 p-4">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-sm font-medium text-gray-900">Column Visibility</h4>
                  <div className="flex space-x-2">
                    <button
                      onClick={showAllColumns}
                      className="text-xs text-blue-600 hover:text-blue-800"
                    >
                      Show All
                    </button>
                    <button
                      onClick={resetColumnVisibility}
                      className="text-xs text-gray-600 hover:text-gray-800"
                    >
                      Reset
                    </button>
                  </div>
                </div>
                
                <div className="space-y-3">
                  {Object.entries(
                    getAllAvailableColumns.reduce((acc, col) => {
                      if (!acc[col.category]) acc[col.category] = [];
                      acc[col.category].push(col);
                      return acc;
                    }, {} as Record<string, typeof getAllAvailableColumns>)
                  ).map(([category, cols]) => (
                    <div key={category}>
                      <div className="text-xs font-medium text-gray-500 mb-2">{category}</div>
                      <div className="space-y-2">
                        {cols.map(col => (
                          <label key={col.key} className="flex items-center">
                            <input
                              type="checkbox"
                              checked={visibleColumns.has(col.key)}
                              onChange={() => toggleColumnVisibility(col.key)}
                              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span className="ml-2 text-sm text-gray-700">{col.label}</span>
                            {visibleColumns.has(col.key) && (
                              <EyeIcon className="h-3 w-3 ml-auto text-green-500" />
                            )}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <div className="text-xs text-gray-500">
                    {visibleColumns.size} of {getAllAvailableColumns.length} columns visible
                  </div>
                </div>
              </div>
            )}
          </div>
          
          <Button onClick={handleSearch} className="flex items-center">
            <FunnelIcon className="h-4 w-4 mr-2" />
            Apply Filters
          </Button>
          
          <Button variant="outline" onClick={handleReset}>
            Reset
          </Button>
        </div>

        {/* Active Filters */}
        {(search || selectedSchema) && (
          <div className="flex flex-wrap gap-2">
            {search && (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-blue-100 text-blue-800">
                Search: "{search}"
              </span>
            )}
            {selectedSchema && (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-green-100 text-green-800">
                Schema: {schemas.find(s => s._id === selectedSchema)?.schemaName || selectedSchema}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Results */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">
            Dynamic Users ({pagination.total})
          </h3>
        </div>
        
        <Table
          columns={getTableColumns()}
          data={users}
          loading={loading}
          emptyMessage="No users found. Try adjusting your filters or upload a CSV file."
          onSort={handleSort}
          sortKey={sortBy}
          sortDirection={sortOrder}
        />
        
        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          itemsPerPage={pagination.limit}
          onPageChange={handlePageChange}
          onItemsPerPageChange={handleItemsPerPageChange}
        />
      </div>

      {/* Edit User Modal */}
      <EditUserModal
        isOpen={!!editingUser}
        onClose={() => setEditingUser(null)}
        user={editingUser}
        schema={editingUser ? (
          typeof editingUser.schemaId === 'object' 
            ? editingUser.schemaId as Schema
            : schemas.find(s => s._id === editingUser.schemaId) || null
        ) : null}
        onSave={handleUpdate}
        loading={updateLoading}
      />
    </div>
  );
};

export default DynamicUsersList;