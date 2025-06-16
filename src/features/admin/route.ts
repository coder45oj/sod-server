import express from 'express'
import authenticator from '../../middleware/authenticator';
import validateAdmin from '../../middleware/validateAdmin';
import { inviteCoordinator } from './controller';
const router = express.Router()

router.route('/invite-coordinator').post(authenticator, validateAdmin, inviteCoordinator);

export default router