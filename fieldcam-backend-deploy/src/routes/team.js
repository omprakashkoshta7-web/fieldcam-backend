const router = require('express').Router();
const auth = require('../middleware/auth');
const c = require('../controllers/teamController');

router.get('/',              auth, c.getTeam);
router.post('/invite',       auth, c.inviteStaff);
router.patch('/:id/toggle',  auth, c.toggleStatus);
router.patch('/:id/assign',  auth, c.assignToProject);

module.exports = router;
