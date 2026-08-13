const express = require('express');
const {
  getComments,
  createComment,
  updateComment,
  deleteComment,
} = require('../controllers/comments.controller');
const { protect } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/', getComments);
router.post('/', createComment);
router.patch('/:id', updateComment);
router.delete('/:id', deleteComment);

module.exports = router;
