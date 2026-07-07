process.env.JWT_SECRET = 'test-secret';

const bcrypt = require('bcrypt');

jest.mock('../server/store', () => ({
    findUserByUsername: jest.fn(),
    findUserById: jest.fn(),
    createUser: jest.fn(),
}));

const store = require('../server/store');
const { login, verifyToken } = require('../server/controllers/auth');

describe('User Login', () => {
    let req;
    let res;

    beforeEach(() => {
        req = {
            body: {
                username: 'testuser',
                password: 'password123',
            },
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis(),
        };
        jest.clearAllMocks();
    });

    it('should log in successfully and return a valid JWT', async () => {
        const mockUser = {
            id: '123',
            username: 'testuser',
            fullName: 'Test User',
            hashedPassword: await bcrypt.hash('password123', 10),
        };

        store.findUserByUsername.mockReturnValueOnce(mockUser);

        await login(req, res);

        expect(store.findUserByUsername).toHaveBeenCalledWith('testuser');
        expect(res.status).toHaveBeenCalledWith(200);

        const payload = res.json.mock.calls[0][0];
        expect(payload.userId).toBe('123');
        expect(payload.fullName).toBe('Test User');

        // The token must verify against the same secret and carry the user id
        const decoded = verifyToken(payload.token);
        expect(decoded.userId).toBe('123');
    });

    it('should reject an unknown user', async () => {
        store.findUserByUsername.mockReturnValueOnce(undefined);

        await login(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({ message: 'User not found' });
    });

    it('should reject an incorrect password', async () => {
        const mockUser = {
            id: '123',
            username: 'testuser',
            fullName: 'Test User',
            hashedPassword: await bcrypt.hash('some-other-password', 10),
        };

        store.findUserByUsername.mockReturnValueOnce(mockUser);

        await login(req, res);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ message: 'Incorrect password' });
    });
});
