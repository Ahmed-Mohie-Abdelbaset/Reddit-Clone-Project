import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => ({
  user: null,
  isAuthenticated: false,
  refreshUser: vi.fn(),
}));

vi.mock("../context/AuthContext", () => ({ useAuth: () => authMock }));

vi.mock("../api/communityApi", () => ({
  joinCommunity: vi.fn(),
}));

vi.mock("../api/searchApi", () => ({
  searchPosts: vi.fn(),
  searchCommunities: vi.fn(),
  searchComments: vi.fn(),
  searchProfiles: vi.fn(),
}));

import { joinCommunity } from "../api/communityApi";
import {
  searchComments,
  searchCommunities,
  searchPosts,
  searchProfiles,
} from "../api/searchApi";
import SearchResultsPage from "../pages/SearchResultsPage";

const emptyResult = { items: [], page: 1, limit: 10, hasMore: false };

let intersectionCallback = null;

class MockIntersectionObserver {
  constructor(callback) {
    intersectionCallback = callback;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

function makePost(index) {
  return {
    _id: `p${index}`,
    title: `Post ${index}`,
    score: 12,
    commentCount: 3,
    createdAt: new Date().toISOString(),
    communityName: "webdev",
    authorUsername: "ahmed",
  };
}

function renderPage(url) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/search" element={<SearchResultsPage />} />
        <Route path="/login" element={<div>Login page</div>} />
        <Route path="/r/:name" element={<div>Community page</div>} />
        <Route path="/u/:username" element={<div>Profile page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("SearchResultsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    intersectionCallback = null;
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);

    authMock.user = null;
    authMock.isAuthenticated = false;
    authMock.refreshUser.mockResolvedValue(null);

    searchPosts.mockResolvedValue(emptyResult);
    searchCommunities.mockResolvedValue({ ...emptyResult, limit: 5 });
    searchComments.mockResolvedValue(emptyResult);
    searchProfiles.mockResolvedValue({ ...emptyResult, limit: 5 });
    joinCommunity.mockResolvedValue({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defaults to the posts tab and loads the first page", async () => {
    searchPosts.mockResolvedValue({
      items: [makePost(0)],
      page: 1,
      limit: 10,
      hasMore: false,
    });

    renderPage("/search?q=web");

    expect(await screen.findByText("Post 0")).toBeInTheDocument();
    expect(screen.getByText(/12 votes/)).toBeInTheDocument();
    expect(screen.getByText(/3 comments/)).toBeInTheDocument();
    expect(searchPosts).toHaveBeenCalledWith({
      q: "web",
      page: 1,
      limit: 10,
      t: "all",
    });
  });

  it("maps an old tab=people link to profiles", async () => {
    searchProfiles.mockResolvedValue({
      items: [
        {
          _id: "u1",
          username: "webdev",
          bio: "I build things",
          avatarUrl: "",
        },
      ],
      page: 1,
      limit: 10,
      hasMore: false,
    });

    renderPage("/search?q=web&tab=people");

    expect(await screen.findByText("u/webdev")).toBeInTheDocument();
    expect(searchProfiles).toHaveBeenCalledWith({
      q: "web",
      page: 1,
      limit: 10,
    });
    expect(searchPosts).not.toHaveBeenCalled();
  });

  it("reads the time filter from the URL and passes it to posts", async () => {
    renderPage("/search?q=web&t=week");

    await waitFor(() =>
      expect(searchPosts).toHaveBeenCalledWith({
        q: "web",
        page: 1,
        limit: 10,
        t: "week",
      })
    );
  });

  it("skips the request and explains the 50 character limit for names", async () => {
    renderPage(`/search?q=${"a".repeat(51)}&tab=communities`);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /at most 50 characters/i
    );
    expect(searchCommunities).not.toHaveBeenCalled();
  });

  it("resets and requests page 1 when switching tabs", async () => {
    searchPosts.mockResolvedValue({
      items: [makePost(0)],
      page: 1,
      limit: 10,
      hasMore: false,
    });
    searchComments.mockResolvedValue({
      items: [
        {
          _id: "c1",
          content: "Nice post",
          createdAt: new Date().toISOString(),
          authorUsername: "hamzah",
          postId: "p0",
          postTitle: "Linked post",
          communityName: "webdev",
        },
      ],
      page: 1,
      limit: 10,
      hasMore: false,
    });

    const user = userEvent.setup();
    renderPage("/search?q=web");

    expect(await screen.findByText("Post 0")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Comments" }));

    expect(await screen.findByText("Nice post")).toBeInTheDocument();
    expect(screen.queryByText("Post 0")).not.toBeInTheDocument();
    expect(searchComments).toHaveBeenCalledWith({
      q: "web",
      page: 1,
      limit: 10,
    });
  });

  it("loads the next page once when the sentinel becomes visible", async () => {
    const firstPage = Array.from({ length: 10 }, (_, index) => makePost(index));
    searchPosts
      .mockResolvedValueOnce({
        items: firstPage,
        page: 1,
        limit: 10,
        hasMore: true,
      })
      .mockResolvedValueOnce({
        items: [makePost(10)],
        page: 2,
        limit: 10,
        hasMore: false,
      });

    renderPage("/search?q=web");

    expect(await screen.findByText("Post 0")).toBeInTheDocument();
    await waitFor(() =>
      expect(intersectionCallback).toBeTypeOf("function")
    );

    await act(async () => {
      intersectionCallback([{ isIntersecting: true }]);
    });

    expect(await screen.findByText("Post 10")).toBeInTheDocument();
    expect(searchPosts).toHaveBeenCalledTimes(2);
    expect(searchPosts).toHaveBeenLastCalledWith({
      q: "web",
      page: 2,
      limit: 10,
      t: "all",
    });

    await act(async () => {
      intersectionCallback([{ isIntersecting: true }]);
    });
    expect(searchPosts).toHaveBeenCalledTimes(2);
  });

  it("keeps loaded items when the next page fails and retries it", async () => {
    const firstPage = Array.from({ length: 10 }, (_, index) => makePost(index));
    searchPosts
      .mockResolvedValueOnce({
        items: firstPage,
        page: 1,
        limit: 10,
        hasMore: true,
      })
      .mockRejectedValueOnce({
        response: { data: { message: "Next page failed" } },
      })
      .mockResolvedValueOnce({
        items: [makePost(10)],
        page: 2,
        limit: 10,
        hasMore: false,
      });

    const user = userEvent.setup();
    renderPage("/search?q=web");

    expect(await screen.findByText("Post 0")).toBeInTheDocument();
    await waitFor(() =>
      expect(intersectionCallback).toBeTypeOf("function")
    );

    await act(async () => {
      intersectionCallback([{ isIntersecting: true }]);
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /next page failed/i
    );
    expect(screen.getByText("Post 0")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Post 10")).toBeInTheDocument();
    expect(searchPosts).toHaveBeenCalledTimes(3);
    expect(searchPosts).toHaveBeenLastCalledWith({
      q: "web",
      page: 2,
      limit: 10,
      t: "all",
    });
  });

  it("shows an error for a failed first page and retries", async () => {
    searchPosts.mockRejectedValueOnce({
      response: { data: { message: "Server exploded" } },
    });
    searchPosts.mockResolvedValueOnce({
      items: [makePost(0)],
      page: 1,
      limit: 10,
      hasMore: false,
    });

    const user = userEvent.setup();
    renderPage("/search?q=web");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /server exploded/i
    );

    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Post 0")).toBeInTheDocument();
    expect(searchPosts).toHaveBeenCalledTimes(2);
  });

  it("redirects logged-out visitors to login when they press Join", async () => {
    searchCommunities.mockResolvedValue({
      items: [
        {
          _id: "c1",
          name: "webdev",
          description: "Web dev hub",
          memberCount: 10,
        },
      ],
      page: 1,
      limit: 10,
      hasMore: false,
    });

    const user = userEvent.setup();
    renderPage("/search?q=web&tab=communities");

    await user.click(await screen.findByRole("button", { name: "Join" }));

    expect(await screen.findByText("Login page")).toBeInTheDocument();
    expect(joinCommunity).not.toHaveBeenCalled();
  });

  it("joins a community, shows Joined and refreshes the user", async () => {
    authMock.user = { _id: "u1", username: "ahmed", joinedCommunities: [] };
    authMock.isAuthenticated = true;
    searchCommunities.mockResolvedValue({
      items: [
        {
          _id: "c1",
          name: "webdev",
          description: "Web dev hub",
          memberCount: 10,
        },
      ],
      page: 1,
      limit: 10,
      hasMore: false,
    });

    const user = userEvent.setup();
    renderPage("/search?q=web&tab=communities");

    await user.click(await screen.findByRole("button", { name: "Join" }));

    expect(await screen.findByText("Joined")).toBeInTheDocument();
    expect(joinCommunity).toHaveBeenCalledWith("c1");
    expect(screen.getByText("11 members")).toBeInTheDocument();
    await waitFor(() => expect(authMock.refreshUser).toHaveBeenCalled());
  });

  it("never draws the previous tab's results as rows of the new tab", async () => {
    const user = userEvent.setup();
    searchPosts.mockResolvedValue({
      items: [makePost(0), makePost(1)],
      page: 1,
      limit: 10,
      hasMore: false,
    });
    let finish;
    searchCommunities.mockImplementation(
      (params) =>
        new Promise((resolve) => {
          if (params.limit === 10) finish = resolve;
          else resolve({ ...emptyResult, limit: 5 });
        })
    );

    renderPage("/search?q=web");
    expect(await screen.findByText("Post 0")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Communities" }));

    expect(await screen.findByText("Searching...")).toBeInTheDocument();
    expect(screen.queryByText("Post 0")).toBeNull();
    expect(screen.queryByText(/r\/undefined/)).toBeNull();
    expect(screen.queryByText(/no communities found/i)).toBeNull();

    await act(async () => {
      finish({ items: [], page: 1, limit: 10, hasMore: false });
    });
    expect(
      await screen.findByText(/no communities found/i)
    ).toBeInTheDocument();
  });
});
