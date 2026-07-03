import { Response, NextFunction } from 'express';
import { Task } from '../models/Task';
import { AppError } from '../utils/appError';
import { CustomRequest } from '../types';

export const createTask = async (
  req: CustomRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { title, description, status, priority, dueDate } = req.body;

    const task = await Task.create({
      title,
      description,
      status,
      priority,
      dueDate,
      user: req.user!._id, // Owner is current authenticated user
    });

    res.status(201).json({
      status: 'success',
      data: {
        task,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getTasks = async (
  req: CustomRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const queryObj: any = {};

    // 1) RBAC Check: Normal user can ONLY see their own tasks. Admins can see all.
    if (req.user!.role !== 'admin') {
      queryObj.user = req.user!._id;
    } else {
      // Admin might want to filter by a specific user ID
      if (req.query.userId) {
        queryObj.user = req.query.userId;
      }
    }

    // 2) Filtering
    if (req.query.status) {
      queryObj.status = req.query.status;
    }
    if (req.query.priority) {
      queryObj.priority = req.query.priority;
    }

    // 3) Search (supports text search / simple substring search)
    if (req.query.search) {
      const searchRegex = new RegExp(req.query.search as string, 'i');
      queryObj.$or = [
        { title: searchRegex },
        { description: searchRegex }
      ];
    }

    // 4) Pagination settings
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    // 5) Sorting
    let sortBy = '-createdAt'; // default sort by newest
    if (req.query.sortBy) {
      const sortField = req.query.sortBy as string;
      const sortOrder = req.query.sortOrder === 'asc' ? '' : '-';
      sortBy = `${sortOrder}${sortField}`;
    }

    // Execute query with pagination, sorting, and user population for admin view
    const query = Task.find(queryObj)
      .sort(sortBy)
      .skip(skip)
      .limit(limit);

    if (req.user!.role === 'admin') {
      query.populate('user', 'username email');
    }

    const tasks = await query;
    const totalCount = await Task.countDocuments(queryObj);

    res.status(200).json({
      status: 'success',
      results: tasks.length,
      pagination: {
        total: totalCount,
        page,
        limit,
        pages: Math.ceil(totalCount / limit),
      },
      data: {
        tasks,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getTask = async (
  req: CustomRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return next(new AppError('No task found with that ID', 404));
    }

    // RBAC: Check if user owns task OR is admin
    if (task.user.toString() !== req.user!._id.toString() && req.user!.role !== 'admin') {
      return next(new AppError('You do not have permission to view this task', 403));
    }

    res.status(200).json({
      status: 'success',
      data: {
        task,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateTask = async (
  req: CustomRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return next(new AppError('No task found with that ID', 404));
    }

    // RBAC: Check if user owns task OR is admin
    if (task.user.toString() !== req.user!._id.toString() && req.user!.role !== 'admin') {
      return next(new AppError('You do not have permission to edit this task', 403));
    }

    // Extract permitted fields only
    const { title, description, status, priority, dueDate } = req.body;
    
    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (status !== undefined) task.status = status;
    if (priority !== undefined) task.priority = priority;
    if (dueDate !== undefined) task.dueDate = dueDate;

    await task.save();

    res.status(200).json({
      status: 'success',
      data: {
        task,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteTask = async (
  req: CustomRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return next(new AppError('No task found with that ID', 404));
    }

    // RBAC: Check if user owns task OR is admin
    if (task.user.toString() !== req.user!._id.toString() && req.user!.role !== 'admin') {
      return next(new AppError('You do not have permission to delete this task', 403));
    }

    await Task.findByIdAndDelete(req.params.id);

    res.status(204).json({
      status: 'success',
      data: null,
    });
  } catch (error) {
    next(error);
  }
};
