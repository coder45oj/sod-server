import jwt from "jsonwebtoken";

import { jwtPayload } from "../types";

const { JWT_SECRET, TOKEN_EXPIRY } = process.env;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined in environment variables.");
}

if (!TOKEN_EXPIRY) {
  throw new Error("TOKEN_EXPIRY is not defined in environment variables.");
}

export const signJWT = (payload: jwtPayload) => {
  const token = jwt.sign(payload, JWT_SECRET, {
    expiresIn: TOKEN_EXPIRY as jwt.SignOptions["expiresIn"],
  });
  return token;
};

export const decodeJWT = (token: string): any => {
  const decoded = jwt.verify(token, String(JWT_SECRET));
  return decoded;
};
