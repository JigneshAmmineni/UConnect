const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Simple JSON-file-backed store. Data lives in server/data/db.json so the
// app has no external database dependency. Writes are debounced to avoid
// hammering the disk on every message.
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let db = { users: [], channels: [], messages: [] };
let saveTimer = null;

const load = () => {
    if (fs.existsSync(DB_FILE)) {
        db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    }
};

const save = () => {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
        saveTimer = null;
        fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
    }, 100);
};

const id = () => crypto.randomBytes(16).toString('hex');

// --- Users ---

const createUser = ({ username, fullName, hashedPassword, phoneNumber, avatarURL }) => {
    const user = {
        id: id(),
        username,
        fullName,
        hashedPassword,
        phoneNumber,
        avatarURL,
        createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    save();
    return user;
};

const findUserByUsername = (username) => db.users.find((u) => u.username === username);

const findUserById = (userId) => db.users.find((u) => u.id === userId);

const listUsers = () => db.users.map(({ hashedPassword, phoneNumber, ...publicUser }) => publicUser);

// --- Channels ---

const createChannel = ({ name, type, members, createdBy }) => {
    const channel = {
        id: id(),
        name,
        type, // 'team' (class community) or 'messaging' (direct message)
        members: [...new Set(members)],
        createdBy,
        createdAt: new Date().toISOString(),
    };
    db.channels.push(channel);
    save();
    return channel;
};

const findChannelById = (channelId) => db.channels.find((c) => c.id === channelId);

const listChannelsForUser = (userId) => db.channels.filter((c) => c.members.includes(userId));

const updateChannel = (channelId, { name, addMembers }) => {
    const channel = findChannelById(channelId);
    if (!channel) return null;
    if (name) channel.name = name;
    if (addMembers && addMembers.length) {
        channel.members = [...new Set([...channel.members, ...addMembers])];
    }
    save();
    return channel;
};

// Find an existing 1:1 messaging channel between two users
const findDirectChannel = (userIdA, userIdB) =>
    db.channels.find(
        (c) =>
            c.type === 'messaging' &&
            c.members.length === 2 &&
            c.members.includes(userIdA) &&
            c.members.includes(userIdB)
    );

// --- Messages ---

const createMessage = ({ channelId, userId, text }) => {
    const user = findUserById(userId);
    const message = {
        id: id(),
        channelId,
        userId,
        username: user ? user.username : 'unknown',
        fullName: user ? user.fullName : 'Unknown',
        avatarURL: user ? user.avatarURL : '',
        text,
        createdAt: new Date().toISOString(),
    };
    db.messages.push(message);
    save();
    return message;
};

// `since` (ISO timestamp) lets a reconnecting client fetch only what it missed
const listMessages = (channelId, since) =>
    db.messages.filter(
        (m) => m.channelId === channelId && (!since || m.createdAt > since)
    );

load();

module.exports = {
    createUser,
    findUserByUsername,
    findUserById,
    listUsers,
    createChannel,
    findChannelById,
    listChannelsForUser,
    updateChannel,
    findDirectChannel,
    createMessage,
    listMessages,
};
