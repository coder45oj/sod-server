import express from 'express'
import { createCenter, deleteCenter, getAllCenters, getCenterById, updateCenter } from './controller'
import authenticator from '../../middleware/authenticator'
import validateAdmin from '../../middleware/validateAdmin'
import validator from '../../middleware/validator'
import { createCenterValidator, updateCenterValidator } from './validator'
const router = express.Router()

router.route("/")
    .get(getAllCenters)
    .post(authenticator, validateAdmin, createCenterValidator, validator, createCenter)
router.route("/:id")
    .get(authenticator, validateAdmin, getCenterById)
    .patch(authenticator, validateAdmin, updateCenterValidator, validator, updateCenter)
    .delete(authenticator, validateAdmin, deleteCenter)

export default router