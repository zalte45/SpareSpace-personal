import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import messageApi from "../../../api/messageApi.js";
import { getSocket, emitWithAck } from "../../../lib/socketClient.js";
import { clearLogin, logoutUser } from "../Login/loginSlice.js";

function sortConversations(conversations) {
  return [...conversations].sort((a, b) => {
    const timeA = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
    const timeB = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
    return timeB - timeA;
  });
}

function recalcTotalUnread(conversations) {
  return conversations.reduce((sum, c) => sum + (Number(c.unreadCount) || 0), 0);
}

function normalizeConversation(c) {
  if (!c) return null;
  const conversationId = c.conversationId || c.id;
  return {
    conversationId,
    id: conversationId,
    role: c.role || "Renter",
    listing: c.listing || { id: c.listingId, title: c.listingTitle || "Storage Space" },
    otherUser: c.otherUser
      ? {
          id: c.otherUser.id,
          name: c.otherUser.name || c.otherUser.username || "User",
          email: c.otherUser.email || null,
          isOnline: Boolean(c.otherUser.isOnline),
        }
      : { id: "", name: "User", email: null, isOnline: false },
    lastMessage: c.lastMessage || null,
    lastMessageAt: c.lastMessageAt || c.lastMessage?.createdAt || null,
    unreadCount: Number(c.unreadCount) || 0,
  };
}

