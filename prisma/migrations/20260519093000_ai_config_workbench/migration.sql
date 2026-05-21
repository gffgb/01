ALTER TABLE "Project" ADD COLUMN "projectType" TEXT NOT NULL DEFAULT 'novel';
ALTER TABLE "Project" ADD COLUMN "thesisAbstract" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Project" ADD COLUMN "thesisDirectory" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Project" ADD COLUMN "thesisReferences" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Project" ADD COLUMN "thesisMethods" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Project" ADD COLUMN "thesisFindings" TEXT NOT NULL DEFAULT '';

ALTER TABLE "ChapterVersion" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "ResearchNote" ADD COLUMN "sourceName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ResearchNote" ADD COLUMN "usedInChapterIds" TEXT NOT NULL DEFAULT '[]';

UPDATE "Outline"
SET "version" = (
  SELECT "ranked"."rn"
  FROM (
    SELECT
      "id",
      ROW_NUMBER() OVER (PARTITION BY "projectId", "type" ORDER BY "createdAt", "id") AS "rn"
    FROM "Outline"
  ) AS "ranked"
  WHERE "ranked"."id" = "Outline"."id"
)
WHERE "version" > 2147483647 OR "version" < 1;

CREATE TABLE "AIProviderConfig" (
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
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "AIRequestLog" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "projectId" TEXT,
  "configId" TEXT,
  "taskType" TEXT NOT NULL,
  "model" TEXT NOT NULL,
  "inputTokens" INTEGER NOT NULL DEFAULT 0,
  "outputTokens" INTEGER NOT NULL DEFAULT 0,
  "cachedTokens" INTEGER NOT NULL DEFAULT 0,
  "totalTokens" INTEGER NOT NULL DEFAULT 0,
  "latencyMs" INTEGER NOT NULL DEFAULT 0,
  "success" BOOLEAN NOT NULL DEFAULT false,
  "errorMessage" TEXT NOT NULL DEFAULT '',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AIRequestLog_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "AIRequestLog_configId_fkey" FOREIGN KEY ("configId") REFERENCES "AIProviderConfig" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "WritingCheck" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "projectId" TEXT NOT NULL,
  "chapterId" TEXT,
  "checkType" TEXT NOT NULL,
  "severity" TEXT NOT NULL DEFAULT 'medium',
  "issue" TEXT NOT NULL,
  "suggestion" TEXT NOT NULL,
  "relatedText" TEXT NOT NULL DEFAULT '',
  "resolved" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WritingCheck_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "WritingCheck_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "Chapter" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "AIProviderConfig" (
  "id",
  "name",
  "providerType",
  "baseUrl",
  "apiKey",
  "model",
  "temperature",
  "maxTokens",
  "enableWebSearch",
  "enablePromptCache",
  "promptCacheKey",
  "isDefault",
  "isActive",
  "createdAt",
  "updatedAt"
)
SELECT
  lower(hex(randomblob(12))),
  CASE WHEN "model" = '' THEN '默认配置' ELSE "model" END,
  "provider",
  "baseUrl",
  "apiKeyEncrypted",
  "model",
  "temperature",
  "maxTokens",
  "enableWebSearch",
  false,
  '',
  true,
  true,
  "createdAt",
  "updatedAt"
FROM "AIConfig"
WHERE NOT EXISTS (SELECT 1 FROM "AIProviderConfig");

CREATE INDEX "Project_projectType_idx" ON "Project"("projectType");
CREATE INDEX "AIProviderConfig_isActive_idx" ON "AIProviderConfig"("isActive");
CREATE INDEX "AIProviderConfig_isDefault_idx" ON "AIProviderConfig"("isDefault");
CREATE INDEX "AIRequestLog_projectId_createdAt_idx" ON "AIRequestLog"("projectId", "createdAt");
CREATE INDEX "AIRequestLog_configId_createdAt_idx" ON "AIRequestLog"("configId", "createdAt");
CREATE INDEX "AIRequestLog_taskType_idx" ON "AIRequestLog"("taskType");
CREATE INDEX "WritingCheck_projectId_resolved_idx" ON "WritingCheck"("projectId", "resolved");
CREATE INDEX "WritingCheck_chapterId_idx" ON "WritingCheck"("chapterId");
CREATE INDEX "WritingCheck_checkType_idx" ON "WritingCheck"("checkType");
