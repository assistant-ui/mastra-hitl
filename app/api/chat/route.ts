import { mastra } from "@/mastra";
import { findApprovedEmails, parseChatRequest } from "@/lib/chat-request";
import { toAISdkStream } from "@mastra/ai-sdk";
import { RequestContext } from "@mastra/core/request-context";
import { createUIMessageStream, createUIMessageStreamResponse } from "ai";

export const maxDuration = 30;

export async function POST(req: Request) {
  const request = parseChatRequest(await req.text());
  if ("error" in request) return new Response(request.error, { status: 400 });
  const { messages } = request;

  const requestContext = new RequestContext();
  requestContext.set("approvedEmails", findApprovedEmails(messages));

  const agent = mastra.getAgent("humanInTheLoopAgent");

  // Mastra handles message conversion internally - pass UIMessages directly
  const stream = await agent.stream(messages as Parameters<typeof agent.stream>[0], {
    maxSteps: 10,
    modelSettings: { maxOutputTokens: 4096 },
    requestContext,
    onError: ({ error }: { error: any }) => {
      console.error("Mastra stream onError", error);
    },
  });

  const lastMessage = messages[messages.length - 1];
  const lastMessageId =
    lastMessage.role === "assistant" ? lastMessage.id : undefined;

  return createUIMessageStreamResponse({
    stream: createUIMessageStream({
      execute: ({ writer }) => {
        writer.merge(
          toAISdkStream(stream, {
            from: "agent",
            lastMessageId,
          }),
        );
      },
    }),
  });
}
