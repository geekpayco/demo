FROM node:24-bookworm-slim

WORKDIR /app

# Invoice PDF export renders through puppeteer with the system firefox rather than a bundled
# browser, so the download is skipped and firefox-esr is installed below.
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_PRODUCT=firefox
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/firefox

RUN apt-get update -qq \
    && apt-get install -y --no-install-recommends firefox-esr ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# pnpm pinned explicitly rather than via corepack: corepack is bundled with Node 24 but was
# dropped from the distribution in Node 25+, so this keeps working when the base image moves on.
RUN npm install -g pnpm@11.22.0

# pnpm-workspace.yaml carries the dependency build-script allow-list and must be present before
# install, or pnpm refuses with ERR_PNPM_IGNORED_BUILDS.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

RUN pnpm install --frozen-lockfile

COPY deploy/entrypoint.sh /entrypoint.sh
RUN chmod a+x /entrypoint.sh

COPY . .

EXPOSE 8000
ENTRYPOINT ["/entrypoint.sh"]
