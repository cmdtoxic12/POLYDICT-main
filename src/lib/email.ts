import { Resend } from "resend";

export async function sendProjectEmail(input: { to: string; subject: string; text: string; replyTo?: string }) {
  if (!process.env.RESEND_API_KEY) return { sent: false as const, reason: "not_configured" };
  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM || "PolyDict <onboarding@resend.dev>",
      to: input.to,
      subject: input.subject,
      text: input.text,
      ...(input.replyTo ? { replyTo: input.replyTo } : {}),
    });
    if (error) {
      console.error("Resend delivery failed:", error);
      return { sent: false as const, reason: "delivery_failed" };
    }
    return { sent: true as const };
  } catch (error) {
    console.error("Resend request failed:", error);
    return { sent: false as const, reason: "delivery_failed" };
  }
}
