import axiosClient from "./axiosClient";

// Community endpoints (/api/communities)

export const createCommunity = async ({ name, description }) => {
  const { data } = await axiosClient.post("/communities", { name, description });
  return data;
};

export const getCommunityByName = async (name) => {
  const { data } = await axiosClient.get(
    `/communities/${encodeURIComponent(name)}`
  );
  return data;
};

export const searchCommunities = async (query, limit = 20) => {
  const trimmed = typeof query === "string" ? query.trim() : "";
  if (!trimmed) return [];
  const { data } = await axiosClient.get("/communities/search", {
    params: { q: trimmed, limit },
  });
  return data;
};

export const joinCommunity = async (id) => {
  const { data } = await axiosClient.post(`/communities/${id}/join`);
  return data;
};

export const leaveCommunity = async (id) => {
  const { data } = await axiosClient.post(`/communities/${id}/leave`);
  return data;
};

export const updateCommunityDescription = async (id, description) => {
  const { data } = await axiosClient.patch(
    `/communities/${id}/description`,
    { description }
  );
  return data;
};
