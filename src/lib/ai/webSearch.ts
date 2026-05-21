export type ResearchResult = {
  title: string;
  summary: string;
  keyFacts: string[];
  inspiration: string;
  sourceUrl: string;
  sourceName?: string;
};

export async function webSearch(query: string): Promise<ResearchResult> {
  const baseUrl = process.env.SEARCH_BASE_URL;
  const apiKey = process.env.SEARCH_API_KEY;

  if (!baseUrl || !apiKey) {
    return {
      title: `资料摘要：${query}`,
      summary: "当前未配置搜索 API，系统生成了可保存的占位摘要。配置 SEARCH_BASE_URL 与 SEARCH_API_KEY 后可接入真实联网检索。",
      keyFacts: ["建议核对时代、地域、职业术语和法律/医学类细节。"],
      inspiration: "可将该主题拆成背景规则、日常细节、冲突触发点和角色专业能力四类素材。",
      sourceUrl: "",
      sourceName: "本地占位摘要",
    };
  }

  const response = await fetch(baseUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ query }),
  });

  if (!response.ok) {
    throw new Error(`联网检索失败：${response.status}`);
  }

  const data = await response.json();
  return {
    title: data.title ?? query,
    summary: data.summary ?? JSON.stringify(data).slice(0, 1200),
    keyFacts: Array.isArray(data.keyFacts) ? data.keyFacts : [],
    inspiration: data.inspiration ?? "",
    sourceUrl: data.sourceUrl ?? data.url ?? "",
    sourceName: data.sourceName ?? data.siteName ?? "",
  };
}
