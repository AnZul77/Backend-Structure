import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import type { User } from '../context/AuthContext';
import { api } from '../services/api';

interface Task {
  _id: string;
  title: string;
  description?: string;
  status: 'pending' | 'in-progress' | 'completed';
  priority: 'low' | 'medium' | 'high';
  dueDate?: string;
  user: {
    _id: string;
    username: string;
    email: string;
  } | string;
  createdAt: string;
}

interface Stats {
  totalUsers: number;
  totalTasks: number;
  tasksByStatus: {
    pending: number;
    'in-progress': number;
    completed: number;
  };
  tasksByPriority: {
    low: number;
    medium: number;
    high: number;
  };
  system: {
    platform: string;
    arch: string;
    totalMemoryGB: string;
    freeMemoryGB: string;
    nodeVersion: string;
    uptime: number;
  };
}

export const Dashboard: React.FC = () => {
  const { user, logout } = useAuth();
  
  // Tasks state
  const [tasks, setTasks] = useState<Task[]>([]);
  const [totalTasksCount, setTotalTasksCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  
  // Filter / Search state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  
  // Admin-specific state
  const [isAdminView, setIsAdminView] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  
  // Tab routing
  const [activeTab, setActiveTab] = useState<'tasks' | 'users'>('tasks');
  const [users, setUsers] = useState<User[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  
  // Feedback alerts
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  
  // Form input states
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskStatus, setTaskStatus] = useState<'pending' | 'in-progress' | 'completed'>('pending');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [taskDueDate, setTaskDueDate] = useState('');

  // Fetch tasks list
  const fetchTasks = async () => {
    try {
      let query = `/tasks?page=${page}&limit=5&sortBy=${sortBy}&sortOrder=${sortOrder}`;
      
      if (user?.role === 'admin' && !isAdminView) {
        query += `&userId=${user._id}`;
      }
      // If admin view is active, the backend shows all users' tasks
      if (statusFilter) query += `&status=${statusFilter}`;
      if (priorityFilter) query += `&priority=${priorityFilter}`;
      if (search) query += `&search=${search}`;
      
      const res = await api.get(query);
      if (res && res.data) {
        setTasks(res.data.tasks);
        setTotalTasksCount(res.pagination.total);
        setTotalPages(res.pagination.pages || 1);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load tasks');
    }
  };

  // Fetch admin statistics
  const fetchAdminStats = async () => {
    if (user?.role !== 'admin') return;
    try {
      const res = await api.get('/admin/stats');
      if (res && res.data) {
        setStats(res.data);
      }
    } catch (err: any) {
      console.error('Failed to load admin stats', err);
    }
  };

  // Fetch all users (Admin only)
  const fetchUsers = async () => {
    if (user?.role !== 'admin') return;
    setUsersLoading(true);
    try {
      const res = await api.get('/admin/users');
      if (res && res.data && res.data.users) {
        setUsers(res.data.users);
      }
    } catch (err: any) {
      showFeedback('error', err.message || 'Failed to fetch users list');
    } finally {
      setUsersLoading(false);
    }
  };

  // Update a user's role (Admin only)
  const handleRoleChange = async (userId: string, newRole: string) => {
    try {
      const res = await api.patch(`/admin/users/${userId}/role`, { role: newRole });
      showFeedback('success', res.message || `User role successfully updated to ${newRole}`);
      // Refresh user list and stats
      fetchUsers();
      fetchAdminStats();
    } catch (err: any) {
      showFeedback('error', err.message || 'Failed to update user role');
    }
  };

  // Load users once activeTab is switched to users
  useEffect(() => {
    if (activeTab === 'users') {
      fetchUsers();
    }
  }, [activeTab]);

  // Reload tasks on filter, search, page or mode switch
  useEffect(() => {
    fetchTasks();
  }, [page, statusFilter, priorityFilter, sortBy, sortOrder, isAdminView]);

  // Debounced search trigger
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setPage(1);
      fetchTasks();
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [search]);

  // Load stats once on boot or view change
  useEffect(() => {
    if (user?.role === 'admin') {
      fetchAdminStats();
    }
  }, [user]);

  // Trigger feedback dismissals
  const showFeedback = (type: 'success' | 'error', msg: string) => {
    if (type === 'success') {
      setSuccess(msg);
      setTimeout(() => setSuccess(null), 3000);
    } else {
      setError(msg);
      setTimeout(() => setError(null), 4000);
    }
  };

  // Save or Create Task
  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) {
      showFeedback('error', 'Task title is required');
      return;
    }

    try {
      const payload = {
        title: taskTitle,
        description: taskDesc,
        status: taskStatus,
        priority: taskPriority,
        dueDate: taskDueDate ? new Date(taskDueDate).toISOString() : undefined,
      };

      if (editingTask) {
        // Edit flow
        await api.put(`/tasks/${editingTask._id}`, payload);
        showFeedback('success', 'Task successfully updated!');
      } else {
        // Create flow
        await api.post('/tasks', payload);
        showFeedback('success', 'Task created successfully!');
      }
      
      closeModal();
      fetchTasks();
      fetchAdminStats();
    } catch (err: any) {
      showFeedback('error', err.message || 'Operation failed');
    }
  };

  // Delete Task
  const handleDeleteTask = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Avoid opening edit modal
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    
    try {
      await api.delete(`/tasks/${id}`);
      showFeedback('success', 'Task deleted successfully.');
      fetchTasks();
      fetchAdminStats();
    } catch (err: any) {
      showFeedback('error', err.message || 'Failed to delete task');
    }
  };

  // Modal helpers
  const openCreateModal = () => {
    setEditingTask(null);
    setTaskTitle('');
    setTaskDesc('');
    setTaskStatus('pending');
    setTaskPriority('medium');
    setTaskDueDate('');
    setIsModalOpen(true);
  };

  const openEditModal = async (task: Task) => {
    try {
      const res = await api.get(`/tasks/${task._id}`);
      if (res && res.data && res.data.task) {
        const fetchedTask = res.data.task;
        setEditingTask(fetchedTask);
        setTaskTitle(fetchedTask.title);
        setTaskDesc(fetchedTask.description || '');
        setTaskStatus(fetchedTask.status);
        setTaskPriority(fetchedTask.priority);
        setTaskDueDate(fetchedTask.dueDate ? fetchedTask.dueDate.substring(0, 16) : '');
        setIsModalOpen(true);
      } else {
        const fallback = task;
        setEditingTask(fallback);
        setTaskTitle(fallback.title);
        setTaskDesc(fallback.description || '');
        setTaskStatus(fallback.status);
        setTaskPriority(fallback.priority);
        setTaskDueDate(fallback.dueDate ? fallback.dueDate.substring(0, 16) : '');
        setIsModalOpen(true);
      }
    } catch (err: any) {
      showFeedback('error', err.message || 'Failed to load task details from API');
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingTask(null);
  };

  return (
    <div className="app-container">
      {/* Header Navbar */}
      <header className="navbar">
        <div className="nav-brand">TaskHub Workspace</div>
        <div className="nav-profile">
          <span className="user-badge admin">
            {user?.username} ({user?.role})
          </span>
          <button className="btn btn-secondary" onClick={logout} style={{ padding: '8px 16px' }}>
            Logout
          </button>
        </div>
      </header>

      {/* API alert response handlers */}
      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {/* Tab Switcher for Admin */}
      {user?.role === 'admin' && (
        <div className="tab-container">
          <button 
            className={`tab-btn ${activeTab === 'tasks' ? 'active' : ''}`}
            onClick={() => setActiveTab('tasks')}
          >
            Tasks Board
          </button>
          <button 
            className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            User Administration
          </button>
        </div>
      )}

      {/* Main Content Layout */}
      <div className="dashboard-grid">
        {/* Left Side: Tasks Board or User Administration */}
        <div>
          {activeTab === 'tasks' ? (
            <div className="section-card">
              <div className="section-header">
                <h2>{isAdminView ? 'All Workspace Tasks' : 'My Tasks Board'} ({totalTasksCount})</h2>
                <div style={{ display: 'flex', gap: '12px' }}>
                  {user?.role === 'admin' && (
                    <button 
                      className="btn btn-secondary" 
                      onClick={() => {
                        setPage(1);
                        setIsAdminView(!isAdminView);
                      }}
                    >
                      {isAdminView ? 'Show My Tasks' : 'Show All Users\' Tasks'}
                    </button>
                  )}
                  <button className="btn btn-primary" onClick={openCreateModal}>
                    + New Task
                  </button>
                </div>
              </div>

              {/* Searching & Filtering */}
              <div className="task-controls">
                <div className="search-wrapper">
                  <input
                    type="text"
                    placeholder="Search tasks..."
                    className="search-input"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <select
                  className="select-filter"
                  value={statusFilter}
                  onChange={(e) => {
                    setPage(1);
                    setStatusFilter(e.target.value);
                  }}
                >
                  <option value="">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="in-progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>

                <select
                  className="select-filter"
                  value={priorityFilter}
                  onChange={(e) => {
                    setPage(1);
                    setPriorityFilter(e.target.value);
                  }}
                >
                  <option value="">All Priorities</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>

                <select
                  className="select-filter"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="createdAt">Date Created</option>
                  <option value="dueDate">Due Date</option>
                  <option value="title">Alphabetical</option>
                </select>

                <select
                  className="select-filter"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                >
                  <option value="desc">Newest First</option>
                  <option value="asc">Oldest First</option>
                </select>
              </div>

              {/* Task Cards List */}
              <div className="task-list">
                {tasks.length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '40px' }}>
                    No tasks found. Create one or adjust your filters!
                  </div>
                ) : (
                  tasks.map((task) => (
                    <div key={task._id} className="task-card" onClick={() => openEditModal(task)}>
                      <div className="task-card-header">
                        <span className="task-title">{task.title}</span>
                        <div className="task-actions">
                          <button
                            className="btn-icon delete"
                            title="Delete task"
                            onClick={(e) => handleDeleteTask(task._id, e)}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                      {task.description && (
                        <p className="task-description">
                          {task.description.length > 150
                            ? `${task.description.substring(0, 150)}...`
                            : task.description}
                        </p>
                      )}
                      <div className="task-footer">
                        <div className="task-tags">
                          <span className={`tag tag-${task.status}`}>{task.status}</span>
                          <span className={`tag priority-${task.priority}`}>
                            {task.priority} Priority
                          </span>
                        </div>
                        
                        {/* Show owner details in admin view */}
                        {typeof task.user === 'object' && 'username' in task.user ? (
                          <span style={{ fontSize: '0.75rem', color: 'var(--primary)' }}>
                            Owner: {task.user.username}
                          </span>
                        ) : (
                          task.dueDate && (
                            <span>Due: {new Date(task.dueDate).toLocaleDateString()}</span>
                          )
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Paging controls */}
              {totalPages > 1 && (
                <div className="pagination">
                  <button
                    className="pagination-btn"
                    disabled={page === 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Prev
                  </button>
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <button
                    className="pagination-btn"
                    disabled={page === totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="section-card">
              <div className="section-header">
                <h2>User Administration ({users.length})</h2>
                <button 
                  className="btn btn-secondary" 
                  onClick={fetchUsers} 
                  disabled={usersLoading}
                  style={{ padding: '8px 16px' }}
                >
                  {usersLoading ? 'Refreshing...' : 'Refresh Users'}
                </button>
              </div>

              {usersLoading ? (
                <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '40px' }}>
                  Loading users...
                </div>
              ) : (
                <div className="user-table-container">
                  <table className="user-table">
                    <thead>
                      <tr>
                        <th>Username</th>
                        <th>Email</th>
                        <th>Registered</th>
                        <th>System Role</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u._id}>
                          <td style={{ fontWeight: 600 }}>{u.username}</td>
                          <td>{u.email}</td>
                          <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                          <td>
                            <select
                              className="role-select"
                              value={u.role}
                              onChange={(e) => handleRoleChange(u._id, e.target.value)}
                              disabled={u._id === user?._id}
                              title={u._id === user?._id ? "You cannot modify your own role" : `Change role for ${u.username}`}
                            >
                              <option value="user">User</option>
                              <option value="admin">Admin</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Side: Info Panel (Always visible, expands with Stats if Admin) */}
        <div>
          {/* Admin Stats Module */}
          {user?.role === 'admin' && stats && (
            <div className="section-card">
              <h3 style={{ marginBottom: '16px', color: 'var(--primary)' }}>System Control Center</h3>
              
              <div className="stats-grid">
                <div className="stat-box">
                  <div className="stat-label">Total Users</div>
                  <div className="stat-val">{stats.totalUsers}</div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">Total Tasks</div>
                  <div className="stat-val">{stats.totalTasks}</div>
                </div>
              </div>

              <div className="stats-grid" style={{ gridTemplateColumns: '1fr' }}>
                <div className="stat-box" style={{ textAlign: 'left' }}>
                  <div className="stat-label" style={{ marginBottom: '8px' }}>Task Distribution</div>
                  <div style={{ fontSize: '0.85rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Pending:</span>
                      <span style={{ color: 'var(--warning)', fontWeight: 600 }}>{stats.tasksByStatus.pending}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>In Progress:</span>
                      <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{stats.tasksByStatus['in-progress']}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Completed:</span>
                      <span style={{ color: 'var(--success)', fontWeight: 600 }}>{stats.tasksByStatus.completed}</span>
                    </div>
                  </div>
                </div>
              </div>

              <h4 style={{ margin: '16px 0 8px 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>System Hardware</h4>
              <div className="system-details">
                <div className="sys-row">
                  <span>OS Platform:</span>
                  <span style={{ color: '#fff' }}>{stats.system.platform} ({stats.system.arch})</span>
                </div>
                <div className="sys-row">
                  <span>Free Memory:</span>
                  <span style={{ color: '#fff' }}>{stats.system.freeMemoryGB} GB / {stats.system.totalMemoryGB} GB</span>
                </div>
                <div className="sys-row">
                  <span>Node.js:</span>
                  <span style={{ color: '#fff' }}>{stats.system.nodeVersion}</span>
                </div>
              </div>
            </div>
          )}

          {/* Quick Start / Help Panel */}
          <div className="section-card">
            <h3>Guide & Assignment Scope</h3>
            <ul style={{ paddingLeft: '20px', marginTop: '12px', fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <li><strong>Role-Based Access:</strong> Standard users manage their own tasks. Admins can view, edit, and delete all tasks in the system.</li>
              <li><strong>Filters & Search:</strong> Search title/description with live database regex queries. Filter by status or priority.</li>
              <li><strong>Documentation:</strong> Visit the interactive Swagger API Docs at <a href="http://localhost:5000/api/v1/docs" target="_blank" rel="noreferrer" style={{ color: 'var(--primary)', textDecoration: 'none' }}>localhost:5000/api/v1/docs</a>.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Task Create / Edit Dialog Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3 style={{ marginBottom: '24px' }}>
              {editingTask ? 'Edit Task Details' : 'Create New Task'}
            </h3>

            <form onSubmit={handleSaveTask}>
              <div className="form-group">
                <label className="form-label" htmlFor="taskTitle">Task Title</label>
                <input
                  id="taskTitle"
                  type="text"
                  className="form-input"
                  placeholder="Task title..."
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  required
                  maxLength={100}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="taskDesc">Description</label>
                <textarea
                  id="taskDesc"
                  className="form-input"
                  placeholder="Provide additional details..."
                  style={{ minHeight: '100px', resize: 'vertical' }}
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  maxLength={1000}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="taskStatus">Status</label>
                <select
                  id="taskStatus"
                  className="form-input select-filter"
                  value={taskStatus}
                  onChange={(e) => setTaskStatus(e.target.value as any)}
                >
                  <option value="pending">Pending</option>
                  <option value="in-progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="taskPriority">Priority</label>
                <select
                  id="taskPriority"
                  className="form-input select-filter"
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as any)}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label" htmlFor="taskDueDate">Due Date</label>
                <input
                  id="taskDueDate"
                  type="datetime-local"
                  className="form-input"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default Dashboard;
