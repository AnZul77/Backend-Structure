import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../app';
import { Task } from '../models/Task';
import { User } from '../models/User';

// Mock DB connection
jest.mock('../config/db', () => ({
  connectDB: jest.fn().mockImplementation(() => Promise.resolve()),
}));

// Mock the User and Task models
jest.mock('../models/User');
jest.mock('../models/Task');

const JWT_SECRET = 'fallback-secret-key-12345';
const createMockToken = (userId: string, role = 'user'): string => {
  return jwt.sign({ id: userId, role }, JWT_SECRET, { expiresIn: '1h' });
};

describe('Tasks API Endpoints', () => {
  const mockUserId = '507f1f77bcf86cd799439011';
  const mockUserObj = {
    _id: mockUserId,
    username: 'testuser',
    email: 'test@example.com',
    role: 'user',
  };
  
  let token: string;

  beforeEach(() => {
    jest.clearAllMocks();
    token = createMockToken(mockUserId);
    // Mock user lookup for authentication protect middleware
    (User.findById as jest.Mock).mockResolvedValue(mockUserObj);
  });

  describe('POST /api/v1/tasks', () => {
    it('should create a task successfully when authenticated', async () => {
      const mockTaskData = {
        title: 'New Task',
        description: 'Task description',
        status: 'pending',
        priority: 'medium',
      };

      const mockSavedTask = {
        _id: '507f1f77bcf86cd799439022',
        ...mockTaskData,
        user: mockUserId,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (Task.create as jest.Mock).mockResolvedValue(mockSavedTask);

      const res = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send(mockTaskData);

      expect(res.status).toBe(201);
      expect(res.body.status).toBe('success');
      expect(res.body.data.task.title).toBe(mockTaskData.title);
      expect(Task.create).toHaveBeenCalledTimes(1);
    });

    it('should return 401 if Authorization header is missing', async () => {
      const res = await request(app)
        .post('/api/v1/tasks')
        .send({ title: 'Unauthorized task' });

      expect(res.status).toBe(401);
      expect(res.body.message).toContain('not logged in');
    });

    it('should return 400 on validation failure (empty title)', async () => {
      const res = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: '' }); // empty title

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Task title is required');
    });
  });

  describe('GET /api/v1/tasks', () => {
    it('should retrieve tasks list belonging to authenticated user', async () => {
      const mockTasks = [
        { _id: '1', title: 'Task 1', user: mockUserId },
        { _id: '2', title: 'Task 2', user: mockUserId },
      ];

      // Mock chainable find(), sort(), skip(), limit()
      const mockLimit = jest.fn().mockResolvedValue(mockTasks);
      const mockSkip = jest.fn().mockReturnValue({ limit: mockLimit });
      const mockSort = jest.fn().mockReturnValue({ skip: mockSkip });
      (Task.find as jest.Mock).mockReturnValue({
        sort: mockSort,
      });
      (Task.countDocuments as jest.Mock).mockResolvedValue(2);

      const res = await request(app)
        .get('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.results).toBe(2);
      expect(res.body.data.tasks).toHaveLength(2);
      expect(Task.find).toHaveBeenCalledWith({ user: mockUserId });
    });
  });

  describe('DELETE /api/v1/tasks/:id', () => {
    it('should delete a task if owned by user', async () => {
      const taskId = '507f1f77bcf86cd799439022';
      const mockTask = {
        _id: taskId,
        title: 'Delete Me',
        user: mockUserId,
      };

      (Task.findById as jest.Mock).mockResolvedValue(mockTask);
      (Task.findByIdAndDelete as jest.Mock).mockResolvedValue(mockTask);

      const res = await request(app)
        .delete(`/api/v1/tasks/${taskId}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(204);
      expect(Task.findByIdAndDelete).toHaveBeenCalledWith(taskId);
    });

    it('should return 403 if task is owned by someone else', async () => {
      const taskId = '507f1f77bcf86cd799439022';
      const mockTask = {
        _id: taskId,
        title: 'Delete Me',
        user: 'another-user-id',
      };

      (Task.findById as jest.Mock).mockResolvedValue(mockTask);

      const res = await request(app)
        .delete(`/api/v1/tasks/${taskId}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('do not have permission');
      expect(Task.findByIdAndDelete).not.toHaveBeenCalled();
    });
  });
});
