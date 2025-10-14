import type { FieldDefinition, FieldType } from '../types';

export interface CsvParseResult {
  headers: string[];
  rows: string[][];
  inferredFields: FieldDefinition[];
}

// Function to infer field type from sample values
function inferFieldType(values: string[]): FieldType {
  // Remove empty values for analysis
  const nonEmptyValues = values.filter(v => v && v.trim() !== '');
  
  if (nonEmptyValues.length === 0) return 'string';

  let numberCount = 0;
  let booleanCount = 0;
  let dateCount = 0;
  let emailCount = 0;

  for (const value of nonEmptyValues.slice(0, 10)) { // Check first 10 non-empty values
    const trimmed = value.trim().toLowerCase();
    
    // Check for email pattern
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      emailCount++;
      continue;
    }
    
    // Check for boolean
    if (['true', 'false', 'yes', 'no', '1', '0', 'on', 'off'].includes(trimmed)) {
      booleanCount++;
      continue;
    }
    
    // Check for number
    if (!isNaN(Number(trimmed)) && trimmed !== '') {
      numberCount++;
      continue;
    }
    
    // Check for date patterns
    const datePatterns = [
      /^\d{4}-\d{2}-\d{2}/, // YYYY-MM-DD
      /^\d{2}\/\d{2}\/\d{4}/, // MM/DD/YYYY
      /^\d{2}-\d{2}-\d{4}/, // MM-DD-YYYY
      /^\d{4}\/\d{2}\/\d{2}/, // YYYY/MM/DD
    ];
    
    if (datePatterns.some(pattern => pattern.test(trimmed))) {
      dateCount++;
      continue;
    }
  }

  const total = nonEmptyValues.length;
  
  // If 80% or more values match a type, use that type
  if (emailCount / total >= 0.8) return 'email';
  if (numberCount / total >= 0.8) return 'number';
  if (booleanCount / total >= 0.8) return 'boolean';
  if (dateCount / total >= 0.8) return 'date';
  
  return 'string';
}

// Function to detect if a field should be required (less than 10% empty values)
function inferRequired(values: string[]): boolean {
  const emptyCount = values.filter(v => !v || v.trim() === '').length;
  return emptyCount / values.length < 0.1;
}

// Function to detect if a field should be unique (all non-empty values are unique)
function inferUnique(values: string[]): boolean {
  const nonEmptyValues = values.filter(v => v && v.trim() !== '');
  const uniqueValues = new Set(nonEmptyValues);
  return nonEmptyValues.length > 0 && uniqueValues.size === nonEmptyValues.length;
}

export function parseCsvFile(file: File): Promise<CsvParseResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const lines = text.split('\n').filter(line => line.trim() !== '');
        
        if (lines.length < 2) {
          throw new Error('CSV file must have at least a header row and one data row');
        }

        // Parse CSV (simple implementation - handles basic CSV format)
        const parseRow = (row: string): string[] => {
          const result: string[] = [];
          let current = '';
          let inQuotes = false;
          
          for (let i = 0; i < row.length; i++) {
            const char = row[i];
            const nextChar = row[i + 1];
            
            if (char === '"') {
              if (inQuotes && nextChar === '"') {
                current += '"';
                i++; // Skip next quote
              } else {
                inQuotes = !inQuotes;
              }
            } else if (char === ',' && !inQuotes) {
              result.push(current.trim());
              current = '';
            } else {
              current += char;
            }
          }
          
          result.push(current.trim());
          return result;
        };

        const headers = parseRow(lines[0]).map(h => h.replace(/"/g, '').trim());
        const rows = lines.slice(1).map(parseRow);
        
        // Ensure all rows have the same number of columns as headers
        const normalizedRows = rows.map(row => {
          const normalizedRow = [...row];
          while (normalizedRow.length < headers.length) {
            normalizedRow.push('');
          }
          return normalizedRow.slice(0, headers.length);
        });

        // Infer field definitions
        const inferredFields: FieldDefinition[] = headers.map((header, index) => {
          const columnValues = normalizedRows.map(row => row[index] || '');
          
          return {
            name: header,
            type: inferFieldType(columnValues),
            required: inferRequired(columnValues),
            unique: inferUnique(columnValues),
          };
        });

        resolve({
          headers,
          rows: normalizedRows,
          inferredFields,
        });
      } catch (error) {
        reject(new Error(`Failed to parse CSV: ${error instanceof Error ? error.message : 'Unknown error'}`));
      }
    };

    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };

    reader.readAsText(file);
  });
}

export function validateCsvFile(file: File): string | null {
  // Check file type
  if (!file.name.toLowerCase().endsWith('.csv')) {
    return 'Please select a CSV file';
  }
  
  // Check file size (max 10MB for schema detection)
  if (file.size > 10 * 1024 * 1024) {
    return 'File size must be less than 10MB for schema detection';
  }
  
  return null;
}