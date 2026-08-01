import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { fileURLToPath } from 'node:url';
import sequelize from '#config/db.config';
import { corsOptions } from '#config/cors.config';
import { errorHandler, notFoundHandler } from '#middlewares/error.middleware';

import authRoutes from '#routes/auth.routes';
import kopImportRoutes from '#routes/kop-import.routes';
import kopRecordRoutes from '#routes/kop-record.routes';

const app = express();
const PORT = process.env.PORT;
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(morgan('dev'));
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get('/api', (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Welcome to KOP Explorer Dagsap App',
    data: null,
  });
});

app.get('/', (req, res) => {
  return res.redirect('/api');
});

app.get('/ping', (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Server is running',
    data: {
      timestamp: new Date().toISOString(),
    },
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/kop-imports', kopImportRoutes);
app.use('/api/kop-records', kopRecordRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export const startServer = async () => {
  try {
    await sequelize.authenticate();

    console.log('Database connected successfully');

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Database connection failed:', error);
    process.exit(1);
  }
};

const isMainModule = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMainModule) startServer();

export default app;
