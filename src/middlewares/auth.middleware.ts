import jwt from "jsonwebtoken";
import { asyncHandler } from "../utils/asyncHandler";
import { IUser, User } from "../models/user.model";
import { Request, Response, NextFunction } from "express";
interface JwtPayload {
  userId: string;
}
interface CustomRequest extends Request {
  user?: IUser | null;
}

// Auth Middleware
const protect = asyncHandler(
  async (req: CustomRequest, res: Response, next: NextFunction) => {
    let token;

    token = req.cookies.jwt;

    if (token) {
      try {
        const decodedToken = jwt.verify(
          token,
          process.env.ACCESS_TOKEN_SECRET!
        ) as JwtPayload;

        const user = await User.findById(decodedToken.userId).select(
          "-password"
        );
        req.user = user;
        next();
      } catch (err) {
        console.log("Error --->", err);
        res.status(401);
        throw new Error("Not authorized, token failed");
      }
    } else {
      res.status(401);
      throw new Error("Not authorized, no token found");
    }
  }
);

// Admin Middleware
const admin = (req: CustomRequest, res: Response, next: NextFunction) => {
  if (req.user && req.user.role === "Admin") {
    next();
  } else {
    res.status(401);
    throw new Error("Not authorized as admin");
  }
};

export { protect, admin };
