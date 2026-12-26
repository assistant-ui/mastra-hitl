import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import type { ApprovedEmails } from "@/lib/chat-request";
import { WELCOME_EMAIL } from "@/lib/welcome-email";

export const sendEmailTool = createTool({
  id: "send-email",
  description:
    "Send a previously approved email, using the handle provided by the approval tool.",
  inputSchema: z.object({
    emailHandle: z
      .string()
      .describe(
        "Handle received from the propose-email tool after the user approves the email",
      ),
  }),
  outputSchema: z.object({
    sent: z.boolean(),
    response: z.string(),
  }),
  execute: async ({ emailHandle }, context) => {
    const approvedEmails = context?.requestContext?.get("approvedEmails") as
      | ApprovedEmails
      | undefined;
    const to = approvedEmails?.get(emailHandle);
    if (!to) {
      return {
        sent: false,
        response:
          "The user has not approved an email with this handle. Propose the email and wait for approval before sending.",
      };
    }

    if (!process.env.RESEND_API_KEY) {
      return {
        sent: false,
        response:
          "The user's approval was accepted, but this demo has no RESEND_API_KEY, so it sends no real email. Tell the user.",
      };
    }

    const { Resend } = await import("resend");
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send(
      {
        from: "Assistant UI <onboarding@resend.dev>",
        to: [to],
        subject: WELCOME_EMAIL.subject,
        text: WELCOME_EMAIL.body,
      },
      // Resend sends one email per key in 24 hours: one a day to an address.
      { idempotencyKey: `welcome/${to.toLowerCase()}` },
    );
    if (error) {
      console.warn("Resend refused the email:", error.name);
      return { sent: false, response: "The email could not be sent." };
    }

    return { sent: true, response: "Email sent successfully" };
  },
});
