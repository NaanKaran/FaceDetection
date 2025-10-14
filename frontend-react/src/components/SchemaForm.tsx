import type { FC } from 'react';
import { useState, useRef } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { 
  PlusIcon, 
  TrashIcon, 
  CloudArrowUpIcon, 
  DocumentTextIcon,
  EyeIcon,
  PencilIcon,
  CheckIcon,
  XMarkIcon
} from '@heroicons/react/24/outline';
import Button from './ui/Button';
import Input from './ui/Input';
import Select from './ui/Select';
import Modal from './ui/Modal';
import type { FieldDefinition, CreateSchemaRequest, FieldType } from '../types';
import { parseCsvFile, validateCsvFile } from '../utils/csvParser';
import type { CsvParseResult } from '../utils/csvParser';
import { toast } from 'react-hot-toast';

interface SchemaFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateSchemaRequest) => Promise<void>;
  loading?: boolean;
}

interface FormData {
  schemaName: string;
  fields: FieldDefinition[];
}

const fieldTypeOptions = [
  { value: 'string', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'boolean', label: 'Boolean' },
  { value: 'date', label: 'Date' },
  { value: 'email', label: 'Email' },
  { value: 'image', label: 'Image' },
];

type CreationMode = 'upload' | 'manual';
type Step = 'mode' | 'upload' | 'edit' | 'preview';

