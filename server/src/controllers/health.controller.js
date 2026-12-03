import mongoose from 'mongoose';

const DB_STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];

export function getHealth(req, res) {
  res.json({
    status: 'ok',
    database: DB_STATES[mongoose.connection.readyState] || 'unknown',
    time: new Date().toISOString(),
  });
}
