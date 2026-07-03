import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app';
import { User } from '../models/User';

// Mock DB connection
jest.mock('../config/db', () => ({
  connectDB: jest.fn().mockImplementation(() => Promise.resolve()),
}));

// Mock Mongoose connection states
jest.spyOn(mongoose, 'connect').mockImplementation(() => Promise.resolve(mongoose));

// Mock the User model
jest.mock('../models/User');

describe('Auth API Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/v1/auth/register', () => {
    it('should register a new user successfully and return a token', async () => {
      const mockUserData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123',
        role: 'user',
      };

      const mockSavedUser = {
        _id: '507f1f77bcf86cd799439011',
        username: 'testuser',
        email: 'test@example.com',
        role: 'user',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Mock User.findOne to return null (username/email not taken)
      (User.findOne as jest.Mock).mockResolvedValue(null);
      // Mock User.create to return the saved user
      (User.create as jest.Mock).mockResolvedValue(mockSavedUser);

      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(mockUserData);

      expect(res.status).toBe(201);
      expect(res.body.status).toBe('success');
      expect(res.body.token).toBeDefined();
      expect(res.body.data.user.username).toBe(mockUserData.username);
      expect(res.body.data.user.email).toBe(mockUserData.email);
      expect(User.findOne).toHaveBeenCalledTimes(1);
      expect(User.create).toHaveBeenCalledTimes(1);
    });

    it('should return 400 if user email is already registered', async () => {
      const mockUserData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123',
      };

      // Mock User.findOne to find an existing user
      (User.findOne as jest.Mock).mockResolvedValue({ email: 'test@example.com' });

      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(mockUserData);

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('fail');
      expect(res.body.message).toContain('already registered');
    });

    it('should return 400 on validation failure (short password)', async () => {
      const mockUserData = {
        username: 'testuser',
        email: 'test@example.com',
        password: '123', // less than 6 chars
      };

      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(mockUserData);

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('fail');
      expect(res.body.message).toContain('Validation failed');
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('should login successfully and return a token for correct credentials', async () => {
      const mockLoginData = {
        email: 'test@example.com',
        password: 'password123',
      };

      const mockComparePassword = jest.fn().mockResolvedValue(true);
      const mockUser = {
        _id: '507f1f77bcf86cd799439011',
        username: 'testuser',
        email: 'test@example.com',
        role: 'user',
        comparePassword: mockComparePassword,
      };

      // Mock chainable User.findOne().select()
      const mockSelect = jest.fn().mockResolvedValue(mockUser);
      (User.findOne as jest.Mock).mockReturnValue({
        select: mockSelect,
      });

      const res = await request(app)
        .post('/api/v1/auth/login')
        .send(mockLoginData);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.token).toBeDefined();
      expect(mockComparePassword).toHaveBeenCalledWith(mockLoginData.password);
    });

    it('should return 401 for incorrect credentials', async () => {
      const mockLoginData = {
        email: 'test@example.com',
        password: 'wrongpassword',
      };

      const mockComparePassword = jest.fn().mockResolvedValue(false);
      const mockUser = {
        _id: '507f1f77bcf86cd799439011',
        comparePassword: mockComparePassword,
      };

      const mockSelect = jest.fn().mockResolvedValue(mockUser);
      (User.findOne as jest.Mock).mockReturnValue({
        select: mockSelect,
      });

      const res = await request(app)
        .post('/api/v1/auth/login')
        .send(mockLoginData);

      expect(res.status).toBe(401);
      expect(res.body.status).toBe('fail');
      expect(res.body.message).toContain('Incorrect email or password');
    });
  });
});
