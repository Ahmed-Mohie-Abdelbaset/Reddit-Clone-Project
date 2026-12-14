import axiosClient from "./axiosClient";

// value is 1 (upvote), -1 (downvote) or 0 (remove vote)
export const votePost = async (postId, value) => {
  const { data } = await axiosClient.post(`/posts/${postId}/vote`, { value });
  return data;
};

export const getMyVote = async (postId) => {
  const { data } = await axiosClient.get(`/posts/${postId}/my-vote`);
  return data;
}; 