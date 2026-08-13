const express = require('express');
const {
  getProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
  addProjectMember,
  removeProjectMember,
  getUsers,
} = require('../controllers/projects.controller');
const { protect } = require('../middlewares/auth.middleware');
const { authorizeProjectRole, authorize } = require('../middlewares/role.middleware');

const router = express.Router();

router.use(protect);

router.get('/', getProjects);
router.post('/', authorize('ADMIN', 'PM'), createProject);
router.get('/users', getUsers); // Helper to search for users to add

router.get('/:id', getProjectById);
router.patch('/:id', authorizeProjectRole('Manager'), updateProject);
router.delete('/:id', authorizeProjectRole('Manager'), deleteProject);

// Members
router.post('/:projectId/members', authorizeProjectRole('Manager'), addProjectMember);
router.delete('/:projectId/members/:userId', authorizeProjectRole('Manager'), removeProjectMember);

module.exports = router;
