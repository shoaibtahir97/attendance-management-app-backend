import nodemailer from "nodemailer";

const transport = nodemailer.createTransport({
  host: "sandbox.smtp.mailtrap.io",
  port: 2525,
  auth: {
    user: "53dc19768db21f",
    pass: "0647362af3f51b",
  },
});

export default transport;
