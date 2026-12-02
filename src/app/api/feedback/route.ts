import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { feedback } from "@/lib/db/schema";
import { sendProjectEmail } from "@/lib/email";

const notificationEmail = process.env.FEEDBACK_NOTIFICATION_EMAIL || "vifapromise@gmail.com";
const allowedCategories = ["incorrect-definition", "incorrect-translation", "new-word", "bug-report", "suggestion", "other"];

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Please submit a valid form." }, { status: 400 }); }
  if (!body || typeof body !== "object") return Response.json({ error: "Invalid feedback." }, { status: 400 });
  const data = body as Record<string, unknown>;
  // Honeypot field for basic automated-spam filtering.
  if (typeof data.website === "string" && data.website.trim()) return Response.json({ ok: true });
  const category = typeof data.category === "string" ? data.category : "";
  const subject = typeof data.subject === "string" ? data.subject.trim().replace(/[\r\n]+/g, " ") : "";
  const message = typeof data.message === "string" ? data.message.trim() : "";
  const email = typeof data.email === "string" ? data.email.trim() : "";
  const word = typeof data.word === "string" ? data.word.trim().slice(0, 100) : null;
  const language = typeof data.language === "string" ? data.language.slice(0, 8) : null;
  if (!allowedCategories.includes(category) || subject.length < 3 || subject.length > 120 || message.length < 10 || message.length > 4000 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return Response.json({ error: "Check your email, subject and message. The message must be at least 10 characters." }, { status: 400 });
  }
  const id = randomUUID();
  if (db) {
    try { await db.insert(feedback).values({ id, category, subject, message, email, word, language }); }
    catch (error) { console.error("Feedback database insert failed:", error); return Response.json({ error: "We could not save your feedback. Please try again later." }, { status: 503 }); }
  } else if (process.env.NODE_ENV === "production") {
    return Response.json({ error: "Feedback storage is not configured. Please contact the site owner." }, { status: 503 });
  }
  const emailResult = await sendProjectEmail({
    to: notificationEmail,
    replyTo: email,
    subject: `[PolyDict feedback] ${subject}`,
    text: `New PolyDict feedback\n\nCategory: ${category}\nFrom: ${email}\nWord: ${word || "Not specified"}\nLanguage: ${language || "Not specified"}\nReference: ${id}\n\n${message}`,
  });
  return Response.json({ ok: true, saved: Boolean(db), emailSent: emailResult.sent, message: emailResult.sent ? "Thank you. Your feedback has been submitted." : "Your feedback was received, but email notifications are not configured yet." });
}
