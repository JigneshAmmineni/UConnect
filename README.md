# UConnect

Real-time chat for UMass students, with course-specific channels ("Class Communities") and direct messages.

## Architecture

- **Frontend** — React (Create React App). All chat UI is custom-built: channel list, message view, typing indicators, presence counts.
- **Backend** — Node.js + Express + **Socket.io**. Event-driven WebSocket layer handles messaging, channel membership, typing indicators, and presence. REST endpoints (`/auth/signup`, `/auth/login`) issue JWTs; every socket connection is authenticated with the same JWT during the handshake.
- **Persistence** — lightweight JSON-file store (`server/store.js`). No external database dependency; swap in a real DB by reimplementing one module.
- **Deployment** — Docker Compose behind an **nginx reverse proxy** configured to pass the WebSocket upgrade handshake (see `deploy/nginx.conf`), designed to run on an AWS EC2 instance. CI/CD via GitHub Actions.

### Real-time features

| Feature | How it works |
|---|---|
| Messaging | `message:send` → server persists → fan-out to the channel room (`io.to('channel:<id>')`) |
| Typing indicators | Client emits `typing:start` on first keystroke, `typing:stop` after 2s idle; server relays to other members |
| Presence | Distinct online users per channel room, broadcast on join/leave/disconnect |
| Automatic reconnection | socket.io-client retries with exponential backoff + jitter; on reconnect the server re-joins the socket to its rooms and the client resyncs missed messages via `messages:list { since }` |

## Local development

Requires Node.js 20+.

```bash
npm run start        # installs deps and runs server (:8000) + client (:3000) together
```

Or run the pieces separately:

```bash
cd server && npm i && npm run dev
cd client && npm install --legacy-peer-deps && npm start
```

Copy `server/.env.example` to `server/.env` and set `JWT_SECRET` (see the example file for all variables).

## Tests

```bash
npm install && (cd server && npm install)
npm test
```

- `testing/login.test.js` — unit tests for the auth controller (JWT issuance, wrong password, unknown user).
- `testing/chat.test.js` — end-to-end Socket.io test: boots the real server, signs up two users, and exercises channel creation, live message delivery, typing indicator relay, reconnection resync, and membership access control.

## CI/CD (GitHub Actions)

- **`.github/workflows/ci.yml`** — on every push/PR: runs the test suite and builds the production client bundle.
- **`.github/workflows/deploy.yml`** — on push to `main`: SSHes into the EC2 instance, pulls the latest code, rebuilds the containers with Docker Compose, and runs a `/health` check. Skips gracefully until the `EC2_HOST`, `EC2_USER`, and `EC2_SSH_KEY` repository secrets are configured.

## Deploying to AWS EC2

### 1. Provision the instance and security group

```bash
# Security group: allow HTTP/HTTPS from anywhere, SSH from your IP only
aws ec2 create-security-group \
  --group-name uconnect-sg \
  --description "UConnect web + ssh"

aws ec2 authorize-security-group-ingress --group-name uconnect-sg \
  --protocol tcp --port 80 --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-name uconnect-sg \
  --protocol tcp --port 443 --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-name uconnect-sg \
  --protocol tcp --port 22 --cidr <your-ip>/32

# Launch (Ubuntu 24.04, free-tier eligible)
aws ec2 run-instances \
  --image-id <ubuntu-24.04-ami-for-your-region> \
  --instance-type t3.micro \
  --key-name <your-key-pair> \
  --security-groups uconnect-sg
```

### 2. Set up the host

```bash
ssh ubuntu@<ec2-host>
sudo apt update && sudo apt install -y docker.io docker-compose-v2
sudo usermod -aG docker ubuntu   # log out/in afterwards

sudo git clone <your-fork-url> /opt/uconnect
sudo chown -R ubuntu:ubuntu /opt/uconnect
cd /opt/uconnect
cp server/.env.example server/.env   # then set JWT_SECRET etc.
docker compose up -d --build
```

The app is now on port 80: nginx serves the React build and proxies `/auth` and `/socket.io` (with the `Upgrade`/`Connection` headers WebSockets require) to the backend container.

### 3. HTTPS

Point a domain at the instance, then either terminate TLS with certbot on the host or put the instance behind an ALB with an ACM certificate. With certbot:

```bash
sudo apt install -y certbot
# stop the web container briefly, obtain the cert, then mount it into nginx
sudo certbot certonly --standalone -d your-domain.com
```

Add a `listen 443 ssl;` server block to `deploy/nginx.conf` referencing the certs, mount `/etc/letsencrypt` into the `web` container, and publish port 443 in `docker-compose.yml`.

### 4. Enable continuous deployment

Add these repository secrets (Settings → Secrets and variables → Actions): `EC2_HOST`, `EC2_USER` (e.g. `ubuntu`), `EC2_SSH_KEY` (the private key for the instance). From then on, every push to `main` that passes CI deploys automatically.

## Repository layout

```
client/            React app (custom chat UI, socket.io-client)
  src/context/     ChatContext - socket lifecycle, reconnection, resync
  src/components/  Auth, channel list, messages, typing indicator, ...
server/            Express + Socket.io backend
  socket.js        WebSocket event layer (rooms, messages, typing, presence)
  store.js         JSON-file persistence
  controllers/     JWT auth (bcrypt password hashing)
deploy/nginx.conf  Reverse proxy w/ WebSocket upgrade passthrough
docker-compose.yml Web (nginx + static build) + server containers
.github/workflows/ CI (test + build) and CD (deploy to EC2)
testing/           Jest unit + Socket.io integration tests
```

## Authors
- **Jignesh Ammineni** - [LinkedIn](https://www.linkedin.com/in/jignesh-ammineni/) | [GitHub](https://github.com/JigneshAmmineni)
- **Sagnik Pal** - [LinkedIn](https://www.linkedin.com/in/sagnikpal2004) | [GitHub](https://github.com/sagnikpal2004) | [Website](http://www-edlab.cs.umass.edu/~sagnikpal)
- **Hsiang-Chun Chiang** - [LinkedIn](www.linkedin.com/in/hsiang-chun-chiang) | [GitHub](https://github.com/hsiangchunch) | [Website](http://www-edlab.cs.umass.edu/~hsiangchunch)
- **Danny Cedrone** - [LinkedIn](https://www.linkedin.com/in/danny-cedrone-a14176202/) | [GitHub](https://github.com/dannycedrone)
- **Viral Rathod** - [LinkedIn](https://www.linkedin.com/in/viralrathod1/) | [GitHub](https://github.com/viralrathod10)
- **Arnav Kankaria** - [LinkedIn](https://www.linkedin.com/in/arnav-kankaria-b78b26213/) | [GitHub](https://github.com/arnavkankaria)
