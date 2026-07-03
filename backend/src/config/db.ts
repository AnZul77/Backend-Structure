import mongoose from 'mongoose';
import { logger } from '../utils/logger';

export const connectDB = async (): Promise<void> => {
  try {
    const mongoURI = process.env.MONGO_URI || 'mongodb://localhost:27017/taskmanager';
    
    // Set strictQuery to prepare for Mongoose 9 changes
    mongoose.set('strictQuery', true);

    const conn = await mongoose.connect(mongoURI);

    logger.info(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    logger.error(`Database connection error: ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  }
};
