/**
 * Community controller.
 *
 * --- Prior subteam work (community) — NOT modified in this session ---
 *   - Community description editing: only the moderator can PATCH
 *     `/api/communities/:id/description`, limited to 500 characters.
 *   - Reserved names `search`, `create`, `new`, `popular`, `all`, `api` are rejected.
 *   - Join/leave are idempotent; memberCount only changes when membership actually changes.
 *   - Moderator cannot leave their own community.
 *
 * --- New in this session (comment voting, 10k-char) ---
 *   - CommentVote model and endpoints added elsewhere.
 *   - Comment content 10,000-char limit enforced at all layers.
 *
 * This session did not modify community creation/reservation/logic.
 */
const mongoose = require("mongoose");
const Community = require("../models/Community");
const User = require("../models/User");

const normalizeName = (name) =>
  typeof name === "string" ? name.trim().toLowerCase() : "";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const RESERVED_NAMES = new Set([
  "search",
  "create",
  "new",
  "popular",
  "all",
  "api",
]);

const MAX_DESCRIPTION_LENGTH = 500;

const validateName = (name) => {
  if (!name) {
    return "Community name is required";
  }

  if (name.length < 2 || name.length > 50) {
    return "Community name must be between 2 and 50 characters";
  }

  if (!/^[a-z0-9][a-z0-9_]*$/.test(name)) {
    return "Community name must start with a letter or number and may only contain letters, numbers, and underscores";
  }

  if (RESERVED_NAMES.has(name)) {
    return "That community name is reserved";
  }

  return null;
};

// [USER'S PRIOR WORK] Create a community — community subteam decision.
// This session did not modify community creation logic.
const createCommunity = async (req, res, next) => {
  try {
    const body = req.body || {};
    const name = normalizeName(body.name);
    const description =
      typeof body.description === "string" ? body.description.trim() : "";

    const nameError = validateName(name);

    if (nameError) {
      res.status(400);
      throw new Error(nameError);
    }

    if (description.length > MAX_DESCRIPTION_LENGTH) {
      res.status(400);
      throw new Error("Description cannot exceed 500 characters");
    }

    const existing = await Community.findOne({ name });

    if (existing) {
      res.status(409);
      throw new Error("Community name is already taken");
    }

    let community;

    try {
      community = await Community.create({
        name,
        description,
        moderatorId: req.user._id,
      });
    } catch (error) {
      if (error.code === 11000) {
        res.status(409);
        throw new Error("Community name is already taken");
      }

      throw error;
    }

    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { joinedCommunities: community._id },
    });

    await community.populate("moderatorId", "username avatarUrl");

    res.status(201).json({ ...community.toObject(), isMember: true });
  } catch (error) {
    next(error);
  }
};

// [USER'S PRIOR WORK] Get a community by name — community subteam decision.
// Shows isMember based on whether the caller has joined.
const getCommunity = async (req, res, next) => {
  try {
    const name = normalizeName(req.params.name);

    if (!name) {
      res.status(400);
      throw new Error("Community name is required");
    }

    const community = await Community.findOne({ name }).populate(
      "moderatorId",
      "username avatarUrl"
    );

    if (!community) {
      res.status(404);
      throw new Error("Community not found");
    }

    const isMember = req.user
      ? req.user.joinedCommunities.some((communityId) =>
          communityId.equals(community._id)
        )
      : false;

    res.json({ ...community.toObject(), isMember });
  } catch (error) {
    next(error);
  }
};

// [USER'S PRIOR WORK] Search communities by name — community subteam decision.
// Matches against community name only (per search behavior decisions).
const searchCommunities = async (req, res, next) => {
  try {
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";

    if (!query) {
      return res.json([]);
    }

    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Math.min(Math.max(Number.isNaN(parsedLimit) ? 20 : parsedLimit, 1), 50);
    const regex = new RegExp(escapeRegex(query), "i");

    const communities = await Community.find({ name: regex })
      .select("name description memberCount createdAt")
      .sort({ memberCount: -1, name: 1 })
      .limit(limit);

    return res.json(communities);
  } catch (error) {
    return next(error);
  }
};

// [USER'S PRIOR WORK] Join a community — community subteam decision.
// Idempotent: joining twice does not change memberCount.
const joinCommunity = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      res.status(400);
      throw new Error("Invalid community id");
    }

    const community = await Community.findById(id);

    if (!community) {
      res.status(404);
      throw new Error("Community not found");
    }

    const result = await User.updateOne(
      { _id: req.user._id, joinedCommunities: { $ne: community._id } },
      { $addToSet: { joinedCommunities: community._id } }
    );

    if (result.modifiedCount > 0) {
      await Community.findByIdAndUpdate(community._id, {
        $inc: { memberCount: 1 },
      });
    }

    const updatedCommunity = await Community.findById(community._id).populate(
      "moderatorId",
      "username avatarUrl"
    );

    res.json({ ...updatedCommunity.toObject(), isMember: true });
  } catch (error) {
    next(error);
  }
};

// [USER'S PRIOR WORK] Leave a community — community subteam decision.
// Idempotent; moderator cannot leave their own community.
const leaveCommunity = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      res.status(400);
      throw new Error("Invalid community id");
    }

    const community = await Community.findById(id);

    if (!community) {
      res.status(404);
      throw new Error("Community not found");
    }

    if (community.moderatorId.equals(req.user._id)) {
      res.status(400);
      throw new Error("Moderators cannot leave their own community");
    }

    const result = await User.updateOne(
      { _id: req.user._id, joinedCommunities: community._id },
      { $pull: { joinedCommunities: community._id } }
    );

    if (result.modifiedCount > 0) {
      await Community.findOneAndUpdate(
        { _id: community._id, memberCount: { $gt: 0 } },
        { $inc: { memberCount: -1 } }
      );
    }

    const updatedCommunity = await Community.findById(community._id).populate(
      "moderatorId",
      "username avatarUrl"
    );

    res.json({ ...updatedCommunity.toObject(), isMember: false });
  } catch (error) {
    next(error);
  }
};

// [USER'S PRIOR WORK] Update a community's description — community subteam decision.
// Only the community moderator can edit; description trimmed, limited to 500 chars.
const updateCommunityDescription = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      res.status(400);
      throw new Error("Invalid community id");
    }

    const body = req.body || {};

    if (typeof body.description !== "string") {
      res.status(400);
      throw new Error("Description must be a string");
    }

    const description = body.description.trim();

    // Only the community moderator can edit the description (prior subteam decision).
    // Limited to 500 characters; empty/whitespace-only string clears it.
    if (description.length > MAX_DESCRIPTION_LENGTH) {
      res.status(400);
      throw new Error("Description cannot exceed 500 characters");
    }

    const community = await Community.findById(id);

    if (!community) {
      res.status(404);
      throw new Error("Community not found");
    }

    const moderatorId = community.moderatorId?._id || community.moderatorId;

    if (!moderatorId || String(moderatorId) !== String(req.user._id)) {
      res.status(403);
      throw new Error("Only the community moderator can edit the description");
    }

    community.description = description;
    await community.save();
    await community.populate("moderatorId", "username avatarUrl");

    const joined = Array.isArray(req.user.joinedCommunities)
      ? req.user.joinedCommunities
      : [];
    const isMember = joined.some((entry) => {
      const joinedId = entry && typeof entry === "object" && entry._id
        ? entry._id
        : entry;
      return String(joinedId) === String(community._id);
    });

    res.json({ ...community.toObject(), isMember });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createCommunity,
  getCommunity,
  searchCommunities,
  joinCommunity,
  leaveCommunity,
  updateCommunityDescription,
};
