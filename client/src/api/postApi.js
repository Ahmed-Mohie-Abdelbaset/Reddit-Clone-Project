import axiosClient from "./axiosClient";

export const getGlobalFeed = async ({ sort = "new", page = 1, limit = 10 } = {}) => {
  const response = await axiosClient.get("/posts", {
    params: { sort, page, limit },
  });
  return response.data;
};

export const getCommunityFeed = async (
  communityName,
  { sort = "new", page = 1, limit = 10 } = {}
) => {
  const response = await axiosClient.get(
    `/communities/${encodeURIComponent(communityName)}/posts`,
    {
      params: { sort, page, limit },
    }
  );
  return response.data;
};

export const getPostById = async (postId) => {
  const response = await axiosClient.get(`/posts/${postId}`);
  return response.data;
};

export const getPost = getPostById;

export const createPost = async ({ title, content, communityId }) => {
  const response = await axiosClient.post("/posts", {
    title,
    content,
    communityId,
  });
  return response.data;
};

export const updatePost = async (postId, { title, content }) => {
  const response = await axiosClient.put(`/posts/${postId}`, {
    title,
    content,
  });
  return response.data;
};

export const deletePost = async (postId) => {
  const response = await axiosClient.delete(`/posts/${postId}`);
  return response.data;
};

// Fares has modified this code
export const summarizePost = async (postId) => {
  const response = await axiosClient.post(`/posts/${postId}/summarize`);
  return response.data;
};