# Use Node 24 Alpine for smaller image size
FROM node:24-alpine

# Install pnpm
RUN corepack enable && corepack prepare pnpm@10.29.3 --activate

# Set working directory
WORKDIR /app

# Copy package files
COPY package.json pnpm-lock.yaml* ./

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build TypeScript
RUN pnpm run build

# Create directory for PDFs
RUN mkdir -p kindle-pdfs

# Expose port for graceful shutdown
EXPOSE 11711

# Run the application
CMD ["pnpm", "start"]
