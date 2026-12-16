export const getFriendlyErrorMessage = (
  err,
  fallback = "Something went wrong. Please try again."
) => {
  const raw =
    err?.userMessage ||
    err?.response?.data?.message ||
    err?.message ||
    "";

  if (!raw) return fallback;

  if (
    err?.code === "ERR_NETWORK" ||
    /Network Error|Failed to fetch|ERR_INTERNET_DISCONNECTED/i.test(raw)
  ) {
    return "Cannot connect to the server. Check your internet connection or make sure the backend is running.";
  }

  if (
    /getaddrinfo ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|socket hang up|MongoNetworkError|MongooseServerSelectionError|Server selection timed out|mongodb\.net/i.test(
      raw
    )
  ) {
    return "Connection lost. Check your internet connection and try again.";
  }

  return raw;
};