import { Resend } from "resend";

export async function sent_email_otp(email, otp, role, type) {
  if (!process.env.RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY is not configured.");
  }

  if (!["admin", "distributor", "retailer"].includes(role)) {
    throw new Error("Invalid email role.");
  }

  if (!["verify", "reset"].includes(type)) {
    throw new Error("Invalid email type.");
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Invalid email address.");
  }

  if (!/^\d{6}$/.test(String(otp))) {
    throw new Error("Invalid OTP.");
  }

  const resend = new Resend(process.env.RESEND_API_KEY);

  const role_name = role.charAt(0).toUpperCase() + role.slice(1);

  const heading =
    type === "verify"
      ? `${role_name} Email Verification`
      : `${role_name} Password Reset`;

  const description =
    type === "verify"
      ? `Verify your email address to securely access your N-Pay ${role} account. Enter the verification code below to continue.`
      : `We received a request to reset your N-Pay ${role} account password. Use the verification code below to continue resetting your password.`;

  const otp_boxes = String(otp)
    .split("")
    .map(
      (digit) => `
        <td style="padding: 0 3px;">
          <div class="otp-digit" style="
            width: 36px;
            height: 48px;
            line-height: 48px;
            background-color: #ffffff;
            border: 1px solid #bfdbfe;
            border-radius: 8px;
            color: #1d4ed8;
            font-size: 26px;
            font-weight: 800;
            text-align: center;
          ">
            ${digit}
          </div>
        </td>
      `,
    )
    .join("");

  const { data, error } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL || "N Pay <npay@resend.dev>",

    to: [email],

    subject: `N-Pay | ${heading}`,

    text: `Your N-Pay ${heading} code is ${otp}. This code is valid for 10 minutes. Never share this code with anyone.`,

    html: `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8" />

          <meta
            name="viewport"
            content="width=device-width, initial-scale=1.0"
          />

          <title>${heading}</title>

          <style>
            @keyframes fadeIn {
              from {
                opacity: 0;
                transform: translateY(12px);
              }
              to {
                opacity: 1;
                transform: translateY(0);
              }
            }

            @keyframes glow {
              0%, 100% {
                box-shadow: 0 0 0 rgba(37, 99, 235, 0);
              }
              50% {
                box-shadow: 0 0 18px rgba(37, 99, 235, 0.2);
              }
            }

            .email-card {
              animation: fadeIn 0.7s ease-out;
            }

            .otp-container {
              animation: glow 2s ease-in-out 3;
            }

            @media (prefers-reduced-motion: reduce) {
              .email-card,
              .otp-container {
                animation: none !important;
              }
            }

            @media only screen and (max-width: 480px) {
              .content {
                padding: 24px 18px !important;
              }

              .otp-digit {
                width: 30px !important;
                height: 42px !important;
                line-height: 42px !important;
                font-size: 22px !important;
              }
            }
          </style>
        </head>

        <body style="
          margin: 0;
          padding: 0;
          background-color: #eef2f7;
          font-family: Arial, Helvetica, sans-serif;
          -webkit-font-smoothing: antialiased;
        ">

          <table
            role="presentation"
            width="100%"
            cellspacing="0"
            cellpadding="0"
            style="background-color: #eef2f7;"
          >
            <tr>
              <td align="center" style="padding: 32px 12px;">

                <table
                  role="presentation"
                  class="email-card"
                  width="100%"
                  cellspacing="0"
                  cellpadding="0"
                  style="
                    max-width: 540px;
                    background-color: #ffffff;
                    border-radius: 18px;
                    overflow: hidden;
                    border: 1px solid #e2e8f0;
                  "
                >

                  <!-- Brand Header -->

                  <tr>
                    <td style="
                      padding: 36px 24px;
                      background-color: #0b1428;
                      background-image: linear-gradient(
                        135deg,
                        #0b1428,
                        #172554
                      );
                      text-align: center;
                    ">

                      <h1 style="
                        margin: 0;
                        color: #ffffff;
                        font-size: 38px;
                        font-weight: 800;
                        letter-spacing: -1.5px;
                      ">
                        <span style="color: #60a5fa;">N</span>-Pay
                      </h1>

                      <p style="
                        margin: 12px 0 20px;
                        color: #94a3b8;
                        font-size: 10px;
                        letter-spacing: 1.5px;
                      ">
                        RECHARGE &bull; PAYMENTS &bull; DIGITAL SERVICES
                      </p>

                      <span style="
                        display: inline-block;
                        background-color: #1e293b;
                        border: 1px solid #334155;
                        color: #93c5fd;
                        padding: 8px 18px;
                        border-radius: 30px;
                        font-size: 11px;
                        font-weight: bold;
                        letter-spacing: 1px;
                      ">
                        ${role_name.toUpperCase()} PORTAL
                      </span>

                    </td>
                  </tr>

                  <!-- Blue Accent -->

                  <tr>
                    <td style="
                      height: 4px;
                      background-color: #2563eb;
                      background-image: linear-gradient(
                        90deg,
                        #2563eb,
                        #38bdf8
                      );
                    "></td>
                  </tr>

                  <!-- Main Content -->

                  <tr>
                    <td class="content" style="padding: 32px;">

                      <div style="
                        display: inline-block;
                        background-color: #eff6ff;
                        color: #2563eb;
                        padding: 10px 14px;
                        border-radius: 8px;
                        font-size: 11px;
                        font-weight: bold;
                        letter-spacing: 1px;
                        margin-bottom: 18px;
                      ">
                        SECURE VERIFICATION
                      </div>

                      <h2 style="
                        margin: 0 0 20px;
                        color: #0f172a;
                        font-size: 24px;
                        font-weight: 800;
                        line-height: 1.4;
                      ">
                        ${heading}
                      </h2>

                      <p style="
                        margin: 0 0 12px;
                        color: #334155;
                        font-size: 15px;
                        font-weight: 600;
                      ">
                        Hello ${role_name},
                      </p>

                      <p style="
                        margin: 0;
                        color: #64748b;
                        font-size: 14px;
                        line-height: 1.8;
                      ">
                        ${description}
                      </p>

                      <!-- OTP Section -->

                      <div
                        class="otp-container"
                        style="
                          margin: 28px 0;
                          padding: 24px 8px;
                          background-color: #eff6ff;
                          border: 1px solid #bfdbfe;
                          border-radius: 14px;
                          text-align: center;
                        "
                      >

                        <p style="
                          margin: 0 0 18px;
                          color: #2563eb;
                          font-size: 11px;
                          font-weight: bold;
                          letter-spacing: 2px;
                        ">
                          ONE-TIME PASSWORD
                        </p>

                        <table
                          role="presentation"
                          align="center"
                          cellspacing="0"
                          cellpadding="0"
                        >
                          <tr>
                            ${otp_boxes}
                          </tr>
                        </table>

                        <p style="
                          margin: 18px 0 0;
                          color: #64748b;
                          font-size: 12px;
                        ">
                          Expires in <strong>10 minutes</strong>
                        </p>

                      </div>

                      <!-- Security Notice -->

                      <div style="
                        background-color: #fffbeb;
                        border: 1px solid #fde68a;
                        border-left: 4px solid #f59e0b;
                        border-radius: 8px;
                        padding: 16px;
                        margin-bottom: 24px;
                      ">

                        <p style="
                          margin: 0 0 8px;
                          color: #92400e;
                          font-size: 13px;
                          font-weight: bold;
                        ">
                          Keep your account secure
                        </p>

                        <p style="
                          margin: 0;
                          color: #92400e;
                          font-size: 12px;
                          line-height: 1.7;
                        ">
                          Never share this OTP with anyone,
                          including N-Pay employees or
                          support representatives.
                        </p>

                      </div>

                      <p style="
                        color: #64748b;
                        font-size: 13px;
                        line-height: 1.8;
                      ">
                        If you didn't request this code,
                        you can safely ignore this email.
                        No changes will be made to your
                        account unless the code is verified.
                      </p>

                      <p style="
                        margin: 24px 0 0;
                        color: #334155;
                        font-size: 14px;
                        line-height: 1.8;
                      ">
                        Regards,<br />
                        <strong style="color: #0f172a;">
                          Team N-Pay
                        </strong>
                      </p>

                    </td>
                  </tr>

                  <!-- Footer -->

                  <tr>
                    <td style="
                      background-color: #f8fafc;
                      border-top: 1px solid #e2e8f0;
                      padding: 24px 20px;
                      text-align: center;
                    ">

                      <p style="
                        margin: 0 0 12px;
                        color: #475569;
                        font-size: 12px;
                        font-weight: bold;
                        letter-spacing: 0.5px;
                      ">
                        Secure. Reliable. Seamless.
                      </p>

                      <p style="
                        margin: 0 0 8px;
                        color: #94a3b8;
                        font-size: 11px;
                        line-height: 1.7;
                      ">
                        This is an automated email.
                        Please do not reply to this message.
                      </p>

                      <p style="
                        margin: 0;
                        color: #94a3b8;
                        font-size: 11px;
                      ">
                        &copy; ${new Date().getFullYear()} N-Pay.
                        All rights reserved.
                      </p>

                    </td>
                  </tr>

                </table>

              </td>
            </tr>
          </table>

        </body>
      </html>
    `,
  });

  if (error) {
    console.error("Failed to send OTP email:", error);
    throw new Error("Unable to send OTP email.");
  }

  return data;
}
