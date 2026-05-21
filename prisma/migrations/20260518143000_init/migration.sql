CREATE TABLE "Project" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "title" TEXT NOT NULL,
  "genre" TEXT NOT NULL,
  "premise" TEXT NOT NULL,
  "targetAudience" TEXT NOT NULL,
  "protagonist" TEXT NOT NULL,
  "antagonist" TEXT NOT NULL,
  "worldSetting" TEXT NOT NULL,
  "coreConflict" TEXT NOT NULL,
  "tone" TEXT NOT NULL,
  "styleGuide" TEXT NOT NULL,
  "volumeCount" INTEGER NOT NULL DEFAULT 1,
  "chapterCount" INTEGER NOT NULL DEFAULT 20,
  "wordsPerChapter" INTEGER NOT NULL DEFAULT 2000,
  "dailyWordTarget" INTEGER NOT NULL DEFAULT 3000,
  "lockedSettings" TEXT NOT NULL DEFAULT '[]',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "Character" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "projectId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "appearance" TEXT NOT NULL DEFAULT '',
  "personality" TEXT NOT NULL DEFAULT '',
  "motivation" TEXT NOT NULL DEFAULT '',
  "ability" TEXT NOT NULL DEFAULT '',
  "weakness" TEXT NOT NULL DEFAULT '',
  "relationship" TEXT NOT NULL DEFAULT '',
  "arc" TEXT NOT NULL DEFAULT '',
  "notes" TEXT NOT NULL DEFAULT '',
  "isLocked" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "Character_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "WorldItem" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "projectId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "isLocked" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "WorldItem_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "Outline" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "projectId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Outline_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "Chapter" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "projectId" TEXT NOT NULL,
  "index" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "summary" TEXT NOT NULL DEFAULT '',
  "detailedOutline" TEXT NOT NULL DEFAULT '',
  "content" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'planned',
  "wordCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "Chapter_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ChapterVersion" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "projectId" TEXT NOT NULL,
  "chapterId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "changeNote" TEXT NOT NULL DEFAULT '',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChapterVersion_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ChapterVersion_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "Chapter" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ResearchNote" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "projectId" TEXT NOT NULL,
  "query" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "sourceUrl" TEXT NOT NULL DEFAULT '',
  "tags" TEXT NOT NULL DEFAULT '',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ResearchNote_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "Foreshadowing" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "projectId" TEXT NOT NULL,
  "chapterId" TEXT,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "plantedChapter" INTEGER,
  "revealChapter" INTEGER,
  "status" TEXT NOT NULL DEFAULT 'planted',
  "payoff" TEXT NOT NULL DEFAULT '',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "Foreshadowing_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Foreshadowing_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "Chapter" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "ProjectSummary" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "projectId" TEXT NOT NULL,
  "chapterStart" INTEGER NOT NULL,
  "chapterEnd" INTEGER NOT NULL,
  "summary" TEXT NOT NULL,
  "characterStates" TEXT NOT NULL DEFAULT '',
  "openThreads" TEXT NOT NULL DEFAULT '',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "ProjectSummary_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "AIConfig" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "provider" TEXT NOT NULL DEFAULT 'openai-compatible',
  "apiKeyEncrypted" TEXT NOT NULL DEFAULT '',
  "baseUrl" TEXT NOT NULL DEFAULT 'https://api.openai.com/v1',
  "model" TEXT NOT NULL DEFAULT 'gpt-4o-mini',
  "temperature" REAL NOT NULL DEFAULT 0.7,
  "maxTokens" INTEGER NOT NULL DEFAULT 4096,
  "enableWebSearch" BOOLEAN NOT NULL DEFAULT false,
  "enableLongSummary" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

CREATE INDEX "Project_createdAt_idx" ON "Project"("createdAt");
CREATE INDEX "Character_projectId_idx" ON "Character"("projectId");
CREATE INDEX "WorldItem_projectId_idx" ON "WorldItem"("projectId");
CREATE INDEX "WorldItem_category_idx" ON "WorldItem"("category");
CREATE INDEX "Outline_projectId_type_isActive_idx" ON "Outline"("projectId", "type", "isActive");
CREATE UNIQUE INDEX "Chapter_projectId_index_key" ON "Chapter"("projectId", "index");
CREATE INDEX "Chapter_projectId_status_idx" ON "Chapter"("projectId", "status");
CREATE INDEX "ChapterVersion_projectId_idx" ON "ChapterVersion"("projectId");
CREATE INDEX "ChapterVersion_chapterId_createdAt_idx" ON "ChapterVersion"("chapterId", "createdAt");
CREATE INDEX "ResearchNote_projectId_idx" ON "ResearchNote"("projectId");
CREATE INDEX "Foreshadowing_projectId_status_idx" ON "Foreshadowing"("projectId", "status");
CREATE INDEX "ProjectSummary_projectId_chapterEnd_idx" ON "ProjectSummary"("projectId", "chapterEnd");
