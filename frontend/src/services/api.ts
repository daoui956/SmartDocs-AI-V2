import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000",
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("access_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export async function uploadDocument(file: File) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post(
    "/documents/upload",
    formData
  );

  return response.data;
}

export interface ChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}

export async function sendChatMessage(
  documentIds: number[],
  message: string,
  history: ChatHistoryItem[]
) {
  const response = await api.post("/chat/messages", {
    document_ids: documentIds,
    message,
    history,
  });

  return response.data;
}

export default api;