import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CommentForm from "../components/comment/CommentForm";

const MAX_COMMENT_LENGTH = 10000;

describe("CommentForm", () => {
  it("limits the textarea to 10000 characters", () => {
    render(<CommentForm onSubmit={vi.fn()} />);

    expect(screen.getByRole("textbox")).toHaveAttribute(
      "maxlength",
      String(MAX_COMMENT_LENGTH)
    );
  });

  it("rejects comments longer than 10000 characters without submitting", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <CommentForm
        onSubmit={onSubmit}
        initialValue={"a".repeat(MAX_COMMENT_LENGTH + 1)}
      />
    );

    await user.click(screen.getByRole("button", { name: "Comment" }));

    expect(
      await screen.findByText("Comment cannot exceed 10000 characters")
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits a trimmed comment of exactly 10000 characters", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const content = "a".repeat(MAX_COMMENT_LENGTH);
    render(<CommentForm onSubmit={onSubmit} initialValue={`  ${content}  `} />);

    await user.click(screen.getByRole("button", { name: "Comment" }));

    expect(onSubmit).toHaveBeenCalledWith(content);
  });
});
