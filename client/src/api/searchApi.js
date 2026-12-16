import axiosClient from "./axiosClient";

// Search endpoints (/api/search). Each returns { items, page, limit, hasMore }.

const fetchSearch = async (path, { q, page = 1, limit = 10, t } = {}) => {
  const params = { q, page, limit };
  if (t) params.t = t;
  const { data } = await axiosClient.get(`/search/${path}`, { params });
  return data;
};

export const searchPosts = (params) => fetchSearch("posts", params);

export const searchCommunities = (params) => fetchSearch("communities", params);

export const searchComments = (params) => fetchSearch("comments", params);

export const searchProfiles = (params) => fetchSearch("users", params);
