import express from 'express'
import { createCenter, deleteCenter, getAllCenters, getCenterById, updateCenter } from './controller'
import authenticator from '../../middleware/authenticator'
import validateAdmin from '../../middleware/validateAdmin'
const router = express.Router()

router.route("/").get(getAllCenters).post(authenticator, validateAdmin, createCenter)
router.route("/:id")
    .get(authenticator, validateAdmin, getCenterById)
    .patch(authenticator, validateAdmin, updateCenter)
    .delete(authenticator, validateAdmin, deleteCenter)

export default router