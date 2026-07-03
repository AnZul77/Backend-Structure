import { Document, Types } from 'mongoose';

export interface IUser extends Document {
  username: string;
  email: string;
  password?: string;
  role: 'user' | 'admin';
  comparePassword(candidatePassword: string): Promise<boolean>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ITask extends Document {
  title: string;
  description?: string;
  status: 'pending' | 'in-progress' | 'completed';
  priority: 'low' | 'medium' | 'high';
  dueDate?: Date;
  user: Types.ObjectId | IUser | string;
  createdAt: Date;
  updatedAt: Date;
}

// Extending express request to include custom user context
import { Request } from 'express';

export interface CustomRequest extends Request {
  user?: IUser;
}
