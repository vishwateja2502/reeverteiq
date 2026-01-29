// API Configuration
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000';

export const API_ENDPOINTS = {
  CALLS: `${API_BASE_URL}/calls`,
};

// API Error Types
export interface APIError {
  message: string;
  status: number;
}

// API Response Types
export interface APIResponse<T> {
  data: T;
  error?: APIError;
}

// API Service
export const apiService = {
  fetchCalls: async () => {
    try {
      const response = await fetch('https://reevertiqdashboardbackend-production.up.railway.app/calls');
      // const response = await fetch('http://localhost:5000/calls');
      const data = await response.json();
      console.log("Raw API response:", data); // Debug log
      return data;
    } catch (error) {
      console.error("API Error:", error); // Debug log
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch data',
        data: [] // Always return empty array on error
      };
    }
  }
};

// Call Data Interface
export interface CallData {
  agent_id: string;
  agent_name: string;
  call_id: string;
  call_status: string;
  call_successful: boolean;
  call_summary: string;
  call_type: string;
  cost: number;
  date: string;
  direction: string;
  disconnection_reason: string;
  from_number: string;
  latency_max: number;
  latency_min: number;
  latency_p99: number;
  recording_url: string;
  to_number: string;
  total_duration_minutes: number;
  transcript: string;
  user_sentiment: string;
  tool_calling_time: string;
}