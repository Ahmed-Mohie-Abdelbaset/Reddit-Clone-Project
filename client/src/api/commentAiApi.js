import axiosClient from "./axiosClient";

export const getComments = async (postId) => {
  const { data } = await axiosClient.get(`/posts/${postId}/comments`);
  return data;
};

export const addComment = async (postId, { content, parentCommentId = null }) => {
  const { data } = await axiosClient.post(`/posts/${postId}/comments`, {
    content,
    parentCommentId,
  });
  return data;
};

export const editComment = async (commentId, content) => {
  const { data } = await axiosClient.put(`/comments/${commentId}`, { content });
  return data;
};

export const deleteComment = async (commentId) => {
  const { data } = await axiosClient.delete(`/comments/${commentId}`);
  return data;
};