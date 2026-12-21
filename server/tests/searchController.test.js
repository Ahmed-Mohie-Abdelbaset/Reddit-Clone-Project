import { beforeEach, describe, expect, it, vi } from "vitest";
import searchController from "../controllers/searchController.js";

const { buildController } = searchController;

function makeQuery(result) {
  const query = {
    sort: vi.fn(() => query),
    skip: vi.fn(() => query),
    limit: vi.fn(() => query),
    select: vi.fn(() => query),
    populate: vi.fn(() => query),
    then: (onFulfilled, onRejected) =>
      Promise.resolve(result).then(onFulfilled, onRejected),
  };
  return query;
}

function makeRes() {
  const res = { statusCode: 200 };
  res.status = vi.fn((code) => {
    res.statusCode = code;
    return res;
  });
  res.json = vi.fn((body) => {
    res.body = body;
    return res;
  });
  return res;
}

function makeReq(query) {
  return { query };
}

let models;
let searchPosts;
let searchCommunities;
let searchComments;
let searchUsers;

describe("searchController", () => {
  beforeEach(() => {
    vi.useRealTimers();
    models = {
      Post: { find: vi.fn(), distinct: vi.fn() },
      Comment: { find: vi.fn(), aggregate: vi.fn() },
      User: { find: vi.fn() },
      Community: { find: vi.fn() },
    };
    models.Comment.aggregate.mockResolvedValue([]);
    models.Post.distinct.mockResolvedValue([]);

    ({ searchPosts, searchCommunities, searchComments, searchUsers } =
      buildController(models));
  });

  describe("query limits", () => {
    it("returns 400 when the posts query is over 300 characters", async () => {
      const res = makeRes();
      const next = vi.fn();

      await searchPosts(makeReq({ q: "a".repeat(301) }), res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(next).toHaveBeenCalledTimes(1);
      expect(next.mock.calls[0][0].message).toMatch(/300/);
      expect(models.Post.find).not.toHaveBeenCalled();
    });

    it("returns 400 when a community query is over 50 characters", async () => {
      const res = makeRes();
      const next = vi.fn();

      await searchCommunities(makeReq({ q: "a".repeat(51) }), res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(next.mock.calls[0][0].message).toMatch(/50/);
      expect(models.Community.find).not.toHaveBeenCalled();
    });

    it("treats a non-string q as empty and does not query", async () => {
      const res = makeRes();
      const next = vi.fn();

      await searchPosts(makeReq({ q: ["hello"] }), res, next);

      expect(models.Post.find).not.toHaveBeenCalled();
      expect(res.body).toEqual({
        items: [],
        page: 1,
        limit: 10,
        hasMore: false,
      });
      expect(next).not.toHaveBeenCalled();
    });

    it("treats a blank q as empty and does not query", async () => {
      const res = makeRes();
      const next = vi.fn();

      await searchComments(makeReq({ q: "   " }), res, next);

      expect(models.Comment.find).not.toHaveBeenCalled();
      expect(res.body.items).toEqual([]);
    });
  });

  describe("regex escaping", () => {
    it("escapes regex characters and matches title or content case-insensitively", async () => {
      models.Post.find.mockReturnValue(makeQuery([]));
      const res = makeRes();

      await searchPosts(makeReq({ q: "a.b*" }), res, vi.fn());

      const filter = models.Post.find.mock.calls[0][0];
      expect(filter.$or).toHaveLength(2);
      expect(filter.$or[0].title.source).toBe("a\\.b\\*");
      expect(filter.$or[0].title.flags).toBe("i");
      expect(filter.$or[1].content.source).toBe("a\\.b\\*");
      expect(filter.$or[1].content.flags).toBe("i");
      expect(filter.isRemoved).toBe(false);
    });

    it("escapes regex characters and matches community name or description case-insensitively", async () => {
      models.Community.find.mockReturnValue(makeQuery([]));
      const res = makeRes();

      await searchCommunities(makeReq({ q: "a.b*" }), res, vi.fn());

      const filter = models.Community.find.mock.calls[0][0];
      expect(filter.$or).toHaveLength(2);
      expect(filter.$or[0].name.source).toBe("a\\.b\\*");
      expect(filter.$or[0].name.flags).toBe("i");
      expect(filter.$or[1].description.source).toBe("a\\.b\\*");
      expect(filter.$or[1].description.flags).toBe("i");
    });
  });

  describe("time filter", () => {
    it("filters posts on createdAt for the selected range", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-06-15T12:00:00.000Z"));
      models.Post.find.mockReturnValue(makeQuery([]));
      const res = makeRes();

      await searchPosts(makeReq({ q: "x", t: "week" }), res, vi.fn());

      const filter = models.Post.find.mock.calls[0][0];
      expect(filter.createdAt.$gte.toISOString()).toBe(
        "2026-06-08T12:00:00.000Z"
      );
    });

    it("ignores an unknown time range", async () => {
      models.Post.find.mockReturnValue(makeQuery([]));
      const res = makeRes();

      await searchPosts(makeReq({ q: "x", t: "decade" }), res, vi.fn());

      const filter = models.Post.find.mock.calls[0][0];
      expect(filter.createdAt).toBeUndefined();
    });
  });

  describe("posts", () => {
    it("filters removed posts before paginating and adds _id to the sort", async () => {
      const query = makeQuery([]);
      models.Post.find.mockReturnValue(query);
      const res = makeRes();

      await searchPosts(
        makeReq({ q: "x", page: "2", limit: "10" }),
        res,
        vi.fn()
      );

      expect(models.Post.find.mock.calls[0][0].isRemoved).toBe(false);
      expect(query.sort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
      expect(query.skip).toHaveBeenCalledWith(10);
      expect(query.limit).toHaveBeenCalledWith(11);
      expect(res.body).toMatchObject({ page: 2, limit: 10, hasMore: false });
    });

    it("returns hasMore and only the requested page of posts", async () => {
      const posts = Array.from({ length: 11 }, (_, index) => ({
        _id: `p${index}`,
        title: `Post ${index}`,
        score: index,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        communityId: { name: "webdev" },
        authorId: { username: "ahmed" },
      }));
      models.Post.find.mockReturnValue(makeQuery(posts));
      models.Comment.aggregate.mockResolvedValue([{ _id: "p0", count: 4 }]);
      const res = makeRes();

      await searchPosts(makeReq({ q: "post" }), res, vi.fn());

      expect(res.body.items).toHaveLength(10);
      expect(res.body.hasMore).toBe(true);
      expect(res.body.items[0]).toMatchObject({
        _id: "p0",
        communityName: "webdev",
        authorUsername: "ahmed",
        commentCount: 4,
      });
      expect(models.Comment.aggregate).toHaveBeenCalledTimes(1);
    });

    it("clamps a limit over the maximum to 10", async () => {
      const query = makeQuery([]);
      models.Post.find.mockReturnValue(query);
      const res = makeRes();

      await searchPosts(makeReq({ q: "x", limit: "999" }), res, vi.fn());

      expect(query.limit).toHaveBeenCalledWith(11);
      expect(res.body.limit).toBe(10);
    });

    it("matches a term against either the post title or the post content", async () => {
      models.Post.find.mockReturnValue(makeQuery([]));
      const res = makeRes();

      await searchPosts(makeReq({ q: "needle" }), res, vi.fn());

      const [filter] = models.Post.find.mock.calls[0];
      expect(filter.$or).toHaveLength(2);
      expect(filter.$or[0].title.test("A NEEDLE in the title")).toBe(true);
      expect(filter.$or[1].content.test("The body has a needle in it")).toBe(
        true
      );
      expect(filter.$or[0].title.test("Only body")).toBe(false);
      expect(filter.$or[1].content.test("Only title")).toBe(false);
    });
  });

  describe("comments", () => {
    it("excludes removed comments and comments on removed posts before paginating", async () => {
      models.Post.distinct.mockResolvedValue(["removed-post"]);
      const query = makeQuery([]);
      models.Comment.find.mockReturnValue(query);
      const res = makeRes();

      await searchComments(makeReq({ q: "hello", page: "2" }), res, vi.fn());

      const filter = models.Comment.find.mock.calls[0][0];
      expect(filter.isRemoved).toBe(false);
      expect(filter.postId).toEqual({ $nin: ["removed-post"] });
      expect(filter.content.source).toBe("hello");
      expect(query.sort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
      expect(query.skip).toHaveBeenCalledWith(10);
      expect(query.limit).toHaveBeenCalledWith(11);
    });

    it("shapes comments with author, post and community data", async () => {
      const comments = [
        {
          _id: "c1",
          content: "hello world",
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
          authorId: { username: "hamzah" },
          postId: {
            _id: "p1",
            title: "A post",
            communityId: { name: "webdev" },
          },
        },
      ];
      models.Comment.find.mockReturnValue(makeQuery(comments));
      const res = makeRes();

      await searchComments(makeReq({ q: "hello" }), res, vi.fn());

      expect(res.body.items[0]).toEqual({
        _id: "c1",
        content: "hello world",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        authorUsername: "hamzah",
        postId: "p1",
        postTitle: "A post",
        communityName: "webdev",
      });
    });
  });

  describe("communities", () => {
    it("sorts by memberCount, name and _id", async () => {
      const query = makeQuery([]);
      models.Community.find.mockReturnValue(query);
      const res = makeRes();

      await searchCommunities(makeReq({ q: "web", page: "3" }), res, vi.fn());

      expect(query.sort).toHaveBeenCalledWith({
        memberCount: -1,
        name: 1,
        _id: -1,
      });
      expect(query.skip).toHaveBeenCalledWith(20);
      expect(query.select).toHaveBeenCalledWith(
        "name description memberCount"
      );
    });

    it("matches a term against either the community name or description", async () => {
      models.Community.find.mockReturnValue(makeQuery([]));
      const res = makeRes();

      await searchCommunities(makeReq({ q: "web" }), res, vi.fn());

      const [filter] = models.Community.find.mock.calls[0];
      expect(filter.$or).toHaveLength(2);
      expect(filter.$or[0].name.test("webdev")).toBe(true);
      expect(
        filter.$or[1].description.test("A place for web developers")
      ).toBe(true);
      expect(filter.$or[0].name.test("A place for coders")).toBe(false);
      expect(filter.$or[1].description.test("coders")).toBe(false);
    });
  });

  describe("page clamp", () => {
    it("caps a huge page number so skip stays valid", async () => {
      const query = makeQuery([]);
      models.Post.find.mockReturnValue(query);

      await searchPosts(
        makeReq({ q: "x", page: "99999999999999999999" }),
        makeRes(),
        vi.fn()
      );

      expect(query.skip).toHaveBeenCalledWith(9990);
    });
  });

  describe("users", () => {
    it("sorts by username and never selects or returns private fields", async () => {
      const query = makeQuery([
        {
          _id: "u1",
          username: "ahmed",
          bio: "hi",
          avatarUrl: "",
          email: "secret@example.com",
          passwordHash: "hash",
        },
      ]);
      models.User.find.mockReturnValue(query);
      const res = makeRes();

      await searchUsers(makeReq({ q: "ah" }), res, vi.fn());

      expect(query.sort).toHaveBeenCalledWith({ username: 1, _id: -1 });
      const selectArg = query.select.mock.calls[0][0];
      expect(selectArg).not.toMatch(/email/i);
      expect(selectArg).not.toMatch(/passwordHash/i);
      expect(res.body.items[0]).toEqual({
        _id: "u1",
        username: "ahmed",
        bio: "hi",
        avatarUrl: "",
      });
      expect(res.body.items[0]).not.toHaveProperty("email");
      expect(res.body.items[0]).not.toHaveProperty("passwordHash");
    });
  });
});
