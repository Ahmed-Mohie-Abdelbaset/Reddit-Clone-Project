import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import communityController from "../controllers/communityController.js";

// communityController already registers the "Community" model; reuse that
// instance instead of importing the model file again.
const Community = mongoose.model("Community");
const { updateCommunityDescription } = communityController;

function makeCommunityDoc() {
  const doc = {
    _id: new mongoose.Types.ObjectId(),
    name: "webdev",
    description: "Old description",
    memberCount: 7,
    moderatorId: new mongoose.Types.ObjectId(),
    save: vi.fn().mockResolvedValue(undefined),
    populate: vi.fn().mockResolvedValue(undefined),
    toObject: vi.fn(() => ({
      _id: doc._id,
      name: doc.name,
      description: doc.description,
      memberCount: doc.memberCount,
      moderatorId: { _id: doc.moderatorId, username: "ahmed_dev" },
    })),
  };
  return doc;
}

function makeRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
}

function makeReq(doc, overrides = {}) {
  return {
    params: { id: String(doc._id) },
    body: { description: "New description" },
    user: {
      _id: doc.moderatorId,
      joinedCommunities: [doc._id],
    },
    ...overrides,
  };
}

describe("updateCommunityDescription", () => {
  let doc;
  let findByIdSpy;

  beforeEach(() => {
    doc = makeCommunityDoc();
    findByIdSpy = vi.spyOn(Community, "findById").mockResolvedValue(doc);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("trims and saves a new description for the community moderator", async () => {
    const res = makeRes();
    const next = vi.fn();
    const req = makeReq(doc, { body: { description: "  New description  " } });

    await updateCommunityDescription(req, res, next);

    expect(findByIdSpy).toHaveBeenCalledWith(String(doc._id));
    expect(doc.description).toBe("New description");
    expect(doc.save).toHaveBeenCalledTimes(1);
    expect(doc.populate).toHaveBeenCalledWith(
      "moderatorId",
      "username avatarUrl"
    );
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "webdev",
        description: "New description",
        isMember: true,
      })
    );
    expect(res.status).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it("allows the moderator to clear the description", async () => {
    const res = makeRes();
    const next = vi.fn();
    const req = makeReq(doc, { body: { description: "   " } });

    await updateCommunityDescription(req, res, next);

    expect(doc.description).toBe("");
    expect(doc.save).toHaveBeenCalledTimes(1);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ description: "" })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a logged-in user who is not the moderator with 403", async () => {
    const res = makeRes();
    const next = vi.fn();
    const req = makeReq(doc, {
      user: {
        _id: new mongoose.Types.ObjectId(),
        joinedCommunities: [doc._id],
      },
    });

    await updateCommunityDescription(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0].message).toMatch(
      /only the community moderator can edit the description/i
    );
    expect(doc.description).toBe("Old description");
    expect(doc.save).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });

  it("returns 404 when the community does not exist", async () => {
    findByIdSpy.mockResolvedValueOnce(null);
    const res = makeRes();
    const next = vi.fn();

    await updateCommunityDescription(makeReq(doc), res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(next.mock.calls[0][0].message).toMatch(/community not found/i);
    expect(res.json).not.toHaveBeenCalled();
  });

  it("returns 400 for an invalid community id", async () => {
    const res = makeRes();
    const next = vi.fn();

    await updateCommunityDescription(
      makeReq(doc, { params: { id: "not-an-object-id" } }),
      res,
      next
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next.mock.calls[0][0].message).toMatch(/invalid community id/i);
    expect(findByIdSpy).not.toHaveBeenCalled();
  });

  it("returns 400 when the description is missing or not a string", async () => {
    for (const body of [{}, { description: 123 }, { description: null }]) {
      const res = makeRes();
      const next = vi.fn();

      await updateCommunityDescription(makeReq(doc, { body }), res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(next.mock.calls[0][0].message).toMatch(
        /description must be a string/i
      );
    }

    expect(findByIdSpy).not.toHaveBeenCalled();
    expect(doc.save).not.toHaveBeenCalled();
  });

  it("returns 400 when the trimmed description exceeds 500 characters", async () => {
    const res = makeRes();
    const next = vi.fn();
    const req = makeReq(doc, {
      body: { description: `  ${"a".repeat(501)}  ` },
    });

    await updateCommunityDescription(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next.mock.calls[0][0].message).toMatch(
      /description cannot exceed 500 characters/i
    );
    expect(findByIdSpy).not.toHaveBeenCalled();
    expect(doc.save).not.toHaveBeenCalled();
  });
});
