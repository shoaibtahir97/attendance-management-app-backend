import { NextFunction, Request, Response } from "express";

class APIError extends Error {
  statusCode: number;
  message: string;
  errors?: any[];
  data?: null;
  stack?: string;

  constructor(
    statusCode: number,
    message: string = "Something went wrong",
    errors?: any[],
    stack?: string
  ) {
    super(message);
    this.statusCode = statusCode;
    this.data = null;
    this.message = message;
    this.errors = errors;

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

// const notFound = (req: Request, res: Response, next: NextFunction) => {
//   const error = new Error(`Not Found- ${req.url}`);
//   res.status(404);
//   next(error);
// };

// const errorHandler = (
//   err: Error,
//   req: Request,
//   res: Response,
//   next: NextFunction
// ) => {
//   const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
//   const message = err.message;

//   res.status(statusCode).json({
//     message,
//     stack: process.env.NODE_ENV === "production" ? null : err.stack,
//   });
// };

export { APIError };