const SchemaForm: FC<SchemaFormProps> = ({
  isOpen,
  onClose,
  onSubmit,
  loading = false,
}) => {
  const [currentStep, setCurrentStep] = useState<Step>('mode');
  const [creationMode, setCreationMode] = useState<CreationMode>('upload');
  const [csvData, setCsvData] = useState<CsvParseResult | null>(null);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [editingField, setEditingField] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { register, control, handleSubmit, reset, formState: { errors }, watch, setValue, getValues } = useForm<FormData>({
    defaultValues: {
      schemaName: '',
      fields: [],
    },
  });

  const { fields, append, remove, replace } = useFieldArray({
    control,
    name: 'fields',
  });

  const watchedFields = watch('fields');

  // Reset form when modal closes
  const handleClose = () => {
    reset();
    setCurrentStep('mode');
    setCsvData(null);
    setEditingField(null);
    setUploadLoading(false);
    onClose();
  };

  // Handle CSV file upload and parsing
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validationError = validateCsvFile(file);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    setUploadLoading(true);
    try {
      const result = await parseCsvFile(file);
      setCsvData(result);
      
      // Set the inferred fields in the form
      replace(result.inferredFields);
      
      toast.success(`Detected ${result.headers.length} fields from your CSV!`);
      setCurrentStep('edit');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to parse CSV file');
    } finally {
      setUploadLoading(false);
    }
  };

  // Handle manual field creation
  const handleManualCreation = () => {
    replace([{
      name: '',
      type: 'string' as FieldType,
      required: false,
      unique: false,
    }]);
    setCurrentStep('edit');
  };

  // Add new field
  const addField = () => {
    append({
      name: '',
      type: 'string' as FieldType,
      required: false,
      unique: false,
    });
  };

  // Validate unique field names
  const validateUniqueFieldNames = (fieldName: string, index: number) => {
    const fieldNames = watchedFields.map((field, i) => 
      i === index ? fieldName : field.name
    ).filter(Boolean);
    
    const duplicates = fieldNames.filter(name => name === fieldName);
    return duplicates.length <= 1 || 'Field names must be unique';
  };

  // Update field type and clear type-specific properties
  const updateFieldType = (index: number, newType: FieldType) => {
    const currentField = getValues(`fields.${index}`);
    const updatedField = {
      ...currentField,
      type: newType,
      minLength: undefined,
      maxLength: undefined,
      min: undefined,
      max: undefined,
      pattern: undefined,
    };
    setValue(`fields.${index}`, updatedField);
  };

  // Final form submission
  const handleFormSubmit = async (data: FormData) => {
    try {
      const validFields = data.fields.filter(field => field.name.trim() !== '');
      
      if (validFields.length === 0) {
        toast.error('At least one field is required');
        return;
      }

      await onSubmit({
        schemaName: data.schemaName,
        fields: validFields,
      });
      
      toast.success('Schema created successfully!');
      handleClose();
    } catch (error) {
      console.error('Error creating schema:', error);
      toast.error('Failed to create schema');
    }
  };

  // Render mode selection step
  const renderModeSelection = () => (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-lg font-medium text-gray-900 mb-2">How would you like to create your schema?</h3>
        <p className="text-sm text-gray-600">Choose the method that works best for you</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => {
            setCreationMode('upload');
            setCurrentStep('upload');
          }}
          className="p-6 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all duration-200 text-left"
        >
          <CloudArrowUpIcon className="h-12 w-12 text-blue-600 mb-4" />
          <h4 className="text-lg font-medium text-gray-900 mb-2">Upload CSV Sample</h4>
          <p className="text-sm text-gray-600 mb-4">
            Upload a sample CSV file and we'll automatically detect the fields and their types
          </p>
          <div className="text-xs text-blue-600 font-medium">✓ Recommended • Fast & Easy</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setCreationMode('manual');
            handleManualCreation();
          }}
          className="p-6 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all duration-200 text-left"
        >
          <DocumentTextIcon className="h-12 w-12 text-gray-600 mb-4" />
          <h4 className="text-lg font-medium text-gray-900 mb-2">Create Manually</h4>
          <p className="text-sm text-gray-600 mb-4">
            Manually define each field name, type, and validation rules from scratch
          </p>
          <div className="text-xs text-gray-600">For custom schemas</div>
        </button>
      </div>
    </div>
  );

  // Render CSV upload step
  const renderUploadStep = () => (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-lg font-medium text-gray-900 mb-2">Upload Sample CSV File</h3>
        <p className="text-sm text-gray-600">
          We'll analyze your CSV file and automatically detect field names and types
        </p>
      </div>

      <div 
        className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-400 transition-colors cursor-pointer"
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          onChange={handleFileUpload}
          className="hidden"
        />
        
        {uploadLoading ? (
          <div className="flex flex-col items-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
            <p className="text-gray-600">Analyzing your CSV file...</p>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <CloudArrowUpIcon className="h-12 w-12 text-gray-400 mb-4" />
            <h4 className="text-lg font-medium text-gray-900 mb-2">Drop your CSV file here</h4>
            <p className="text-sm text-gray-600 mb-4">or click to browse files</p>
            <Button type="button" size="sm">Select CSV File</Button>
          </div>
        )}
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="text-sm font-medium text-blue-900 mb-2">Tips for best results:</h4>
        <ul className="text-xs text-blue-700 space-y-1">
          <li>• Include column headers in the first row</li>
          <li>• Add at least 2-3 data rows for type detection</li>
          <li>• Use clear, descriptive column names</li>
          <li>• File size should be less than 10MB</li>
        </ul>
      </div>

      <div className="flex justify-between">
        <Button type="button" variant="outline" onClick={() => setCurrentStep('mode')}>
          Back
        </Button>
        <Button 
          type="button" 
          variant="outline" 
          onClick={() => {
            setCreationMode('manual');
            handleManualCreation();
          }}
        >
          Create Manually Instead
        </Button>
      </div>
    </div>
  );

  // Render field editing step
  const renderFieldsEditor = () => (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      <Input
        label="Schema Name"
        {...register('schemaName', { required: 'Schema name is required' })}
        error={errors.schemaName?.message}
        placeholder="Enter schema name (e.g., Employee Schema)"
      />

      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h4 className="text-lg font-medium text-gray-900">Schema Fields</h4>
            <p className="text-sm text-gray-600">
              {creationMode === 'upload' && csvData 
                ? `Auto-detected ${fields.length} fields from your CSV. You can edit them below.`
                : `Define the fields for your schema`
              }
            </p>
          </div>
          <Button type="button" onClick={addField} size="sm" variant="outline">
            <PlusIcon className="h-4 w-4 mr-1" />
            Add Field
          </Button>
        </div>

        <div className="space-y-4">
          {fields.map((field, index) => (
            <div key={field.id} className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                  <h5 className="text-sm font-medium text-gray-700">Field {index + 1}</h5>
                  {creationMode === 'upload' && (
                    <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">
                      Auto-detected
                    </span>
                  )}
                </div>
                <div className="flex items-center space-x-2">
                  {editingField === index ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingField(null)}
                    >
                      <CheckIcon className="h-4 w-4 text-green-600" />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingField(index)}
                    >
                      <PencilIcon className="h-4 w-4 text-gray-400" />
                    </Button>
                  )}
                  {fields.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => remove(index)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <Input
                  label="Field Name"
                  {...register(`fields.${index}.name`, {
                    required: 'Field name is required',
                    validate: (value) => validateUniqueFieldNames(value, index),
                    pattern: {
                      value: /^[a-zA-Z][a-zA-Z0-9_]*$/,
                      message: 'Must start with letter, only letters/numbers/underscores allowed',
                    },
                  })}
                  error={errors.fields?.[index]?.name?.message}
                  placeholder="e.g., firstName"
                />

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Field Type</label>
                  <select
                    {...register(`fields.${index}.type`)}
                    onChange={(e) => updateFieldType(index, e.target.value as FieldType)}
                    className="block w-full rounded-md py-1.5 border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
                  >
                    {fieldTypeOptions.map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    {...register(`fields.${index}.required`)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">Required</span>
                </label>

                <label className="flex items-center">
                  <input
                    type="checkbox"
                    {...register(`fields.${index}.unique`)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">Unique</span>
                </label>
              </div>

              {/* Show advanced options only when editing */}
              {editingField === index && (
                <div className="space-y-4 pt-4 border-t border-gray-200">
                  {watchedFields[index]?.type === 'string' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input
                        label="Min Length"
                        type="number"
                        min="0"
                        {...register(`fields.${index}.minLength`, { valueAsNumber: true })}
                        placeholder="Minimum length"
                      />
                      <Input
                        label="Max Length"
                        type="number"
                        min="1"
                        {...register(`fields.${index}.maxLength`, { valueAsNumber: true })}
                        placeholder="Maximum length"
                      />
                    </div>
                  )}

                  {watchedFields[index]?.type === 'number' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input
                        label="Minimum Value"
                        type="number"
                        {...register(`fields.${index}.min`, { valueAsNumber: true })}
                        placeholder="Minimum value"
                      />
                      <Input
                        label="Maximum Value"
                        type="number"
                        {...register(`fields.${index}.max`, { valueAsNumber: true })}
                        placeholder="Maximum value"
                      />
                    </div>
                  )}

                  {watchedFields[index]?.type === 'string' && (
                    <Input
                      label="Regex Pattern (Optional)"
                      {...register(`fields.${index}.pattern`)}
                      placeholder="e.g., ^[A-Za-z]+$ for letters only"
                      helperText="Use regex pattern for additional validation"
                    />
                  )}

                  <Input
                    label="Default Value (Optional)"
                    {...register(`fields.${index}.defaultValue`)}
                    placeholder="Default value for this field"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-between">
        <Button 
          type="button" 
          variant="outline" 
          onClick={() => setCurrentStep(creationMode === 'upload' ? 'upload' : 'mode')}
        >
          Back
        </Button>
        <div className="flex space-x-3">
          <Button 
            type="button" 
            variant="outline" 
            onClick={() => setCurrentStep('preview')}
            disabled={fields.length === 0 || !watch('schemaName')}
          >
            <EyeIcon className="h-4 w-4 mr-2" />
            Preview
          </Button>
          <Button type="submit" loading={loading}>
            Create Schema
          </Button>
        </div>
      </div>
    </form>
  );

  // Render preview step
  const renderPreview = () => {
    const schemaName = watch('schemaName');
    const currentFields = watch('fields').filter(f => f.name.trim() !== '');

    return (
      <div className="space-y-6">
        <div className="text-center">
          <h3 className="text-lg font-medium text-gray-900 mb-2">Schema Preview</h3>
          <p className="text-sm text-gray-600">
            Review your schema before creating it
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h4 className="text-xl font-semibold text-gray-900 mb-4">{schemaName || 'Untitled Schema'}</h4>
          
          <div className="space-y-3">
            {currentFields.map((field, index) => (
              <div key={index} className="flex items-center justify-between py-3 px-4 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="flex-shrink-0">
                    <div className={`w-3 h-3 rounded-full ${
                      field.type === 'string' ? 'bg-blue-400' :
                      field.type === 'number' ? 'bg-green-400' :
                      field.type === 'email' ? 'bg-purple-400' :
                      field.type === 'date' ? 'bg-orange-400' :
                      field.type === 'image' ? 'bg-pink-400' :
                      field.type === 'boolean' ? 'bg-yellow-400' :
                      'bg-gray-400'
                    }`}></div>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{field.name}</p>
                    <p className="text-xs text-gray-500">{fieldTypeOptions.find(opt => opt.value === field.type)?.label}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  {field.required && (
                    <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-red-100 text-red-800">
                      Required
                    </span>
                  )}
                  {field.unique && (
                    <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-800">
                      Unique
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-6 border-t border-gray-200">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold text-gray-900">{currentFields.length}</p>
                <p className="text-sm text-gray-600">Total Fields</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-red-600">{currentFields.filter(f => f.required).length}</p>
                <p className="text-sm text-gray-600">Required</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-blue-600">{currentFields.filter(f => f.unique).length}</p>
                <p className="text-sm text-gray-600">Unique</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-between">
          <Button type="button" variant="outline" onClick={() => setCurrentStep('edit')}>
            <PencilIcon className="h-4 w-4 mr-2" />
            Edit Schema
          </Button>
          <Button onClick={handleSubmit(handleFormSubmit)} loading={loading}>
            Create Schema
          </Button>
        </div>
      </div>
    );
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={handleClose} 
      title={
        currentStep === 'mode' ? 'Create New Schema' :
        currentStep === 'upload' ? 'Upload CSV Sample' :
        currentStep === 'edit' ? 'Configure Schema Fields' :
        'Preview Schema'
      } 
      size="xl"
    >
      <div className="min-h-[500px]">
        {currentStep === 'mode' && renderModeSelection()}
        {currentStep === 'upload' && renderUploadStep()}
        {currentStep === 'edit' && renderFieldsEditor()}
        {currentStep === 'preview' && renderPreview()}
      </div>
    </Modal>
  );
};

export default SchemaForm;