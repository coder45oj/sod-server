import nodemailer from "nodemailer";
import hbs from "nodemailer-express-handlebars";
import path from "path";

const isProd = process.env.NODE_ENV === "production";

// Dynamically resolve the templates path
const templatesPath = isProd
  ? path.join(__dirname, "../templates") // after build: ./dist/templates
  : path.join(__dirname, "../templates"); // during dev: ./src/templates

const transporter = nodemailer.createTransport({
  // host: "premium230.web-hosting.com",
  // port: 465,
  // secure: true, // true for 465, false for other ports
  service: "gmail",
  auth: {
    user: process.env.MAIL_SENDER,
    pass: process.env.MAIL_PASSWORD,
  },
});

// Configure handlebars templates only once
transporter.use(
  "compile",
  hbs({
    viewEngine: {
      extname: ".hbs",
      layoutsDir: templatesPath,
      defaultLayout: "",
      partialsDir: templatesPath,
    },
    viewPath: templatesPath,
    extName: ".hbs",
  }),
);

const mailer = async (
  to: string,
  subject: string,
  contextData: object,
  templateName: string,
) => {
  const mailOptions = {
    from: `SOD ${process.env.MAIL_SENDER}`,
    to,
    subject,
    template: templateName,
    context: {
      data: contextData,
    },
  };
  console.log("Templates path:", templatesPath);
  try {
    const data = await transporter.sendMail(mailOptions);
    return data;
  } catch (error) {
    console.log(error);
    return error;
  }
};

export default mailer;
