import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.hoisted(() => ({
  user: { _id: "u1", username: "current" },
  token: "test-token",
}));

const socketState = vi.hoisted(() => {
  const handlers = {};
  const socket = {
    connected: true,
    on: vi.fn((event, handler) => {
      handlers[event] = handler;
    }),
    emit: vi.fn(),
    off: vi.fn(),
    disconnect: vi.fn(),
  };
  return { handlers, socket, io: vi.fn(() => socket) };
});

vi.mock("../context/AuthContext", () => ({ useAuth: () => authMock }));
vi.mock("socket.io-client", () => ({ io: socketState.io }));
vi.mock("../api/chatApi", () => ({
  getConversations: vi.fn(),
  getMessages: vi.fn(),
  markMessagesAsRead: vi.fn(),
  sendMessage: vi.fn(),
}));
vi.mock("../api/searchApi", () => ({ searchProfiles: vi.fn() }));
vi.mock("../api/authApi", () => ({ getUserProfile: vi.fn() }));

import {
  getConversations,
  getMessages,
  markMessagesAsRead,
  sendMessage,
} from "../api/chatApi";
import { getUserProfile } from "../api/authApi";
import ChatPage from "../pages/ChatPage";

const alice = { _id: "u2", username: "alice" };
const bob = { _id: "u3", username: "bob" };
const charlie = { _id: "u4", username: "charlie" };

function renderChatPage(initialEntry = "/chat") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ChatPage />
    </MemoryRouter>
  );
}

function message(_id, senderId, receiverId, content, isRead = false) {
  return {
    _id,
    senderId,
    receiverId,
    content,
    isRead,
    createdAt: "2026-12-20T12:00:00.000Z",
  };
}

function deferred() {
  let resolve;
  const promise = new Promise((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

describe("ChatPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.keys(socketState.handlers).forEach((event) => {
      delete socketState.handlers[event];
    });
    socketState.socket.connected = true;
    getConversations.mockResolvedValue([
      { user: alice, lastMessage: null, unreadCount: 2 },
      { user: bob, lastMessage: null, unreadCount: 0 },
    ]);
    getMessages.mockResolvedValue({ messages: [] });
    markMessagesAsRead.mockResolvedValue({});
    sendMessage.mockResolvedValue(message("sent-1", "u1", "u2", "Hello"));
    getUserProfile.mockResolvedValue(charlie);
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: vi.fn(),
    });
  });

  it("sends and receives messages, marks an open conversation read, and updates receipts", async () => {
    const user = userEvent.setup();
    renderChatPage();

    await user.click(await screen.findByRole("button", { name: /u\/alice/ }));
    await screen.findByPlaceholderText("Message u/alice");
    expect(screen.queryByText("2")).not.toBeInTheDocument();

    await user.type(screen.getByPlaceholderText("Message u/alice"), "Hello");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findAllByText("Hello")).toHaveLength(2);
    expect(sendMessage).toHaveBeenCalledWith("alice", "Hello");

    socketState.socket.emit.mockClear();
    await act(async () => {
      socketState.handlers["chat:message"](
        message("received-1", alice, authMock.user, "Hi back")
      );
    });
    expect(await screen.findAllByText("Hi back")).toHaveLength(2);
    expect(socketState.socket.emit).toHaveBeenCalledWith("chat:read", {
      senderId: "u2",
    });
    expect(markMessagesAsRead).not.toHaveBeenCalled();
    expect(screen.queryByText("1")).not.toBeInTheDocument();

    await act(async () => {
      socketState.handlers["chat:read"]({ readerId: "u2" });
    });
    expect(await screen.findByText("Read")).toBeInTheDocument();
  });

  it("does not let an older conversation response replace the selected chat", async () => {
    const aliceRequest = deferred();
    const bobRequest = deferred();
    getMessages.mockImplementation((username) =>
      username === "alice" ? aliceRequest.promise : bobRequest.promise
    );
    const user = userEvent.setup();
    renderChatPage();

    await user.click(await screen.findByRole("button", { name: /u\/alice/ }));
    await user.click(screen.getByRole("button", { name: /u\/bob/ }));

    await act(async () => {
      bobRequest.resolve({
        messages: [message("bob-1", bob, authMock.user, "Bob conversation")],
      });
    });
    expect(await screen.findByText("Bob conversation")).toBeInTheDocument();

    await act(async () => {
      aliceRequest.resolve({
        messages: [message("alice-1", alice, authMock.user, "Alice conversation")],
      });
    });
    await waitFor(() =>
      expect(screen.queryByText("Alice conversation")).not.toBeInTheDocument()
    );
    expect(screen.getByText("Bob conversation")).toBeInTheDocument();
  });

  it("returns to the conversation list from an open chat", async () => {
    const user = userEvent.setup();
    renderChatPage();

    await user.click(await screen.findByRole("button", { name: /u\/alice/ }));
    await screen.findByPlaceholderText("Message u/alice");

    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(screen.queryByPlaceholderText("Message u/alice")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /u\/alice/ })).toBeInTheDocument();
  });

  it("opens a new conversation requested by a profile link", async () => {
    renderChatPage("/chat?user=charlie");

    expect(await screen.findByPlaceholderText("Message u/charlie")).toBeInTheDocument();
    expect(getUserProfile).toHaveBeenCalledWith("charlie");
    expect(getMessages).toHaveBeenCalledWith("charlie");
  });

  it("uses the sender as the partner when socket message IDs have mixed shapes", async () => {
    renderChatPage();
    await screen.findByRole("button", { name: /u\/alice/ });

    await act(async () => {
      socketState.handlers["chat:message"](
        message("mixed-1", "u2", authMock.user, "Incoming from Alice")
      );
    });

    expect(screen.getByRole("button", { name: /u\/alice/ })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /u\/current/ })
    ).not.toBeInTheDocument();
  });
});
