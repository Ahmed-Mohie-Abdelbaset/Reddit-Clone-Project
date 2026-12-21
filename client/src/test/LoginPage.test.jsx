import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => ({
  login: vi.fn(),
  isAuthenticated: false,
  loading: false,
}));

vi.mock("../context/AuthContext", () => ({ useAuth: () => authMock }));

import LoginPage from "../pages/LoginPage";

function renderPage(initialEntry = "/login") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<div>Home page</div>} />
        <Route path="/r/:name" element={<div>Community page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.login.mockResolvedValue({ _id: "u1", username: "ahmed_dev" });
  });

  it("logs in with a username and navigates home", async () => {
    const user = userEvent.setup();
    renderPage();

    const field = screen.getByLabelText(/email or username/i);
    expect(field).toHaveAttribute("type", "text");

    await user.type(field, "  ahmed_dev  ");
    await user.type(screen.getByLabelText(/password/i), "secret123");
    await user.click(screen.getByRole("button", { name: /log in/i }));

    expect(authMock.login).toHaveBeenCalledWith({
      identifier: "ahmed_dev",
      password: "secret123",
    });
    expect(await screen.findByText("Home page")).toBeInTheDocument();
  });

  it("still logs in with an email and keeps prefilled emails from register", async () => {
    const user = userEvent.setup();
    renderPage({
      pathname: "/login",
      state: { email: "ahmed@example.com" },
    });

    const field = screen.getByLabelText(/email or username/i);
    expect(field).toHaveValue("ahmed@example.com");

    await user.type(screen.getByLabelText(/password/i), "secret123");
    await user.click(screen.getByRole("button", { name: /log in/i }));

    expect(authMock.login).toHaveBeenCalledWith({
      identifier: "ahmed@example.com",
      password: "secret123",
    });
    expect(await screen.findByText("Home page")).toBeInTheDocument();
  });

  it("requires both a login name and a password", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: /log in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /email or username and password/i
    );
    expect(authMock.login).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/email or username/i), "ahmed_dev");
    await user.click(screen.getByRole("button", { name: /log in/i }));

    expect(authMock.login).not.toHaveBeenCalled();
  });

  it("shows the server message when login fails", async () => {
    authMock.login.mockRejectedValue({
      response: {
        status: 401,
        data: { message: "Invalid email, username, or password" },
      },
    });
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText(/email or username/i), "ahmed_dev");
    await user.type(screen.getByLabelText(/password/i), "wrong-password");
    await user.click(screen.getByRole("button", { name: /log in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /invalid email, username, or password/i
    );
    expect(screen.queryByText("Home page")).toBeNull();
  });
});
