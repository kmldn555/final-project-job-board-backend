// [BE] src/cron/interviewReminder.cron.ts
import cron from "node-cron";
import { runHMinusOneRemindersService } from "../services/interview.service.js";

export const startInterviewReminderCron = () =>
  cron.schedule("0 * * * *", () => {
    void runHMinusOneRemindersService().catch((err) =>
      console.error("H-1 interview reminder cron failed:", err)
    );
  });