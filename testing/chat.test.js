// End-to-end test of the Socket.io layer: boots the real server on an
// ephemeral port, signs up two users over HTTP, connects two socket clients,
// and exercises channel creation, messaging, and typing indicators.

const os = require('os');
const path = require('path');
const fs = require('fs');

process.env.JWT_SECRET = 'test-secret';
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'uconnect-test-'));

const { io } = require('socket.io-client');
const { server } = require('../server/index');

let baseUrl;
const sockets = [];

const signup = async (username, fullName) => {
    const res = await fetch(`${baseUrl}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, fullName, password: 'password123' }),
    });
    return res.json();
};

const connect = (token) => {
    const socket = io(baseUrl, { auth: { token }, transports: ['websocket'] });
    sockets.push(socket);
    return new Promise((resolve, reject) => {
        socket.on('connect', () => resolve(socket));
        socket.on('connect_error', reject);
    });
};

const emitWithAck = (socket, event, payload) =>
    new Promise((resolve) => socket.emit(event, payload, resolve));

const waitFor = (socket, event) =>
    new Promise((resolve) => socket.once(event, resolve));

beforeAll(async () => {
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://localhost:${server.address().port}`;
});

afterAll((done) => {
    sockets.forEach((s) => s.disconnect());
    server.close(done);
});

describe('Socket.io chat', () => {
    let alice;
    let bob;
    let aliceSocket;
    let bobSocket;

    it('authenticates users over the socket handshake', async () => {
        alice = await signup('alice', 'Alice A');
        bob = await signup('bob', 'Bob B');

        aliceSocket = await connect(alice.token);
        bobSocket = await connect(bob.token);

        expect(aliceSocket.connected).toBe(true);
        expect(bobSocket.connected).toBe(true);
    });

    it('rejects a connection with a bad token', async () => {
        await expect(connect('not-a-real-token')).rejects.toMatchObject({
            message: 'Authentication failed',
        });
    });

    let channel;

    it('creates a channel and notifies the invited member', async () => {
        const channelNew = waitFor(bobSocket, 'channel:new');

        channel = await emitWithAck(aliceSocket, 'channel:create', {
            name: 'CS 320',
            type: 'team',
            members: [bob.userId],
        });

        expect(channel.name).toBe('CS 320');
        expect(channel.members).toContain(alice.userId);
        expect(channel.members).toContain(bob.userId);

        const bobSees = await channelNew;
        expect(bobSees.id).toBe(channel.id);
    });

    it('delivers messages to other channel members in real time', async () => {
        const messageNew = waitFor(bobSocket, 'message:new');

        await emitWithAck(aliceSocket, 'message:send', {
            channelId: channel.id,
            text: 'Hello CS 320!',
        });

        const received = await messageNew;
        expect(received.text).toBe('Hello CS 320!');
        expect(received.userId).toBe(alice.userId);
        expect(received.fullName).toBe('Alice A');
    });

    it('relays typing indicators to other members only', async () => {
        const typing = waitFor(bobSocket, 'typing');

        aliceSocket.emit('typing:start', { channelId: channel.id });

        const event = await typing;
        expect(event).toMatchObject({
            channelId: channel.id,
            userId: alice.userId,
            fullName: 'Alice A',
            isTyping: true,
        });

        const stopped = waitFor(bobSocket, 'typing');
        aliceSocket.emit('typing:stop', { channelId: channel.id });
        expect((await stopped).isTyping).toBe(false);
    });

    it('returns missed messages on resync (reconnection catch-up)', async () => {
        // Bob asks for everything after the first message's timestamp -
        // exactly what the client does after an automatic reconnection.
        const history = await emitWithAck(bobSocket, 'messages:list', { channelId: channel.id });
        expect(history).toHaveLength(1);

        await emitWithAck(aliceSocket, 'message:send', {
            channelId: channel.id,
            text: 'Sent while Bob was away',
        });

        const missed = await emitWithAck(bobSocket, 'messages:list', {
            channelId: channel.id,
            since: history[0].createdAt,
        });

        expect(missed).toHaveLength(1);
        expect(missed[0].text).toBe('Sent while Bob was away');
    });

    it('blocks non-members from reading a channel', async () => {
        const mallory = await signup('mallory', 'Mallory M');
        const mallorySocket = await connect(mallory.token);

        const messages = await emitWithAck(mallorySocket, 'messages:list', { channelId: channel.id });
        expect(messages).toEqual([]);
    });
});
