require('dotenv').config();
const app = require('./src/app');
const { connectDB } = require('./src/config/db');

const port = process.env.PORT || 5000;

if (process.env.VERCEL !== '1') {
  connectDB()
    .then(() => {
      app.listen(port, () => {
        console.log(`HappyTails server running on http://localhost:${port}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err.message);
      process.exit(1);
    });
}

module.exports = app;
