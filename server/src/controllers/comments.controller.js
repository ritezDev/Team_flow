const prisma = require('../db');

const getComments = async (req, res, next) => {
  try {
    const { entityType, entityId } = req.query;
    const eId = parseInt(entityId);

    if (!entityType || !eId) {
      return res.status(400).json({ success: false, message: 'Entity Type and Entity ID are required' });
    }

    const comments = await prisma.comment.findMany({
      where: {
        entityType,
        entityId: eId,
      },
      include: {
        author: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    res.json({ success: true, data: comments });
  } catch (error) {
    next(error);
  }
};

const createComment = async (req, res, next) => {
  try {
    const { content, entityType, entityId } = req.body;
    const eId = parseInt(entityId);

    if (!content || !entityType || !eId) {
      return res.status(400).json({ success: false, message: 'Content, Entity Type, and Entity ID are required' });
    }

    const commentData = {
      content,
      authorId: req.user.id,
      entityType,
      entityId: eId,
    };

    // Keep Prisma relations happy if referencing
    if (entityType === 'Task') commentData.taskId = eId;
    if (entityType === 'Submission') commentData.submissionId = eId;
    if (entityType === 'Issue') commentData.issueId = eId;

    const comment = await prisma.comment.create({
      data: commentData,
      include: {
        author: { select: { id: true, name: true } },
      },
    });

    res.status(201).json({ success: true, data: comment });
  } catch (error) {
    next(error);
  }
};

const updateComment = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const { content } = req.body;

    const comment = await prisma.comment.findUnique({ where: { id } });
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comment not found' });
    }

    // Check if user is the author
    if (comment.authorId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Not authorized to edit this comment' });
    }

    const updated = await prisma.comment.update({
      where: { id },
      data: {
        content,
        isEdited: true,
      },
      include: {
        author: { select: { id: true, name: true } },
      },
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

const deleteComment = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);

    const comment = await prisma.comment.findUnique({ where: { id } });
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comment not found' });
    }

    // Check if user is the author or Admin
    if (comment.authorId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this comment' });
    }

    await prisma.comment.delete({ where: { id } });

    res.json({ success: true, message: 'Comment deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getComments,
  createComment,
  updateComment,
  deleteComment,
};
