const errorHandler = (err, req, res, next) => {
  const rawMessage = err.message || "";
  const isDbConnectionError =
    err.name === "MongooseServerSelectionError" ||
    err.code === "ENOTFOUND" ||
    err.code === "ECONNREFUSED" ||
    err.code === "ETIMEDOUT" ||
    /getaddrinfo ENOTFOUND|ECONNREFUSED|ETIMEDOUT|Server selection timed out|topology was destroyed/i.test(
      rawMessage
    );

  if (isDbConnectionError) {
    return res.status(503).json({
      message:
        "Unable to reach the database. Please check your internet connection and try again.",
    });
  }

  const statusCode =
    res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;

  res.status(statusCode).json({
    message: rawMessage || "Internal Server Error",
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};

module.exports = errorHandler;