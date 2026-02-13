export interface GmailMessage {
  id: string;
  snippet: string;
  payload: {
    parts?: Array<{
      mimeType: string;
      body: {
        data?: string;
      };
    }>;
  };
}

export interface GmailMessageList {
  messages?: Array<{
    id: string;
  }>;
}
