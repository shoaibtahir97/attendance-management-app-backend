import { NextFunction, Request, Response } from "express";

const asyncHandler =
  (
    requestHandler: (
      req?: Request,
      res?: Response,
      next?: NextFunction
    ) => Promise<void>
  ) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(requestHandler(req, res, next)).catch(next);
  };

export { asyncHandler };

// function asyncHandler = () => {}
/*
function asyncHandler = () => { 
    ()=> {}
}
*/
// function asyncHandler = () => ()=> {}
// function asyncHandle = (asyncFunc) => async () => {}

/*
const asyncHandler = (
  asyncFunc: (
    req?: Request,
    res?: Response,
    next?: NextFunction
  ) => Promise<void>
) => {
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await asyncFunc(req, res, next);
    } catch (err) {
      res.status(err.code || 500).json({
        success: false,
        message: err.message,
      });
    }
  };
};
*/
