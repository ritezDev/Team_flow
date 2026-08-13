const prisma = require('../db');
const { logEvent } = require('../utils/audit');

const getProjects = async (req, res, next) => {
  try {
    let projects;

    if (req.user.role === 'ADMIN') {
      projects = await prisma.project.findMany({
        include: {
          owner: { select: { id: true, name: true, email: true } },
          members: { include: { user: { select: { id: true, name: true, email: true } } } },
        },
      });
    } else {
      // Find projects where the user is the owner OR a member
      projects = await prisma.project.findMany({
        where: {
          OR: [
            { ownerId: req.user.id },
            { members: { some: { userId: req.user.id } } },
          ],
        },
        include: {
          owner: { select: { id: true, name: true, email: true } },
          members: { include: { user: { select: { id: true, name: true, email: true } } } },
        },
      });
    }

    res.json({ success: true, data: projects });
  } catch (error) {
    next(error);
  }
};

const getProjectById = async (req, res, next) => {
  try {
    const projectId = parseInt(req.params.id);

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        members: { include: { user: { select: { id: true, name: true, email: true } } } },
        workflowLevels: { orderBy: { levelOrder: 'asc' } },
        tasks: {
          include: {
            assignee: { select: { id: true, name: true, email: true } },
            creator: { select: { id: true, name: true, email: true } },
            dependencies: { include: { dependsOnTask: true } },
          },
        },
        issues: { include: { owner: { select: { id: true, name: true } } } },
        risks: { include: { owner: { select: { id: true, name: true } } } },
      },
    });

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    // Authorization check
    if (req.user.role !== 'ADMIN' && project.ownerId !== req.user.id) {
      const isMember = project.members.some(m => m.userId === req.user.id);
      if (!isMember) {
        return res.status(403).json({ success: false, message: 'Not authorized to view this project' });
      }
    }

    res.json({ success: true, data: project });
  } catch (error) {
    next(error);
  }
};

const createProject = async (req, res, next) => {
  try {
    const { name, description, startDate, deadline, priority, workflowLevels } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'Project name is required' });
    }

    // Atomic creation of Project and ProjectMember (owner as Manager)
    const project = await prisma.$transaction(async (tx) => {
      const newProject = await tx.project.create({
        data: {
          name,
          description,
          startDate: startDate ? new Date(startDate) : null,
          deadline: deadline ? new Date(deadline) : null,
          priority: priority || 'Medium',
          ownerId: req.user.id,
        },
      });

      // Add owner as a member with 'Manager' role
      await tx.projectMember.create({
        data: {
          projectId: newProject.id,
          userId: req.user.id,
          role: 'Manager',
        },
      });

      // Add default workflow levels if provided
      if (workflowLevels && Array.isArray(workflowLevels)) {
        for (let i = 0; i < workflowLevels.length; i++) {
          const level = workflowLevels[i];
          await tx.workflowLevel.create({
            data: {
              projectId: newProject.id,
              name: level.name,
              levelOrder: i + 1,
              requiredRole: level.requiredRole || null,
              specificApproverId: level.specificApproverId ? parseInt(level.specificApproverId) : null,
              isMandatory: level.isMandatory !== undefined ? level.isMandatory : true,
              requireMultiple: level.requireMultiple !== undefined ? level.requireMultiple : false,
            },
          });
        }
      } else {
        // Create a default Level 1 Team Lead approval if none provided
        await tx.workflowLevel.create({
          data: {
            projectId: newProject.id,
            name: 'Final Approval',
            levelOrder: 1,
            requiredRole: 'PM',
            isMandatory: true,
          },
        });
      }

      return newProject;
    });

    await logEvent({
      userId: req.user.id,
      action: 'Project Created',
      entityType: 'Project',
      entityId: project.id,
      projectId: project.id,
      description: `Project "${project.name}" was created by ${req.user.name}`,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: project });
  } catch (error) {
    next(error);
  }
};

const updateProject = async (req, res, next) => {
  try {
    const projectId = parseInt(req.params.id);
    const { name, description, status, startDate, deadline, priority } = req.body;

    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const updatedProject = await prisma.project.update({
      where: { id: projectId },
      data: {
        name: name || undefined,
        description: description !== undefined ? description : undefined,
        status: status || undefined,
        startDate: startDate ? new Date(startDate) : undefined,
        deadline: deadline ? new Date(deadline) : undefined,
        priority: priority || undefined,
      },
    });

    await logEvent({
      userId: req.user.id,
      action: 'Project Updated',
      entityType: 'Project',
      entityId: projectId,
      projectId,
      description: `Project "${updatedProject.name}" was updated by ${req.user.name}`,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updatedProject });
  } catch (error) {
    next(error);
  }
};

const deleteProject = async (req, res, next) => {
  try {
    const projectId = parseInt(req.params.id);

    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    // Soft delete/Archive check first: We encourage changing status to Archived
    // But if they actually hit delete, we run deletion (Audit logs are preserved with set null)
    await prisma.project.delete({ where: { id: projectId } });

    await logEvent({
      userId: req.user.id,
      action: 'Project Deleted',
      entityType: 'Project',
      entityId: projectId,
      projectId: null,
      description: `Project "${project.name}" was deleted by ${req.user.name}`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Project deleted successfully' });
  } catch (error) {
    next(error);
  }
};

const addProjectMember = async (req, res, next) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const { email, role } = req.body;

    const userToAdd = await prisma.user.findUnique({ where: { email } });
    if (!userToAdd) {
      return res.status(404).json({ success: false, message: 'User with this email does not exist' });
    }

    const existingMember = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId: userToAdd.id,
        },
      },
    });

    if (existingMember) {
      return res.status(400).json({ success: false, message: 'User is already a member of this project' });
    }

    const newMember = await prisma.projectMember.create({
      data: {
        projectId,
        userId: userToAdd.id,
        role: role || 'Member',
      },
      include: { user: { select: { id: true, name: true, email: true } } },
    });

    await logEvent({
      userId: req.user.id,
      action: 'Member Added',
      entityType: 'Project',
      entityId: projectId,
      projectId,
      description: `User "${userToAdd.name}" was added to project as "${role}"`,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: newMember });
  } catch (error) {
    next(error);
  }
};

const removeProjectMember = async (req, res, next) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const userIdToRemove = parseInt(req.params.userId);

    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (project.ownerId === userIdToRemove) {
      return res.status(400).json({ success: false, message: 'Cannot remove the project owner' });
    }

    await prisma.projectMember.delete({
      where: {
        projectId_userId: {
          projectId,
          userId: userIdToRemove,
        },
      },
    });

    const userRemoved = await prisma.user.findUnique({ where: { id: userIdToRemove } });

    await logEvent({
      userId: req.user.id,
      action: 'Member Removed',
      entityType: 'Project',
      entityId: projectId,
      projectId,
      description: `User "${userRemoved?.name || userIdToRemove}" was removed from the project`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Member removed successfully' });
  } catch (error) {
    next(error);
  }
};

const getUsers = async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true }
    });
    res.json({ success: true, data: users });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
  addProjectMember,
  removeProjectMember,
  getUsers,
};
