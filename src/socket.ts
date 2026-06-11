import { Server as SocketServer } from "socket.io";
import http from "http";
import { decodeJWT } from "./utilities/JWT";
import { User } from "./features/user/model";

let io: SocketServer | null = null;

export const initializeSocket = (server: http.Server) => {
  io = new SocketServer(server, {
    cors: { origin: "*" },
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentication required"));

    try {
      const decoded: any = decodeJWT(token);
      const user = await User.findById(decoded._id).lean();
      if (!user || user.deactivated) {
        return next(new Error("Unauthorized"));
      }
      (socket as any).user = user;
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    const user = (socket as any).user;

    socket.join(`user:${user._id}`);
    socket.join(`role:${user.type}`);

    socket.on("disconnect", () => {});
  });

  return io;
};

export const getIO = (): SocketServer => {
  if (!io) throw new Error("Socket.IO not initialized");
  return io;
};
