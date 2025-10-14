import axios from "axios";
import type { AxiosInstance, AxiosResponse } from "axios";
import type {
  ApiResponse,
  Schema,
  CreateSchemaRequest,
  UpdateSchemaRequest,
  SchemaQueryParams,
  DynamicUser,
  CreateDynamicUserRequest,
  UpdateDynamicUserRequest,
  DynamicUserQueryParams,
  CsvImportResponse,
  ImportBatch,
} from "../types";

class ApiService {
  private api: AxiosInstance;
  private tenantId: string = "demo-tenant-123";
  private userId: string = "demo-user-456";
  constructor() {
    this.api = axios.create({
      baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000",
      timeout: 30000,
      headers: {
        "Content-Type": "application/json",
      },
    });

    // Request interceptor to add headers
    this.api.interceptors.request.use(
      (config) => {
        config.headers["x-tenant-id"] = this.tenantId;
        config.headers["x-user-id"] = this.userId;
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for error handling
    this.api.interceptors.response.use(
      (response) => response,
      (error) => {
        console.error("API Error:", error.response?.data || error.message);
        // Transform error to match expected format
        const errorResponse = {
          success: false,
          data: null,
          message: error.response?.data?.message || error.message || 'API Error'
        };
        return Promise.reject(errorResponse);
      }
    );
  }

  // Tenant Management
  setTenantId(tenantId: string) {
    this.tenantId = tenantId;
  }

  setUserId(userId: string) {
    this.userId = userId;
  }

  // Schema Management APIs
  async getSchemas(params?: SchemaQueryParams): Promise<ApiResponse<Schema[]>> {
    const response: AxiosResponse<ApiResponse<Schema[]>> = await this.api.get(
      "/schemas",
      {
        params: { ...params, tenantId: this.tenantId },
      }
    );
    return response.data;
  }

  async getSchemaById(schemaId: string): Promise<ApiResponse<Schema>> {
    const response: AxiosResponse<ApiResponse<Schema>> = await this.api.get(
      `/schemas/${schemaId}`
    );
    return response.data;
  }

  async createSchema(data: CreateSchemaRequest): Promise<ApiResponse<Schema>> {
    const response: AxiosResponse<ApiResponse<Schema>> = await this.api.post(
      "/schemas",
      {
        ...data,
        tenantId: this.tenantId,
        createdBy: this.userId,
      }
    );
    return response.data;
  }

  async updateSchema(
    schemaId: string,
    data: UpdateSchemaRequest
  ): Promise<ApiResponse<Schema>> {
    const response: AxiosResponse<ApiResponse<Schema>> = await this.api.put(
      `/schemas/${schemaId}`,
      data
    );
    return response.data;
  }

  async deleteSchema(schemaId: string): Promise<ApiResponse<void>> {
    const response: AxiosResponse<ApiResponse<void>> = await this.api.delete(
      `/schemas/${schemaId}`
    );
    return response.data;
  }

  async getActiveSchemaByName(
    schemaName: string
  ): Promise<ApiResponse<Schema>> {
    const response: AxiosResponse<ApiResponse<Schema>> = await this.api.get(
      `/schemas/name/${schemaName}`
    );
    return response.data;
  }

  // Dynamic User Management APIs
  async getDynamicUsers(
    params?: DynamicUserQueryParams
  ): Promise<ApiResponse<DynamicUser[]>> {
    const response: AxiosResponse<ApiResponse<DynamicUser[]>> =
      await this.api.get("/dynamic-users", {
        params: { ...params, tenantId: this.tenantId },
      });
    return response.data;
  }

  async getDynamicUserById(userId: string): Promise<ApiResponse<DynamicUser>> {
    const response: AxiosResponse<ApiResponse<DynamicUser>> =
      await this.api.get(`/dynamic-users/${userId}`);
    return response.data;
  }

  async createDynamicUser(
    data: CreateDynamicUserRequest
  ): Promise<ApiResponse<DynamicUser>> {
    const response: AxiosResponse<ApiResponse<DynamicUser>> =
      await this.api.post("/dynamic-users", {
        ...data,
        tenantId: this.tenantId,
      });
    return response.data;
  }

  async updateDynamicUser(
    userId: string,
    data: UpdateDynamicUserRequest
  ): Promise<ApiResponse<DynamicUser>> {
    const response: AxiosResponse<ApiResponse<DynamicUser>> =
      await this.api.put(`/dynamic-users/${userId}`, data);
    return response.data;
  }

  async deleteDynamicUser(userId: string): Promise<ApiResponse<void>> {
    const response: AxiosResponse<ApiResponse<void>> = await this.api.delete(
      `/dynamic-users/${userId}`
    );
    return response.data;
  }

  // CSV Import APIs
  async uploadCsv(
    file: File,
    schemaId: string
  ): Promise<ApiResponse<CsvImportResponse>> {
    const formData = new FormData();
    formData.append("csvFile", file);
    formData.append("schemaId", schemaId);

    const response: AxiosResponse<ApiResponse<CsvImportResponse>> =
      await this.api.post("/dynamic-users/upload-csv", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
    return response.data;
  }

  async getImportStatus(batchId: string): Promise<ApiResponse<ImportBatch>> {
    const response: AxiosResponse<ApiResponse<ImportBatch>> =
      await this.api.get(`/dynamic-users/import-status/${batchId}`);
    return response.data;
  }

  async cancelImport(batchId: string): Promise<ApiResponse<void>> {
    const response: AxiosResponse<ApiResponse<void>> = await this.api.post(
      `/dynamic-users/cancel-import/${batchId}`
    );
    return response.data;
  }

  async getImportHistory(
    page: number = 1,
    limit: number = 10
  ): Promise<ApiResponse<ImportBatch[]>> {
    const response: AxiosResponse<ApiResponse<ImportBatch[]>> =
      await this.api.get("/dynamic-users/import-history", {
        params: { page, limit, tenantId: this.tenantId },
      });
    return response.data;
  }

  async getUsersByImportBatch(
    batchId: string
  ): Promise<ApiResponse<DynamicUser[]>> {
    const response: AxiosResponse<ApiResponse<DynamicUser[]>> =
      await this.api.get(`/dynamic-users/batch/${batchId}`);
    return response.data;
  }

  // Camera Management APIs
  async getCameras(params?: { page?: number; limit?: number; type?: string; isActive?: boolean }): Promise<any> {
    try {
      const response = await this.api.get('/cameras', { params });
      // Backend returns { data: { cameras, total, page, limit }, message }
      // We need to extract the cameras array
      const cameraData = response.data.data;
      const cameras = cameraData?.cameras || [];
      return { success: true, data: cameras, message: response.data.message, pagination: { total: cameraData?.total, page: cameraData?.page, limit: cameraData?.limit } };
    } catch (error: any) {
      return { success: false, data: [], message: error.message || 'Failed to fetch cameras' };
    }
  }

  async getCameraById(cameraId: string): Promise<any> {
    const response = await this.api.get(`/cameras/${cameraId}`);
    return { success: true, data: response.data.data, message: response.data.message };
  }

  async createCamera(data: any): Promise<any> {
    try {
      const response = await this.api.post('/cameras', data);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error: any) {
      return { success: false, data: null, message: error.message || 'Failed to create camera' };
    }
  }

  async updateCamera(cameraId: string, data: any): Promise<any> {
    try {
      const response = await this.api.put(`/cameras/${cameraId}`, data);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error: any) {
      return { success: false, data: null, message: error.message || 'Failed to update camera' };
    }
  }

  async deleteCamera(cameraId: string): Promise<any> {
    try {
      const response = await this.api.delete(`/cameras/${cameraId}`);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error: any) {
      return { success: false, data: null, message: error.message || 'Failed to delete camera' };
    }
  }

  async testCameraConnection(data: { connectionString: string; type: string }): Promise<any> {
    try {
      const response = await this.api.post('/cameras/test-connection', data);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error: any) {
      return { success: false, data: null, message: error.message || 'Connection test failed' };
    }
  }

  async getActiveCameras(): Promise<any> {
    try {
      const response = await this.api.get('/cameras/active');
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error: any) {
      return { success: false, data: null, message: error.message || 'Failed to fetch active cameras' };
    }
  }

  async captureFrameFromCamera(cameraId: string): Promise<any> {
    try {
      const response = await this.api.get(`/cameras/${cameraId}/capture`);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error: any) {
      return { success: false, data: null, message: error.message || 'Failed to capture frame from camera' };
    }
  }

  async startCameraStream(cameraId: string): Promise<any> {
    try {
      const response = await this.api.get(`/cameras/${cameraId}/stream`);
      return { success: true, data: response.data.data, message: response.data.message };
    } catch (error: any) {
      return { success: false, data: null, message: error.message || 'Failed to start camera stream' };
    }
  }

  // Event Management APIs
  async getEvents(params?: any): Promise<any> {
    try {
      const response = await this.api.get('/events', { params });
      // Handle both paginated and direct array responses
      const responseData = response.data.data;
      let events = [];
      
      if (Array.isArray(responseData)) {
        events = responseData;
      } else if (responseData && Array.isArray(responseData.events)) {
        events = responseData.events;
      } else if (responseData && responseData.data && Array.isArray(responseData.data)) {
        events = responseData.data;
      }
      
      return { success: true, data: events, message: response.data.message };
    } catch (error: any) {
      return { success: false, data: [], message: error.message || 'Failed to fetch events' };
    }
  }

  async getEventById(eventId: string): Promise<any> {
    const response = await this.api.get(`/events/${eventId}`);
    return { success: true, data: response.data.data, message: response.data.message };
  }

  async createEvent(data: any): Promise<any> {
    const response = await this.api.post('/events', {
      ...data,
      createdBy: this.userId
    });
    return { success: true, data: response.data.data, message: response.data.message };
  }

  async updateEvent(eventId: string, data: any): Promise<any> {
    const response = await this.api.put(`/events/${eventId}`, data);
    return { success: true, data: response.data.data, message: response.data.message };
  }

  async deleteEvent(eventId: string): Promise<any> {
    const response = await this.api.delete(`/events/${eventId}`);
    return { success: true, data: response.data.data, message: response.data.message };
  }

  async startEvent(eventId: string): Promise<any> {
    const response = await this.api.patch(`/events/${eventId}/start`);
    return { success: true, data: response.data.data, message: response.data.message };
  }

  async completeEvent(eventId: string): Promise<any> {
    const response = await this.api.patch(`/events/${eventId}/complete`);
    return { success: true, data: response.data.data, message: response.data.message };
  }

  async getActiveEvents(): Promise<any> {
    try {
      const response = await this.api.get('/events/active');
      // Ensure data is an array
      const responseData = response.data.data;
      const events = Array.isArray(responseData) ? responseData : [];
      return { success: true, data: events, message: response.data.message };
    } catch (error: any) {
      return { success: false, data: [], message: error.message || 'Failed to fetch active events' };
    }
  }

  // Attendance Management APIs
  async getAttendances(params?: any): Promise<any> {
    const response = await this.api.get('/attendance', { params });
    return { success: true, data: response.data.data, message: response.data.message };
  }

  async getEventAttendances(eventId: string): Promise<any> {
    const response = await this.api.get(`/attendance/event/${eventId}`);
    return { success: true, data: response.data.data, message: response.data.message };
  }

  async getEventAttendanceStats(eventId: string): Promise<any> {
    const response = await this.api.get(`/attendance/event/${eventId}/stats`);
    return { success: true, data: response.data.data, message: response.data.message };
  }

  async markAttendanceFromDetection(data: any): Promise<any> {
    const response = await this.api.post('/attendance/mark', data);
    return { success: true, data: response.data.data, message: response.data.message };
  }

  async processLiveFeedForAttendance(eventId: string, cameraId: string, imageBase64: string): Promise<any> {
    const response = await this.api.post(`/attendance/live-feed/${eventId}/${cameraId}`, {
      imageBase64
    });
    return { success: true, data: response.data.data, message: response.data.message };
  }

  // Face Sync APIs
  async syncAllUsers(tenantId?: string): Promise<any> {
    const response = await this.api.post('/face-sync/sync-all', { 
      tenantId: tenantId || this.tenantId 
    });
    return { success: true, data: response.data.data, message: response.data.message };
  }

  async syncUser(userId: string): Promise<any> {
    const response = await this.api.post(`/face-sync/sync/${userId}`);
    return { success: true, data: response.data.data, message: response.data.message };
  }

  async checkFaceServiceHealth(): Promise<any> {
    const response = await this.api.get('/face-sync/health');
    return { success: true, data: response.data.data, message: response.data.message };
  }

  async getFaceSyncStats(): Promise<any> {
    const response = await this.api.get('/face-sync/stats');
    return { success: true, data: response.data.data, message: response.data.message };
  }

  // Face Detection Service APIs (direct calls)
  async recognizeFace(imageBase64: string): Promise<any> {
    const faceServiceUrl = import.meta.env.VITE_FACE_SERVICE_URL || 'http://localhost:8000';
    const response = await axios.post(`${faceServiceUrl}/api/v1/faces/recognize/base64`, {
      image_base64: imageBase64
    });
    return response.data;
  }

  async registerFace(userId: string, name: string, imageFile: File, metadata?: any): Promise<any> {
    const formData = new FormData();
    formData.append('user_id', userId);
    formData.append('name', name);
    formData.append('file', imageFile);
    if (metadata) {
      formData.append('metadata', JSON.stringify(metadata));
    }

    const faceServiceUrl = import.meta.env.VITE_FACE_SERVICE_URL || 'http://localhost:8000';
    const response = await axios.post(`${faceServiceUrl}/api/v1/faces/register`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }
}

export const apiService = new ApiService();
export default apiService;
