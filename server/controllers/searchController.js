/**
 * Prior subteam work — Search behavior (settled decisions, NOT modified in this session):
 *   - Posts match title only
 *   - Communities match name only
 *   - Comments match content
 *   - Users match username
 *
 * These rules are preserved as-is. This session added comment-voting and
 * 10k-char limit features without changing search matching.
 */
const MAX_LIMIT = 10;
const MAX_PAGE = 1000; // keeps skip() inside what MongoDB accepts
const DEFAULT_LIMIT = 10;
const POST_QUERY_MAX = 300;
const COMMENT_QUERY_MAX = 300;
const NAME_QUERY_MAX = 50;

/**
 * Search term max lengths — prior subteam decisions.
 *   - Posts: 300 chars (title-matching)
 *   - Communities: 50 chars (name-matching)
 *   - Comments: 300 chars (content-matching)
 *   - Users/Profiles: 50 chars (username-matching)
 */
const TIME_RANGES = {
  hour: 60 * 60 * 1000,
  day: 24 * 60 * 60 * 1000,
  week: 7 * 24 * 60 * 60 * 1000,
  month: 30 * 24 * 60 * 60 * 1000,
  year: 365 * 24 * 60 * 60 * 1000,
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parsePagination = (query = {}) => {
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);

  const page = Number.isFinite(rawPage)
    ? Math.min(Math.max(rawPage, 1), MAX_PAGE)
    : 1;
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(rawLimit, 1), MAX_LIMIT)
    : DEFAULT_LIMIT;

  return { page, limit, skip: (page - 1) * limit };
};

const getSearchTerm = (rawQuery, maxLength, label) => {
  if (typeof rawQuery !== "string") return "";

  const term = rawQuery.trim();
  if (!term) return "";

  if (term.length > maxLength) {
    const error = new Error(
      `Search query for ${label} must be ${maxLength} characters or fewer`
    );
    error.statusCode = 400;
    throw error;
  }

  return term;
};

const getTimeSince = (rawTime) => {
  const windowMs = TIME_RANGES[rawTime];
  if (!windowMs) return null;
  return new Date(Date.now() - windowMs);
};

const buildRegex = (term) => new RegExp(escapeRegex(term), "i");

const emptyResult = (page, limit) => ({
  items: [],
  page,
  limit,
  hasMore: false,
});

const finishQuery = (res, next, run) => {
  return Promise.resolve()
    .then(run)
    .catch((error) => {
      if (error.statusCode) {
        res.status(error.statusCode);
      }
      next(error);
    });
};

/**
 * Build the search handlers with injected models.
 *
 * Search behavior (prior decisions, not changed in this session):
 *   - Posts match title only
 *   - Communities match name only
 *   - Comments match content
 *   - Users match username
 *
 * The prior subteam (search) settled these matching rules; they are preserved
 * here without modification. Only the comment-voting and 10k-char features
 * were added in this session.
 *
 * Real server passes Mongoose models; tests pass small fakes, so no database is needed.
 */
