# syntax=docker/dockerfile:1.7

FROM dunglas/frankenphp:1-php8.4-alpine AS base

RUN install-php-extensions \
    pdo_pgsql \
    pgsql \
    redis \
    opcache \
    intl \
    zip \
    bcmath \
    pcntl \
    exif \
    gd

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app

# --- Development stage ---
FROM base AS dev

RUN apk add --no-cache git unzip bash curl

ENV SERVER_NAME=":80" \
    PHP_INI_SCAN_DIR=":/usr/local/etc/php/conf.d"

COPY docker/frankenphp/Caddyfile /etc/caddy/Caddyfile

EXPOSE 80

CMD ["frankenphp", "run", "--config", "/etc/caddy/Caddyfile"]

# --- Frontend assets builder (production) ---
FROM node:22-alpine AS assets

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY resources ./resources
COPY vite.config.ts tsconfig.json components.json ./
RUN npm run build

# --- Production PHP dependencies ---
FROM base AS vendor

COPY composer.json composer.lock ./
RUN composer install \
    --no-dev \
    --no-scripts \
    --no-autoloader \
    --prefer-dist \
    --no-interaction

COPY . .
RUN composer dump-autoload --optimize --no-dev --classmap-authoritative

# --- Production stage ---
FROM base AS prod

RUN apk add --no-cache curl \
    && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"

ENV SERVER_NAME=":80" \
    APP_ENV="production" \
    APP_DEBUG="false"

COPY docker/frankenphp/Caddyfile /etc/caddy/Caddyfile
COPY --from=vendor /app /app
COPY --from=assets /app/public/build /app/public/build

RUN mkdir -p storage/framework/{cache,sessions,views} storage/logs bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache \
    && chmod -R 775 storage bootstrap/cache

EXPOSE 80

CMD ["frankenphp", "run", "--config", "/etc/caddy/Caddyfile"]
