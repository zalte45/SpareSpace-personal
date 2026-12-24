import { describe, test } from "node:test";
import assert from "node:assert/strict";

import messageReducer, {
  setActiveConversation,
  setOnlineUsers,
  setUserOnline,
  setUserOffline,
  receiveRealtimeMessage,
  applyMessagesRead,
  fetchConversations,
  fetchMessages,
} from "../src/redux/features/Message/messageSlice.js";

function createInitialState() {
  return messageReducer(undefined, { type: "@@INIT" });
}

describe("Chat messageSlice real-time state management", () => {
  test("1. fetchConversations populates sorted inbox, unread totals, and online flags", () => {
    const state = messageReducer(
      createInitialState(),
      fetchConversations.fulfilled(
        {
          totalUnreadCount: 3,
          conversation: [
            {
              conversationId: "c1",
              role: "Renter",
              listing: { id: "l1", title: "Older Listing" },
              otherUser: { id: "u2", name: "Anita", isOnline: false },
              lastMessage: {
                id: "m1",
                body: "Hello",
                senderId: "u2",
                createdAt: "2026-12-20T10:00:00.000Z",
                readAt: null,
              },
              lastMessageAt: "2026-12-20T10:00:00.000Z",
              unreadCount: 1,
            },
            {
              conversationId: "c2",
              role: "Host",
              listing: { id: "l2", title: "Newer Listing" },
              otherUser: { id: "u3", name: "Rajesh", isOnline: true },
              lastMessage: {
                id: "m2",
                body: "Available?",
                senderId: "u3",
                createdAt: "2026-12-24T10:00:00.000Z",
                readAt: null,
              },
              lastMessageAt: "2026-12-24T10:00:00.000Z",
              unreadCount: 2,
            },
          ],
        },
        "req1",
        undefined
      )
    );

    assert.equal(state.conversations.length, 2);
    assert.equal(state.conversations[0].conversationId, "c2");
    assert.equal(state.conversations[1].conversationId, "c1");
    assert.equal(state.totalUnreadCount, 3);
    assert.equal(state.conversations[0].otherUser.isOnline, true);
    assert.equal(state.onlineUserIds.includes("u3"), true);
  });

  test("2. receiveRealtimeMessage deduplicates, updates preview, sorts inbox, and increments unread when inactive", () => {
    let state = messageReducer(
      createInitialState(),
      fetchConversations.fulfilled(
        {
          totalUnreadCount: 0,
          conversation: [
            {
              conversationId: "c1",
              role: "Renter",
              listing: { id: "l1", title: "Garage" },
              otherUser: { id: "host1", name: "Host One", isOnline: true },
              lastMessage: null,
              lastMessageAt: null,
              unreadCount: 0,
            },
          ],
        },
        "req1",
        undefined
      )
    );

    const incoming = {
      conversationId: "c1",
      currentUserId: "renter1",
      message: {
        id: "m10",
        conversationId: "c1",
        senderId: "host1",
        body: "Yes, move-in is ready!",
        createdAt: "2026-12-24T12:00:00.000Z",
        readAt: null,
      },
    };

    state = messageReducer(state, receiveRealtimeMessage(incoming));
    assert.equal(state.messagesByConversation.c1.length, 1);
    assert.equal(state.conversations[0].lastMessage.body, "Yes, move-in is ready!");
    assert.equal(state.conversations[0].unreadCount, 1);
    assert.equal(state.totalUnreadCount, 1);

    // Duplicate delivery should NOT double-count unread or duplicate message
    state = messageReducer(state, receiveRealtimeMessage(incoming));
    assert.equal(state.messagesByConversation.c1.length, 1);
    assert.equal(state.conversations[0].unreadCount, 1);
    assert.equal(state.totalUnreadCount, 1);
  });

  test("3. receiveRealtimeMessage creates new conversation preview when arriving for unknown thread", () => {
    const state = messageReducer(
      createInitialState(),
      receiveRealtimeMessage({
        conversationId: "c-new",
        currentUserId: "host1",
        listing: { id: "l9", title: "Dry Basement" },
        host: { id: "host1", username: "Host" },
        renter: { id: "renter9", username: "Priya", email: "priya@test.com" },
        message: {
          id: "m-first",
          conversationId: "c-new",
          senderId: "renter9",
          body: "Hi, is CCTV included?",
          createdAt: "2026-12-24T12:05:00.000Z",
          readAt: null,
        },
      })
    );

    assert.equal(state.conversations.length, 1);
    assert.equal(state.conversations[0].conversationId, "c-new");
    assert.equal(state.conversations[0].otherUser.name, "Priya");
    assert.equal(state.conversations[0].unreadCount, 1);
    assert.equal(state.totalUnreadCount, 1);
  });

  test("4. applyMessagesRead updates read receipts on sender messages and resets unread count on reader tab", () => {
    let state = messageReducer(
      createInitialState(),
      receiveRealtimeMessage({
        conversationId: "c1",
        currentUserId: "me",
        host: { id: "other", username: "Other" },
        renter: { id: "me", username: "Me" },
        message: {
          id: "m1",
          conversationId: "c1",
          senderId: "me",
          body: "Checking in",
          createdAt: "2026-12-24T12:00:00.000Z",
          readAt: null,
        },
      })
    );

    state = messageReducer(state, setActiveConversation("c1"));
    const readTimestamp = "2026-12-24T12:01:00.000Z";
    state = messageReducer(
      state,
      applyMessagesRead({
        conversationId: "c1",
        readerId: "other",
        readAt: readTimestamp,
        currentUserId: "me",
      })
    );

    assert.equal(state.messagesByConversation.c1[0].readAt, readTimestamp);
    assert.equal(state.conversations[0].lastMessage.readAt, readTimestamp);
  });

  test("5. Cursor pagination prepends older messages cleanly without duplicates", () => {
    let state = messageReducer(
      createInitialState(),
      fetchMessages.fulfilled(
        {
          conversationId: "c1",
          prepend: false,
          messages: [
            { id: "m2", senderId: "u1", body: "Second", createdAt: "2026-12-24T12:02:00.000Z" },
            { id: "m3", senderId: "u2", body: "Third", createdAt: "2026-12-24T12:03:00.000Z" },
          ],
          pagination: { limit: 2, hasMore: true, nextCursor: "m2" },
        },
        "req1",
        { conversationId: "c1", prepend: false }
      )
    );

    state = messageReducer(
      state,
      fetchMessages.fulfilled(
        {
          conversationId: "c1",
          prepend: true,
          messages: [
            { id: "m1", senderId: "u2", body: "First", createdAt: "2026-12-24T12:01:00.000Z" },
            { id: "m2", senderId: "u1", body: "Second", createdAt: "2026-12-24T12:02:00.000Z" },
          ],
          pagination: { limit: 2, hasMore: false, nextCursor: null },
        },
        "req2",
        { conversationId: "c1", cursor: "m2", prepend: true }
      )
    );

    assert.deepEqual(
      state.messagesByConversation.c1.map((m) => m.id),
      ["m1", "m2", "m3"]
    );
    assert.equal(state.paginationByConversation.c1.hasMore, false);
  });

  test("6. Online/offline presence updates conversation indicators accurately", () => {
    let state = messageReducer(
      createInitialState(),
      fetchConversations.fulfilled(
        {
          conversation: [
            {
              conversationId: "c1",
              otherUser: { id: "u2", name: "Anita", isOnline: false },
              listing: { id: "l1", title: "Vault" },
              unreadCount: 0,
            },
          ],
        },
        "req1",
        undefined
      )
    );

    state = messageReducer(state, setOnlineUsers(["u9"]));
    assert.equal(state.conversations[0].otherUser.isOnline, false);

    state = messageReducer(state, setUserOnline("u2"));
    assert.equal(state.conversations[0].otherUser.isOnline, true);

    state = messageReducer(state, setUserOffline("u2"));
    assert.equal(state.conversations[0].otherUser.isOnline, false);
  });
});
