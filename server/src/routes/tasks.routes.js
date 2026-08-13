const express = require('express');
const {
  getProjectTasks,
  createTask,
  updateTask,
  deleteTask,
} = require('../controllers/tasks.controller');
const { protect } = require('../middlewares/auth.middleware');
const { authorizeProjectRole } = require('../middlewares/role.middleware');

const router = express.Router();

router.use(protect);

router.get('/project/:projectId', getProjectTasks);
router.post('/', createTask);
router.patch('/:id', updateTask);
router.delete('/:id', deleteTask);

module.exports = router;
