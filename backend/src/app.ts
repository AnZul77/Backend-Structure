import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import swaggerJsdoc from 'swagger-jsdoc';
import path from 'path';

import { logger } from './utils/logger';
import { globalErrorHandler } from './middlewares/error';
import { AppError } from './utils/appError';
import routes from './routes';

const app = express();

// 1) Security Middlewares
app.use(helmet()); // Set security HTTP headers
app.use(cors({
  origin: '*', // Allow all origins for this internship assignment
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Data sanitization against NoSQL query injection
app.use(mongoSanitize());

// 2) Parse JSON Body
app.use(express.json({ limit: '10kb' }));

// 3) Request Logging
const morganFormat = process.env.NODE_ENV === 'development' ? 'dev' : 'combined';
app.use(
  morgan(morganFormat, {
    stream: {
      write: (message: string) => logger.info(message.trim()),
    },
  })
);

// 4) Swagger Documentation Setup
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Task Manager API - Scalable REST API with Auth & RBAC',
      version: '1.0.0',
      description: 'API Documentation for the internship backend application. Features User Auth, Role-Based Access Control, and Task CRUD.',
      contact: {
        name: 'Developer Support',
      },
    },
    servers: [
      {
        url: '/api/v1',
        description: 'V1 API Server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  apis: [path.join(__dirname, './routes/*.ts'), path.join(__dirname, './routes/*.js')],
};

const swaggerDocs = swaggerJsdoc(swaggerOptions);
app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocs));

// 5) Health Check Route
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'success',
    message: 'Backend service is healthy!',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
  });
});

// Root welcome route redirecting to Swagger docs
app.get('/', (_req: Request, res: Response) => {
  res.status(200).send(`
    <html>
      <head>
        <title>Task Manager API</title>
        <style>
          body { font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; background-color: #0f172a; color: #f1f5f9; margin: 0; }
          h1 { color: #38bdf8; margin-bottom: 8px; }
          p { margin-bottom: 24px; color: #94a3b8; }
          a { padding: 12px 24px; background-color: #0284c7; color: white; text-decoration: none; border-radius: 6px; font-weight: bold; transition: background-color 0.2s; }
          a:hover { background-color: #0369a1; }
        </style>
      </head>
      <body>
        <h1>Welcome to Task Manager API</h1>
        <p>A secure and scalable REST API with Auth & Role-Based Access Control.</p>
        <a href="/api/v1/docs">View API Documentation (Swagger)</a>
      </body>
    </html>
  `);
});

// 6) API Routes v1
app.use('/api/v1', routes);

// 7) Catch-all for unhandled routes
app.all('*', (req: Request, _res: Response, next: NextFunction) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
});

// 8) Global Error Handler
app.use(globalErrorHandler);

export { app };
export default app;
