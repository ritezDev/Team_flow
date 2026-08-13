const prisma = require('../db');

const getDashboardStats = async (req, res, next) => {
  try {
    const projectId = parseInt(req.params.projectId);

    // Verify user is authorized for this project
    if (req.user.role !== 'ADMIN') {
      const isMember = await prisma.projectMember.findUnique({
        where: {
          projectId_userId: {
            projectId,
            userId: req.user.id,
          },
        },
      });
      const project = await prisma.project.findUnique({ where: { id: projectId } });
      if (!isMember && project?.ownerId !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Not authorized' });
      }
    }

    // 1. Task statuses count
    const tasks = await prisma.task.findMany({ where: { projectId } });
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'Completed').length;
    const inProgressTasks = tasks.filter(t => t.status === 'In Progress').length;
    const blockedTasks = tasks.filter(t => t.status === 'Blocked').length;
    const inReviewTasks = tasks.filter(t => t.status === 'In Review').length;

    // 2. Open Issues and Risks
    const openIssues = await prisma.issue.count({ where: { projectId, status: 'Open' } });
    const activeRisks = await prisma.risk.findMany({ where: { projectId, status: 'Active' } });

    // 3. Submissions & Reviews stats
    const pendingSubmissions = await prisma.submission.count({
      where: {
        task: { projectId },
        status: 'Submitted',
      },
    });

    // 4. Chart data - Status distribution
    const statusDistribution = [
      { name: 'Backlog', value: tasks.filter(t => t.status === 'Backlog').length },
      { name: 'Todo', value: tasks.filter(t => t.status === 'Todo').length },
      { name: 'In Progress', value: inProgressTasks },
      { name: 'In Review', value: inReviewTasks },
      { name: 'Changes Requested', value: tasks.filter(t => t.status === 'Changes Requested').length },
      { name: 'Approved', value: tasks.filter(t => t.status === 'Approved').length },
      { name: 'Completed', value: completedTasks },
      { name: 'Blocked', value: blockedTasks },
    ];

    // 5. Chart data - Risk score distribution (Score = Impact * Probability)
    // Low (1-4), Medium (5-9), High (10-16), Critical (17-25)
    let lowRiskCount = 0;
    let mediumRiskCount = 0;
    let highRiskCount = 0;
    let criticalRiskCount = 0;

    activeRisks.forEach(risk => {
      const score = risk.probability * risk.impact;
      if (score <= 4) lowRiskCount++;
      else if (score <= 9) mediumRiskCount++;
      else if (score <= 16) highRiskCount++;
      else criticalRiskCount++;
    });

    const riskDistribution = [
      { name: 'Low', value: lowRiskCount, color: '#10B981' },
      { name: 'Medium', value: mediumRiskCount, color: '#F59E0B' },
      { name: 'High', value: highRiskCount, color: '#EF4444' },
      { name: 'Critical', value: criticalRiskCount, color: '#7F1D1D' },
    ];

    // 6. Recent activity
    const recentActivity = await prisma.auditLog.findMany({
      where: { projectId },
      orderBy: { timestamp: 'desc' },
      take: 10,
      include: {
        user: { select: { name: true, role: true } },
      },
    });

    // 7. Progress over time (completed tasks per day in last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentlyCompletedTasks = await prisma.task.findMany({
      where: {
        projectId,
        status: 'Completed',
        updatedAt: { gte: sevenDaysAgo }
      },
      select: { updatedAt: true }
    });

    const taskCompletionHistory = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateString = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      
      const count = recentlyCompletedTasks.filter(t => {
        const taskDate = new Date(t.updatedAt);
        return taskDate.toDateString() === date.toDateString();
      }).length;

      taskCompletionHistory.push({ date: dateString, Completed: count });
    }

    res.json({
      success: true,
      data: {
        summary: {
          totalTasks,
          completedTasks,
          inProgressTasks,
          blockedTasks,
          inReviewTasks,
          openIssues,
          activeRisks: activeRisks.length,
          pendingSubmissions,
          progressPercent: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        },
        charts: {
          statusDistribution,
          riskDistribution,
          taskCompletionHistory,
        },
        recentActivity,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardStats,
};
