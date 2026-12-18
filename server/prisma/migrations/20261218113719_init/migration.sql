-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "department" TEXT,
    "role" TEXT NOT NULL DEFAULT 'USER',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "chk_users_role" CHECK ("role" IN ('USER', 'ADMIN'))
);

-- CreateTable
CREATE TABLE "kudos" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sender_id" TEXT NOT NULL,
    "recipient_id" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_visible" BOOLEAN NOT NULL DEFAULT true,
    "moderated_by" TEXT,
    "moderated_at" DATETIME,
    "reason_for_moderation" TEXT,
    CONSTRAINT "kudos_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "kudos_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "kudos_moderated_by_fkey" FOREIGN KEY ("moderated_by") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "chk_kudos_no_self" CHECK ("sender_id" <> "recipient_id"),
    CONSTRAINT "chk_kudos_message_length" CHECK (length(trim("message")) >= 1 AND length("message") <= 500)
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_active_name" ON "users"("is_active", "name");

-- CreateIndex
CREATE INDEX "idx_kudos_visible_feed" ON "kudos"("is_visible", "created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "idx_kudos_recipient_created" ON "kudos"("recipient_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_kudos_sender_created" ON "kudos"("sender_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_kudos_moderated_by" ON "kudos"("moderated_by");
