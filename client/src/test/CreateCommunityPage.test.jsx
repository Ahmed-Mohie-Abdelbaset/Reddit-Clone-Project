import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => ({
  user: { _id: "u1", username: "ahmed" },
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
}));

import { createCommunity } from "../api/communityApi";
import CreateCommunityPage from "../pages/CreateCommunityPage";

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/communities/create"]}>
      <Routes>
        <Route path="/communities/create" element={<CreateCommunityPage />} />
        <Route path="/r/:name" element={<div>Community page</div>} />
        <Route path="/" element={<div>Home page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("CreateCommunityPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.refreshUser.mockResolvedValue(null);
  });

  it("shows an inline error for names with invalid characters", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(/community name/i), "bad name");
    await user.click(screen.getByRole("button", { name: /create community/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      /letters, numbers, and underscores/i
    );
    expect(createCommunity).not.toHaveBeenCalled();
  });

  it("rejects names that are too short", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(/community name/i), "a");
    await user.click(screen.getByRole("button", { name: /create community/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(/between 2 and 50/i);
    expect(createCommunity).not.toHaveBeenCalled();
  });

  it("rejects reserved names", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(/community name/i), "api");
    await user.click(screen.getByRole("button", { name: /create community/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(/reserved/i);
    expect(createCommunity).not.toHaveBeenCalled();
  });

  it("creates a community and navigates to it", async () => {
    createCommunity.mockResolvedValue({ _id: "c1", name: "webdev" });
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(/community name/i), "WebDev");
    await user.type(
      screen.getByLabelText(/description/i),
      "A place for web devs"
    );
    await user.click(screen.getByRole("button", { name: /create community/i }));

    expect(await screen.findByText("Community page")).toBeInTheDocument();
    expect(createCommunity).toHaveBeenCalledWith({
      name: "webdev",
      description: "A place for web devs",
    });
  });

  it("shows the server message when the name is already taken", async () => {
    createCommunity.mockRejectedValue({
      response: {
        status: 409,
        data: { message: "Community name is already taken" },
      },
    });
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(/community name/i), "webdev");
    await user.click(screen.getByRole("button", { name: /create community/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /already taken/i
    );
    expect(screen.getByText("Community name")).toBeInTheDocument();
  });

  it("closes on Escape and returns home when it was the first page opened", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.keyboard("{Escape}");

    expect(await screen.findByText("Home page")).toBeInTheDocument();
  });
});
