# 🔧 Camera Integration Debug Guide

## Issue: Unable to add camera

The logs show OPTIONS requests (CORS preflight) and GET requests working, but camera creation might be failing due to API response format mismatch.

## ✅ Fixes Applied

### 1. **Updated API Response Format**
Fixed the frontend API service to handle backend response format:
- Backend returns: `{ data: ..., message: ... }`  
- Frontend now wraps in: `{ success: true, data: ..., message: ... }`

### 2. **Added Error Handling** 
- Wrapped all camera API methods in try-catch
- Consistent error response format
- Proper error messages for user feedback

### 3. **Updated Core Methods**
```typescript
// Before
async createCamera(data: any) {
  const response = await this.api.post('/cameras', data);
  return response.data; // Backend format
}

// After  
async createCamera(data: any) {
  try {
    const response = await this.api.post('/cameras', data);
    return { success: true, data: response.data.data, message: response.data.message };
  } catch (error: any) {
    return { success: false, data: null, message: error.message || 'Failed to create camera' };
  }
}
```

## 🧪 **Testing Steps**

### 1. **Check Backend is Running**
```bash
cd backend-node-api
npm run dev
# Should show: Server running on port 3000
```

### 2. **Test Camera API Directly**
```bash
# Test create camera
curl -X POST http://localhost:3000/cameras \
  -H "Content-Type: application/json" \
  -H "x-tenant-id: demo-tenant-123" \
  -d '{
    "name": "Test Camera",
    "type": "webcam", 
    "connectionString": "0",
    "location": "Test Location"
  }'
```

### 3. **Check Frontend Console**
Open browser dev tools → Network tab → Console tab
- Look for actual error messages
- Check if POST request is being sent
- Verify request payload

### 4. **Backend Logs**
Watch for:
```
POST /cameras - Should show incoming request
Validation errors (if DTO validation fails)
Database errors (if MongoDB issues)
```

## 🔍 **Likely Issues & Solutions**

### **Issue 1: Validation Error**
**Symptom**: 400 Bad Request
**Solution**: Check required fields match DTO:
- `name` (required)
- `type` (required, must be 'webcam' | 'rtsp' | 'ip_camera')  
- `connectionString` (required)

### **Issue 2: CORS Issues**
**Symptom**: OPTIONS requests failing
**Solution**: Verify CORS middleware in backend allows:
- Origin: http://localhost:5173
- Methods: GET, POST, PUT, DELETE, PATCH
- Headers: Content-Type, x-tenant-id, x-user-id

### **Issue 3: Database Connection**
**Symptom**: 500 Internal Server Error
**Solution**: Verify MongoDB is running and camera model exists

## 📝 **Debug Commands**

```bash
# Check if MongoDB is running
mongo --eval "db.runCommand('ping')"

# Check backend logs for detailed errors  
cd backend-node-api && npm run dev

# Test frontend API directly
# In browser console:
await window.apiService?.createCamera({
  name: 'Test', 
  type: 'webcam', 
  connectionString: '0'
});
```

## ✅ **Next Steps**

1. **Try creating a camera again** in the frontend
2. **Check browser console** for any errors
3. **Check backend logs** for incoming request details
4. **If still failing**, run the curl test above to isolate frontend vs backend issues

The API service has been updated to properly handle the backend response format. Camera creation should now work correctly!