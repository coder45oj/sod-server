import { NextFunction, Response } from "express";
import response from "../../utilities/response";
import { createToken, verifyToken } from "../token/service";
import { User } from "../user/model";
import { Req } from "../../types";
import mailer from "../../service/mailer";
import Token from "../token/model";
import Center from "../center/model";
import mongoose from "mongoose";

export const inviteCoordinator = async (req: Req, res: Response, next: NextFunction) => {
    const { email, centerId } = req.body;

    if (!email || !centerId) {
        return response(res, 400, "Email and CenterId are required")
    }

    try {
        const existing = await User.findOne({ email });

        if (existing && existing.emailVerified) {
            return response(res, 400, "user already exists and is verified")
        }


        let invitedUser;
        if (existing) {
            existing.type = 'coordinator';
            existing.center = centerId;
            existing.status = "inactive";
            existing.deactivated = true;
            await existing.save();
            invitedUser = existing;
        } else {
            invitedUser = await User.create({
                email,
                center: centerId,
                type: 'coordinator',
                status: "inactive",
                deactivated: true
            });
        }
        const token = await createToken(invitedUser, "acceptInvite")
        if (!token.status) return response(res, 400, token.message);
        await mailer(email, "You are invited to be a coordinator", { data: `${process.env.BASEURL}/accept-invite?token=${token.data}` }, "coordinator_invite");
        response(res, 200, "Invite sent successfully")
    } catch (err) {
        next(err)
    }
};

export const acceptInvite = async (req: Req, res: Response, next: NextFunction) => {
    const { token } = req.params;
    const { firstName, lastName, email, password } = req.body;

    try {
        const foundToken = await verifyToken(token, email, "acceptInvite")

        if (!foundToken.data) return response(res, 400, foundToken.message)
        const user = await User.findOne({ _id: foundToken.data._id })
        if (!user) return response(res, 400, "Invalid or expired token")

        // update center
        const center = await Center.findOneAndUpdate({ _id: user.center }, { manager: user._id });

        user.firstName = firstName;
        user.lastName = lastName;
        user.password = password;
        user.emailVerified = true;
        user.status = "active"
        user.deactivated = false

        await user.save();

        await center?.save()
        response(res, 200, "Invite accepted. Account setup is complete")
    } catch (err) {
        next(err)
    }
};
