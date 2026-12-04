import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { CheckCheck, MessageSquare, Paperclip, Search, Send } from 'lucide-react';
import { messageAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingSpinner } from '../components/LoadingState';
import { extractErrorMessage, formatTime, getInitials } from '../utils/formatters';

export default function MessagesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [loadingConvs, setLoadingConvs] = useState(true);
  const [conversations, setConversations] = useState([]);
  const [searchQ, setSearchQ] = useState('');
  const [activeConvId, setActiveConvId] = useState(searchParams.get('conversationId') || '');

  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [showAttach, setShowAttach] = useState(false);
  const [sending, setSending] = useState(false);

  const socketRef = useRef(null);
  const bottomRef = useRef(null);

  const loadConversations = useCallback(async (query = '') => {
    try {
      const { data } = await messageAPI.listConversations(query ? { q: query } : {});
      const list = data.conversations || [];
      setConversations(list);
      setActiveConvId((prev) => prev || list[0]?._id || '');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoadingConvs(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const loadMessages = useCallback(async (convId) => {
    if (!convId) return;
    setLoadingMsgs(true);
    try {
      const { data } = await messageAPI.getMessages(convId);
      setMessages(data.messages || []);
      setConversations((prev) =>
        prev.map((c) => (c._id === convId ? { ...c, unreadCount: 0 } : c))
      );
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoadingMsgs(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (activeConvId) {
      loadMessages(activeConvId);
    }
  }, [activeConvId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Real-time Socket.IO connection
  useEffect(() => {
    const token = localStorage.getItem('freelancer_token');
    if (!token) return;

    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    const socket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('message:new', ({ conversationId, message }) => {
      if (conversationId === activeConvId) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === message._id)) return prev;
          return [...prev, message];
        });
      }
      loadConversations(searchQ);
    });

    socket.on('presence:update', ({ userId, online }) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.otherParticipant?._id === userId
            ? { ...c, otherParticipant: { ...c.otherParticipant, isOnline: online } }
            : c
        )
      );
    });

    return () => {
      socket.disconnect();
    };
  }, [activeConvId, loadConversations, searchQ]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !activeConvId) return;
    socket.emit('conversation:join', activeConvId);
    return () => {
      socket.emit('conversation:leave', activeConvId);
    };
  }, [activeConvId]);

  const handleSelectConversation = (convId) => {
    setActiveConvId(convId);
    setSearchParams({ conversationId: convId });
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activeConvId) return;
    const cleanText = text.trim();
    const attachments =
      attachmentUrl.trim() && attachmentName.trim()
        ? [{ name: attachmentName.trim(), url: attachmentUrl.trim(), mimeType: 'application/octet-stream' }]
        : [];

    if (!cleanText && !attachments.length) return;

    setSending(true);
    try {
      const { data } = await messageAPI.sendMessage(activeConvId, {
        text: cleanText,
        attachments,
      });
      setMessages((prev) => {
        if (prev.some((m) => m._id === data.message._id)) return prev;
        return [...prev, data.message];
      });
      setText('');
      setAttachmentUrl('');
      setAttachmentName('');
      setShowAttach(false);
      loadConversations(searchQ);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSending(false);
    }
  };

  const activeConv = conversations.find((c) => c._id === activeConvId);

  if (loadingConvs) return <LoadingSpinner label="Loading your messages..." />;

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-header">
          <div>
            <h1 className="page-title">Messages</h1>
            <p className="page-subtitle">
              Real-time, participant-authorized conversations linked to your projects and services.
            </p>
          </div>
        </div>

        {conversations.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="No conversations yet"
            description="Start a conversation from any Freelancer Profile, Proposal, or Service listing."
            action={
              <Link to="/freelancers" className="btn btn-primary">
                Discover Talent
              </Link>
            }
          />
        ) : (
          <div className="messages-layout">
            {/* Sidebar */}
            <aside className="card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loadConversations(searchQ);
                }}
                style={{ padding: 12, borderBottom: '1px solid var(--border)', display: 'flex', gap: 6 }}
              >
                <input
                  type="text"
                  className="form-control"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Search conversations..."
                  aria-label="Search conversations"
                />
                <button type="submit" className="btn btn-secondary btn-sm" aria-label="Search">
                  <Search size={15} />
                </button>
              </form>

              <div style={{ overflowY: 'auto', maxHeight: 500 }}>
                {conversations.map((conv) => {
                  const other = conv.otherParticipant || {};
                  const isActive = conv._id === activeConvId;
                  return (
                    <div
                      key={conv._id}
                      role="button"
                      tabIndex={0}
                      className={`msg-thread-item ${isActive ? 'active' : ''}`}
                      onClick={() => handleSelectConversation(conv._id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') handleSelectConversation(conv._id);
                      }}
                    >
                      {other.profileImage ? (
                        <img src={other.profileImage} alt={other.name} className="avatar" />
                      ) : (
                        <div className="avatar">{getInitials(other.name)}</div>
                      )}
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <strong style={{ fontSize: '0.9rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            {other.name || 'User'}
                            {other.isOnline && <span className="presence-dot" title="Online now" />}
                          </strong>
                          {conv.unreadCount > 0 && (
                            <span className="badge badge-accent">{conv.unreadCount}</span>
                          )}
                        </div>
                        {conv.projectId?.title && (
                          <div style={{ fontSize: '0.74rem', color: 'var(--accent)', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {conv.projectId.title}
                          </div>
                        )}
                        <div style={{ fontSize: '0.8rem', color: 'var(--slate-500)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {conv.lastMessageText || 'No messages yet'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Chat Thread */}
            <div className="card" style={{ padding: 0, display: 'flex', flexDirection: 'column', minHeight: 540 }}>
              {activeConv ? (
                <>
                  <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                        {activeConv.otherParticipant?.name}
                        {activeConv.otherParticipant?.isOnline && (
                          <span style={{ fontSize: '0.75rem', color: 'var(--teal)', fontWeight: 600 }}>
                            • Online
                          </span>
                        )}
                      </div>
                      {activeConv.projectId && (
                        <Link
                          to={`/projects/${activeConv.projectId._id}`}
                          style={{ fontSize: '0.8rem', color: 'var(--accent)', fontWeight: 600 }}
                        >
                          Project: {activeConv.projectId.title}
                        </Link>
                      )}
                    </div>
                    <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>
                      {activeConv.otherParticipant?.role}
                    </span>
                  </div>

                  <div style={{ flex: 1, overflowY: 'auto', padding: 18, display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--canvas)', maxHeight: 420 }}>
                    {loadingMsgs ? (
                      <LoadingSpinner label="Loading messages..." />
                    ) : messages.length === 0 ? (
                      <p style={{ textAlign: 'center', color: 'var(--slate-500)', margin: 'auto' }}>
                        Send the first message to kick off your conversation.
                      </p>
                    ) : (
                      messages.map((m) => {
                        const isMine = m.senderId?._id === user._id || m.senderId === user._id;
                        return (
                          <div
                            key={m._id}
                            className={`chat-bubble ${isMine ? 'user' : 'assistant'}`}
                            style={{ maxWidth: '75%' }}
                          >
                            {m.text && <div>{m.text}</div>}
                            {m.attachments?.length > 0 && (
                              <div style={{ marginTop: 6, display: 'grid', gap: 4 }}>
                                {m.attachments.map((att, idx) => (
                                  <a
                                    key={idx}
                                    href={att.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{
                                      fontSize: '0.8rem',
                                      textDecoration: 'underline',
                                      color: isMine ? '#dbeafe' : 'var(--accent)',
                                    }}
                                  >
                                    📎 {att.name}
                                  </a>
                                ))}
                              </div>
                            )}
                            <div
                              style={{
                                fontSize: '0.7rem',
                                opacity: 0.78,
                                marginTop: 4,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'flex-end',
                                gap: 4,
                              }}
                            >
                              <span>{formatTime(m.createdAt)}</span>
                              {isMine && m.readBy?.length > 1 && <CheckCheck size={12} />}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={bottomRef} />
                  </div>

                  <form onSubmit={handleSend} style={{ padding: 14, borderTop: '1px solid var(--border)', display: 'grid', gap: 8 }}>
                    {showAttach && (
                      <div className="grid-2" style={{ gap: 8 }}>
                        <input
                          type="text"
                          className="form-control"
                          value={attachmentName}
                          onChange={(e) => setAttachmentName(e.target.value)}
                          placeholder="Attachment label (e.g. Spec.pdf)"
                        />
                        <input
                          type="url"
                          className="form-control"
                          value={attachmentUrl}
                          onChange={(e) => setAttachmentUrl(e.target.value)}
                          placeholder="https://... safe file URL"
                        />
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setShowAttach((prev) => !prev)}
                        title="Add attachment link"
                        aria-label="Toggle attachment"
                      >
                        <Paperclip size={16} />
                      </button>
                      <input
                        type="text"
                        className="form-control"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder="Write a message..."
                        aria-label="Message text"
                      />
                      <button type="submit" className="btn btn-primary" disabled={sending}>
                        <Send size={15} />
                        {sending ? 'Sending...' : 'Send'}
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <div className="center-state">Select a conversation to view messages.</div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
