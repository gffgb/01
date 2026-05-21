-- CreateTable
CREATE TABLE "ConversationMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "chapterId" TEXT,
    "role" TEXT NOT NULL,
    "taskType" TEXT NOT NULL DEFAULT 'chat',
    "content" TEXT NOT NULL,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ConversationMessage_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ConversationSummary" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "summaryType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "sourceMessageStartId" TEXT,
    "sourceMessageEndId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ConversationSummary_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ConversationMessage_projectId_createdAt_idx" ON "ConversationMessage"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "ConversationMessage_projectId_chapterId_idx" ON "ConversationMessage"("projectId", "chapterId");

-- CreateIndex
CREATE INDEX "ConversationSummary_projectId_summaryType_idx" ON "ConversationSummary"("projectId", "summaryType");

-- CreateIndex
CREATE INDEX "ConversationSummary_projectId_isActive_idx" ON "ConversationSummary"("projectId", "isActive");
