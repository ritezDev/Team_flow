const prisma = require('../db');
const { logEvent } = require('../utils/audit');

const hasCircularDependency = async (taskId, dependsOnTaskId) => {
  const visited = new Set();
  const queue = [dependsOnTaskId];

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === taskId) return true;
    if (visited.has(current)) continue;
    visited.add(current);

    const deps = await prisma.taskDependency.findMany({
      where: { taskId: current },
    });

    for (const d of deps) {
      queue.push(d.dependsOnTaskId);
    }
  }
  return false;
};

const getProjectTasks = async (req, res, next) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const { status, priority, assigneeId } = req.query;

    const whereClause = { projectId };
    if (status) whereClause.status = status;
    if (priority) whereClause.priority = priority;
    if (assigneeId) whereClause.assigneeId = parseInt(assigneeId);

    const tasks = await prisma.task.findMany({
      where: whereClause,
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        creator: { select: { id: true, name: true, email: true } },
        dependencies: {
          include: {
            dependsOnTask: {
              select: { id: true, title: true, status: true }
            }
          }
        },
        blocks: {
          include: {
            task: {
              select: { id: true, title: true, status: true }
            }
          }
        }
      },
    });

    // Check if tasks are blocked by incomplete dependencies
    const processedTasks = tasks.map(task => {
      const isBlocked = task.dependencies.some(dep => dep.dependsOnTask.status !== 'Completed' && dep.dependsOnTask.status !== 'Approved');
      return {
        ...task,
        isBlocked,
        dependsOnCount: task.dependencies.length,
        blocksCount: task.blocks.length
      };
    });

    res.json({ success: true, data: processedTasks });
  } catch (error) {
    next(error);
  }
};

const createTask = async (req, res, next) => {
  try {
    const { title, description, projectId, assigneeId, priority, dueDate, submissionRequirement, dependencies } = req.body;

    if (!title || !projectId) {
      return res.status(400).json({ success: false, message: 'Title and Project ID are required' });
    }

    const task = await prisma.$transaction(async (tx) => {
      const newTask = await tx.task.create({
        data: {
          title,
          description,
          projectId: parseInt(projectId),
          creatorId: req.user.id,
          assigneeId: assigneeId ? parseInt(assigneeId) : null,
          priority: priority || 'Medium',
          dueDate: dueDate ? new Date(dueDate) : null,
          submissionRequirement: submissionRequirement !== undefined ? submissionRequirement : true,
          status: 'Backlog',
        },
      });

      // Handle dependencies
      if (dependencies && Array.isArray(dependencies)) {
        for (const depId of dependencies) {
          const targetId = parseInt(depId);
          if (targetId === newTask.id) continue; // Prevent self-dependency

          await tx.taskDependency.create({
            data: {
              taskId: newTask.id,
              dependsOnTaskId: targetId,
            },
          });
        }
      }

      return newTask;
    });

    await logEvent({
      userId: req.user.id,
      action: 'Task Created',
      entityType: 'Task',
      entityId: task.id,
      projectId: task.projectId,
      description: `Task "${task.title}" was created by ${req.user.name}`,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: task });
  } catch (error) {
    next(error);
  }
};

const updateTask = async (req, res, next) => {
  try {
    const taskId = parseInt(req.params.id);
    const { title, description, assigneeId, priority, status, dueDate, submissionRequirement, dependencies } = req.body;

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { dependencies: true },
    });

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    // Check invalid workflow progression
    // E.g., if target status is Completed, but task requires approval/review, or is blocked
    if (status === 'Completed') {
      const incompleteDeps = await prisma.taskDependency.findMany({
        where: {
          taskId,
          dependsOnTask: {
            status: { notIn: ['Completed', 'Approved'] }
          }
        },
        include: { dependsOnTask: true }
      });

      if (incompleteDeps.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Task is blocked by incomplete dependencies: ${incompleteDeps.map(d => d.dependsOnTask.title).join(', ')}`
        });
      }
    }

    const updatedTask = await prisma.$transaction(async (tx) => {
      // Update basic fields
      const updated = await tx.task.update({
        where: { id: taskId },
        data: {
          title: title || undefined,
          description: description !== undefined ? description : undefined,
          assigneeId: assigneeId !== undefined ? (assigneeId ? parseInt(assigneeId) : null) : undefined,
          priority: priority || undefined,
          status: status || undefined,
          dueDate: dueDate ? new Date(dueDate) : (dueDate === null ? null : undefined),
          submissionRequirement: submissionRequirement !== undefined ? submissionRequirement : undefined,
        },
      });

      // Update dependencies if provided
      if (dependencies && Array.isArray(dependencies)) {
        // Delete existing dependencies first
        await tx.taskDependency.deleteMany({ where: { taskId } });

        for (const depId of dependencies) {
          const targetId = parseInt(depId);
          if (targetId === taskId) {
            throw new Error('Self-dependency is not allowed');
          }

          // Check for circular dependency
          const isCircular = await hasCircularDependency(taskId, targetId);
          if (isCircular) {
            throw new Error(`Circular dependency detected between Task ${taskId} and Task ${targetId}`);
          }

          await tx.taskDependency.create({
            data: {
              taskId,
              dependsOnTaskId: targetId,
            },
          });
        }
      }

      return updated;
    });

    await logEvent({
      userId: req.user.id,
      action: 'Task Updated',
      entityType: 'Task',
      entityId: taskId,
      projectId: task.projectId,
      description: `Task "${updatedTask.title}" was updated by ${req.user.name}. Status: ${updatedTask.status}`,
      ipAddress: req.ip,
    });

    // Check if this task completion unblocks other tasks, and notify assignees
    if (status === 'Completed' || status === 'Approved') {
      const blockedTasks = await prisma.taskDependency.findMany({
        where: { dependsOnTaskId: taskId },
        include: {
          task: {
            include: {
              dependencies: {
                include: { dependsOnTask: true }
              }
            }
          }
        }
      });

      for (const bt of blockedTasks) {
        const stillBlocked = bt.task.dependencies.some(
          d => d.dependsOnTaskId !== taskId && d.dependsOnTask.status !== 'Completed' && d.dependsOnTask.status !== 'Approved'
        );

        if (!stillBlocked && bt.task.assigneeId) {
          // Send notification
          await prisma.notification.create({
            data: {
              userId: bt.task.assigneeId,
              type: 'Dependency Completed',
              message: `Task "${updatedTask.title}" (blocking dependency) has been completed. Your task "${bt.task.title}" is now unblocked.`,
              entityType: 'Task',
              entityId: bt.task.id,
            }
          });
        }
      }
    }

    res.json({ success: true, data: updatedTask });
  } catch (error) {
    if (error.message.includes('Circular') || error.message.includes('Self-dependency')) {
      return res.status(400).json({ success: false, message: error.message });
    }
    next(error);
  }
};

const deleteTask = async (req, res, next) => {
  try {
    const taskId = parseInt(req.params.id);

    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    await prisma.task.delete({ where: { id: taskId } });

    await logEvent({
      userId: req.user.id,
      action: 'Task Deleted',
      entityType: 'Task',
      entityId: taskId,
      projectId: task.projectId,
      description: `Task "${task.title}" was deleted by ${req.user.name}`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Task deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProjectTasks,
  createTask,
  updateTask,
  deleteTask,
};
