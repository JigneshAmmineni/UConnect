const { Server } = require('socket.io');

const store = require('./store');
const { verifyToken } = require('./controllers/auth');

// Room naming: one room per channel ("channel:<id>") for message fan-out,
// and one room per user ("user:<id>") so we can notify a user on every
// device/tab they have open (e.g. when they are added to a new channel).
const channelRoom = (channelId) => `channel:${channelId}`;
const userRoom = (userId) => `user:${userId}`;

// Attach member display names so the client can label direct messages
const decorate = (channel) => ({
    ...channel,
    memberNames: channel.members.map((memberId) => {
        const user = store.findUserById(memberId);
        return { id: memberId, fullName: user ? user.fullName : 'Unknown' };
    }),
});

const initSocket = (httpServer, corsOrigin) => {
    const io = new Server(httpServer, {
        cors: { origin: corsOrigin, methods: ['GET', 'POST'] },
        // Heartbeat tuning: a dead connection is detected within ~25s and the
        // client's reconnection logic takes over.
        pingInterval: 20000,
        pingTimeout: 5000,
    });

    // Authenticate every connection with the same JWT issued at login.
    io.use((socket, next) => {
        try {
            const { token } = socket.handshake.auth;
            const payload = verifyToken(token);
            const user = store.findUserById(payload.userId);
            if (!user) return next(new Error('Unknown user'));
            socket.user = { id: user.id, username: user.username, fullName: user.fullName, avatarURL: user.avatarURL };
            next();
        } catch (err) {
            next(new Error('Authentication failed'));
        }
    });

    // Number of distinct users online in a channel room
    const onlineCount = async (channelId) => {
        const sockets = await io.in(channelRoom(channelId)).fetchSockets();
        return new Set(sockets.map((s) => s.user.id)).size;
    };

    const broadcastPresence = async (channelId) => {
        io.to(channelRoom(channelId)).emit('presence:update', {
            channelId,
            online: await onlineCount(channelId),
        });
    };

    io.on('connection', (socket) => {
        const me = socket.user;

        socket.join(userRoom(me.id));

        // Join the rooms of every channel the user belongs to. Because this
        // runs on every (re)connection, a client that dropped and reconnected
        // is automatically re-subscribed to all of its channels.
        const myChannels = store.listChannelsForUser(me.id);
        myChannels.forEach((c) => socket.join(channelRoom(c.id)));
        myChannels.forEach((c) => broadcastPresence(c.id));

        socket.on('channels:list', (cb) => {
            cb(store.listChannelsForUser(me.id).map(decorate));
        });

        socket.on('users:list', (cb) => {
            cb(store.listUsers().filter((u) => u.id !== me.id));
        });

        socket.on('channel:create', ({ name, type, members }, cb) => {
            // Reuse an existing 1:1 DM instead of creating a duplicate
            if (type === 'messaging' && members.length === 1) {
                const existing = store.findDirectChannel(me.id, members[0]);
                if (existing) return cb(decorate(existing));
            }

            const channel = store.createChannel({
                name,
                type,
                members: [me.id, ...members],
                createdBy: me.id,
            });

            // Subscribe every online socket of every member to the new room
            const decorated = decorate(channel);

            channel.members.forEach((memberId) => {
                io.in(userRoom(memberId)).socketsJoin(channelRoom(channel.id));
                io.to(userRoom(memberId)).emit('channel:new', decorated);
            });

            cb(decorated);
        });

        socket.on('channel:update', ({ channelId, name, addMembers }, cb) => {
            const channel = store.updateChannel(channelId, { name, addMembers });
            if (!channel) return cb(null);

            const decorated = decorate(channel);

            (addMembers || []).forEach((memberId) => {
                io.in(userRoom(memberId)).socketsJoin(channelRoom(channel.id));
                io.to(userRoom(memberId)).emit('channel:new', decorated);
            });

            io.to(channelRoom(channel.id)).emit('channel:updated', decorated);
            cb(decorated);
        });

        // `since` supports reconnection resync: the client sends the timestamp
        // of the last message it saw and receives only what it missed.
        socket.on('messages:list', ({ channelId, since }, cb) => {
            const channel = store.findChannelById(channelId);
            if (!channel || !channel.members.includes(me.id)) return cb([]);
            cb(store.listMessages(channelId, since));
        });

        socket.on('message:send', ({ channelId, text }, cb) => {
            const channel = store.findChannelById(channelId);
            if (!channel || !channel.members.includes(me.id) || !text?.trim()) {
                return cb && cb(null);
            }

            const message = store.createMessage({ channelId, userId: me.id, text: text.trim() });

            io.to(channelRoom(channelId)).emit('message:new', message);
            if (cb) cb(message);
        });

        // Typing indicators: relay to everyone else in the channel room.
        // The client is responsible for debouncing typing:stop.
        socket.on('typing:start', ({ channelId }) => {
            socket.to(channelRoom(channelId)).emit('typing', {
                channelId,
                userId: me.id,
                fullName: me.fullName,
                isTyping: true,
            });
        });

        socket.on('typing:stop', ({ channelId }) => {
            socket.to(channelRoom(channelId)).emit('typing', {
                channelId,
                userId: me.id,
                fullName: me.fullName,
                isTyping: false,
            });
        });

        socket.on('disconnect', () => {
            store.listChannelsForUser(me.id).forEach((c) => broadcastPresence(c.id));
        });
    });

    return io;
};

module.exports = { initSocket };