function mergeMessages(existing = [], incoming = [], prepend = false) {
  const map = new Map();
  const ordered = prepend ? [...incoming, ...existing] : [...existing, ...incoming];

  for (const msg of ordered) {
    if (!msg) continue;
    const id = msg.id || msg._id;
    if (!id) continue;
    const prev = map.get(id);
    map.set(id, prev ? { ...prev, ...msg } : msg);
  }

  return Array.from(map.values()).sort((a, b) => {
    const tA = new Date(a.createdAt || 0).getTime();
    const tB = new Date(b.createdAt || 0).getTime();
    if (tA !== tB) return tA - tB;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
}

export const fetchConversations = createAsyncThunk(
  "message/fetchConversations",
  async (_, { rejectWithValue }) => {
    try {
      return await messageApi.getConversations();
    } catch (error) {
      return rejectWithValue(error.message || "Failed to fetch conversations");
    }
  }
);

export const createOrGetConversation = createAsyncThunk(
  "message/createOrGetConversation",
  async (listingId, { rejectWithValue }) => {
    try {
      return await messageApi.createOrGetConversation(listingId);
    } catch (error) {
      return rejectWithValue(error.message || "Failed to open conversation");
    }
  }
);

export const fetchMessages = createAsyncThunk(
  "message/fetchMessages",
  async ({ conversationId, limit = 20, cursor = null, prepend = false }, { rejectWithValue }) => {
    try {
      const response = await messageApi.getMessages(conversationId, { limit, cursor });
      return { ...response, conversationId, prepend };
    } catch (error) {
      return rejectWithValue(error.message || "Failed to fetch messages");
    }
  }
);

export const sendMessage = createAsyncThunk(
  "message/sendMessage",
  async ({ conversationId, content, data }, { rejectWithValue }) => {
    const text = (data ?? content ?? "").trim();
    if (!conversationId || !text) {
      return rejectWithValue("Message cannot be empty.");
    }

    try {
      const socket = getSocket();
      if (socket && socket.connected) {
        try {
          const ack = await emitWithAck("send_message", {
            conversationId,
            data: text,
          });
          return { conversationId, data: ack?.data };
        } catch {
          // If socket ack times out or disconnects mid-send, fall back to REST API
          const res = await messageApi.sendMessage({ conversationId, data: text });
          return { conversationId, data: res?.data };
        }
      }

      const res = await messageApi.sendMessage({ conversationId, data: text });
      return { conversationId, data: res?.data };
    } catch (error) {
      return rejectWithValue(error.message || "Failed to send message");
    }
  }
);

export const markConversationRead = createAsyncThunk(
  "message/markConversationRead",
  async (conversationId, { rejectWithValue }) => {
    if (!conversationId) return null;
    try {
      const socket = getSocket();
      if (socket && socket.connected) {
        try {
          const ack = await emitWithAck("mark_read", { conversationId });
          return {
            conversationId,
            updatedCount: ack?.updatedCount ?? 0,
            readAt: ack?.readAt || new Date().toISOString(),
          };
        } catch {
          const res = await messageApi.markConversationRead(conversationId);
          return {
            conversationId,
            updatedCount: res?.updatedCount ?? 0,
            readAt: res?.readAt || new Date().toISOString(),
          };
        }
      }

      const res = await messageApi.markConversationRead(conversationId);
      return {
        conversationId,
        updatedCount: res?.updatedCount ?? 0,
        readAt: res?.readAt || new Date().toISOString(),
      };
    } catch (error) {
      return rejectWithValue(error.message || "Failed to mark messages as read");
    }
  }
);

const initialState = {
  conversations: [],
  totalUnreadCount: 0,
  activeConversationId: null,
  activeConversation: null,
  messagesByConversation: {},
  paginationByConversation: {},
  onlineUserIds: [],
  typingByConversation: {},
  socketConnected: false,
  socketStatus: "disconnected",
  loading: false,
  error: null,
  messagesLoading: false,
  loadingMore: false,
  messagesError: null,
  sending: false,
  sendError: null,
  createLoading: false,
  createError: null,
};

const messageSlice = createSlice({
  name: "message",
  initialState,
  reducers: {
    setActiveConversation: (state, action) => {
      const payload = action.payload;
      if (!payload) {
        state.activeConversationId = null;
        state.activeConversation = null;
        state.messagesError = null;
        state.sendError = null;
        return;
      }

      const id = typeof payload === "string" ? payload : payload.conversationId || payload.id;
      state.activeConversationId = id;
      state.activeConversation =
        typeof payload === "string"
          ? state.conversations.find((c) => c.conversationId === id) || null
          : normalizeConversation(payload);
      state.messagesError = null;
      state.sendError = null;
    },
    clearSendError: (state) => {
      state.sendError = null;
    },
    clearCreateError: (state) => {
      state.createError = null;
    },
    setSocketStatus: (state, action) => {
      state.socketStatus = action.payload;
      state.socketConnected = action.payload === "connected";
    },
    setOnlineUsers: (state, action) => {
      const ids = Array.isArray(action.payload) ? action.payload : [];
      state.onlineUserIds = Array.from(new Set(ids));
      const onlineSet = new Set(state.onlineUserIds);
      state.conversations = state.conversations.map((c) => ({
        ...c,
        otherUser: c.otherUser
          ? { ...c.otherUser, isOnline: onlineSet.has(c.otherUser.id) }
          : c.otherUser,
      }));
    },
    setUserOnline: (state, action) => {
      const userId = action.payload;
      if (!userId) return;
      if (!state.onlineUserIds.includes(userId)) {
        state.onlineUserIds.push(userId);
      }
      state.conversations = state.conversations.map((c) =>
        c.otherUser?.id === userId
          ? { ...c, otherUser: { ...c.otherUser, isOnline: true } }
          : c
      );
      if (state.activeConversation?.otherUser?.id === userId) {
        state.activeConversation = {
          ...state.activeConversation,
          otherUser: { ...state.activeConversation.otherUser, isOnline: true },
        };
      }
    },
    setUserOffline: (state, action) => {
      const userId = action.payload;
      if (!userId) return;
      state.onlineUserIds = state.onlineUserIds.filter((id) => id !== userId);
      state.conversations = state.conversations.map((c) =>
        c.otherUser?.id === userId
          ? { ...c, otherUser: { ...c.otherUser, isOnline: false } }
          : c
      );
      if (state.activeConversation?.otherUser?.id === userId) {
        state.activeConversation = {
          ...state.activeConversation,
          otherUser: { ...state.activeConversation.otherUser, isOnline: false },
        };
      }
    },
    receiveRealtimeMessage: (state, action) => {
      const { conversationId, message, listing, host, renter, currentUserId } =
        action.payload || {};
      if (!conversationId || !message) return;

      // 1. Add message into thread cache (deduplicated)
      const existingMessages = state.messagesByConversation[conversationId] || [];
      const alreadyExists = existingMessages.some((m) => m.id === message.id);
      state.messagesByConversation[conversationId] = mergeMessages(
        existingMessages,
        [message],
        false
      );

      // Clear typing indicator from sender
      if (state.typingByConversation[conversationId]) {
        state.typingByConversation[conversationId] = state.typingByConversation[
          conversationId
        ].filter((uid) => uid !== message.senderId);
      }

      // 2. Update or insert conversation summary in inbox
      const isActive = state.activeConversationId === conversationId;
      const isFromOther =
        Boolean(currentUserId) && message.senderId !== currentUserId;
      const convIndex = state.conversations.findIndex(
        (c) => c.conversationId === conversationId
      );

      if (convIndex >= 0) {
        const current = state.conversations[convIndex];
        const nextUnread =
          isFromOther && !isActive && !alreadyExists
            ? (Number(current.unreadCount) || 0) + 1
            : isActive && isFromOther
            ? 0
            : current.unreadCount;

        state.conversations[convIndex] = {
          ...current,
          lastMessage: {
            id: message.id,
            body: message.body,
            senderId: message.senderId,
            createdAt: message.createdAt,
            readAt: message.readAt || null,
          },
          lastMessageAt: message.createdAt,
          unreadCount: nextUnread,
        };
      } else {
        const isHost = host?.id && currentUserId ? host.id === currentUserId : false;
        const other = isHost ? renter : host;
        const otherId = other?.id || (isFromOther ? message.senderId : "");
        const newConv = normalizeConversation({
          conversationId,
          role: isHost ? "Host" : "Renter",
          listing: listing || { id: "", title: "Storage Space" },
          otherUser: {
            id: otherId,
            name: other?.username || other?.name || "User",
            email: other?.email || null,
            isOnline: state.onlineUserIds.includes(otherId),
          },
          lastMessage: {
            id: message.id,
            body: message.body,
            senderId: message.senderId,
            createdAt: message.createdAt,
            readAt: message.readAt || null,
          },
          lastMessageAt: message.createdAt,
          unreadCount: isFromOther && !isActive ? 1 : 0,
        });
        state.conversations.unshift(newConv);
      }

      state.conversations = sortConversations(state.conversations);
      state.totalUnreadCount = recalcTotalUnread(state.conversations);
    },
    applyMessagesRead: (state, action) => {
      const { conversationId, readerId, readAt, currentUserId } = action.payload || {};
      if (!conversationId) return;

      const timestamp = readAt || new Date().toISOString();
      const thread = state.messagesByConversation[conversationId];

      if (Array.isArray(thread)) {
        state.messagesByConversation[conversationId] = thread.map((msg) => {
          // If the other person read our messages
          if (readerId && msg.senderId !== readerId && !msg.readAt) {
            return { ...msg, readAt: timestamp };
          }
          return msg;
        });
      }

      state.conversations = state.conversations.map((c) => {
        if (c.conversationId !== conversationId) return c;

        const nextLastMessage =
          c.lastMessage && readerId && c.lastMessage.senderId !== readerId && !c.lastMessage.readAt
            ? { ...c.lastMessage, readAt: timestamp }
            : c.lastMessage;

        const nextUnread =
          currentUserId && readerId === currentUserId ? 0 : c.unreadCount;

        return {
          ...c,
          unreadCount: nextUnread,
          lastMessage: nextLastMessage,
        };
      });

      state.totalUnreadCount = recalcTotalUnread(state.conversations);
    },
    setUserTyping: (state, action) => {
      const { conversationId, userId, isTyping } = action.payload || {};
      if (!conversationId || !userId) return;
      const existing = state.typingByConversation[conversationId] || [];
      if (isTyping) {
        if (!existing.includes(userId)) {
          state.typingByConversation[conversationId] = [...existing, userId];
        }
      } else {
        state.typingByConversation[conversationId] = existing.filter(
          (id) => id !== userId
        );
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch conversations
      .addCase(fetchConversations.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchConversations.fulfilled, (state, action) => {
        state.loading = false;
        const list =
          action.payload?.conversation ||
          action.payload?.conversations ||
          [];
        const onlineSet = new Set(state.onlineUserIds);
        const normalized = list.map((item) => {
          const conv = normalizeConversation(item);
          if (conv.otherUser?.id && onlineSet.has(conv.otherUser.id)) {
            conv.otherUser.isOnline = true;
          } else if (conv.otherUser?.isOnline && conv.otherUser?.id) {
            state.onlineUserIds.push(conv.otherUser.id);
          }
          return conv;
        });

        state.onlineUserIds = Array.from(new Set(state.onlineUserIds));
        state.conversations = sortConversations(normalized);
        state.totalUnreadCount =
          typeof action.payload?.totalUnreadCount === "number"
            ? action.payload.totalUnreadCount
            : recalcTotalUnread(state.conversations);

        if (state.activeConversationId) {
          const updated = state.conversations.find(
            (c) => c.conversationId === state.activeConversationId
          );
          if (updated) {
            state.activeConversation = updated;
          }
        }
      })
      .addCase(fetchConversations.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to load conversations";
      })

      // Create or get conversation from listing
      .addCase(createOrGetConversation.pending, (state) => {
        state.createLoading = true;
        state.createError = null;
      })
      .addCase(createOrGetConversation.fulfilled, (state, action) => {
        state.createLoading = false;
        const conv = normalizeConversation(action.payload?.conversation);
        if (!conv) return;

        const existingIndex = state.conversations.findIndex(
          (c) => c.conversationId === conv.conversationId
        );
        if (existingIndex >= 0) {
          state.conversations[existingIndex] = {
            ...state.conversations[existingIndex],
            ...conv,
          };
        } else {
          state.conversations.unshift(conv);
        }
        state.conversations = sortConversations(state.conversations);
        state.activeConversationId = conv.conversationId;
        state.activeConversation = conv;
        state.totalUnreadCount = recalcTotalUnread(state.conversations);
      })
      .addCase(createOrGetConversation.rejected, (state, action) => {
        state.createLoading = false;
        state.createError = action.payload || "Could not start conversation";
      })

      // Fetch messages (initial & cursor pagination)
      .addCase(fetchMessages.pending, (state, action) => {
        if (action.meta.arg?.prepend) {
          state.loadingMore = true;
        } else {
          state.messagesLoading = true;
          state.messagesError = null;
        }
      })
      .addCase(fetchMessages.fulfilled, (state, action) => {
        const { conversationId, messages = [], pagination, otherUser, role, prepend } =
          action.payload || {};

        if (prepend) {
          state.loadingMore = false;
        } else {
          state.messagesLoading = false;
        }

        const existing = state.messagesByConversation[conversationId] || [];
        state.messagesByConversation[conversationId] = mergeMessages(
          existing,
          messages,
          Boolean(prepend)
        );

        state.paginationByConversation[conversationId] = pagination || {
          limit: 20,
          hasMore: false,
          nextCursor: null,
        };

        // Sync online state & metadata from thread response
        if (otherUser?.id) {
          if (otherUser.isOnline && !state.onlineUserIds.includes(otherUser.id)) {
            state.onlineUserIds.push(otherUser.id);
          }
          const idx = state.conversations.findIndex(
            (c) => c.conversationId === conversationId
          );
          if (idx >= 0) {
            state.conversations[idx] = {
              ...state.conversations[idx],
              role: role || state.conversations[idx].role,
              otherUser: {
                ...state.conversations[idx].otherUser,
                ...otherUser,
                isOnline:
                  state.onlineUserIds.includes(otherUser.id) ||
                  Boolean(otherUser.isOnline),
              },
            };
          }
          if (state.activeConversationId === conversationId && state.activeConversation) {
            state.activeConversation = {
              ...state.activeConversation,
              role: role || state.activeConversation.role,
              otherUser: {
                ...state.activeConversation.otherUser,
                ...otherUser,
                isOnline:
                  state.onlineUserIds.includes(otherUser.id) ||
                  Boolean(otherUser.isOnline),
              },
            };
          }
        }
      })
      .addCase(fetchMessages.rejected, (state, action) => {
        if (action.meta.arg?.prepend) {
          state.loadingMore = false;
        } else {
          state.messagesLoading = false;
        }
        state.messagesError = action.payload || "Failed to load messages";
      })

      // Send message
      .addCase(sendMessage.pending, (state) => {
        state.sending = true;
        state.sendError = null;
      })
      .addCase(sendMessage.fulfilled, (state, action) => {
        state.sending = false;
        const { conversationId, data: message } = action.payload || {};
        if (!conversationId || !message) return;

        const existing = state.messagesByConversation[conversationId] || [];
        state.messagesByConversation[conversationId] = mergeMessages(
          existing,
          [message],
          false
        );

        const idx = state.conversations.findIndex(
          (c) => c.conversationId === conversationId
        );
        if (idx >= 0) {
          state.conversations[idx] = {
            ...state.conversations[idx],
            lastMessage: {
              id: message.id,
              body: message.body,
              senderId: message.senderId,
              createdAt: message.createdAt,
              readAt: message.readAt || null,
            },
            lastMessageAt: message.createdAt,
          };
          state.conversations = sortConversations(state.conversations);
        }
      })
      .addCase(sendMessage.rejected, (state, action) => {
        state.sending = false;
        state.sendError = action.payload || "Failed to send message";
      })

      // Mark read
      .addCase(markConversationRead.fulfilled, (state, action) => {
        if (!action.payload) return;
        const { conversationId } = action.payload;
        state.conversations = state.conversations.map((c) =>
          c.conversationId === conversationId ? { ...c, unreadCount: 0 } : c
        );
        state.totalUnreadCount = recalcTotalUnread(state.conversations);
      })

      // Reset on logout / session expiration
      .addCase(clearLogin, () => ({ ...initialState }))
      .addCase(logoutUser.fulfilled, () => ({ ...initialState }))
      .addCase(logoutUser.rejected, () => ({ ...initialState }));
  },
});

export const {
  setActiveConversation,
  clearSendError,
  clearCreateError,
  setSocketStatus,
  setOnlineUsers,
  setUserOnline,
  setUserOffline,
  receiveRealtimeMessage,
  applyMessagesRead,
  setUserTyping,
} = messageSlice.actions;

export default messageSlice.reducer;
