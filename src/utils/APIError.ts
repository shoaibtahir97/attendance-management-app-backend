import { NextFunction, Request, Response } from "express";
import { CastError, Error } from "mongoose";

// class APIError extends Error {
//   statusCode: number;
//   message: string;
//   errors?: any[];
//   data?: null;
//   stack?: string;

//   constructor(
//     statusCode: number,
//     message: string = "Something went wrong",
//     errors?: any[],
//     stack?: string
//   ) {
//     super(message);
//     this.statusCode = statusCode;
//     this.data = null;
//     this.message = message;
//     this.errors = errors;

//     if (stack) {
//       this.stack = stack;
//     } else {
//       Error.captureStackTrace(this, this.constructor);
//     }
//   }
// }

const notFound = (req: Request, res: Response, next: NextFunction) => {
  const error = new Error(`Not Found- ${req.originalUrl}`);
  res.status(404);
  next(error);
};

const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  let message = err.message;

  if (err.name === "CastError" && err?.kind === "ObjectId") {
    message = `Resource not found`;
    statusCode = 404;
  }

  res.status(statusCode).json({
    status: statusCode,
    message,
    stack: process.env.NODE_ENV === "production" ? "🎂" : err.stack,
  });
};

export { notFound, errorHandler };
