import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { createServer } from 'net';
import { google, Auth } from 'googleapis';
import * as cheerio from 'cheerio';
import type { GmailMessage, GmailMessageList } from './types.js';

// Configuration
const SCOPES = ['https://www.googleapis.com/auth/gmail.readonly'];
const HOST = '0.0.0.0';
const PORT = 11711;
const PDF_DIR = 'kindle-pdfs';
const CREDENTIALS_FILE = 'credentials.json';
const TOKEN_FILE = 'token.json';

let lastMessageId: string | null = null;

/**
 * Get the last message ID from the PDFs folder
 */
function setLastMessageId(): string | null {
  if (existsSync(PDF_DIR)) {
    const pdfs = readdirSync(PDF_DIR);
    if (pdfs.length > 0) {
      pdfs.sort((a, b) => {
        const timeA = parseFloat(a.split('_')[1] || '0');
        const timeB = parseFloat(b.split('_')[1] || '0');
        return timeA - timeB;
      });
      const lastPdf = pdfs[pdfs.length - 1];
      return lastPdf.split('_')[2]?.split('.')[0] || null;
    }
  }
  return null;
}

/**
 * Authenticate with Gmail API
 */
async function auth(): Promise<Auth.OAuth2Client> {
  let credentials;
  
  try {
    const credContent = readFileSync(CREDENTIALS_FILE, 'utf-8');
    credentials = JSON.parse(credContent);
  } catch (error) {
    throw new Error(`Failed to read ${CREDENTIALS_FILE}: ${error}`);
  }

  const { client_secret, client_id, redirect_uris } = credentials.installed || credentials.web;
  const oAuth2Client = new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);

  // Check if we have a token
  if (existsSync(TOKEN_FILE)) {
    const token = readFileSync(TOKEN_FILE, 'utf-8');
    oAuth2Client.setCredentials(JSON.parse(token));
    return oAuth2Client;
  }

  // If no token exists, get a new one
  console.log('[*] No valid token.json found...');
  const authUrl = oAuth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
  });
  console.log('[*] Authorize this app by visiting this url:', authUrl);
  console.log('[!] Please run this interactively or mount token.json');
  
  throw new Error('No token.json found. Please authenticate first.');
}

/**
 * Download PDF from URL
 */
async function fetchPdf(pdfLink: string, filename: string): Promise<void> {
  try {
    const response = await fetch(pdfLink);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    const filepath = `${PDF_DIR}/${filename}.pdf`;
    writeFileSync(filepath, buffer);
  } catch (error) {
    console.error(`[!] Something went wrong while downloading ${filename}.pdf:`, error);
    throw error;
  }
}

/**
 * Main function to check Gmail and download PDFs
 */
async function main(auth: Auth.OAuth2Client): Promise<void> {
  try {
    const gmail = google.gmail({ version: 'v1', auth });

    // Get the last email from do-not-reply@amazon.com
    const listResponse = await gmail.users.messages.list({
      userId: 'me',
      q: 'from:do-not-reply@amazon.com',
      maxResults: 1,
    });

    const messages = listResponse.data as GmailMessageList;
    
    if (!messages.messages || messages.messages.length === 0) {
      return;
    }

    const messageId = messages.messages[0].id;

    // If the last message is the same as the previous one, return
    if (lastMessageId === null) {
      lastMessageId = messageId;
      return;
    }
    
    if (lastMessageId === messageId) {
      return;
    }

    lastMessageId = messageId;
    console.log('[*] Found new Kindle PDF, now downloading...');

    // Get the full message
    const messageResponse = await gmail.users.messages.get({
      userId: 'me',
      id: messageId,
    });

    const message = messageResponse.data as GmailMessage;

    // Extract HTML content
    const parts = message.payload.parts || [];
    const htmlParts = parts.filter(part => part.mimeType === 'text/html');
    
    if (htmlParts.length === 0) {
      return;
    }

    const b64content = htmlParts.map(part => part.body.data || '').join('');
    const content = Buffer.from(b64content, 'base64url').toString('utf-8');

    // Parse HTML with cheerio
    const $ = cheerio.load(content);
    const downloadLinks = $('a').filter((_, el) => $(el).text().trim() === 'Download PDF');

    if (downloadLinks.length !== 1) {
      return;
    }

    const pdfLink = downloadLinks.attr('href');
    if (!pdfLink) {
      return;
    }

    // Extract filename from snippet
    const snippetMatch = message.snippet.match(/&quot;([^&]+)&quot;/);
    const docName = snippetMatch ? snippetMatch[1].replace(/\s+/g, '-') : 'document';
    const timestamp = Date.now() / 1000; // Match Python's time.time()
    const filename = `${docName}_${timestamp}_${messageId}`;

    // Download the PDF
    await fetchPdf(pdfLink, filename);
    console.log(`[+] Downloaded to ${PDF_DIR}/${filename}.pdf`);

  } catch (error) {
    console.error('[!] An error occurred:', error);
  }
}

/**
 * Main entry point
 */
async function run(): Promise<void> {
  console.log('[*] Checking OAuth2.0 Modules...');
  
  if (!existsSync(CREDENTIALS_FILE)) {
    console.error(`[!] Credentials file missing, if present rename it to ${CREDENTIALS_FILE} and place it in this directory`);
    process.exit(1);
  }

  const authClient = await auth();

  if (!existsSync(PDF_DIR)) {
    mkdirSync(PDF_DIR, { recursive: true });
  }

  lastMessageId = setLastMessageId();

  // Create TCP server for graceful shutdown
  const server = createServer((socket) => {
    const terminationMessage = `[+] Received termination request from ${socket.remoteAddress}, exiting...`;
    console.log(terminationMessage);
    socket.write(terminationMessage);
    socket.end();
    server.close();
    process.exit(0);
  });

  server.listen(PORT, HOST, () => {
    console.log(`[*] Listening for termination signal on ${HOST}:${PORT}...`);
  });

  let lastExecution = 0;

  // Main loop
  const checkInterval = setInterval(async () => {
    const now = new Date();
    console.log(`[*] Checking GMail inbox at ${now.toISOString().replace('T', ' ').split('.')[0]}...`);
    
    const currentTime = Date.now() / 1000;
    if (currentTime - lastExecution >= 1) {
      await main(authClient);
      lastExecution = currentTime;
    }
  }, 1000);

  // Handle process termination
  process.on('SIGINT', () => {
    console.log('\n[*] Received SIGINT, shutting down gracefully...');
    clearInterval(checkInterval);
    server.close();
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    console.log('\n[*] Received SIGTERM, shutting down gracefully...');
    clearInterval(checkInterval);
    server.close();
    process.exit(0);
  });
}

// Start the application
run().catch((error) => {
  console.error('[!] Fatal error:', error);
  process.exit(1);
});
