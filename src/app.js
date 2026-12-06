const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const morgan = require('morgan');

const env = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { globalLimiter } = require('./middleware/rateLimiters');
const ApiError = require('./utils/ApiError');

const app = express();

// Behind Nginx in production: trust the first proxy so req.ip and rate limits are correct
app.set('trust proxy', 1);
app.disable('x-powered-by');

const defaultProdOrigins = [
  'https://glam-admin-drab.vercel.app',
  'https://glam-frontend-eta.vercel.app',
];

app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      // Allow same-origin tools (curl/Postman have no Origin) and whitelisted browser origins
      if (!origin || env.clientUrls.includes(origin) || defaultProdOrigins.includes(origin)) {
        return cb(null, true);
      }
      return cb(ApiError.forbidden('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(cookieParser());
app.use(mongoSanitize());
if (!env.isProd) app.use(morgan('dev'));
else app.use(morgan('combined'));

app.get('/', (_req, res) => res.json({ success: true, message: 'GSE API' }));
app.use('/api', globalLimiter, routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
