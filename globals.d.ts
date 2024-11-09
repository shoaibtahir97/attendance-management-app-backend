export {};

declare global {
  namespace Express {
    interface Request {
      user: any;
    }
    interface Response {
      user: any;
    }
  }

  namespace NodeJS {
    interface ProcessEnv {
      CORS_ORIGIN: string;
      FRONTEND_URL: string;
      MONGODB_URI: string;
      NODE_ENV: string;
      PORT: number;

      MAIL_HOST: string;
      MAIL_USERNAME: string;
      MAIL_PASSWORD: string;

      ACCESS_TOKEN_SECRET: string;
      ACCESS_TOKEN_EXPIRY: string;
      REFRESH_TOKEN_SECRET: string;
      REFRESH_TOKEN_EXPIRY: string;

      CLOUDINARY_CLOUD_NAME: string;
      CLOUDINARY_API_KEY: string;
      CLOUDINARY_API_SECRET: string;
      CLOUDINARY_URL: string;
    }
  }
}
