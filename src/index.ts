import { config } from "dotenv";
config()
import express, { Application, Request, Response, json } from "express";
import cors from "cors";

import routes from "./routes";
import connectDB from "./config/connectDB";
import errorHandler from "./middleware/error-handler";
import { finalizeStudentRegistration } from "./features/payment/controller";

const app: Application = express();
const PORT = process.env.PORT || 1800;

app.use(cors());

app.post(
  "/api/v1/webhook",
  express.raw({ type: "application/json" }),
  finalizeStudentRegistration
);
app.use(json());
// connectDB().catch((err) => console.log(err));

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

app.listen(PORT, () => console.log(`Server running at port ${PORT}`));
