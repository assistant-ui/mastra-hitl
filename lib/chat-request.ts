import { lastAssistantMessageIsCompleteWithToolCalls, type UIMessage } from "ai";
import { z } from "zod";

// Anybody can call /api/chat, so it takes only what this demo's own page sends.
const MAX_CHARS = 200_000;
const MAX_MESSAGES = 60;

const id = z.string().max(100);

const textPart = z.object({ type: z.literal("text"), text: z.string() });

const toolPart = z.object({
  type: z.enum([
    "tool-updateTodosTool",
    "tool-askForPlanApprovalTool",
    "tool-requestInputTool",
    "tool-proposeEmailTool",
    "tool-sendEmailTool",
    "tool-firecrawlTool",
  ]),
  toolCallId: z.string().regex(/^[\w-]{1,100}$/),
  state: z.enum([
    "input-streaming",
    "input-available",
    "output-available",
    "output-error",
  ]),
  input: z.record(z.string(), z.unknown()).default({}),
  output: z.unknown().optional(),
  errorText: z.string().optional(),
});

const message = z.discriminatedUnion("role", [
  z.object({
    id,
    role: z.literal("user"),
    parts: z.array(textPart.extend({ text: z.string().regex(/\S/) })).min(1),
  }),
  z.object({
    id,
    role: z.literal("assistant"),
    parts: z.array(
      z.union([z.object({ type: z.literal("step-start") }), textPart, toolPart]),
    ),
  }),
]);

const chatRequest = z.object({
  messages: z.array(message).min(1).max(MAX_MESSAGES),
});

/** The request's messages, or why it is refused. */
export const parseChatRequest = (
  body: string,
): { messages: UIMessage[] } | { error: string } => {
  if (body.length > MAX_CHARS) {
    return { error: "This conversation is too long for the demo." };
  }

  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return { error: "The request is not valid JSON." };
  }

  const parsed = chatRequest.safeParse(json);
  if (!parsed.success) {
    return { error: "The demo can't read these messages." };
  }

  const messages = parsed.data.messages as UIMessage[];
  if (
    messages[0].role !== "user" ||
    (messages[messages.length - 1].role !== "user" &&
      !lastAssistantMessageIsCompleteWithToolCalls({ messages }))
  ) {
    return { error: "There is nothing to answer in these messages." };
  }

  return { messages };
};

const approval = z.object({
  approved: z.literal(true),
  emailHandle: z.string(),
  to: z.email(),
});

export type ApprovedEmails = Map<string, string>;

/** The recipients a person approved in this conversation, by email handle. */
export const findApprovedEmails = (messages: UIMessage[]): ApprovedEmails => {
  const approved: ApprovedEmails = new Map();
  for (const message of messages) {
    for (const part of message.parts) {
      if (part.type !== "tool-proposeEmailTool" || !("output" in part)) continue;
      const result = approval.safeParse(part.output);
      if (result.success) approved.set(result.data.emailHandle, result.data.to);
    }
  }
  return approved;
};
