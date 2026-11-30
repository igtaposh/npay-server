import axios from "axios";

export const sent_phone_otp = async (phone, otp) => {
  if (!process.env.HANU_OTP_API_KEY) {
    throw new Error("HANU_OTP_API_KEY is not configured.");
  }

  await axios.get("https://api.hanuotp.in/sms-otp.php", {
    params: {
      number: phone,
      OTP: otp,
      apikey: process.env.HANU_OTP_API_KEY,
      templatesid: "default",
    },
    timeout: 10000,
  });
};
