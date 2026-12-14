import axiosClient from "./axiosClient";

export const getPost = async (postId) => {
  const { data } = await axiosClient.get(`/posts/${postId}`);
  return data;
};