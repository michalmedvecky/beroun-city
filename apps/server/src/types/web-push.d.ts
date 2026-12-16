/** web-push 4 is ESM and ships no types; this is the small part package 08 uses. */
declare module 'web-push' {
  export function setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  export function sendNotification(
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string,
    options?: { TTL?: number; urgency?: string; topic?: string },
  ): Promise<{ statusCode: number }>;
}
