FROM --platform=$BUILDPLATFORM node:22.24.0-bookworm-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e AS base
ARG SOURCE_DATE_EPOCH
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ADD --checksum=sha256:bd9ec5417641391e0acb3912b2912bd5b0385407a82da94744a7407b567fdb4f https://registry.npmjs.org/pnpm/-/pnpm-10.17.0.tgz /tmp/pnpm.tgz
RUN --network=none npm install --global --ignore-scripts --offline --no-audit --no-fund /tmp/pnpm.tgz && \
    rm /tmp/pnpm.tgz && test "$(pnpm --version)" = 10.17.0
COPY . /app
WORKDIR /app

FROM base AS build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
RUN pnpm run build --force
# The server sends these copies to clients that accept gzip. Source maps stay uncompressed.
RUN find apps/main/dist/assets apps/main/dist/images -type f \( -name '*.js' -o -name '*.css' -o -name '*.svg' -o -name '*.json' \) \
    -exec gzip -9kn {} +

FROM --platform=$BUILDPLATFORM golang:1.26.12-alpine3.24@sha256:f473c015711368d851c672cbbffac9492ca04923772cac4ca142e41a1c18f183 AS server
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
