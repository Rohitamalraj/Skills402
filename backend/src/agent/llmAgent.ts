// A genuinely autonomous caller: given a free-text goal, an LLM (Gemini)
// decides which paid skill(s) to call and with what params, the real x402
// client in runDemo.ts signs and settles payment for each call it chooses to
// make, and the model reasons over the actual returned data to answer. This
// is distinct from the fixed "CALL SKILL" buttons, which always invoke one
// specific skill with fixed params — here the model itself is the agent
// deciding whether/what to pay for.

import { GoogleGenerativeAI, SchemaType, type FunctionDeclaration, type Part } from "@google/generative-ai";
import type { SkillProduct } from "../core/provider.js";
import { invokeSkill, type InvokeSkillResult } from "../demo/runDemo.js";

export interface AgentCallRecord {
  skillId: string;
  params: Record<string, string>;
  result: InvokeSkillResult;
}

export interface AgentChatResult {
  reply: string;
  calls: AgentCallRecord[];
}

export interface AgentChatOptions {
  message: string;
  catalog: SkillProduct[];
  accountId: string;
  privateKey: string;
  serverUrl: string;
}

// Hard ceiling on how many real, paid calls one chat turn can trigger — a
// misbehaving model loop must not be able to drain the session spend cap.
const MAX_SKILL_CALLS = 4;

const toolsFromCatalog = (catalog: SkillProduct[]): FunctionDeclaration[] =>
  catalog.map((p) => ({
    name: p.id,
    description: `${p.description} Costs ${(Number(p.priceAtomic) / 1e8).toFixed(2)} HBAR per call, paid for real on Hedera testnet via x402 each time this is called.`,
    parameters: {
      type: SchemaType.OBJECT,
      properties: Object.fromEntries(
        Object.keys(p.paramsSchema).map((name) => [name, { type: SchemaType.STRING }]),
      ),
      required: Object.entries(p.paramsSchema)
        .filter(([, schema]) => schema.required)
        .map(([name]) => name),
    },
  }));

export const runAgentChat = async ({
  message,
  catalog,
  accountId,
  privateKey,
  serverUrl,
}: AgentChatOptions): Promise<AgentChatResult> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured on the server");

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    systemInstruction:
      "You are an autonomous financial agent with access to paid, metered skills as tools. " +
      "Each tool call is a real payment settled on Hedera testnet via the x402 protocol — only " +
      `call a tool when its data is actually needed to answer the user. If a tool needs an ` +
      `accountId and the user did not give one, use "${accountId}" (your own account). Reference ` +
      "the specific numbers/fields the tool returned in your final answer — do not make numbers up.",
    tools: [{ functionDeclarations: toolsFromCatalog(catalog) }],
  });

  const chat = model.startChat();
  let result = await chat.sendMessage(message);
  const calls: AgentCallRecord[] = [];

  while (calls.length < MAX_SKILL_CALLS) {
    const functionCalls = result.response.functionCalls();
    if (!functionCalls || functionCalls.length === 0) break;

    const responseParts: Part[] = [];
    for (const call of functionCalls) {
      const params = call.args as Record<string, string>;
      const invokeResult = await invokeSkill({
        accountId,
        privateKey,
        serverUrl,
        skillId: call.name,
        params,
      });
      calls.push({ skillId: call.name, params, result: invokeResult });
      responseParts.push({
        functionResponse: {
          name: call.name,
          response: { status: invokeResult.status, body: invokeResult.body },
        },
      });
    }

    result = await chat.sendMessage(responseParts);
  }

  return { reply: result.response.text(), calls };
};
