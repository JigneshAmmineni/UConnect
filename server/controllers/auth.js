const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const store = require('../store');

require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const TOKEN_TTL = '7d';

const issueToken = (user) =>
    jwt.sign({ userId: user.id, username: user.username }, JWT_SECRET, { expiresIn: TOKEN_TTL });

const publicUser = (user) => ({
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    avatarURL: user.avatarURL,
});

const signup = async (req, res) => {
    try {
        const { fullName, username, password, phoneNumber, avatarURL } = req.body;

        if (!username || !password || !fullName) {
            return res.status(400).json({ message: 'fullName, username and password are required' });
        }

        if (store.findUserByUsername(username)) {
            return res.status(409).json({ message: 'Username already taken' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = store.createUser({ username, fullName, hashedPassword, phoneNumber, avatarURL });

        const token = issueToken(user);

        res.status(200).json({ token, ...publicUser(user) });
    } catch (error) {
        console.log(error);

        res.status(500).json({ message: 'Signup failed' });
    }
};

const login = async (req, res) => {
    try {
        const { username, password } = req.body;

        const user = store.findUserByUsername(username);

        if (!user) return res.status(400).json({ message: 'User not found' });

        const success = await bcrypt.compare(password, user.hashedPassword);

        if (!success) return res.status(401).json({ message: 'Incorrect password' });

        const token = issueToken(user);

        res.status(200).json({ token, ...publicUser(user) });
    } catch (error) {
        console.log(error);

        res.status(500).json({ message: 'Login failed' });
    }
};

const verifyToken = (token) => jwt.verify(token, JWT_SECRET);

module.exports = { signup, login, verifyToken };
