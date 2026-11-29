-- CreateEnum
CREATE TYPE "StaffRole" AS ENUM ('staff', 'admin');

-- CreateEnum
CREATE TYPE "OrderMode" AS ENUM ('dine_in', 'takeaway');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('placed', 'accepted', 'preparing', 'ready', 'completed', 'cancelled');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('pay_at_counter', 'upi_demo', 'card_demo');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'paid', 'refunded');

-- CreateEnum
CREATE TYPE "Temperature" AS ENUM ('hot', 'cold', 'room');

-- CreateEnum
CREATE TYPE "Caffeine" AS ENUM ('none', 'low', 'medium', 'high');

-- CreateEnum
CREATE TYPE "FeedbackTopic" AS ENUM ('atmosphere', 'music', 'waiting', 'service', 'crowd', 'food');

-- CreateEnum
CREATE TYPE "ConnectionStatus" AS ENUM ('pending', 'accepted', 'declined', 'cancelled');

-- CreateTable
CREATE TABLE "Cafe" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tagline" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL,
    "openHours" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "baristasOnShift" INTEGER NOT NULL DEFAULT 2,
    "nowPlaying" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Cafe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffMember" (
    "id" TEXT NOT NULL,
    "cafeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "StaffRole" NOT NULL DEFAULT 'staff',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CafeTable" (
    "id" TEXT NOT NULL,
    "cafeId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "seats" INTEGER NOT NULL,
    "zone" TEXT NOT NULL,

    CONSTRAINT "CafeTable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenuCategory" (
    "id" TEXT NOT NULL,
    "cafeId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "blurb" TEXT NOT NULL DEFAULT '',
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MenuCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenuItem" (
    "id" TEXT NOT NULL,
    "cafeId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "tagline" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "familiarAs" TEXT,
    "ingredients" TEXT[],
    "removable" TEXT[],
    "tasteNotes" TEXT[],
    "sweetness" INTEGER NOT NULL DEFAULT 0,
    "bitterness" INTEGER NOT NULL DEFAULT 0,
    "spice" INTEGER,
    "texture" TEXT NOT NULL DEFAULT '',
    "temperature" "Temperature" NOT NULL DEFAULT 'hot',
    "caffeine" "Caffeine" NOT NULL DEFAULT 'none',
    "vegetarian" BOOLEAN NOT NULL DEFAULT true,
    "vegan" BOOLEAN NOT NULL DEFAULT false,
    "glutenFree" BOOLEAN NOT NULL DEFAULT false,
    "dairyFree" BOOLEAN NOT NULL DEFAULT false,
    "allergens" TEXT[],
    "prepMinutes" INTEGER NOT NULL DEFAULT 5,
    "calories" INTEGER,
    "sizes" JSONB NOT NULL DEFAULT '[]',
    "customizations" JSONB NOT NULL DEFAULT '[]',
    "art" JSONB NOT NULL,
    "imageUrl" TEXT,
    "available" BOOLEAN NOT NULL DEFAULT true,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MenuItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CafeSession" (
    "id" TEXT NOT NULL,
    "cafeId" TEXT NOT NULL,
    "userId" TEXT,
    "tableLabel" TEXT,
    "mode" "OrderMode" NOT NULL DEFAULT 'dine_in',
    "alias" TEXT NOT NULL,
    "discoverable" BOOLEAN NOT NULL DEFAULT false,
    "vibe" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "CafeSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerInterest" (
    "sessionId" TEXT NOT NULL,
    "cafeId" TEXT NOT NULL,
    "interest" TEXT NOT NULL,

    CONSTRAINT "CustomerInterest_pkey" PRIMARY KEY ("sessionId","interest")
);

-- CreateTable
CREATE TABLE "InterestMatch" (
    "id" TEXT NOT NULL,
    "cafeId" TEXT NOT NULL,
    "sessionA" TEXT NOT NULL,
    "sessionB" TEXT NOT NULL,
    "shared" TEXT[],
    "score" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterestMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConnectionRequest" (
    "id" TEXT NOT NULL,
    "cafeId" TEXT NOT NULL,
    "fromSessionId" TEXT NOT NULL,
    "toSessionId" TEXT NOT NULL,
    "status" "ConnectionStatus" NOT NULL DEFAULT 'pending',
    "sharedInterests" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),

    CONSTRAINT "ConnectionRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "cafeId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "userId" TEXT,
    "mode" "OrderMode" NOT NULL,
    "tableLabel" TEXT,
    "notes" TEXT,
    "status" "OrderStatus" NOT NULL DEFAULT 'placed',
    "subtotal" INTEGER NOT NULL,
    "tax" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "preparingAt" TIMESTAMP(3),
    "readyAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "estimatedReadyAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "cafeId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "size" TEXT,
    "options" TEXT[],
    "removed" TEXT[],
    "instructions" TEXT,
    "quantity" INTEGER NOT NULL,
    "unitPrice" INTEGER NOT NULL,
    "lineTotal" INTEGER NOT NULL,
    "prepMinutes" INTEGER NOT NULL,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'pending',
    "amount" INTEGER NOT NULL,
    "provider" TEXT,
    "reference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Feedback" (
    "id" TEXT NOT NULL,
    "cafeId" TEXT NOT NULL,
    "sessionId" TEXT,
    "topic" "FeedbackTopic" NOT NULL,
    "reaction" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SentimentSummary" (
    "id" TEXT NOT NULL,
    "cafeId" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "actions" TEXT[],
    "source" TEXT NOT NULL,
    "stats" JSONB NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SentimentSummary_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Cafe_slug_key" ON "Cafe"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "StaffMember_email_key" ON "StaffMember"("email");

-- CreateIndex
CREATE INDEX "StaffMember_cafeId_idx" ON "StaffMember"("cafeId");

-- CreateIndex
CREATE UNIQUE INDEX "CafeTable_cafeId_label_key" ON "CafeTable"("cafeId", "label");

-- CreateIndex
CREATE UNIQUE INDEX "MenuCategory_cafeId_slug_key" ON "MenuCategory"("cafeId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "MenuCategory_cafeId_id_key" ON "MenuCategory"("cafeId", "id");

-- CreateIndex
CREATE INDEX "MenuItem_cafeId_categoryId_idx" ON "MenuItem"("cafeId", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "MenuItem_cafeId_id_key" ON "MenuItem"("cafeId", "id");

-- CreateIndex
CREATE INDEX "CafeSession_cafeId_discoverable_lastSeenAt_idx" ON "CafeSession"("cafeId", "discoverable", "lastSeenAt");

-- CreateIndex
CREATE UNIQUE INDEX "CafeSession_cafeId_id_key" ON "CafeSession"("cafeId", "id");

-- CreateIndex
CREATE INDEX "CustomerInterest_cafeId_interest_idx" ON "CustomerInterest"("cafeId", "interest");

-- CreateIndex
CREATE UNIQUE INDEX "InterestMatch_cafeId_sessionA_sessionB_key" ON "InterestMatch"("cafeId", "sessionA", "sessionB");

-- CreateIndex
CREATE INDEX "ConnectionRequest_cafeId_toSessionId_status_idx" ON "ConnectionRequest"("cafeId", "toSessionId", "status");

-- CreateIndex
CREATE INDEX "Order_cafeId_status_createdAt_idx" ON "Order"("cafeId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "Order_cafeId_createdAt_idx" ON "Order"("cafeId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Order_cafeId_id_key" ON "Order"("cafeId", "id");

-- CreateIndex
CREATE INDEX "OrderItem_cafeId_menuItemId_idx" ON "OrderItem"("cafeId", "menuItemId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_orderId_key" ON "Payment"("orderId");

-- CreateIndex
CREATE INDEX "Feedback_cafeId_createdAt_idx" ON "Feedback"("cafeId", "createdAt");

-- CreateIndex
CREATE INDEX "Feedback_cafeId_topic_createdAt_idx" ON "Feedback"("cafeId", "topic", "createdAt");

-- CreateIndex
CREATE INDEX "SentimentSummary_cafeId_generatedAt_idx" ON "SentimentSummary"("cafeId", "generatedAt");

-- AddForeignKey
ALTER TABLE "StaffMember" ADD CONSTRAINT "StaffMember_cafeId_fkey" FOREIGN KEY ("cafeId") REFERENCES "Cafe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CafeTable" ADD CONSTRAINT "CafeTable_cafeId_fkey" FOREIGN KEY ("cafeId") REFERENCES "Cafe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuCategory" ADD CONSTRAINT "MenuCategory_cafeId_fkey" FOREIGN KEY ("cafeId") REFERENCES "Cafe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_cafeId_fkey" FOREIGN KEY ("cafeId") REFERENCES "Cafe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_cafeId_categoryId_fkey" FOREIGN KEY ("cafeId", "categoryId") REFERENCES "MenuCategory"("cafeId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CafeSession" ADD CONSTRAINT "CafeSession_cafeId_fkey" FOREIGN KEY ("cafeId") REFERENCES "Cafe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CafeSession" ADD CONSTRAINT "CafeSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerInterest" ADD CONSTRAINT "CustomerInterest_cafeId_sessionId_fkey" FOREIGN KEY ("cafeId", "sessionId") REFERENCES "CafeSession"("cafeId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterestMatch" ADD CONSTRAINT "InterestMatch_cafeId_fkey" FOREIGN KEY ("cafeId") REFERENCES "Cafe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConnectionRequest" ADD CONSTRAINT "ConnectionRequest_cafeId_fkey" FOREIGN KEY ("cafeId") REFERENCES "Cafe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConnectionRequest" ADD CONSTRAINT "ConnectionRequest_cafeId_fromSessionId_fkey" FOREIGN KEY ("cafeId", "fromSessionId") REFERENCES "CafeSession"("cafeId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConnectionRequest" ADD CONSTRAINT "ConnectionRequest_cafeId_toSessionId_fkey" FOREIGN KEY ("cafeId", "toSessionId") REFERENCES "CafeSession"("cafeId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_cafeId_fkey" FOREIGN KEY ("cafeId") REFERENCES "Cafe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_cafeId_sessionId_fkey" FOREIGN KEY ("cafeId", "sessionId") REFERENCES "CafeSession"("cafeId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_cafeId_orderId_fkey" FOREIGN KEY ("cafeId", "orderId") REFERENCES "Order"("cafeId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_cafeId_menuItemId_fkey" FOREIGN KEY ("cafeId", "menuItemId") REFERENCES "MenuItem"("cafeId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_cafeId_fkey" FOREIGN KEY ("cafeId") REFERENCES "Cafe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "CafeSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SentimentSummary" ADD CONSTRAINT "SentimentSummary_cafeId_fkey" FOREIGN KEY ("cafeId") REFERENCES "Cafe"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ─── Tenant isolation: PostgreSQL row-level security ────────────────────────
-- The API sets `app.cafe_id` per request (SET LOCAL app.cafe_id = '<id>') inside
-- a transaction. Rows from other cafés are then invisible even if a query
-- forgets its WHERE clause. The migration role (table owner) bypasses RLS.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['StaffMember','CafeTable','MenuCategory','MenuItem','CafeSession','CustomerInterest',
                          'InterestMatch','ConnectionRequest','Order','OrderItem','Feedback','SentimentSummary']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY tenant_isolation ON %I USING ("cafeId" = current_setting('app.cafe_id', true))$p$, t);
  END LOOP;
END $$;
