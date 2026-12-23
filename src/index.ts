import { app } from "./app.js";
import { verifyMailerConnection } from "./lib/mailer.js";

// Verify mailer connection
verifyMailerConnection().catch((error) => {
  console.error("SMTP connection failed:", error);
});

const PORT = Number(process.env.PORT) || 8000;
app.listen(PORT);
