# Global Village (the town forum server) as a container, for Fly.io (server/README.md, "On Fly.io").
# The program is one file with nothing to install: build it first (npm run build:forum), then this
# only copies it in. tools/deploy-forum-fly.sh does both. Owner: Forum.
FROM node:24-slim
WORKDIR /app
COPY server/dist/forum.mjs /app/forum.mjs
ENV NODE_ENV=production
# Runs as root inside its own small virtual machine: the data disk Fly mounts at /data belongs to root.
CMD ["node", "--disable-warning=ExperimentalWarning", "/app/forum.mjs"]
