import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("growthpilot_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const businessId = localStorage.getItem("growthpilot_business_id");
  if (businessId) config.headers["X-Business-ID"] = businessId;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("growthpilot_token");
      localStorage.removeItem("growthpilot_business_id");
    }
    if (error.response?.status === 402) {
      const detail = error.response.data?.detail;
      const message = typeof detail === "string" ? detail : detail?.message;
      if (message) {
        error.response.data.detail = message;
        window.dispatchEvent(new CustomEvent("growthpilot:upgrade-required", { detail: message }));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
