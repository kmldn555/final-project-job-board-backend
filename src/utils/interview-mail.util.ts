// [BE] src/utils/interview-mail.util.ts
import { sendEmail } from "../lib/mailer.js";

const formatScheduleTime = (date: Date): string =>
  date.toLocaleString("en-US", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }) + " WIB";

const sendSafeEmail = async (to: string, subject: string, html: string) => {
  try {
    await sendEmail({ to, subject, html });
  } catch (err) {
    console.error("Failed to send interview email:", err);
  }
};

export const sendInterviewInvitationEmail = async (
  to: string,
  candidateName: string,
  jobTitle: string,
  scheduledAt: Date,
  locationOrLink: string,
  notes?: string | null
) => {
  const timeStr = formatScheduleTime(scheduledAt);
  const subject = `Interview Invitation: ${jobTitle}`;
  const html = `
    <div style="font-family:sans-serif;line-height:1.6;color:#0b1f3a">
      <h3>Hello ${candidateName},</h3>
      <p>You have been scheduled for an interview for the <strong>${jobTitle}</strong> position.</p>
      <p>
        <strong>Time:</strong> ${timeStr}<br/>
        <strong>Location / Meeting Link:</strong> ${locationOrLink}<br/>
        <strong>Notes:</strong> ${notes || "-"}
      </p>
    </div>`;
  return sendSafeEmail(to, subject, html);
};

export const sendInterviewReminderEmail = async (
  to: string,
  recipientName: string,
  jobTitle: string,
  scheduledAt: Date,
  locationOrLink: string
) => {
  const timeStr = formatScheduleTime(scheduledAt);
  const subject = `[H-1 Reminder] Upcoming Interview: ${jobTitle}`;
  const html = `
    <div style="font-family:sans-serif;line-height:1.6;color:#0b1f3a">
      <h3>Hello ${recipientName},</h3>
      <p>This is an automated 24-hour reminder for the upcoming interview for <strong>${jobTitle}</strong>.</p>
      <p>
        <strong>Time:</strong> ${timeStr}<br/>
        <strong>Location / Meeting Link:</strong> ${locationOrLink}
      </p>
    </div>`;
  return sendSafeEmail(to, subject, html);
};