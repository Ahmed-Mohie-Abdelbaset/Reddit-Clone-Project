import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import authController from "../controllers/authController.js";

const { loginUser } = authController;
const User = mongoose.model("User");

const PASSWORD = "secret123";
// Low cost factor keeps the test fast while still exercising bcrypt.compare.
const passwordHash = bcrypt.hashSync(PASSWORD, 4);

function makeUser(overrides = {}) {
  return {
    _id: new mongoose.Types.ObjectId(),
    username: "ahmed_dev",
    email: "ahmed@example.com",
    passwordHash,
    bio: "",
    avatarUrl: "",
    joinedCommunities: [],
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function makeRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
}

describe("loginUser", () => {
  let user;
  let findOneSpy;

  beforeEach(() => {
    vi.stubEnv("JWT_SECRET", "test-secret");
    user = makeUser();
    findOneSpy = vi.spyOn(User, "findOne").mockResolvedValue(user);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("logs in with an email address via identifier", async () => {
    const res = makeRes();
    const next = vi.fn();

    await loginUser(
      {
        body: { identifier: "  AHMED@Example.com  ", password: PASSWORD },
      },
      res,
      next
    );

    expect(findOneSpy).toHaveBeenCalledWith({ email: "ahmed@example.com" });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: user._id,
        username: "ahmed_dev",
        email: "ahmed@example.com",
        joinedCommunities: [],
        token: expect.any(String),
      })
    );
    expect(res.json.mock.calls[0][0]).not.toHaveProperty("passwordHash");
    const token = res.json.mock.calls[0][0].token;
    expect(jwt.verify(token, "test-secret")).toMatchObject({
      id: String(user._id),
    });
  });

  it("logs in with a username via identifier, case-insensitively", async () => {
    const res = makeRes();
    const next = vi.fn();

    await loginUser(
      { body: { identifier: " Ahmed_Dev ", password: PASSWORD } },
      res,
      next
    );

    expect(findOneSpy).toHaveBeenCalledWith({ username: "ahmed_dev" });
    expect(next).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ token: expect.any(String) })
    );
  });

  it("still accepts the legacy email body field", async () => {
    const res = makeRes();

    await loginUser(
      { body: { email: "ahmed@example.com", password: PASSWORD } },
      res,
      vi.fn()
    );

    expect(findOneSpy).toHaveBeenCalledWith({ email: "ahmed@example.com" });
    expect(res.json).toHaveBeenCalledTimes(1);
  });

  it("still accepts a username in the legacy username body field", async () => {
    const res = makeRes();

    await loginUser(
      { body: { username: "Ahmed_Dev", password: PASSWORD } },
      res,
      vi.fn()
    );

    expect(findOneSpy).toHaveBeenCalledWith({ username: "ahmed_dev" });
    expect(res.json).toHaveBeenCalledTimes(1);
  });

  it("rejects a wrong password with 401", async () => {
    const res = makeRes();
    const next = vi.fn();

    await loginUser(
      { body: { identifier: "ahmed_dev", password: "wrong-password" } },
      res,
      next
    );

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0].message).toMatch(
      /invalid email, username, or password/i
    );
    expect(res.json).not.toHaveBeenCalled();
  });

  it("rejects an unknown email or username with 401", async () => {
    findOneSpy.mockResolvedValue(null);
    const res = makeRes();
    const next = vi.fn();

    await loginUser(
      { body: { identifier: "missing_user", password: PASSWORD } },
      res,
      next
    );

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next.mock.calls[0][0].message).toMatch(
      /invalid email, username, or password/i
    );
    expect(res.json).not.toHaveBeenCalled();
  });

  it("returns 400 when identifier or password is missing", async () => {
    for (const body of [
      {},
      { identifier: "   ", password: PASSWORD },
      { identifier: "ahmed_dev" },
      { identifier: "ahmed_dev", password: "" },
      { identifier: ["ahmed_dev"], password: PASSWORD },
      { email: 123, password: PASSWORD },
    ]) {
      const res = makeRes();
      const next = vi.fn();

      await loginUser({ body }, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(next.mock.calls[0][0].message).toMatch(
        /email or username and password/i
      );
      expect(res.json).not.toHaveBeenCalled();
    }

    expect(findOneSpy).not.toHaveBeenCalled();
  });
});
