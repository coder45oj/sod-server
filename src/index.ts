import { config } from "dotenv";
config()
import express, { Application, Request, Response, json } from "express";
import http from "http";
import cors from "cors";

import routes from "./routes";
import connectDB from "./config/connectDB";
import errorHandler from "./middleware/error-handler";
import { stripeWebhookHandler } from "./features/payment/controller";
import { initializeSocket } from "./socket";

const app: Application = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 1800;

app.use(cors());

app.post(
  "/api/v1/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhookHandler
);
app.use(json());
connectDB().catch((err) => console.log(err));

app.get("/", (req: Request, res: Response) => {
  return res
    .status(200)
    .json({ status: "success", message: "Welcome to SOD", data: null });
});
app.use("/api/v1", routes);
app.use(errorHandler);
app.use("*", (req: Request, res: Response) => {
  return res.status(404).json({
    status: "success",
    message: "Requested route not found",
    data: null,
  });
});

initializeSocket(server);

server.listen(PORT, () => console.log(`Server running at port ${PORT}`));
