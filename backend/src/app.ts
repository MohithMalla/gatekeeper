import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import routes from './routes/index.js';
import { dbStore } from './services/dbStore.js';

export const app = express();

app.use(
  cors({
    origin: '*',
    credentials: true,
  })
);

app.use(express.json());

// Comprehensive HTTP Terminal Logger
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  const time = new Date().toLocaleTimeString();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const user = (req as any).user;
    const userInfo = user ? `${user.email} [${user.role}]` : 'Anonymous';
    console.log(`[${time}] HTTP ${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms) | User: ${userInfo}`);
    if (req.method === 'POST' && req.body && Object.keys(req.body).length > 0) {
      console.log(`       Payload:`, JSON.stringify(req.body));
    }
  });

  next();
});

// Mount API routes
app.use('/api', routes);

// 404 Handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: `Endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Central Error Handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  const status = err.status || 500;
  const message = err.message || 'Internal server error';

  dbStore.appendAuditLog({
    actor_role: 'SYSTEM',
    action: 'UNHANDLED_EXCEPTION',
    target_type: 'SERVER',
    outcome: 'FAILURE',
    reason: message,
    details: {
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
      path: req.originalUrl,
      method: req.method,
    },
    ip_address: req.ip,
    user_agent: req.get('user-agent'),
  });

  res.status(status).json({
    success: false,
    error: message,
  });
});
