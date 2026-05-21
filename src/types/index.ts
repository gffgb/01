export type AIAction =
  | "test"
  | "generateMainOutline"
  | "generateChapterOutlines"
  | "generateSingleChapterOutline"
  | "generateChapterDraft"
  | "chapterAction"
  | "polishChapter"
  | "rewriteChapter"
  | "continueChapter"
  | "updateChapterSummary"
  | "summarizePreviousChapters"
  | "researchTopic"
  | "citeResearchNote"
  | "runWritingCheck"
  | "checkConsistency"
  | "generateCharacterCard"
  | "generateWorldSetting"
  | "nextChapterSuggestion"
  | "batchGenerateDrafts"
  | "summarizeRecentMessages"
  | "summarizeFullHistory"
  | "updateProjectMemory"
  | "generateMemorySummary";

export type ProjectFormInput = {
  title: string;
  projectType?: "novel" | "thesis";
  genre: string;
  targetAudience: string;
  premise: string;
  protagonist: string;
  antagonist: string;
  worldSetting: string;
  coreConflict: string;
  tone: string;
  styleGuide: string;
  volumeCount: number;
  chapterCount: number;
  wordsPerChapter: number;
  dailyWordTarget?: number;
};
