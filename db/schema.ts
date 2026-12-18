import { pgTable, text, boolean, timestamp, index } from "drizzle-orm/pg-core";

// Salas ao vivo que aparecem na lista. A senha da sala nunca é guardada aqui,
// só se ela tem senha (locked). O token secreto do anfitrião impede que outra
// pessoa altere ou encerre a sala dele.
export const rooms = pgTable(
  "rooms",
  {
    code: text().primaryKey(),
    name: text().notNull(),
    locked: boolean().notNull().default(false),
    hostToken: text("host_token").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeen: timestamp("last_seen", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("rooms_last_seen_idx").on(t.lastSeen)],
);
