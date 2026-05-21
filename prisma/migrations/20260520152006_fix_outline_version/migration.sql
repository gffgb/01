-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AIProviderConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "providerType" TEXT NOT NULL DEFAULT 'openai-compatible',
    "baseUrl" TEXT NOT NULL DEFAULT 'https://api.openai.com/v1',
    "apiKey" TEXT NOT NULL DEFAULT '',
    "model" TEXT NOT NULL DEFAULT 'gpt-4o-mini',
    "temperature" REAL NOT NULL DEFAULT 0.7,
    "maxTokens" INTEGER NOT NULL DEFAULT 4096,
    "enableWebSearch" BOOLEAN NOT NULL DEFAULT false,
    "enablePromptCache" BOOLEAN NOT NULL DEFAULT false,
    "promptCacheKey" TEXT NOT NULL DEFAULT '',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_AIProviderConfig" ("apiKey", "baseUrl", "createdAt", "enablePromptCache", "enableWebSearch", "id", "isActive", "isDefault", "maxTokens", "model", "name", "promptCacheKey", "providerType", "temperature", "updatedAt") SELECT "apiKey", "baseUrl", "createdAt", "enablePromptCache", "enableWebSearch", "id", "isActive", "isDefault", "maxTokens", "model", "name", "promptCacheKey", "providerType", "temperature", "updatedAt" FROM "AIProviderConfig";
DROP TABLE "AIProviderConfig";
ALTER TABLE "new_AIProviderConfig" RENAME TO "AIProviderConfig";
CREATE INDEX "AIProviderConfig_isActive_idx" ON "AIProviderConfig"("isActive");
CREATE INDEX "AIProviderConfig_isDefault_idx" ON "AIProviderConfig"("isDefault");
CREATE TABLE "new_Outline" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Outline_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Outline" ("content", "createdAt", "id", "isActive", "projectId", "title", "type", "version") SELECT "content", "createdAt", "id", "isActive", "projectId", "title", "type", "version" FROM "Outline";
DROP TABLE "Outline";
ALTER TABLE "new_Outline" RENAME TO "Outline";
CREATE INDEX "Outline_projectId_type_isActive_idx" ON "Outline"("projectId", "type", "isActive");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
