import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => ({
  user: { _id: "u1", username: "hamzah", joinedCommunities: [] },
  token: "t",
  isAuthenticated: true,
  refreshUser: vi.fn(),
}));

vi.mock("../context/AuthContext", () => ({ useAuth: () => authMock }));

vi.mock("../api/communityApi", () => ({
  createCommunity: vi.fn(),
  getCommunityByName: vi.fn(),
  searchCommunities: vi.fn(),
  joinCommunity: vi.fn(),
  leaveCommunity: vi.fn(),
  updateCommunityDescription: vi.fn(),
}));

vi.mock("../components/post/CommunityPostsFeed", () => ({
  default: () => null,
}));

import {
  getCommunityByName,
  joinCommunity,
  leaveCommunity,
  updateCommunityDescription,
} from "../api/communityApi";
import CommunityPage from "../pages/CommunityPage";

function makeCommunity(overrides = {}) {
  return {
    _id: "c1",
    name: "webdev",
    description: "Web development hub",
    memberCount: 10,
    createdAt: "2026-11-26T12:00:00.000Z",
    isMember: false,
    moderatorId: { _id: "u2", username: "ahmed_dev" },
    ...overrides,
  };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/r/webdev"]}>
      <Routes>
        <Route path="/r/:name" element={<CommunityPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("CommunityPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.user = {
      _id: "u1",
      username: "hamzah",
      joinedCommunities: [],
    };
    authMock.isAuthenticated = true;
    authMock.token = "t";
    authMock.refreshUser.mockResolvedValue(null);
  });

  it("joins a community and updates the page from the response", async () => {
    getCommunityByName.mockResolvedValue(makeCommunity());
    joinCommunity.mockResolvedValue(
      makeCommunity({ isMember: true, memberCount: 11 })
    );

    const user = userEvent.setup();
    renderPage();

    const joinButton = await screen.findByRole("button", { name: "Join" });
    await user.click(joinButton);

    expect(
      await screen.findByRole("button", { name: "Joined" })
    ).toBeInTheDocument();
    expect(screen.getByText("11")).toBeInTheDocument();
    expect(joinCommunity).toHaveBeenCalledWith("c1");
    await waitFor(() => expect(authMock.refreshUser).toHaveBeenCalled());
  });

  it("leaves a community after clicking Joined", async () => {
    getCommunityByName.mockResolvedValue(
      makeCommunity({ isMember: true, memberCount: 11 })
    );
    leaveCommunity.mockResolvedValue(
      makeCommunity({ isMember: false, memberCount: 10 })
    );

    const user = userEvent.setup();
    renderPage();

    const joinedButton = await screen.findByRole("button", { name: "Joined" });
    await user.click(joinedButton);

    expect(
      await screen.findByRole("button", { name: "Join" })
    ).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();
    expect(leaveCommunity).toHaveBeenCalledWith("c1");
  });

  it("shows a Moderator label instead of the join button", async () => {
    authMock.user = { _id: "u2", username: "ahmed_dev", joinedCommunities: [] };
    getCommunityByName.mockResolvedValue(makeCommunity({ isMember: true }));

    renderPage();

    expect((await screen.findAllByText("r/webdev")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Join" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Joined" })
    ).not.toBeInTheDocument();
    expect(screen.getAllByText("Moderator").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "u/ahmed_dev" })).toHaveAttribute(
      "href",
      "/u/ahmed_dev"
    );
  });

  it("does not report a failed refresh as a failed join", async () => {
    getCommunityByName.mockResolvedValue(makeCommunity());
    joinCommunity.mockResolvedValue(
      makeCommunity({ isMember: true, memberCount: 11 })
    );
    authMock.refreshUser.mockRejectedValue(new Error("refresh failed"));

    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Join" }));

    expect(
      await screen.findByRole("button", { name: "Joined" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows a not found state for unknown communities", async () => {
    getCommunityByName.mockRejectedValue({
      response: { status: 404, data: { message: "Community not found" } },
    });

    renderPage();

    expect(await screen.findByText("Community not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go Home" })).toHaveAttribute(
      "href",
      "/"
    );
  });

  it("hides the description edit button from non-moderators", async () => {
    getCommunityByName.mockResolvedValue(makeCommunity());

    renderPage();

    expect(
      (await screen.findAllByText("r/webdev")).length
    ).toBeGreaterThan(0);
    expect(
      screen.queryAllByRole("button", { name: "Edit community description" })
    ).toHaveLength(0);
  });

  it("lets the moderator update the description from the pencil button", async () => {
    authMock.user = { _id: "u2", username: "ahmed_dev", joinedCommunities: [] };
    getCommunityByName.mockResolvedValue(makeCommunity({ isMember: true }));
    updateCommunityDescription.mockResolvedValue(
      makeCommunity({ description: "Fresh description", isMember: true })
    );

    const user = userEvent.setup();
    renderPage();

    const pencils = await screen.findAllByRole("button", {
      name: "Edit community description",
    });
    expect(pencils.length).toBeGreaterThan(0);
    await user.click(pencils[0]);

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    const textarea = screen.getByLabelText("Description");
    expect(textarea).toHaveValue("Web development hub");

    await user.clear(textarea);
    await user.type(textarea, "  Fresh description  ");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(updateCommunityDescription).toHaveBeenCalledWith(
        "c1",
        "Fresh description"
      )
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(screen.getAllByText("Fresh description").length).toBeGreaterThan(0);
  });

  it("keeps the description editor open with the server error when saving fails", async () => {
    authMock.user = { _id: "u2", username: "ahmed_dev", joinedCommunities: [] };
    getCommunityByName.mockResolvedValue(makeCommunity({ isMember: true }));
    updateCommunityDescription.mockRejectedValue({
      response: {
        status: 403,
        data: { message: "Only the community moderator can edit the description" },
      },
    });

    const user = userEvent.setup();
    renderPage();

    const pencils = await screen.findAllByRole("button", {
      name: "Edit community description",
    });
    await user.click(pencils[0]);
    await user.click(await screen.findByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /only the community moderator can edit the description/i
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("closes the description editor without saving on Escape", async () => {
    authMock.user = { _id: "u2", username: "ahmed_dev", joinedCommunities: [] };
    getCommunityByName.mockResolvedValue(makeCommunity({ isMember: true }));

    const user = userEvent.setup();
    renderPage();

    const pencils = await screen.findAllByRole("button", {
      name: "Edit community description",
    });
    await user.click(pencils[0]);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();

    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(updateCommunityDescription).not.toHaveBeenCalled();
  });

  it("shows Join, not Joined, once the user has logged out", async () => {
    authMock.user = null;
    authMock.isAuthenticated = false;
    authMock.token = null;
    getCommunityByName.mockResolvedValue(makeCommunity({ isMember: true }));
    renderPage();

    expect(
      await screen.findByRole("button", { name: "Join" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Joined" })).toBeNull();
  });

  it("tells non-members to join before posting instead of opening the post page", async () => {
    const user = userEvent.setup();
    getCommunityByName.mockResolvedValue(makeCommunity({ isMember: false }));
    renderPage();

    await user.click(
      await screen.findByRole("button", { name: /create post/i })
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      /join r\/webdev to post/i
    );
    expect(screen.queryByRole("link", { name: /create post/i })).toBeNull();
  });

  it("links members straight to the post form for this community", async () => {
    getCommunityByName.mockResolvedValue(makeCommunity({ isMember: true }));
    renderPage();

    const link = await screen.findByRole("link", { name: /create post/i });
    expect(link).toHaveAttribute("href", "/submit?community=webdev");
  });
});
