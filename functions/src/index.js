const functions = require('firebase-functions');
const express   = require('express');
const cors      = require('cors');

const predictRouter = require('./routes/predict');
const sitrepRouter  = require('./routes/sitrep');
const routesRouter  = require('./routes/routes');

const app = express();

// Allow all origins (restrict in production via Firebase config)
app.use(cors({ origin: true }));
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'KAAPPAAN API', timestamp: new Date().toISOString() });
});

// Routes
app.use('/predict', predictRouter);
app.use('/sitrep',  sitrepRouter);
app.use('/routes',  routesRouter);

// Export as single Firebase Function
exports.api = functions.https.onRequest(app);
