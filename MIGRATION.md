# Migration Guide: Python to Node.js/TypeScript

This document explains the migration from the original Python implementation to Node.js 24 with TypeScript.

## What Changed

### Technology Stack

| Aspect | Before (Python) | After (Node.js/TypeScript) |
|--------|----------------|----------------------------|
| Runtime | Python 3 | Node.js 24 |
| Language | Python | TypeScript (ESM) |
| Package Manager | pip | pnpm |
| HTML Parser | BeautifulSoup | cheerio |
| HTTP Client | requests | native fetch API |
| Type System | Dynamic | Static (TypeScript) |

### Project Structure

**Before:**
```
.
├── main.py
├── api.example.py
└── requirements.txt
```

**After:**
```
.
├── src/
│   ├── index.ts
│   └── types.ts
├── dist/ (generated)
├── package.json
├── tsconfig.json
├── Dockerfile
└── docker-compose.yml
```

## Key Differences

### 1. Module System
- **Python:** Uses `import` for modules
- **Node.js:** Uses ESM (`import`/`export`) with `"type": "module"` in package.json

### 2. Authentication
Both use Google OAuth2, but the implementation differs:
- **Python:** `google-auth-library` via `google-api-python-client`
- **Node.js:** `google-auth-library` via `googleapis` npm package

### 3. Email Monitoring
- **Python:** Uses `select.select()` with 1-second timeout
- **Node.js:** Uses `setInterval()` with 30-second interval (optimized to reduce API calls)

### 4. Graceful Shutdown
Both implementations support:
- TCP socket on port 11711 for shutdown signals
- Signal handling (SIGINT/SIGTERM)

### 5. PDF Downloading
- **Python:** `requests.get()` with response.content
- **Node.js:** Native `fetch()` API with ArrayBuffer

## Running the Application

### Python Version (Original)
```bash
python3 -m venv .venv
source .venv/bin/activate
pip3 install -r requirements.txt
python3 main.py
```

### Node.js Version (New)
```bash
# Local development
pnpm install
pnpm run build
pnpm start

# Or use dev mode with auto-reload
pnpm run dev

# Docker
docker-compose up -d
```

## Feature Parity

All features from the Python version are preserved:

✅ Gmail OAuth2 authentication  
✅ Automatic email monitoring  
✅ PDF link extraction from HTML emails  
✅ PDF downloading to `kindle-pdfs/` directory  
✅ Graceful shutdown via socket or signals  
✅ Message ID tracking to avoid duplicates  

## Improvements

1. **Better Type Safety:** TypeScript provides compile-time type checking
2. **ESM Support:** Modern JavaScript module system
3. **Docker Support:** Easy containerization with Node 24 Alpine
4. **Optimized API Calls:** 30-second interval instead of 1-second (reduces API quota usage)
5. **Security:** No vulnerabilities in dependencies
6. **Development Experience:** Hot reload with tsx in dev mode
7. **Smaller Images:** Alpine-based Docker image (87MB compressed)

## Migration Checklist

If you're migrating from the Python version:

- [ ] Install Node.js 24 or higher
- [ ] Install pnpm: `npm install -g pnpm`
- [ ] Run `pnpm install`
- [ ] Copy your `credentials.json` file
- [ ] Copy your `token.json` file (if you have one)
- [ ] Build: `pnpm run build`
- [ ] Run: `pnpm start`

Your existing `credentials.json` and `token.json` files work with the new version!

## Troubleshooting

### "Cannot find module" errors
Make sure you've run `pnpm run build` to compile TypeScript to JavaScript.

### Docker container exits immediately
Check that `credentials.json` and `token.json` are properly mounted as volumes.

### Gmail API quota exceeded
The new version checks every 30 seconds instead of every second, which should help with quota limits.

## Support

For issues or questions, please refer to the [README.md](README.md) or open an issue on GitHub.
