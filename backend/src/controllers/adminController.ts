import { Response, NextFunction } from 'express';
import { User } from '../models/User';
import { Task } from '../models/Task';
import { CustomRequest } from '../types';
import os from 'os';

export const getDashboardStats = async (
  _req: CustomRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const totalUsers = await User.countDocuments();
    const totalTasks = await Task.countDocuments();

    // Group tasks by status
    const statusStats = await Task.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    // Group tasks by priority
    const priorityStats = await Task.aggregate([
      {
        $group: {
          _id: '$priority',
          count: { $sum: 1 },
        },
      },
    ]);

    // Format stats for frontend ease-of-use
    const tasksByStatus = {
      pending: statusStats.find((s) => s._id === 'pending')?.count || 0,
      'in-progress': statusStats.find((s) => s._id === 'in-progress')?.count || 0,
      completed: statusStats.find((s) => s._id === 'completed')?.count || 0,
    };

    const tasksByPriority = {
      low: priorityStats.find((p) => p._id === 'low')?.count || 0,
      medium: priorityStats.find((p) => p._id === 'medium')?.count || 0,
      high: priorityStats.find((p) => p._id === 'high')?.count || 0,
    };

    // System stats (bonus)
    const system = {
      platform: os.platform(),
      arch: os.arch(),
      totalMemoryGB: (os.totalmem() / (1024 * 1024 * 1024)).toFixed(2),
      freeMemoryGB: (os.freemem() / (1024 * 1024 * 1024)).toFixed(2),
      nodeVersion: process.version,
      uptime: Math.floor(process.uptime()),
    };

    res.status(200).json({
      status: 'success',
      data: {
        totalUsers,
        totalTasks,
        tasksByStatus,
        tasksByPriority,
        system,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAllUsers = async (
  _req: CustomRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const users = await User.find().sort('-createdAt');
    
    res.status(200).json({
      status: 'success',
      results: users.length,
      data: {
        users,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateUserRole = async (
  req: CustomRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { role } = req.body;
    
    if (!role || !['user', 'admin'].includes(role)) {
      return next(new Error('Invalid role specified. Must be user or admin.'));
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return next(new Error('No user found with that ID'));
    }

    // Prevent changing own role (safety check)
    if (user._id.toString() === req.user!._id.toString()) {
      return next(new Error('You cannot change your own admin role'));
    }

    user.role = role;
    await user.save();

    res.status(200).json({
      status: 'success',
      message: `User role successfully updated to ${role}`,
      data: {
        user,
      },
    });
  } catch (error) {
    next(error);
  }
};
