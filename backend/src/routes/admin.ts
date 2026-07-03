import { Router } from 'express';
import {
  getDashboardStats,
  getAllUsers,
  updateUserRole,
} from '../controllers/adminController';
import { protect, restrictTo } from '../middlewares/auth';

const router = Router();

// Protect all routes under /admin for admin role only
router.use(protect);
router.use(restrictTo('admin'));

/**
 * @swagger
 * /admin/stats:
 *   get:
 *     summary: Get dashboard statistics (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard stats containing user counts, task counts by status/priority, and basic system health
 *       403:
 *         description: Forbidden (User is not an admin)
 */
router.get('/stats', getDashboardStats);

/**
 * @swagger
 * /admin/users:
 *   get:
 *     summary: List all users in the system (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Complete list of users
 *       403:
 *         description: Forbidden
 */
router.get('/users', getAllUsers);

/**
 * @swagger
 * /admin/users/{id}/role:
 *   patch:
 *     summary: Change user role (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The user ID to modify
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - role
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [user, admin]
 *                 example: admin
 *     responses:
 *       200:
 *         description: User role successfully updated
 *       400:
 *         description: Invalid role or safety checks failed
 *       403:
 *         description: Forbidden
 */
router.patch('/users/:id/role', updateUserRole);

export default router;
export const adminRouter = router;