const buildController = ({ Post, Comment, User, Community }) => {
  // GET /api/search/posts?q=&page=&limit=&t=
  // [USER'S PRIOR WORK] Search posts by title only — search behavior decision
  // from the subteam specializing in search. Not modified in this session.
  const searchPosts = (req, res, next) =>
    finishQuery(res, next, async () => {
      const { page, limit, skip } = parsePagination(req.query);
      const term = getSearchTerm(req.query.q, POST_QUERY_MAX, "posts");

      if (!term) {
        return res.json(emptyResult(page, limit));
      }

      const pattern = buildRegex(term);
      const filter = { title: pattern, isRemoved: false };
      const since = getTimeSince(req.query.t);
      if (since) {
        filter.createdAt = { $gte: since };
      }

      const posts = await Post.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit + 1)
        .populate("authorId", "username")
        .populate("communityId", "name");

      const hasMore = posts.length > limit;
      const pagePosts = hasMore ? posts.slice(0, limit) : posts;

      const postIds = pagePosts.map((post) => post._id);
      const counts = postIds.length
        ? await Comment.aggregate([
            { $match: { postId: { $in: postIds }, isRemoved: false } },
            { $group: { _id: "$postId", count: { $sum: 1 } } },
          ])
        : [];
      const countByPost = new Map(
        counts.map((row) => [String(row._id), row.count])
      );

      const items = pagePosts.map((post) => ({
        _id: post._id,
        title: post.title,
        score: post.score ?? 0,
        createdAt: post.createdAt,
        communityName: post.communityId?.name ?? null,
        authorUsername: post.authorId?.username ?? null,
        commentCount: countByPost.get(String(post._id)) ?? 0,
      }));

      return res.json({ items, page, limit, hasMore });
    });

  // GET /api/search/communities?q=&page=&limit=
  // [USER'S PRIOR WORK] Search communities by name only — search behavior
  // decision from the subteam specializing in communities/search. Not modified.
  const searchCommunities = (req, res, next) =>
    finishQuery(res, next, async () => {
      const { page, limit, skip } = parsePagination(req.query);
      const term = getSearchTerm(req.query.q, NAME_QUERY_MAX, "communities");

      if (!term) {
        return res.json(emptyResult(page, limit));
      }

      const pattern = buildRegex(term);
      const communities = await Community.find({ name: pattern })
        .sort({ memberCount: -1, name: 1, _id: -1 })
        .skip(skip)
        .limit(limit + 1)
        .select("name description memberCount");

      const hasMore = communities.length > limit;
      const items = (hasMore ? communities.slice(0, limit) : communities).map(
        (community) => ({
          _id: community._id,
          name: community.name,
          description: community.description ?? "",
          memberCount: community.memberCount ?? 0,
        })
      );

      return res.json({ items, page, limit, hasMore });
    });

  // GET /api/search/comments?q=&page=&limit=
  // [USER'S PRIOR WORK] Search comments by content — search behavior decision
  // from the subteam specializing in search. Not modified.
  const searchComments = (req, res, next) =>
    finishQuery(res, next, async () => {
      const { page, limit, skip } = parsePagination(req.query);
      const term = getSearchTerm(req.query.q, COMMENT_QUERY_MAX, "comments");

      if (!term) {
        return res.json(emptyResult(page, limit));
      }

      // Removed posts must be excluded before pagination, so collect their ids
      // and exclude them in the database query itself.
      const removedPostIds = await Post.distinct("_id", { isRemoved: true });

      const comments = await Comment.find({
        content: buildRegex(term),
        isRemoved: false,
        postId: { $nin: removedPostIds },
      })
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit + 1)
        .populate("authorId", "username")
        .populate({
          path: "postId",
          select: "title communityId",
          populate: { path: "communityId", select: "name" },
        });

      const hasMore = comments.length > limit;
      const items = (hasMore ? comments.slice(0, limit) : comments).map(
        (comment) => ({
          _id: comment._id,
          content: comment.content,
          createdAt: comment.createdAt,
          authorUsername: comment.authorId?.username ?? null,
          postId: comment.postId?._id ?? null,
          postTitle: comment.postId?.title ?? null,
          communityName: comment.postId?.communityId?.name ?? null,
        })
      );

      return res.json({ items, page, limit, hasMore });
    });

  // GET /api/search/users?q=&page=&limit=
  // [USER'S PRIOR WORK] Search users/profiles by username — search behavior
  // decision from the subteam specializing in search. Not modified.
  const searchUsers = (req, res, next) =>
    finishQuery(res, next, async () => {
      const { page, limit, skip } = parsePagination(req.query);
      const term = getSearchTerm(req.query.q, NAME_QUERY_MAX, "profiles");

      if (!term) {
        return res.json(emptyResult(page, limit));
      }

      const users = await User.find({ username: buildRegex(term) })
        .sort({ username: 1, _id: -1 })
        .skip(skip)
        .limit(limit + 1)
        .select("username bio avatarUrl");

      const hasMore = users.length > limit;
      const items = (hasMore ? users.slice(0, limit) : users).map((user) => ({
        _id: user._id,
        username: user.username,
        bio: user.bio ?? "",
        avatarUrl: user.avatarUrl ?? "",
      }));

      return res.json({ items, page, limit, hasMore });
    });

  return { searchPosts, searchCommunities, searchComments, searchUsers };
};

const controller = buildController({
  Post: require("../models/Post"),
  Comment: require("../models/Comment"),
  User: require("../models/User"),
  Community: require("../models/Community"),
});

module.exports = {
  ...controller,
  buildController,
  escapeRegex,
  parsePagination,
  getSearchTerm,
  getTimeSince,
};
