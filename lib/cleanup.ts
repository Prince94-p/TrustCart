import { getDb } from "./db";

export function cleanupDemoDataForUser(userId: string) {
  const db = getDb();
  db.prepare("DELETE FROM orders WHERE ephemeral_user_id = ?").run(userId);
  db.prepare("DELETE FROM products WHERE ephemeral_user_id = ?").run(userId);
}
