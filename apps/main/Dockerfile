FROM --platform=$BUILDPLATFORM node:22.24.0-trixie-slim@sha256:45721e27b64d8e502e2f73c1662ecc4ec1e21da6c750402cbff7b508b4e42298 AS base
ARG SOURCE_DATE_EPOCH
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME/bin:$PATH"
ADD --checksum=sha256:e1e379211d52c551571212c14ec5def5de6634ca3833e522088ae0ef9b796bc9 https://registry.npmjs.org/pnpm/-/pnpm-10.34.10.tgz /tmp/pnpm.tgz
RUN --network=none rm -rf /usr/local/lib/node_modules /opt/yarn-* && \
    rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/yarn /usr/local/bin/yarnpkg /usr/local/bin/corepack && \
    mkdir -p "$PNPM_HOME" && tar -xzf /tmp/pnpm.tgz -C "$PNPM_HOME" --strip-components=1 && \
    ln -s "$PNPM_HOME/bin/pnpm.cjs" /usr/local/bin/pnpm && \
    rm /tmp/pnpm.tgz && test "$(pnpm --version)" = 10.34.10
COPY . /app
WORKDIR /app

FROM base AS build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
RUN pnpm run build --force
# The server sends these copies to clients that accept gzip. Source maps stay uncompressed.
RUN find apps/main/dist/assets apps/main/dist/images -type f \( -name '*.js' -o -name '*.css' -o -name '*.svg' -o -name '*.json' \) \
    -exec gzip -9kn {} +

FROM --platform=$BUILDPLATFORM golang:1.26.12-alpine3.25@sha256:4d2cf55d41880773be5cf6ad35fbdd53d3555d44e476a7892594482eac973bbe AS server
RUN apk add --no-cache 'busybox>=1.38.0-r13' 'busybox-binsh>=1.38.0-r13' 'ssl_client>=1.38.0-r13'
ARG TARGETARCH
WORKDIR /src
COPY apps/main/server/ ./
RUN --network=none CGO_ENABLED=0 GOOS=linux GOARCH=$TARGETARCH go build -trimpath -ldflags=-w -o /console-server .

FROM scratch
ARG SOURCE_DATE_EPOCH

LABEL org.opencontainers.image.source="https://github.com/stellwerk-labs/platform-orchestrator-frontend"

WORKDIR /app
COPY --from=server /console-server /app/console-server
COPY --from=build /app/apps/main/dist /app/build
COPY --from=build /app/apps/main/dist/licenses /licenses
COPY --from=server /usr/local/go/LICENSE /licenses/go/LICENSE

ARG VERSION
ENV VERSION=${VERSION}

EXPOSE 9000

USER 101:101

ENTRYPOINT ["/app/console-server"]
