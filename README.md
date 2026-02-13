# KindleScribe Automatic Downloader API

This Node.js/TypeScript script automatizes the process of storing `PDF` files sent by a *Kindle Scribe*.

## APIs

The whole script is based on Google's `Gmail API`, enabling it to parse email metadata and find the temporary link for the `PDF`.

> When a `PDF` is shared through a Kindle Scribe *send to email* function, the file is hosted for 30 days on Amazon's servers in order to make it downloadable.
> The `URL` is then embedded in a link on the email sent to the user.

Once the `URL` has been found, the script fetches it using the built-in `fetch` API.

## Essential files

- `credentials.json` downloadable after generating an **ID client OAuth 2.0** via the Google API Dashboard.
- `token.json` generated after logging in via a link.

## Requirements

- Node.js 24 or higher
- pnpm (automatically installed if using Docker)

## Running the code

### Local Development

Before running the code, install the dependencies:

```bash
pnpm install
```

Build the TypeScript code:

```bash
pnpm run build
```

Run the application:

```bash
pnpm start
```

For development with auto-reload:

```bash
pnpm run dev
```

### Using Docker

Build the Docker image:

```bash
docker build -t kindle-scribe-api .
```

Run the container:

```bash
docker run -d \
  --name kindle-scribe-api \
  -p 11711:11711 \
  -v $(pwd)/credentials.json:/app/credentials.json:ro \
  -v $(pwd)/token.json:/app/token.json:ro \
  -v $(pwd)/kindle-pdfs:/app/kindle-pdfs \
  kindle-scribe-api
```

### Using Docker Compose

The easiest way to run with Docker:

```bash
docker-compose up -d
```

Stop the service:

```bash
docker-compose down
```

## Graceful Shutdown

The application listens on port `11711` for termination signals. To gracefully shut down:

```bash
echo "terminate" | nc localhost 11711
```

Or use standard signals:

```bash
docker-compose stop  # For Docker Compose
docker stop kindle-scribe-api  # For Docker
```

The `PDFs` will be saved in the `kindle-pdfs/` folder.