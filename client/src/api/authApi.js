import axiosClient from "./axiosClient";

// Auth endpoints (/api/auth)
export const registerUser = async ({ username, email, password }) => {
  const { data } = await axiosClient.post("/auth/register", {
    username,
    email,
    password,
  });
  return data;
};

export const loginUser = async ({ identifier, email, username, password }) => {
  const { data } = await axiosClient.post("/auth/login", {
    identifier: identifier ?? email ?? username,
    password,
  });
  return data;
};

export const getCurrentUser = async () => {
  const { data } = await axiosClient.get("/auth/me");
  return data;
};

// User endpoints (/api/users)
export const getUserProfile = async (username) => {
  const { data } = await axiosClient.get(
    `/users/${encodeURIComponent(username)}`
  );
  return data;
};

export const updateUserProfile = async ({ bio, avatarUrl }) => {
  const { data } = await axiosClient.put("/users/profile", {
    bio,
    avatarUrl,
  });
  return data;
};

export const searchUsers = async (query, limit = 20) => {
  const trimmed = typeof query === "string" ? query.trim() : "";
  if (!trimmed) return [];
  const { data } = await axiosClient.get("/users/search", {
    params: { q: trimmed, limit },
  });
  return data;
};
