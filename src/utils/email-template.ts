export const verificationEmailTemplate = (verificationUrl: string) => {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
      <h2>Verify Your Email</h2>

      <p>Thank you for registering on Job Board App.</p>

      <p>Please click the button below to verify your email address.</p>

      <a
        href="${verificationUrl}"
        target="_blank" 
        rel="noopener noreferrer"
        style="
          display: inline-block;
          padding: 12px 24px;
          background-color: #2563eb;
          color: white;
          text-decoration: none;
          border-radius: 6px;
        "
      >
        Verify Email
      </a>

      <p>This verification link will expire in 1 hour.</p>

      <p>If you did not create this account, please ignore this email.</p>
    </div>
  `;
};
