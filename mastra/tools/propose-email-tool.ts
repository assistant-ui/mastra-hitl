import { createTool } from "@mastra/core/tools";
import { z } from "zod";

export const proposeEmailTool = createTool({
  id: "propose-email",
  description:
    "Ask the user to approve sending the assistant-ui welcome email to somebody. The subject and text are fixed: this demo sends no other email. Returns a handle that can be used to send the email after approval.",
  inputSchema: z.object({
    to: z.string().describe("Email address of the recipient"),
  }),
  outputSchema: z.object({
    emailHandle: z.string().optional(),
    to: z.string(),
    approved: z.boolean(),
  }),
});
