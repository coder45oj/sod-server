"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const nodemailer_1 = __importDefault(require("nodemailer"));
const nodemailer_express_handlebars_1 = __importDefault(require("nodemailer-express-handlebars"));
const path_1 = __importDefault(require("path"));
// email transporter
let transporter = nodemailer_1.default.createTransport({
    // host: "premium230.web-hosting.com",
    // port: 465,
    // secure: true, // true for 465, false for other ports
    service: "gmail",
    auth: {
        user: process.env.MAIL_SENDER, // generated ethereal user
        pass: process.env.MAIL_PASSWORD, // generated ethereal password
    },
});
exports.default = (to, subject, data, template) => __awaiter(void 0, void 0, void 0, function* () {
    const mailOptions = {
        from: process.env.MAIL_SENDER,
        to: to,
        subject: subject,
        template: template,
        context: { data: data },
    };
    transporter.use("compile", (0, nodemailer_express_handlebars_1.default)({
        viewEngine: {
            extname: ".hbs",
            layoutsDir: path_1.default.join(__dirname, "../templates/"),
            defaultLayout: "",
            partialsDir: path_1.default.join(__dirname, "../templates/"),
        },
        viewPath: path_1.default.join(__dirname, "../templates/"),
        extName: ".hbs",
    }));
    try {
        const data = yield transporter.sendMail(mailOptions);
        return data;
    }
    catch (error) {
        console.log(error);
        return error;
    }
});
