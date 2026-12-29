import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env, isSupabaseConfigured } from './config/env.js';
import { getPaymentGatewayStatus } from './config/paymentGateway.js';
import { AppError } from './utils/errors.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import brandRoutes from './routes/brandRoutes.js';
import stockRoutes from './routes/stockRoutes.js';
import supplierRoutes from './routes/supplierRoutes.js';
import purchaseRoutes from './routes/purchaseRoutes.js';
import {
  paymentGatewayRouter,
  supplierPaymentRouter,
  webhookHandler,
} from './routes/paymentRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';

export function createApp() {
  const app = express();

  const devLocalOrigins =
    env.nodeEnv !== 'production'
      ? ['http://localhost:5173', 'http://localhost:5174']
      : [];

  const allowedOrigins = Array.from(
    new Set([
      ...env.clientUrl
        .split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean),
      ...devLocalOrigins,
    ])
  );

  const corsOptions = {
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new AppError(`Origin ${origin} is not allowed by CORS`, 403, 'CORS_NOT_ALLOWED'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    optionsSuccessStatus: 204,
  };

  // Run CORS & preflight handling before security headers and API routes
  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  app.use(helmet());

  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  // Webhook endpoint MUST receive raw JSON body for HMAC signature verification
  app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), webhookHandler);

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'Store Merchant API',
      supabaseConfigured: isSupabaseConfigured(),
      paymentGateway: getPaymentGatewayStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/brands', brandRoutes);
  app.use('/api/stock', stockRoutes);
  app.use('/api/suppliers', supplierRoutes);
  app.use('/api/purchases', purchaseRoutes);
  app.use('/api/supplier-payments', supplierPaymentRouter);
  app.use('/api/payments', paymentGatewayRouter);
  app.use('/api/transactions', transactionRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/notifications', notificationRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
