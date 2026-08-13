require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaMariaDb } = require('@prisma/adapter-mariadb');
const bcrypt = require('bcryptjs');

const adapter = new PrismaMariaDb({
  host: '127.0.0.1',
  port: 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'teamflow',
});

const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Start seeding...');

  // 1. Clean Database
  await prisma.notification.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.review.deleteMany();
  await prisma.submission.deleteMany();
  await prisma.taskDependency.deleteMany();
  await prisma.task.deleteMany();
  await prisma.workflowLevel.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.project.deleteMany();
  await prisma.risk.deleteMany();
  await prisma.issue.deleteMany();
  await prisma.user.deleteMany();

  // 2. Create Users
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('password123', salt);

  const adminUser = await prisma.user.create({
    data: {
      name: 'Alice Admin',
      email: 'admin@teamflow.com',
      password: passwordHash,
      role: 'ADMIN',
    },
  });

  const pmUser = await prisma.user.create({
    data: {
      name: 'Bob Manager',
      email: 'pm@teamflow.com',
      password: passwordHash,
      role: 'PM',
    },
  });

  const devUser = await prisma.user.create({
    data: {
      name: 'Charlie Developer',
      email: 'dev@teamflow.com',
      password: passwordHash,
      role: 'MEMBER',
    },
  });

  const reviewerUser = await prisma.user.create({
    data: {
      name: 'David Reviewer',
      email: 'reviewer@teamflow.com',
      password: passwordHash,
      role: 'REVIEWER',
    },
  });

  console.log('Users seeded.');

  // 3. Create Project 1 (E-Commerce Platform)
  const ecomProject = await prisma.project.create({
    data: {
      name: 'E-Commerce Platform',
      description: 'Building a premium next-gen online retail experience.',
      ownerId: pmUser.id,
      status: 'Active',
      startDate: new Date('2026-08-01'),
      deadline: new Date('2026-12-31'),
      priority: 'High',
    },
  });

  // Project 2 (Marketing Website)
  const marketingProject = await prisma.project.create({
    data: {
      name: 'Marketing Website Rebranding',
      description: 'Redesigning the company public website and branding assets.',
      ownerId: pmUser.id,
      status: 'Planning',
      startDate: new Date('2026-09-01'),
      deadline: new Date('2026-10-31'),
      priority: 'Medium',
    },
  });

  console.log('Projects seeded.');

  // 4. Create Project Members
  await prisma.projectMember.createMany({
    data: [
      { projectId: ecomProject.id, userId: pmUser.id, role: 'Manager' },
      { projectId: ecomProject.id, userId: devUser.id, role: 'Developer' },
      { projectId: ecomProject.id, userId: reviewerUser.id, role: 'Reviewer' },
      { projectId: marketingProject.id, userId: pmUser.id, role: 'Manager' },
      { projectId: marketingProject.id, userId: devUser.id, role: 'Developer' },
    ],
  });

  console.log('Project Members seeded.');

  // 5. Create Workflow Configuration for E-Commerce Project
  // Level 1: Peer Review (Role: Reviewer, or specific user)
  const wl1 = await prisma.workflowLevel.create({
    data: {
      projectId: ecomProject.id,
      name: 'Peer Review',
      levelOrder: 1,
      specificApproverId: reviewerUser.id,
      isMandatory: true,
    },
  });

  // Level 2: Team Lead Approval (Role: PM / Bob Manager)
  const wl2 = await prisma.workflowLevel.create({
    data: {
      projectId: ecomProject.id,
      name: 'Team Lead Approval',
      levelOrder: 2,
      requiredRole: 'PM',
      isMandatory: true,
    },
  });

  console.log('Workflow Levels seeded.');

  // 6. Create Tasks for E-Commerce Project
  const taskDb = await prisma.task.create({
    data: {
      title: 'Database Schema Design',
      description: 'Design the normalized SQL tables for checkout, cart, and catalog.',
      projectId: ecomProject.id,
      creatorId: pmUser.id,
      assigneeId: devUser.id,
      priority: 'High',
      status: 'Completed',
      submissionRequirement: false,
    },
  });

  const taskCheckout = await prisma.task.create({
    data: {
      title: 'Implement Checkout API',
      description: 'Develop the Stripe checkout flow backend endpoints and webhook handler.',
      projectId: ecomProject.id,
      creatorId: pmUser.id,
      assigneeId: devUser.id,
      priority: 'High',
      status: 'Completed',
      submissionRequirement: true,
    },
  });

  const taskFrontend = await prisma.task.create({
    data: {
      title: 'Frontend Checkout Integration',
      description: 'Integrate Stripe Elements react package and connect to backend checkout APIs.',
      projectId: ecomProject.id,
      creatorId: pmUser.id,
      assigneeId: devUser.id,
      priority: 'Medium',
      status: 'Todo',
      submissionRequirement: true,
    },
  });

  console.log('Tasks seeded.');

  // 7. Create Task Dependencies
  await prisma.taskDependency.createMany({
    data: [
      { taskId: taskCheckout.id, dependsOnTaskId: taskDb.id },
      { taskId: taskFrontend.id, dependsOnTaskId: taskCheckout.id },
    ],
  });

  console.log('Task Dependencies seeded.');

  // 8. Demo Scenario Workflow History (Checkout Task)
  // Step A: Dev submits v1
  const sub1 = await prisma.submission.create({
    data: {
      taskId: taskCheckout.id,
      version: 1,
      submitterId: devUser.id,
      message: 'Initial draft of stripe integration API. Simple checkout routing complete.',
      fileUrl: '/uploads/stripe-v1-draft.pdf',
      status: 'Changes Requested',
      createdAt: new Date('2026-08-10T10:00:00Z'),
    },
  });

  // Review for v1 -> Requests changes
  await prisma.review.create({
    data: {
      submissionId: sub1.id,
      reviewerId: reviewerUser.id,
      workflowLevelId: wl1.id,
      decision: 'Changes Requested',
      comment: 'Please handle mobile payment failure state specifically inside the Stripe webhook receiver.',
      createdAt: new Date('2026-08-10T14:00:00Z'),
    },
  });

  // Step B: Dev submits v2
  const sub2 = await prisma.submission.create({
    data: {
      taskId: taskCheckout.id,
      version: 2,
      submitterId: devUser.id,
      message: 'Implemented checkout retry handler and specifically logs mobile webhook failures with proper error codes.',
      fileUrl: '/uploads/stripe-v2-final.zip',
      status: 'Approved',
      createdAt: new Date('2026-08-11T09:00:00Z'),
    },
  });

  // Level 1 Approval (Peer Review)
  await prisma.review.create({
    data: {
      submissionId: sub2.id,
      reviewerId: reviewerUser.id,
      workflowLevelId: wl1.id,
      decision: 'Approved',
      comment: 'Code looks clean. Validated mobile failures. Handing over to PM.',
      createdAt: new Date('2026-08-11T11:00:00Z'),
    },
  });

  // Level 2 Approval (Team Lead - PM Bob)
  await prisma.review.create({
    data: {
      submissionId: sub2.id,
      reviewerId: pmUser.id,
      workflowLevelId: wl2.id,
      decision: 'Approved',
      comment: 'Excellent documentation and test coverage. Approved for final merge.',
      createdAt: new Date('2026-08-11T16:00:00Z'),
    },
  });

  // Set task state to Approved & Completed as result of approvals
  await prisma.task.update({
    where: { id: taskCheckout.id },
    data: { status: 'Completed' },
  });

  console.log('Demo Scenario Workflow History seeded.');

  // 9. Comments
  await prisma.comment.createMany({
    data: [
      {
        content: 'I have checked the DB schema, it looks solid enough to start Stripe endpoints.',
        authorId: pmUser.id,
        entityType: 'Task',
        entityId: taskCheckout.id,
        taskId: taskCheckout.id,
      },
      {
        content: 'Thanks Bob, I will start development on the Stripe endpoint tomorrow.',
        authorId: devUser.id,
        entityType: 'Task',
        entityId: taskCheckout.id,
        taskId: taskCheckout.id,
      },
    ],
  });

  console.log('Comments seeded.');

  // 10. Risks & Issues
  await prisma.risk.create({
    data: {
      title: 'API Integration delay',
      description: 'Stripe webhook sandbox environment might have unexpected network latencies or service downtime.',
      probability: 2,
      impact: 4, // Score = 8 (Medium)
      projectId: ecomProject.id,
      mitigation: 'Setup mockup webhook server locally to avoid dependency on sandbox server speed.',
      status: 'Active',
    },
  });

  await prisma.issue.create({
    data: {
      title: 'Stripe webhook authentication failed',
      description: 'The secret signing key generated locally does not match signature header from testing requests.',
      severity: 'Medium',
      priority: 'High',
      ownerId: devUser.id,
      relatedTaskId: taskCheckout.id,
      projectId: ecomProject.id,
      status: 'Open',
    },
  });

  console.log('Risks & Issues seeded.');

  // 11. Audit Logs
  await prisma.auditLog.createMany({
    data: [
      {
        userId: adminUser.id,
        action: 'System Init',
        entityType: 'System',
        description: 'Seeded system database with default initial dataset.',
        ipAddress: '127.0.0.1',
      },
      {
        userId: pmUser.id,
        action: 'Project Created',
        entityType: 'Project',
        entityId: ecomProject.id,
        projectId: ecomProject.id,
        description: `Project "E-Commerce Platform" created by Bob Manager.`,
        ipAddress: '192.168.1.100',
      },
      {
        userId: devUser.id,
        action: 'Submission Created',
        entityType: 'Submission',
        entityId: sub1.id,
        projectId: ecomProject.id,
        description: 'Developer submitted Stripe API draft (v1).',
        ipAddress: '192.168.1.101',
      },
      {
        userId: reviewerUser.id,
        action: 'Review Submitted',
        entityType: 'Submission',
        entityId: sub1.id,
        projectId: ecomProject.id,
        description: 'Reviewer requested changes on Stripe API draft (v1).',
        ipAddress: '192.168.1.102',
      },
      {
        userId: devUser.id,
        action: 'Submission Created',
        entityType: 'Submission',
        entityId: sub2.id,
        projectId: ecomProject.id,
        description: 'Developer submitted Stripe API final release (v2).',
        ipAddress: '192.168.1.101',
      },
      {
        userId: pmUser.id,
        action: 'Review Submitted',
        entityType: 'Submission',
        entityId: sub2.id,
        projectId: ecomProject.id,
        description: 'PM Bob Manager fully approved Stripe API v2.',
        ipAddress: '192.168.1.100',
      },
    ],
  });

  console.log('Audit logs seeded.');
  console.log('Seeding finished successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
