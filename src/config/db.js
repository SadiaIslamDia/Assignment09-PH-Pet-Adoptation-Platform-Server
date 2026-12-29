const { MongoClient, ServerApiVersion } = require('mongodb');

let cachedClient = null;
let cachedDb = null;
let indexesEnsured = false;

/**
 * Reuses a single MongoClient connection across requests so serverless
 * functions do not exhaust connection limits or time out.
 */
async function connectDB() {
  if (cachedDb) {
    return cachedDb;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not defined in environment variables');
  }

  if (!cachedClient) {
    cachedClient = new MongoClient(uri, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
    });
    await cachedClient.connect();
  }

  const dbName = process.env.DB_NAME || 'happytails_db';
  cachedDb = cachedClient.db(dbName);

  if (!indexesEnsured) {
    await cachedDb
      .collection('wishlists')
      .createIndex({ userEmail: 1, petId: 1 }, { unique: true });
    indexesEnsured = true;
  }

  return cachedDb;
}

async function getCollections() {
  const db = await connectDB();
  return {
    db,
    petsCollection: db.collection('pets'),
    requestsCollection: db.collection('requests'),
    wishlistsCollection: db.collection('wishlists'),
  };
}

module.exports = { connectDB, getCollections };
