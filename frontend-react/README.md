# Dynamic User Management System - Frontend

A modern, responsive React frontend for the Dynamic User Management System built with Tailwind CSS 4.1, TypeScript, and Vite.

## 🚀 Features

### ✅ Complete Implementation
- **📋 Schema Management**: Create, view, and manage dynamic user schemas
- **📁 CSV Upload**: Drag-and-drop CSV file upload with real-time progress tracking
- **👥 User Management**: View, edit, and delete dynamic users with pagination
- **🎯 Real-time Validation**: Form validation based on dynamic schema rules
- **📱 Responsive Design**: Optimized for desktop, tablet, and mobile devices
- **🎨 Modern UI**: Clean, professional interface using Tailwind CSS 4.1

### 🏗️ Technical Architecture
- **⚛️ React 19** with TypeScript for type safety
- **🎨 Tailwind CSS 4.1** for modern, utility-first styling
- **📊 Context API** for global state management
- **🔥 React Hook Form** for efficient form handling
- **📋 Heroicons** for consistent iconography
- **🔔 React Hot Toast** for user notifications
- **⚡ Axios** for API communication

## 📂 Project Structure

```
src/
├── components/           # React components
│   ├── ui/              # Reusable UI components
│   │   ├── Button.tsx   # Button component with variants
│   │   ├── Input.tsx    # Input component with validation
│   │   ├── Select.tsx   # Select dropdown component
│   │   ├── Modal.tsx    # Modal dialog component
│   │   ├── Table.tsx    # Data table component
│   │   └── Pagination.tsx # Pagination component
│   ├── SchemaForm.tsx   # Dynamic schema creation form
│   ├── CsvUpload.tsx    # CSV file upload component
│   ├── DynamicUsersList.tsx # Users list with pagination
│   ├── Dashboard.tsx    # Dashboard overview
│   └── Layout.tsx       # Main application layout
├── context/             # React Context for state management
│   └── AppContext.tsx   # Global application state
├── services/            # API service layer
│   └── api.ts          # API client and methods
├── types/               # TypeScript type definitions
│   └── index.ts        # All interface definitions
├── App.tsx             # Main application component
├── main.tsx            # Application entry point
└── index.css           # Global styles and Tailwind imports
```

## 🛠️ Installation & Setup

### Prerequisites
- Node.js 18+ installed
- Backend API server running on `http://localhost:3000`

### 1. Install Dependencies
```bash
cd frontend-react
npm install
```

### 2. Environment Setup (Optional)
Create a `.env` file if you need to customize the API URL:
```bash
VITE_API_URL=http://localhost:3000
```

### 3. Start Development Server
```bash
npm run dev
```

The application will be available at `http://localhost:5173`

## 🖥️ Available Scripts

```bash
# Development
npm run dev          # Start development server
npm run build        # Build for production
npm run preview      # Preview production build

# Code Quality
npm run lint         # Run ESLint
```

## 🎯 Usage Guide

### 1. **Dashboard**
- Overview of system statistics
- Quick navigation to main features
- Getting started guide for new users

### 2. **Schema Management**
- Create new schemas with dynamic field definitions
- Configure field types: `string`, `number`, `boolean`, `date`, `email`
- Set validation rules: required, unique, min/max length, regex patterns
- View and manage existing schemas

### 3. **CSV Upload**
- Select schema for data validation
- Drag-and-drop or click to upload CSV files
- Real-time upload progress and status tracking
- Detailed error reporting for invalid data

### 4. **User Management**
- View all imported users with pagination
- Filter users by schema, search terms
- Sort by any column
- Edit user data inline
- Delete users with confirmation

## 📊 API Integration

The frontend integrates with the backend API using a centralized service layer:

### Endpoints Used
- **Schemas**: `GET|POST|PUT|DELETE /schemas`
- **Users**: `GET|POST|PUT|DELETE /dynamic-users`
- **CSV Import**: `POST /dynamic-users/upload-csv`
- **Import Status**: `GET /dynamic-users/import-status/{batchId}`

### Headers Required
- `x-tenant-id`: Tenant identifier (default: `demo-tenant-123`)
- `x-user-id`: User identifier (default: `demo-user-456`)

## 🎨 UI Components

### Reusable Components
- **Button**: Multiple variants (primary, secondary, outline, ghost, danger)
- **Input**: With validation, icons, and error states
- **Select**: Dropdown with search functionality
- **Modal**: Responsive dialog system
- **Table**: Sortable data table with loading states
- **Pagination**: Full-featured pagination with page size options

### Form Handling
- Dynamic form generation based on schema definitions
- Real-time validation with user-friendly error messages
- File upload with drag-and-drop support
- Form state management with React Hook Form

## 📱 Responsive Design

The application is fully responsive with:
- **Desktop**: Full sidebar navigation with rich interactions
- **Tablet**: Collapsible sidebar with touch-friendly interface
- **Mobile**: Bottom navigation with optimized layouts

## 🚀 Performance Features

- **Code Splitting**: Automatic bundle optimization
- **Lazy Loading**: Components loaded on demand
- **Memoization**: Optimized re-renders with React.memo
- **Efficient State**: Context API for global state management
- **Image Optimization**: Responsive images with lazy loading

## 🔧 Customization

### Styling
Customize the design by modifying `tailwind.config.js`:
```js
theme: {
  extend: {
    colors: {
      primary: { /* Custom color palette */ },
    },
  },
}
```

### API Configuration
Update the API base URL in `src/services/api.ts`:
```typescript
baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000'
```

### Tenant Configuration
Set default tenant and user IDs in `src/services/api.ts`:
```typescript
private tenantId: string = 'your-tenant-id';
private userId: string = 'your-user-id';
```

## 🐛 Troubleshooting

### Common Issues

1. **API Connection Errors**
   - Ensure backend server is running on port 3000
   - Check CORS settings in backend configuration

2. **Build Errors**
   - Clear node_modules and reinstall: `rm -rf node_modules && npm install`
   - Check TypeScript version compatibility

3. **Styling Issues**
   - Ensure Tailwind CSS is properly configured
   - Check for conflicting CSS rules

### Debug Mode
Enable debug logging by adding to localStorage:
```javascript
localStorage.setItem('debug', 'true');
```

## 📈 Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## 🔒 Security Features

- Input sanitization and validation
- XSS protection through React
- CSRF protection via API integration
- File type validation for uploads
- Size limits for file uploads (50MB)

## 🎯 Future Enhancements

- [ ] Dark mode support
- [ ] Advanced filtering and search
- [ ] Data export functionality
- [ ] Bulk user operations
- [ ] Real-time notifications
- [ ] User role management
- [ ] Advanced analytics dashboard

---

## 📝 Development Notes

This frontend was built following modern React best practices:
- Functional components with hooks
- TypeScript for type safety
- Component composition over inheritance
- Separation of concerns with service layer
- Responsive design first approach
- Accessibility considerations (ARIA labels, keyboard navigation)

The application demonstrates enterprise-grade UI development with clean architecture, maintainable code, and production-ready features.
```
