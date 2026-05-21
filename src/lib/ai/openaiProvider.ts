import { callLLM, type LLMMessage } from "./provider";

export const llm = {
  async complete(messages: LLMMessage[], options?: { temperature?: number; maxTokens?: number }) {
    const systemPrompt = messages.find((message) => message.role === "system")?.content ?? "你是 AI 写作助手。";
    const userPrompt = messages.filter((message) => message.role !== "system").map((message) => message.content).join("\n\n");
    const result = await callLLM({
      taskType: "legacyComplete",
      systemPrompt,
      userPrompt,
      temperature: options?.temperature,
      maxTokens: options?.maxTokens,
    });
    return result.content;
  },

  async test() {
    const result = await callLLM({
      taskType: "testConnection",
      systemPrompt: "你是连接测试助手。",
      userPrompt: "请只回复：连接成功",
      temperature: 0,
      maxTokens: 32,
    });
    return result.content;
  },
};
