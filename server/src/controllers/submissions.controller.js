const prisma = require('../db');
const { logEvent } = require('../utils/audit');

const createSubmission = async (req, res, next) => {
  try {
    const { taskId, message, fileUrl } = req.body;
    const tId = parseInt(taskId);

    if (!tId) {
      return res.status(400).json({ success: false, message: 'Task ID is required' });
    }

    const task = await prisma.task.findUnique({
      where: { id: tId },
      include: { project: true },
    });

    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    // Atomic submission versioning in transaction
    const submission = await prisma.$transaction(async (tx) => {
      const lastSubmission = await tx.submission.findFirst({
        where: { taskId: tId },
        orderBy: { version: 'desc' },
      });

      const nextVersion = lastSubmission ? lastSubmission.version + 1 : 1;

      const newSubmission = await tx.submission.create({
        data: {
          taskId: tId,
          version: nextVersion,
          submitterId: req.user.id,
          message,
          fileUrl: fileUrl || (req.file ? `/uploads/${req.file.filename}` : null),
          status: 'Submitted',
        },
      });

      // Update task status to In Review
      await tx.task.update({
        where: { id: tId },
        data: { status: 'In Review' },
      });

      return newSubmission;
    });

    await logEvent({
      userId: req.user.id,
      action: 'Submission Created',
      entityType: 'Submission',
      entityId: submission.id,
      projectId: task.projectId,
      description: `User "${req.user.name}" submitted version ${submission.version} for task "${task.title}"`,
      ipAddress: req.ip,
    });

    // Notify project managers / reviewers
    const members = await prisma.projectMember.findMany({
      where: {
        projectId: task.projectId,
        role: { in: ['Manager', 'Reviewer'] },
      },
    });

    for (const member of members) {
      await prisma.notification.create({
        data: {
          userId: member.userId,
          type: 'Submission Received',
          message: `New submission (v${submission.version}) received for task "${task.title}"`,
          entityType: 'Submission',
          entityId: submission.id,
        },
      });
    }

    res.status(201).json({ success: true, data: submission });
  } catch (error) {
    next(error);
  }
};

const getTaskSubmissions = async (req, res, next) => {
  try {
    const taskId = parseInt(req.params.taskId);

    const submissions = await prisma.submission.findMany({
      where: { taskId },
      orderBy: { version: 'desc' },
      include: {
        submitter: { select: { id: true, name: true, email: true } },
        reviews: {
          include: {
            reviewer: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    res.json({ success: true, data: submissions });
  } catch (error) {
    next(error);
  }
};

const getSubmissionDetails = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);

    const submission = await prisma.submission.findUnique({
      where: { id },
      include: {
        submitter: { select: { id: true, name: true, email: true } },
        task: {
          include: {
            project: {
              include: {
                workflowLevels: { orderBy: { levelOrder: 'asc' } }
              }
            }
          }
        },
        reviews: {
          include: {
            reviewer: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    if (!submission) {
      return res.status(404).json({ success: false, message: 'Submission not found' });
    }

    res.json({ success: true, data: submission });
  } catch (error) {
    next(error);
  }
};

const createReview = async (req, res, next) => {
  try {
    const submissionId = parseInt(req.params.submissionId);
    const { decision, comment } = req.body;

    if (!decision || !['Approved', 'Rejected', 'Changes Requested'].includes(decision)) {
      return res.status(400).json({ success: false, message: 'Valid decision is required' });
    }

    if (['Rejected', 'Changes Requested'].includes(decision) && !comment) {
      return res.status(400).json({ success: false, message: 'A comment/reason is required for this decision' });
    }

    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      include: {
        task: {
          include: {
            project: {
              include: {
                workflowLevels: { orderBy: { levelOrder: 'asc' } },
                members: true,
              },
            },
          },
        },
        reviews: true,
      },
    });

    if (!submission) {
      return res.status(404).json({ success: false, message: 'Submission not found' });
    }

    // Determine current active workflow level
    const workflowLevels = submission.task.project.workflowLevels;
    if (workflowLevels.length === 0) {
      return res.status(400).json({ success: false, message: 'Project has no workflow configuration' });
    }

    // Find the next level to review
    // A level is reviewed if there is a review for this submission matching that level's ID
    const approvedLevelIds = submission.reviews
      .filter(r => r.decision === 'Approved')
      .map(r => r.workflowLevelId);

    const activeLevel = workflowLevels.find(level => !approvedLevelIds.includes(level.id));

    if (!activeLevel) {
      return res.status(400).json({ success: false, message: 'This submission has already been fully approved' });
    }

    // Authorization check for the active level
    const isProjectManager = submission.task.project.ownerId === req.user.id ||
      submission.task.project.members.some(m => m.userId === req.user.id && m.role === 'Manager');

    if (req.user.role !== 'ADMIN' && !isProjectManager) {
      if (activeLevel.specificApproverId && activeLevel.specificApproverId !== req.user.id) {
        return res.status(403).json({ success: false, message: 'You are not the designated approver for this level' });
      }

      if (activeLevel.requiredRole) {
        const userProjectMember = submission.task.project.members.find(m => m.userId === req.user.id);
        if (!userProjectMember || userProjectMember.role !== activeLevel.requiredRole) {
          return res.status(403).json({ success: false, message: `This stage requires approval from a ${activeLevel.requiredRole}` });
        }
      }
    }

    // Perform review creation and update tasks/submissions atomically
    const review = await prisma.$transaction(async (tx) => {
      const newReview = await tx.review.create({
        data: {
          submissionId,
          reviewerId: req.user.id,
          workflowLevelId: activeLevel.id,
          decision,
          comment: comment || 'Approved',
        },
      });

      // Update statuses based on decision
      let newSubmissionStatus = submission.status;
      let newDetailedTaskStatus = submission.task.status;

      if (decision === 'Approved') {
        const remainingLevels = workflowLevels.filter(level => level.id !== activeLevel.id && !approvedLevelIds.includes(level.id));
        
        if (remainingLevels.length === 0) {
          newSubmissionStatus = 'Approved';
          newDetailedTaskStatus = 'Approved';
        } else {
          newSubmissionStatus = 'Under Review';
          newDetailedTaskStatus = 'In Review';
        }
      } else if (decision === 'Changes Requested') {
        newSubmissionStatus = 'Changes Requested';
        newDetailedTaskStatus = 'Changes Requested';
      } else if (decision === 'Rejected') {
        newSubmissionStatus = 'Rejected';
        newDetailedTaskStatus = 'In Progress'; // Go back to In Progress to fix
      }

      await tx.submission.update({
        where: { id: submissionId },
        data: { status: newSubmissionStatus },
      });

      await tx.task.update({
        where: { id: submission.taskId },
        data: { status: newDetailedTaskStatus },
      });

      return newReview;
    });

    await logEvent({
      userId: req.user.id,
      action: 'Review Submitted',
      entityType: 'Submission',
      entityId: submissionId,
      projectId: submission.task.project.id,
      description: `Reviewer "${req.user.name}" submitted decision: "${decision}" on submission v${submission.version}`,
      ipAddress: req.ip,
    });

    // Notify submitter
    await prisma.notification.create({
      data: {
        userId: submission.submitterId,
        type: 'Review Result',
        message: `Your submission for "${submission.task.title}" has been ${decision} by ${req.user.name}`,
        entityType: 'Submission',
        entityId: submissionId,
      },
    });

    res.status(201).json({ success: true, data: review });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createSubmission,
  getTaskSubmissions,
  getSubmissionDetails,
  createReview,
};
