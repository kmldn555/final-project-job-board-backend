import { app } from "./app.js";
import { startInterviewReminderCron } from "./cron/interviewReminder.cron.js";
import { verifyMailerConnection } from "./lib/mailer.js";

startInterviewReminderCron();

// Verify mailer connection
verifyMailerConnection().catch((error) => {
  console.error("SMTP connection failed:", error);
});

const PORT = Number(process.env.PORT) || 8000;
app.listen(PORT);
