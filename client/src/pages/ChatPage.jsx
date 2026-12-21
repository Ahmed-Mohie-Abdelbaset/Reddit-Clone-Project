import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { io } from "socket.io-client";
import ConversationList from "../components/chat/ConversationList";
import ChatWindow from "../components/chat/ChatWindow";
import {
  getConversations,
  getMessages,
  markMessagesAsRead,
  sendMessage,
} from "../api/chatApi";
import { searchProfiles } from "../api/searchApi";
import { getUserProfile } from "../api/authApi";
import { useAuth } from "../context/AuthContext";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  (import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, "")
    : "http://localhost:5000");

export default function ChatPage() {
  const { user, token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedUsername = searchParams.get("user")?.trim() || "";
  const [conversations, setConversations] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [socketConnected, setSocketConnected] = useState(false);
  const [socketError, setSocketError] = useState("");
  const socketRef = useRef(null);
  const selectedUserRef = useRef(null);
  const messageRequestRef = useRef(0);

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await getConversations();
        if (active) setConversations(data);
      } catch (err) {
        if (active) setError(err.userMessage || "Unable to load conversations");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading || !requestedUsername) return undefined;
    let active = true;

    const openRequestedConversation = async () => {
      try {
        const partner = await getUserProfile(requestedUsername);
        if (active) {
          await openConversation(partner);
        }
      } catch (err) {
        if (active) {
          setError(err.userMessage || "Unable to load user profile");
        }
      }
    };

    openRequestedConversation();
    return () => {
      active = false;
    };
  }, [loading, requestedUsername]);

  useEffect(() => {
    if (!token) return undefined;
    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      setSocketConnected(true);
      setSocketError("");
    });
    socket.on("disconnect", () => setSocketConnected(false));
    socket.on("connect_error", (err) => {
      setSocketConnected(false);
      setSocketError(err.message || "Connection failed");
    });
    socket.on("chat:read", ({ readerId }) => {
      if (
        selectedUserRef.current &&
        String(selectedUserRef.current._id) === String(readerId)
      ) {
        setMessages((current) =>
          current.map((message) => ({ ...message, isRead: true }))
        );
      }
    });
    socket.on("chat:message", (message) => {
      const getId = (value) =>
        value && typeof value === "object"
          ? value._id ?? value.id ?? value
          : value;
      const senderId = getId(message.senderId);
      const receiverId = getId(message.receiverId);
      const currentUserId = user?._id == null ? "" : String(user._id);
      if (
        !currentUserId ||
        senderId == null ||
        receiverId == null ||
        String(receiverId) !== currentUserId
      ) {
        return;
      }

      const senderIsCurrentUser = String(senderId) === currentUserId;
      const partnerId = senderIsCurrentUser ? receiverId : senderId;
      const partnerReference = senderIsCurrentUser
        ? message.receiverId
        : message.senderId;
      const partner =
        partnerReference &&
        typeof partnerReference === "object" &&
        partnerReference.username
          ? partnerReference
          : null;

      const activePartner = selectedUserRef.current;
      const conversationIsOpen =
        activePartner && String(partnerId) === String(activePartner._id);
      if (conversationIsOpen) {
        setMessages((currentMessages) =>
          currentMessages.some((item) => item._id === message._id)
            ? currentMessages
            : [...currentMessages, message]
        );
        if (String(senderId) !== String(user?._id)) {
          if (socket.connected) {
            socket.emit("chat:read", { senderId: partnerId });
          } else {
            markMessagesAsRead(activePartner.username).catch((err) =>
              setError(err.userMessage || "Unable to mark messages as read")
            );
          }
        }
      }

      setConversations((current) => {
        const nextPartner =
          partner ||
          current.find((item) => String(item.user._id) === String(partnerId))?.user;
        if (!nextPartner) return current;
        const filtered = current.filter(
          (item) => String(item.user._id) !== String(partnerId)
        );
        const unread =
          senderIsCurrentUser
            ? 0
            : selectedUserRef.current &&
                String(selectedUserRef.current._id) === String(partnerId)
              ? 0
              : (current.find((item) => String(item.user._id) === String(partnerId))?.unreadCount || 0) + 1;
        return [
          { user: nextPartner, lastMessage: message, unreadCount: unread },
          ...filtered,
        ];
      });
    });

    return () => {
      socket.off();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, user?._id]);

  const openConversation = async (partner) => {
    selectedUserRef.current = partner;
    const requestId = ++messageRequestRef.current;
    setSelectedUser(partner);
    setMessages([]);
    setError("");
    setSearchResults([]);
    setConversations((current) =>
      current.map((item) =>
        String(item.user._id) === String(partner._id)
          ? { ...item, unreadCount: 0 }
          : item
      )
    );

    if (socketRef.current?.connected) {
      socketRef.current.emit("chat:read", { senderId: partner._id });
    } else {
      markMessagesAsRead(partner.username).catch((err) =>
        setError(err.userMessage || "Unable to mark messages as read")
      );
    }

    try {
      const data = await getMessages(partner.username);
      if (
        requestId !== messageRequestRef.current ||
        String(selectedUserRef.current?._id) !== String(partner._id)
      ) {
        return;
      }
      setMessages(data.messages || []);
    } catch (err) {
      if (requestId === messageRequestRef.current) {
        setError(err.userMessage || "Unable to load messages");
      }
    }
  };

  const closeConversation = () => {
    selectedUserRef.current = null;
    messageRequestRef.current += 1;
    setSelectedUser(null);
    if (requestedUsername) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleSend = async (content) => {
    if (!selectedUser || sending) return;
    setSending(true);
    setError("");
    try {
      const message = await sendMessage(selectedUser.username, content);
      setMessages((current) =>
        current.some((item) => item._id === message._id)
          ? current
          : [...current, message]
      );
      setConversations((current) => {
        const filtered = current.filter(
          (item) => String(item.user._id) !== String(selectedUser._id)
        );
        return [{ user: selectedUser, lastMessage: message, unreadCount: 0 }, ...filtered];
      });
    } catch (err) {
      setError(err.userMessage || "Unable to send message");
    } finally {
      setSending(false);
    }
  };

  const handleSearch = async (event) => {
    event.preventDefault();
    const term = query.trim();
    if (!term) {
      setSearchResults([]);
      return;
    }
    try {
      const data = await searchProfiles({ q: term, page: 1, limit: 10 });
      setSearchResults(
        (data.items || []).filter(
          (profile) => String(profile._id) !== String(user?._id)
        )
      );
    } catch (err) {
      setError(err.userMessage || "Unable to search users");
    }
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden p-3 supports-[height:100dvh]:h-[calc(100dvh-3.5rem)] sm:p-4">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 overflow-hidden rounded-xl border border-gray-200 bg-white">
        <aside
          className={`${
            selectedUser ? "hidden md:flex" : "flex"
          } min-h-0 w-full shrink-0 flex-col border-r border-gray-200 bg-white md:w-72`}
        >
          <form onSubmit={handleSearch} className="shrink-0 border-b border-gray-200 p-3">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search users"
              className="w-full h-9 px-3 rounded-full bg-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </form>
          {searchResults.length > 0 && (
            <div className="max-h-48 shrink-0 overflow-y-auto overscroll-contain border-b border-gray-200">
              {searchResults.map((profile) => (
                <button
                  type="button"
                  key={profile._id}
                  onClick={() => openConversation(profile)}
                  className="block w-full truncate px-4 py-2 text-left text-sm hover:bg-gray-50"
                >
                  u/{profile.username}
                </button>
              ))}
            </div>
          )}
          {loading ? (
            <p className="shrink-0 p-4 text-sm text-gray-500">Loading conversations...</p>
          ) : (
            <ConversationList
              conversations={conversations}
              selectedUser={selectedUser}
              onSelect={openConversation}
            />
          )}
        </aside>
        <div
          className={`${
            selectedUser ? "flex" : "hidden md:flex"
          } min-h-0 min-w-0 flex-1 overflow-hidden`}
        >
          <ChatWindow
            selectedUser={selectedUser}
            messages={messages}
            currentUser={user}
            onSend={handleSend}
            sending={sending}
            socketConnected={socketConnected}
            socketError={socketError}
            onBack={closeConversation}
          />
        </div>
      </div>
      {error && (
        <div
          role="alert"
          className="mx-auto mt-2 max-h-24 w-full max-w-5xl shrink-0 overflow-y-auto rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}
    </div>
  );
}