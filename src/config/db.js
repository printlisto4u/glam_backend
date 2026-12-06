const mongoose = require('mongoose');
const env = require('./env');

mongoose.set('strictQuery', true);

let connPromise = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!connPromise) {
    connPromise = mongoose
      .connect(env.MONGO_URI, { serverSelectionTimeoutMS: 15000 })
      .then((m) => {
        console.log(`MongoDB connected: ${m.connection.host}/${m.connection.name}`);
        return m.connection;
      })
      .catch((err) => {
        connPromise = null;
        throw err;
      });
  }
  return connPromise;
}

module.exports = { connectDB };
