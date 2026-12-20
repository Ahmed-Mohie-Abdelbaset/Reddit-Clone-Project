import axiosClient from "./axiosClient";

export const getConversations = async () => {
  const response = await axiosClient.get("/chat/conversations");
  return response.data;
};

export const getMessages = async (username, page = 1, limit = 100) => {
  const response = await axiosClient.get(`/chat/${encodeURIComponent(username)}/messages`, {
    params: { page, limit },
  });
  return response.data;
};

export const sendMessage = async (username, content) => {
  const response = await axiosClient.post(`/chat/${encodeURIComponent(username)}`, {
    content,
  });
  return response.data;
};

export const markMessagesAsRead = async (username) => {
  const response = await axiosClient.put(`/chat/${encodeURIComponent(username)}/read`);
  return response.data;
};