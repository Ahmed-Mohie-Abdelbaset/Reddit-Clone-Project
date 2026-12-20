import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => ({ user: { _id: "u1" } }));

vi.mock("../context/AuthContext", () => ({ useAuth: () => authMock }));
vi.mock("../api/postApi", () => ({ summarizePost: vi.fn() }));

import { summarizePost } from "../api/postApi";
import AISummaryBox from "../components/post/AISummaryBox";

describe("AISummaryBox", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.user = { _id: "u1" };
  });

  it("shows a generated summary", async () => {
    summarizePost.mockResolvedValue({
      summary: "Generated summary",
      cached: false,
      generatedAt: "2026-12-20T12:00:00.000Z",
    });
    const user = userEvent.setup();
    render(<AISummaryBox postId="p1" />);

    await user.click(screen.getByRole("button", { name: "Summarize with AI" }));

    expect(await screen.findByText("Generated summary")).toBeInTheDocument();
    expect(summarizePost).toHaveBeenCalledWith("p1");
  });

  it("shows a cached summary", async () => {
    summarizePost.mockResolvedValue({
      summary: "Cached summary",
      cached: true,
      generatedAt: "2026-12-20T12:00:00.000Z",
    });
    const user = userEvent.setup();
    render(<AISummaryBox postId="p1" initialSummary={{ text: "Old summary" }} />);

    await user.click(screen.getByRole("button", { name: "Summarize again" }));

    expect(await screen.findByText("Cached summary")).toBeInTheDocument();
  });

  it("shows summarization errors", async () => {
    summarizePost.mockRejectedValue({ userMessage: "AI service unavailable" });
    const user = userEvent.setup();
    render(<AISummaryBox postId="p1" />);

    await user.click(screen.getByRole("button", { name: "Summarize with AI" }));

    expect(await screen.findByText("AI service unavailable")).toBeInTheDocument();
  });

  it("hides the action for unauthenticated users", () => {
    authMock.user = null;
    render(<AISummaryBox postId="p1" />);

    expect(
      screen.queryByRole("button", { name: /summarize/i })
    ).not.toBeInTheDocument();
    expect(screen.getByText("Sign in to generate a summary.")).toBeInTheDocument();
  });
});
