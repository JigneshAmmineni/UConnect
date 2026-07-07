import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import Cookies from 'universal-cookie';

const cookies = new Cookies();

// In production the client is served by nginx on the same origin, which also
// proxies /socket.io and /auth to the backend. In development the backend
// runs separately on :8000.
export const SERVER_URL =
    process.env.REACT_APP_SERVER_URL ||
    (process.env.NODE_ENV === 'production' ? window.location.origin : 'http://localhost:8000');

const ChatContext = createContext(null);

export const useChat = () => useContext(ChatContext);

export const ChatProvider = ({ children }) => {
    const user = useMemo(
        () => ({
            id: cookies.get('userId'),
            username: cookies.get('username'),
            fullName: cookies.get('fullName'),
            avatarURL: cookies.get('avatarURL'),
        }),
        []
    );

    const [connected, setConnected] = useState(false);
    const [channels, setChannels] = useState([]);
    const [activeChannelId, setActiveChannelId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [typingUsers, setTypingUsers] = useState({}); // userId -> fullName
    const [onlineCounts, setOnlineCounts] = useState({}); // channelId -> count

    const socketRef = useRef(null);
    const activeChannelIdRef = useRef(null);
    const lastMessageAtRef = useRef(null); // timestamp of newest message seen in the active channel

    activeChannelIdRef.current = activeChannelId;

    useEffect(() => {
        // Automatic reconnection: retry forever with exponential backoff
        // (1s -> 10s max, with jitter so many clients don't stampede at once).
        const socket = io(SERVER_URL, {
            auth: { token: cookies.get('token') },
            reconnection: true,
            reconnectionAttempts: Infinity,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 10000,
            randomizationFactor: 0.5,
        });
        socketRef.current = socket;

        socket.on('connect', () => {
            setConnected(true);

            // Refresh the channel list on every (re)connect
            socket.emit('channels:list', (list) => setChannels(list));

            // Resync: fetch anything sent while we were disconnected. The
            // server re-joined us to our rooms during the handshake; this
            // fills the gap in the message history.
            const channelId = activeChannelIdRef.current;
            if (channelId && lastMessageAtRef.current) {
                socket.emit('messages:list', { channelId, since: lastMessageAtRef.current }, (missed) => {
                    if (missed.length) {
                        setMessages((prev) => [...prev, ...missed.filter((m) => !prev.some((p) => p.id === m.id))]);
                        lastMessageAtRef.current = missed[missed.length - 1].createdAt;
                    }
                });
            }
        });

        socket.on('disconnect', () => {
            setConnected(false);
            setTypingUsers({});
        });

        socket.on('connect_error', (err) => {
            // An invalid/expired token can never succeed - force re-login
            if (err.message === 'Authentication failed') {
                socket.disconnect();
                cookies.remove('token');
                window.location.reload();
            }
        });

        socket.on('message:new', (message) => {
            if (message.channelId === activeChannelIdRef.current) {
                setMessages((prev) => (prev.some((p) => p.id === message.id) ? prev : [...prev, message]));
                lastMessageAtRef.current = message.createdAt;
            }
        });

        socket.on('channel:new', (channel) => {
            setChannels((prev) => (prev.some((c) => c.id === channel.id) ? prev : [...prev, channel]));
        });

        socket.on('channel:updated', (channel) => {
            setChannels((prev) => prev.map((c) => (c.id === channel.id ? channel : c)));
        });

        socket.on('typing', ({ channelId, userId, fullName, isTyping }) => {
            if (channelId !== activeChannelIdRef.current) return;
            setTypingUsers((prev) => {
                const next = { ...prev };
                if (isTyping) next[userId] = fullName;
                else delete next[userId];
                return next;
            });
        });

        socket.on('presence:update', ({ channelId, online }) => {
            setOnlineCounts((prev) => ({ ...prev, [channelId]: online }));
        });

        return () => socket.disconnect();
    }, []);

    // Load message history whenever the active channel changes
    useEffect(() => {
        setMessages([]);
        setTypingUsers({});
        lastMessageAtRef.current = null;

        if (!activeChannelId) return;

        socketRef.current.emit('messages:list', { channelId: activeChannelId }, (history) => {
            setMessages(history);
            if (history.length) lastMessageAtRef.current = history[history.length - 1].createdAt;
        });
    }, [activeChannelId]);

    const sendMessage = (text) => {
        if (!activeChannelId) return;
        socketRef.current.emit('message:send', { channelId: activeChannelId, text });
    };

    const startTyping = () => {
        if (activeChannelId) socketRef.current.emit('typing:start', { channelId: activeChannelId });
    };

    const stopTyping = () => {
        if (activeChannelId) socketRef.current.emit('typing:stop', { channelId: activeChannelId });
    };

    const createChannel = ({ name, type, members }) =>
        new Promise((resolve) => {
            socketRef.current.emit('channel:create', { name, type, members }, (channel) => {
                if (channel) {
                    setChannels((prev) => (prev.some((c) => c.id === channel.id) ? prev : [...prev, channel]));
                    setActiveChannelId(channel.id);
                }
                resolve(channel);
            });
        });

    const updateChannel = ({ channelId, name, addMembers }) =>
        new Promise((resolve) => {
            socketRef.current.emit('channel:update', { channelId, name, addMembers }, resolve);
        });

    const listUsers = () =>
        new Promise((resolve) => {
            socketRef.current.emit('users:list', resolve);
        });

    const activeChannel = channels.find((c) => c.id === activeChannelId) || null;

    const value = {
        user,
        connected,
        channels,
        activeChannel,
        setActiveChannelId,
        messages,
        typingUsers,
        onlineCounts,
        sendMessage,
        startTyping,
        stopTyping,
        createChannel,
        updateChannel,
        listUsers,
    };

    return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};

export default ChatContext;
