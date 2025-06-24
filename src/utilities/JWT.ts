import jwt from "jsonwebtoken";

import { jwtPayload } from "../types";

const { JWT_SECRET, TOKEN_EXPIRY } = process.env;

if (!JWT_SECRET || !TOKEN_EXPIRY) {
  throw new Error("Environment variables JWT_SECRET and TOKEN_EXPIRY must be defined");
}

export const signJWT = (payload: jwtPayload) => {

  const token = jwt.sign(payload, JWT_SECRET, {
    expiresIn: parseInt(TOKEN_EXPIRY, 10),
  });
  return token;
};

export const decodeJWT = (token: string): any => {

  jwt.verify(token, String(JWT_SECRET), (err, decoded) => {
    if (err) {
      console.log("decoded called", JWT_SECRET, { err });
      return err
    } else {
      console.log("decoded called", JWT_SECRET, { decoded });
      return decoded
    }
  });
  return null;
};
