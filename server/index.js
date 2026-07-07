const express = require('express');
const http = require('http');
const cors = require('cors');

const authRoutes = require('./routes/auth.js');
const { initSocket } = require('./socket');

require('dotenv').config();

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 8000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';

app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
    res.send('UConnect server is running');
});

// Health check endpoint for the load balancer / deploy pipeline
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
});

app.use('/auth', authRoutes);

initSocket(server, CLIENT_ORIGIN);

if (require.main === module) {
    server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

module.exports = { app, server };
